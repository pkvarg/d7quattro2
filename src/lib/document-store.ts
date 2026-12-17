import { randomBytes } from "node:crypto";
import type { Db } from "mongodb";
import { deleteObject, publicUrl, putObject, type R2Config } from "./r2.ts";

export const DOCUMENT_GROUPS = ["grundriss", "lageplan", "wohnung"] as const;

export type DocumentGroup = (typeof DOCUMENT_GROUPS)[number];

export const MAX_DOCUMENT_BYTES = 40 * 1024 * 1024;
export const MAX_GROUP_DOCUMENTS = 40;
export const MAX_DOCUMENT_NAME = 80;

export interface DocumentRecord {
  _id: string;
  group: DocumentGroup;
  position: number;
  name: string;
  key: string;
  createdAt: Date;
}

export interface StoredDocument {
  id: string;
  name: string;
  href: string;
}

export type AddDocumentResult =
  "ok" | "name" | "empty" | "large" | "format" | "full";

export const isDocumentGroup = (value: unknown): value is DocumentGroup =>
  DOCUMENT_GROUPS.includes(value as DocumentGroup);

const records = (db: Db) => db.collection<DocumentRecord>("documents");

const cleanName = (name: string) => name.trim().replace(/\s+/g, " ");

const slug = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "dokument";

const isPdf = (data: Uint8Array) =>
  new TextDecoder("latin1").decode(data.subarray(0, 1024)).includes("%PDF-");

/** Lists every stored document, grouped and in display order. */
export async function listDocuments(
  db: Db,
  config: R2Config,
): Promise<Record<DocumentGroup, StoredDocument[]>> {
  const all = await records(db).find().sort({ position: 1 }).toArray();
  return Object.fromEntries(
    DOCUMENT_GROUPS.map((group) => [
      group,
      all
        .filter((record) => record.group === group)
        .map((record) => ({
          id: record._id,
          name: record.name,
          href: publicUrl(config, record.key),
        })),
    ]),
  ) as Record<DocumentGroup, StoredDocument[]>;
}

/** Uploads a PDF and records it at the end of its group. */
export async function addDocument(
  db: Db,
  config: R2Config,
  group: DocumentGroup,
  rawName: string,
  data: Uint8Array<ArrayBuffer>,
): Promise<AddDocumentResult> {
  const name = cleanName(rawName);
  if (!name || name.length > MAX_DOCUMENT_NAME) return "name";
  if (data.byteLength === 0) return "empty";
  if (data.byteLength > MAX_DOCUMENT_BYTES) return "large";
  if (!isPdf(data)) return "format";

  const last = await records(db)
    .find({ group })
    .sort({ position: -1 })
    .limit(1)
    .next();
  if ((await records(db).countDocuments({ group })) >= MAX_GROUP_DOCUMENTS) {
    return "full";
  }

  const id = randomBytes(12).toString("hex");
  const key = `documents/${id}/${slug(name)}.pdf`;
  await putObject(config, key, data, "application/pdf");
  await records(db).insertOne({
    _id: id,
    group,
    position: (last?.position ?? -1) + 1,
    name,
    key,
    createdAt: new Date(),
  });
  return "ok";
}

/** Changes the name shown on the site. The file keeps its address. */
export async function renameDocument(
  db: Db,
  id: string,
  rawName: string,
): Promise<boolean> {
  const name = cleanName(rawName);
  if (!name || name.length > MAX_DOCUMENT_NAME) return false;
  const result = await records(db).updateOne({ _id: id }, { $set: { name } });
  return result.matchedCount === 1;
}

/** Deletes one document and its file. */
export async function removeDocument(
  db: Db,
  config: R2Config,
  id: string,
): Promise<boolean> {
  const record = await records(db).findOneAndDelete({ _id: id });
  if (!record) return false;
  await deleteObject(config, record.key);
  return true;
}

/** Swaps a document with its neighbour in the given direction. */
export async function moveDocument(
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

/** Finds a document's file and its display name. */
export async function findDocumentFile(
  db: Db,
  config: R2Config,
  id: string,
): Promise<{ url: string; name: string } | undefined> {
  const record = await records(db).findOne({ _id: id });
  return record
    ? { url: publicUrl(config, record.key), name: record.name }
    : undefined;
}
