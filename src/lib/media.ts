import { loadContent } from "./content.ts";
import { getDb } from "./db.ts";
import {
  addDocument,
  moveDocument,
  removeDocument,
  renameDocument,
  type AddDocumentResult,
  type DocumentGroup,
} from "./document-store.ts";
import {
  addImage,
  moveImage,
  orderImages,
  removeImage,
  type AddResult,
  type ImageGroup,
} from "./image-store.ts";
import { getR2Config } from "./r2-config.ts";

const requireConfig = () => {
  const config = getR2Config();
  if (!config) throw new Error("R2 settings are not complete");
  return config;
};

const refreshed = async <T>(result: T): Promise<T> => {
  await loadContent(true);
  return result;
};

/** Uploads pictures into a group and returns the outcome of each file. */
export async function uploadImages(
  group: ImageGroup,
  files: File[],
): Promise<AddResult[]> {
  const config = requireConfig();
  const db = await getDb();
  const results: AddResult[] = [];
  for (const file of files) {
    const data = new Uint8Array(await file.arrayBuffer());
    results.push(await addImage(db, config, group, data));
  }
  return refreshed(results);
}

/** Deletes a picture and refreshes the site. */
export async function deleteImage(id: string): Promise<boolean> {
  return refreshed(await removeImage(await getDb(), requireConfig(), id));
}

/** Moves a picture one place earlier or later and refreshes the site. */
export async function reorderImage(id: string, step: -1 | 1): Promise<boolean> {
  return refreshed(await moveImage(await getDb(), id, step));
}

/** Saves the order of a whole group and refreshes the site. */
export async function arrangeImages(
  group: ImageGroup,
  ids: string[],
): Promise<boolean> {
  return refreshed(await orderImages(await getDb(), group, ids));
}

/** Uploads a PDF into a group and refreshes the site. */
export async function uploadDocument(
  group: DocumentGroup,
  name: string,
  file: File,
): Promise<AddDocumentResult> {
  const data = new Uint8Array(await file.arrayBuffer());
  return refreshed(
    await addDocument(await getDb(), requireConfig(), group, name, data),
  );
}

/** Renames a document and refreshes the site. */
export async function retitleDocument(
  id: string,
  name: string,
): Promise<boolean> {
  return refreshed(await renameDocument(await getDb(), id, name));
}

/** Deletes a document and refreshes the site. */
export async function deleteDocument(id: string): Promise<boolean> {
  return refreshed(await removeDocument(await getDb(), requireConfig(), id));
}

/** Moves a document one place earlier or later and refreshes the site. */
export async function reorderDocument(
  id: string,
  step: -1 | 1,
): Promise<boolean> {
  return refreshed(await moveDocument(await getDb(), id, step));
}
