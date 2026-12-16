import { MongoClient, type Db } from "mongodb";
import { getSecret } from "astro:env/server";

const holder = globalThis as typeof globalThis & {
  __d7Mongo?: Promise<MongoClient>;
};

/** Returns the shared database connection, opening it on first use. */
export async function getDb(): Promise<Db> {
  const url = getSecret("DATABASE_URL");
  if (!url) throw new Error("DATABASE_URL is not set");

  holder.__d7Mongo ??= new MongoClient(url, {
    serverSelectionTimeoutMS: 5000,
  }).connect();

  try {
    const client = await holder.__d7Mongo;
    return client.db(getSecret("DATABASE_NAME") || undefined);
  } catch (error) {
    holder.__d7Mongo = undefined;
    throw error;
  }
}
