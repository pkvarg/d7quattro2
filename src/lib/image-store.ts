import { randomBytes } from "node:crypto";
import type { Db } from "mongodb";
import sharp from "sharp";
import { deleteObject, publicUrl, putObject, type R2Config } from "./r2.ts";

export const IMAGE_GROUPS = [
  "hero",
  "exterior",
  "interior",
  "visuals",
  "location",
  "about",
] as const;

export type ImageGroup = (typeof IMAGE_GROUPS)[number];

export const SINGLE_GROUPS: readonly ImageGroup[] = [
  "hero",
  "location",
  "about",
];

export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
export const MAX_GROUP_IMAGES = 40;

const WIDTHS = [640, 1080, 1600, 2400];
const PREFIX = "images";

export interface ImageRecord {
  _id: string;
  group: ImageGroup;
  position: number;
  width: number;
  height: number;
  widths: number[];
  createdAt: Date;
}

export interface StoredImage {
  id: string;
  src: string;
  srcset: string;
  width: number;
  height: number;
}

export type AddResult = "ok" | "empty" | "large" | "format" | "full";

export const isImageGroup = (value: unknown): value is ImageGroup =>
  IMAGE_GROUPS.includes(value as ImageGroup);

const records = (db: Db) => db.collection<ImageRecord>("images");

const key = (id: string, width: number) => `${PREFIX}/${id}-${width}.webp`;

/** Turns a database record into the URLs the site renders. */
export function toStoredImage(
  config: R2Config,
  record: ImageRecord,
): StoredImage {
  const url = (width: number) => publicUrl(config, key(record._id, width));
  return {
    id: record._id,
    src: url(record.widths.at(-1) ?? record.width),
    srcset: record.widths.map((width) => `${url(width)} ${width}w`).join(", "),
    width: record.width,
    height: record.height,
  };
}

/** Lists every stored image, grouped and in display order. */
export async function listImages(
  db: Db,
  config: R2Config,
): Promise<Record<ImageGroup, StoredImage[]>> {
  const all = await records(db).find().sort({ position: 1 }).toArray();
  return Object.fromEntries(
    IMAGE_GROUPS.map((group) => [
      group,
      all
        .filter((record) => record.group === group)
        .map((record) => toStoredImage(config, record)),
    ]),
  ) as Record<ImageGroup, StoredImage[]>;
}

async function removeRecord(
  db: Db,
  config: R2Config,
  record: ImageRecord,
): Promise<void> {
  await records(db).deleteOne({ _id: record._id });
  await Promise.all(
    record.widths.map((width) => deleteObject(config, key(record._id, width))),
  );
}

/** Resizes one picture, uploads every size and records it at the end of its group. */
export async function addImage(
  db: Db,
  config: R2Config,
  group: ImageGroup,
  data: Uint8Array,
): Promise<AddResult> {
  if (data.byteLength === 0) return "empty";
  if (data.byteLength > MAX_IMAGE_BYTES) return "large";

  const single = SINGLE_GROUPS.includes(group);
  const existing = await records(db)
    .find({ group })
    .sort({ position: 1 })
    .toArray();
  if (!single && existing.length >= MAX_GROUP_IMAGES) return "full";

  let source: Buffer;
  let width: number;
  let height: number;
  try {
    const upright = await sharp(data, { limitInputPixels: 120_000_000 })
      .rotate()
      .toBuffer({ resolveWithObject: true });
    source = upright.data;
    width = upright.info.width;
    height = upright.info.height;
  } catch {
    return "format";
  }

  const largest = Math.min(width, WIDTHS.at(-1) as number);
  const widths = [...WIDTHS.filter((size) => size < largest), largest];
  const id = randomBytes(12).toString("hex");

  await Promise.all(
    widths.map(async (size) => {
      const body = await sharp(source)
        .resize({ width: size, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
      await putObject(
        config,
        key(id, size),
        new Uint8Array(body),
        "image/webp",
      );
    }),
  );

  await records(db).insertOne({
    _id: id,
    group,
    position: single ? 0 : (existing.at(-1)?.position ?? -1) + 1,
    width: largest,
    height: Math.round((height * largest) / width),
    widths,
    createdAt: new Date(),
  });

  if (single) {
    for (const record of existing) await removeRecord(db, config, record);
  }
  return "ok";
}

/** Deletes one picture and its files. */
export async function removeImage(
  db: Db,
  config: R2Config,
  id: string,
): Promise<boolean> {
  const record = await records(db).findOne({ _id: id });
  if (!record) return false;
  await removeRecord(db, config, record);
  return true;
}

/** Swaps a picture with its neighbour in the given direction. */
export async function moveImage(
  db: Db,
  id: string,
  step: -1 | 1,
): Promise<boolean> {
  const record = await records(db).findOne({ _id: id });
  if (!record) return false;
  const siblings = await records(db)
    .find({ group: record.group })
    .sort({ position: 1 })
    .toArray();
  const index = siblings.findIndex((sibling) => sibling._id === id);
  const other = siblings[index + step];
  if (!other) return false;

  const ordered = [...siblings];
  ordered[index] = other;
  ordered[index + step] = record;
  await records(db).bulkWrite(
    ordered.map((sibling, position) => ({
      updateOne: {
        filter: { _id: sibling._id },
        update: { $set: { position } },
      },
    })),
  );
  return true;
}

/** Stores a whole group in the given order. Every picture of the group must be listed once. */
export async function orderImages(
  db: Db,
  group: ImageGroup,
  ids: string[],
): Promise<boolean> {
  const current = await records(db).find({ group }).toArray();
  const known = new Set(current.map((record) => record._id));
  if (
    ids.length !== known.size ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) => known.has(id))
  ) {
    return false;
  }
  if (ids.length === 0) return true;
  await records(db).bulkWrite(
    ids.map((id, position) => ({
      updateOne: { filter: { _id: id }, update: { $set: { position } } },
    })),
  );
  return true;
}

/** Finds an image's largest stored file and its place in the group. */
export async function findImageFile(
  db: Db,
  config: R2Config,
  id: string,
): Promise<{ url: string; group: ImageGroup; number: number } | undefined> {
  const record = await records(db).findOne({ _id: id });
  if (!record) return undefined;
  const siblings = await records(db)
    .find({ group: record.group })
    .sort({ position: 1 })
    .project<{ _id: string }>({ _id: 1 })
    .toArray();
  return {
    url: publicUrl(
      config,
      key(record._id, record.widths.at(-1) ?? record.width),
    ),
    group: record.group,
    number: siblings.findIndex((sibling) => sibling._id === id) + 1,
  };
}
