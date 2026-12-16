import { LOCALES } from "./i18n/locales.ts";

/** Site name. Appended to every page title and used as `og:site_name`. */
export const SITE_NAME = "D7 Quattro";
/** Canonical origin. Resolves canonical URLs, social images, and the sitemap. */
export const SITE_URL = "https://astro.d7quattro.at";
/** Shows the under-construction notice on every page. */
export const UNDER_CONSTRUCTION = true;
/** Routes excluded from search and the sitemap. Surrounding slashes are ignored. */
export const NOINDEX_ROUTES: string[] = [
  "/404",
  "/example-components",
  ...LOCALES.map((locale) => `/${locale}/404`),
];
/** Umami tracker script. Loaded only after the visitor accepts measurement. */
export const ANALYTICS_SRC = "https://analytics.pictusweb.com/script.js";
/** Umami website ID for this site. */
export const ANALYTICS_WEBSITE_ID = "f84b1222-928b-4d4d-8906-7e2ea97fd365";
/** Public Umami dashboard for this site, linked from the admin menu. */
export const ANALYTICS_SHARE_URL =
  "https://analytics.pictusweb.com/share/PvJLy9zyamat4aJg";
