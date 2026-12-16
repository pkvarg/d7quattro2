import { readFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import { MIN_PASSWORD_LENGTH, hashPassword } from "../src/lib/password.ts";

const LOCALES = ["sk", "de", "en"];

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const read = (path: string) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

const client = await new MongoClient(url).connect();
const db = client.db(process.env.DATABASE_NAME || undefined);

await db
  .collection("admins")
  .createIndexes([{ key: { email: 1 }, unique: true }]);
await db
  .collection("sessions")
  .createIndexes([{ key: { expiresAt: 1 }, expireAfterSeconds: 0 }]);
await db
  .collection("loginAttempts")
  .createIndexes([{ key: { expiresAt: 1 }, expireAfterSeconds: 0 }]);

for (const locale of LOCALES) {
  const result = await db.collection<{ _id: string }>("texts").updateOne(
    { _id: locale },
    {
      $setOnInsert: {
        values: read(`../src/i18n/messages/${locale}.json`),
        updatedAt: new Date(),
      },
    },
    { upsert: true },
  );
  console.log(`texts ${locale}: ${result.upsertedCount ? "added" : "kept"}`);
}

if ((await db.collection("houses").countDocuments()) === 0) {
  await db.collection("houses").insertMany(read("../src/data/houses.json"));
  console.log("houses: added");
} else {
  console.log("houses: kept");
}

for (const index of [1, 2]) {
  const email = process.env[`SEED_ADMIN_${index}_EMAIL`]?.trim().toLowerCase();
  const password = process.env[`SEED_ADMIN_${index}_PASSWORD`];
  if (!email || !password) {
    console.log(
      `admin ${index}: skipped, SEED_ADMIN_${index}_EMAIL or _PASSWORD is not set`,
    );
    continue;
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    console.log(
      `admin ${index}: skipped, password is shorter than ${MIN_PASSWORD_LENGTH} characters`,
    );
    continue;
  }
  if (await db.collection("admins").findOne({ email })) {
    console.log(`admin ${index}: kept, ${email} already exists`);
    continue;
  }
  await db.collection("admins").insertOne({
    email,
    passwordHash: await hashPassword(password),
    createdAt: new Date(),
  });
  console.log(`admin ${index}: added ${email}`);
}

await client.close();
