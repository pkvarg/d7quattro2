import { readFileSync, readdirSync } from "node:fs";
import { MongoClient } from "mongodb";
import { addDocument, type DocumentGroup } from "../src/lib/document-store.ts";
import { addImage, type ImageGroup } from "../src/lib/image-store.ts";

const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

const config = {
  accountId: env("R2_ACCOUNT_ID"),
  accessKeyId: env("R2_ACCESS_KEY_ID"),
  secretAccessKey: env("R2_SECRET_ACCESS_KEY"),
  bucket: env("R2_BUCKET"),
  publicUrl: env("R2_PUBLIC_URL"),
};

const root = new URL("../", import.meta.url);
const read = (path: string) =>
  new Uint8Array(readFileSync(new URL(path, root)));

const numbered = (folder: string) =>
  readdirSync(new URL(folder, root))
    .filter((name) => /\.(webp|jpe?g|png)$/i.test(name))
    .sort(
      (a, b) =>
        Number(a.match(/(\d+)\.\w+$/)?.[1] ?? 0) -
        Number(b.match(/(\d+)\.\w+$/)?.[1] ?? 0),
    )
    .map((name) => `${folder}${name}`);

const images: Record<ImageGroup, string[]> = {
  hero: ["src/assets/images/exterior/exterior-4.webp"],
  exterior: numbered("src/assets/images/exterior/"),
  interior: numbered("src/assets/images/interior/"),
  visuals: process.env.SEED_VISUALS_DIR
    ? readdirSync(process.env.SEED_VISUALS_DIR)
        .filter((name) => /\.(webp|jpe?g|png)$/i.test(name))
        .sort()
        .map((name) => `${process.env.SEED_VISUALS_DIR}/${name}`)
    : [],
  location: ["src/assets/images/location.jpg"],
  about: ["src/assets/images/exterior/exterior-2.webp"],
};

const plan = (name: string, file: string) => ({
  name,
  path: `public/plans/${file}.pdf`,
});

const documents: Record<DocumentGroup, { name: string; path: string }[]> = {
  grundriss: [
    plan("Grundriss EG", "grundriss-eg"),
    plan("Grundriss OG", "grundriss-og"),
  ],
  lageplan: [
    plan("Lageplan A", "lageplan-a"),
    plan("Lageplan PG", "lageplan-pg"),
  ],
  wohnung: [1, 2, 3, 4].flatMap((unit) => [
    plan(`Wohnung 1-${unit} EG`, `wohnung-1-${unit}-eg`),
    plan(`Wohnung 1-${unit} OG`, `wohnung-1-${unit}-og`),
  ]),
};

const client = await new MongoClient(env("DATABASE_URL")).connect();
const db = client.db(process.env.DATABASE_NAME || undefined);

await db
  .collection("images")
  .createIndexes([{ key: { group: 1, position: 1 } }]);
await db
  .collection("documents")
  .createIndexes([{ key: { group: 1, position: 1 } }]);

for (const [group, paths] of Object.entries(images) as [
  ImageGroup,
  string[],
][]) {
  if ((await db.collection("images").countDocuments({ group })) > 0) {
    console.log(`images ${group}: kept`);
    continue;
  }
  let added = 0;
  for (const path of paths) {
    const data = path.startsWith("/")
      ? new Uint8Array(readFileSync(path))
      : read(path);
    const result = await addImage(db, config, group, data);
    if (result === "ok") added += 1;
    else console.log(`images ${group}: ${path} skipped (${result})`);
  }
  console.log(`images ${group}: added ${added}`);
}

if ((await db.collection("documents").countDocuments()) > 0) {
  console.log("documents: kept");
} else {
  for (const [group, items] of Object.entries(documents) as [
    DocumentGroup,
    { name: string; path: string }[],
  ][]) {
    for (const item of items) {
      const result = await addDocument(
        db,
        config,
        group,
        item.name,
        read(item.path),
      );
      if (result !== "ok") {
        console.log(`documents ${group}: ${item.name} skipped (${result})`);
      }
    }
    console.log(`documents ${group}: added ${items.length}`);
  }
}

await client.close();
