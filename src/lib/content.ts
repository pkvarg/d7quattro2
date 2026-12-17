import type { Locale } from "../i18n/locales.ts";
import { LOCALES } from "../i18n/locales.ts";
import sk from "../i18n/messages/sk.json";
import de from "../i18n/messages/de.json";
import en from "../i18n/messages/en.json";
import defaultHouses from "../data/houses.json";
import { getDb } from "./db.ts";
import {
  DOCUMENT_GROUPS,
  listDocuments,
  type DocumentGroup,
  type StoredDocument,
} from "./document-store.ts";
import {
  IMAGE_GROUPS,
  listImages,
  type ImageGroup,
  type StoredImage,
} from "./image-store.ts";
import {
  LEGAL_PAGES,
  defaultLegal,
  mergeLegal,
  type LegalPage,
  type LegalTexts,
} from "./legal.ts";
import { getR2Config } from "./r2-config.ts";
import { youtubeId } from "./video.ts";

export type Messages = typeof en;

export interface House {
  number: number;
  rent: number;
  energy: number;
}

interface Content {
  messages: Record<Locale, Messages>;
  houses: House[];
  images: Record<ImageGroup, StoredImage[]>;
  documents: Record<DocumentGroup, StoredDocument[]>;
  videoUrl: string;
  legal: LegalTexts;
}

interface LegalRecord {
  _id: LegalPage;
  values: Record<string, unknown>;
}

interface Settings {
  _id: "site";
  videoUrl?: string;
}

type Values = Record<string, unknown>;

const REFRESH_MS = 30_000;

const defaults: Content = {
  messages: { sk, de, en },
  houses: defaultHouses,
  images: Object.fromEntries(
    IMAGE_GROUPS.map((group) => [group, []]),
  ) as unknown as Content["images"],
  documents: Object.fromEntries(
    DOCUMENT_GROUPS.map((group) => [group, []]),
  ) as unknown as Content["documents"],
  videoUrl: "",
  legal: defaultLegal,
};

const holder = globalThis as typeof globalThis & {
  __d7Content?: { content: Content; loadedAt: number };
};

const isObject = (value: unknown): value is Values =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const merge = <T>(base: T, stored: unknown): T => {
  if (!isObject(base) || !isObject(stored)) return base;
  const result: Values = { ...base };
  for (const [key, value] of Object.entries(base)) {
    const next = stored[key];
    if (isObject(value)) result[key] = merge(value, next);
    else if (typeof next === "string") result[key] = next;
  }
  return result as T;
};

const state = () => (holder.__d7Content ??= { content: defaults, loadedAt: 0 });

/** Returns the content currently held in memory. */
export function getContent(): Content {
  return state().content;
}

/** Reads texts and prices from the database, falling back to the bundled defaults. */
export async function loadContent(force = false): Promise<void> {
  const current = state();
  if (!force && Date.now() - current.loadedAt < REFRESH_MS) return;
  current.loadedAt = Date.now();

  try {
    const db = await getDb();
    const r2 = getR2Config();
    const [texts, houses, images, documents, settings, legal] =
      await Promise.all([
        db
          .collection<{ _id: string; values: Values }>("texts")
          .find()
          .toArray(),
        db.collection<House>("houses").find().sort({ number: 1 }).toArray(),
        r2 ? listImages(db, r2) : defaults.images,
        r2 ? listDocuments(db, r2) : defaults.documents,
        db.collection<Settings>("settings").findOne({ _id: "site" }),
        db.collection<LegalRecord>("legal").find().toArray(),
      ]);
    const stored = new Map(texts.map((text) => [text._id, text.values]));

    current.content = {
      messages: Object.fromEntries(
        LOCALES.map((locale) => [
          locale,
          merge(defaults.messages[locale], stored.get(locale)),
        ]),
      ) as Record<Locale, Messages>,
      houses:
        houses.length > 0
          ? houses.map(({ number, rent, energy }) => ({ number, rent, energy }))
          : defaults.houses,
      images,
      documents,
      videoUrl: settings?.videoUrl ?? "",
      legal: Object.fromEntries(
        LEGAL_PAGES.map((page) => {
          const values = legal.find((record) => record._id === page)?.values;
          return [
            page,
            Object.fromEntries(
              LOCALES.map((locale) => [
                locale,
                mergeLegal(defaultLegal[page][locale], values?.[locale]),
              ]),
            ),
          ];
        }),
      ) as LegalTexts,
    };
  } catch (error) {
    console.error("[d7quattro:content] database read failed", error);
  }
}

/** Saves one locale's texts and refreshes the content in memory. */
export async function saveMessages(
  values: Record<Locale, Values>,
): Promise<void> {
  const db = await getDb();
  await Promise.all(
    LOCALES.map((locale) =>
      db
        .collection<{ _id: string; values: Values }>("texts")
        .updateOne(
          { _id: locale },
          { $set: { values: values[locale], updatedAt: new Date() } },
          { upsert: true },
        ),
    ),
  );
  await loadContent(true);
}

/** Replaces the price list and refreshes the content in memory. */
export async function saveHouses(houses: House[]): Promise<void> {
  const db = await getDb();
  const collection = db.collection<House>("houses");
  await collection.deleteMany({});
  if (houses.length > 0) await collection.insertMany(houses);
  await loadContent(true);
}

/** Saves the YouTube link, or clears it when empty. Returns `false` for a link that is not a YouTube video. */
export async function saveVideoUrl(link: string): Promise<boolean> {
  const videoUrl = link.trim();
  if (videoUrl && !youtubeId(videoUrl)) return false;
  const db = await getDb();
  await db
    .collection<Settings>("settings")
    .updateOne(
      { _id: "site" },
      { $set: { videoUrl, updatedAt: new Date() } },
      { upsert: true },
    );
  await loadContent(true);
  return true;
}

/** Saves one legal page in every language and refreshes the content in memory. */
export async function saveLegal(
  page: LegalPage,
  values: LegalTexts[LegalPage],
): Promise<void> {
  const db = await getDb();
  await db
    .collection<LegalRecord>("legal")
    .updateOne(
      { _id: page },
      { $set: { values, updatedAt: new Date() } },
      { upsert: true },
    );
  await loadContent(true);
}
