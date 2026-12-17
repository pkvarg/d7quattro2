import { impressum } from "../i18n/impressum.ts";
import { LOCALES, type Locale } from "../i18n/locales.ts";
import { privacy } from "../i18n/privacy.ts";
import type { LegalSection, LegalText } from "../types.ts";

export const LEGAL_PAGES = ["privacy", "impressum"] as const;

export type LegalPage = (typeof LEGAL_PAGES)[number];

export type LegalTexts = Record<LegalPage, Record<Locale, LegalText>>;

const LIST_MARK = /^[-•–]\s+/;

export const isLegalPage = (value: unknown): value is LegalPage =>
  LEGAL_PAGES.includes(value as LegalPage);

const bundled: Record<LegalPage, Record<string, LegalText>> = {
  privacy,
  impressum,
};

/** Legal texts shipped with the code, used until the admin saves its own. */
export const defaultLegal = Object.fromEntries(
  LEGAL_PAGES.map((page) => [
    page,
    Object.fromEntries(
      LOCALES.map((locale) => [
        locale,
        bundled[page][locale] ?? bundled[page].sk,
      ]),
    ),
  ]),
) as LegalTexts;

/** Turns a section body into editable text: one paragraph per line, list items start with "- ". */
export function bodyToText(body: LegalSection["body"]): string {
  return body
    .map((block) =>
      Array.isArray(block)
        ? block.map((line) => `- ${line}`).join("\n")
        : block,
    )
    .join("\n");
}

/** Reads editable text back into paragraphs and bullet lists. */
export function textToBody(text: string): LegalSection["body"] {
  const body: LegalSection["body"] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (LIST_MARK.test(line)) {
      const item = line.replace(LIST_MARK, "");
      const last = body.at(-1);
      if (Array.isArray(last)) last.push(item);
      else body.push([item]);
    } else {
      body.push(line);
    }
  }
  return body;
}

const isText = (value: unknown): value is string => typeof value === "string";

const isBody = (value: unknown): value is LegalSection["body"] =>
  Array.isArray(value) &&
  value.every(
    (block) => isText(block) || (Array.isArray(block) && block.every(isText)),
  );

/** Lays stored texts over the defaults. Sections and their anchors always come from the defaults. */
export function mergeLegal(base: LegalText, stored: unknown): LegalText {
  if (typeof stored !== "object" || stored === null) return base;
  const value = stored as Partial<LegalText>;
  const sections = new Map(
    (Array.isArray(value.sections) ? value.sections : []).map((section) => [
      section?.id,
      section,
    ]),
  );
  return {
    title: isText(value.title) && value.title ? value.title : base.title,
    effective: isText(value.effective) ? value.effective : base.effective,
    intro: isText(value.intro) ? value.intro || undefined : base.intro,
    sections: base.sections.map((section) => {
      const next = sections.get(section.id);
      return {
        id: section.id,
        title: isText(next?.title) && next.title ? next.title : section.title,
        body: isBody(next?.body) ? next.body : section.body,
      };
    }),
  };
}
