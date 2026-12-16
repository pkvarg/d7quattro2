import { getSecret } from "astro:env/server";
import type { R2Config } from "./r2.ts";

/** Reads the R2 settings, or `undefined` when any of them is missing. */
export function getR2Config(): R2Config | undefined {
  const config = {
    accountId: getSecret("R2_ACCOUNT_ID") ?? "",
    accessKeyId: getSecret("R2_ACCESS_KEY_ID") ?? "",
    secretAccessKey: getSecret("R2_SECRET_ACCESS_KEY") ?? "",
    bucket: getSecret("R2_BUCKET") ?? "",
    publicUrl: getSecret("R2_PUBLIC_URL") ?? "",
  };
  return Object.values(config).every(Boolean) ? config : undefined;
}
