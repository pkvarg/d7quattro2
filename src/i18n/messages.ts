import type { Locale } from "./locales.ts";
import { getContent, type Messages } from "../lib/content.ts";

export type { Messages };

/** Returns one locale's page texts. */
export function getMessages(locale: Locale): Messages {
  return getContent().messages[locale];
}
