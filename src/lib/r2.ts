import { AwsClient } from "aws4fetch";

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicUrl: string;
}

const endpoint = (config: R2Config, key: string) =>
  `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}/${key
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;

const client = (config: R2Config) =>
  new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: "s3",
    region: "auto",
  });

/** Returns the public address of a stored file. */
export function publicUrl(config: R2Config, key: string): string {
  const trimmed = config.publicUrl.trim().replace(/\/+$/, "");
  const base = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return `${base}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

/** Stores a file that never changes under its key. */
export async function putObject(
  config: R2Config,
  key: string,
  body: Uint8Array<ArrayBuffer>,
  contentType: string,
): Promise<void> {
  const response = await client(config).fetch(endpoint(config, key), {
    method: "PUT",
    body,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
  if (!response.ok) {
    throw new Error(`R2 upload of ${key} failed with ${response.status}`);
  }
}

/** Deletes a stored file. A file that is already gone is not an error. */
export async function deleteObject(
  config: R2Config,
  key: string,
): Promise<void> {
  const response = await client(config).fetch(endpoint(config, key), {
    method: "DELETE",
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`R2 delete of ${key} failed with ${response.status}`);
  }
}
