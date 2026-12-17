import sharp from "sharp";
import { getDb } from "./db.ts";
import { findDocumentFile } from "./document-store.ts";
import { findImageFile, type ImageGroup } from "./image-store.ts";
import { getR2Config } from "./r2-config.ts";

const GROUP_NAMES: Record<ImageGroup, string> = {
  hero: "uvod",
  exterior: "exterier",
  interior: "interier",
  visuals: "vizualizacie",
  location: "lokalita",
  about: "o-nas",
};

export interface DownloadFile {
  body: Uint8Array<ArrayBuffer>;
  type: string;
  name: string;
}

const ascii = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const contentDisposition = (name: string) =>
  `attachment; filename="${ascii(name) || "download"}"; filename*=UTF-8''${encodeURIComponent(name)}`;

async function fetchBytes(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`R2 answered ${answer.status} for ${url}`);
  return new Uint8Array(await answer.arrayBuffer());
}

/** Loads an image as JPEG or a document as PDF, ready to download. */
export async function loadDownload(
  kind: string,
  id: string,
): Promise<DownloadFile | undefined> {
  const config = getR2Config();
  if (!config || !id) return undefined;
  const db = await getDb();

  if (kind === "image") {
    const file = await findImageFile(db, config, id);
    if (!file) return undefined;
    const jpeg = await sharp(await fetchBytes(file.url))
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer();
    return {
      body: new Uint8Array(jpeg),
      type: "image/jpeg",
      name: `d7quattro-${GROUP_NAMES[file.group]}-${file.number}.jpg`,
    };
  }

  if (kind === "document") {
    const file = await findDocumentFile(db, config, id);
    if (!file) return undefined;
    return {
      body: await fetchBytes(file.url),
      type: "application/pdf",
      name: `${file.name}.pdf`,
    };
  }

  return undefined;
}
