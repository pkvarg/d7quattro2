// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
import node from "@astrojs/node";
import { SITE_URL } from "./src/consts.ts";
import { isNoindexRoute } from "./src/utils/seo.ts";
import { DEFAULT_LOCALE, LOCALES, LOCALE_TAGS } from "./src/i18n/locales.ts";

export default defineConfig({
  site: SITE_URL,
  output: "server",
  adapter: node({ mode: "standalone" }),
  security: {
    allowedDomains: [
      { hostname: "d7quattro.at", protocol: "https" },
      { hostname: "*.d7quattro.at", protocol: "https" },
      { hostname: "*.pictusweb.com", protocol: "https" },
    ],
  },
  i18n: {
    locales: [...LOCALES],
    defaultLocale: DEFAULT_LOCALE,
    routing: "manual",
  },
  integrations: [
    sitemap({
      filter: (page) => !isNoindexRoute(new URL(page).pathname),
      customPages: LOCALES.flatMap((locale) =>
        ["", "gdpr/", "impressum/"].map(
          (path) => `${SITE_URL}/${locale}/${path}`,
        ),
      ),
      i18n: { defaultLocale: DEFAULT_LOCALE, locales: LOCALE_TAGS },
    }),
  ],
  fonts: [
    {
      name: "Gilda Display",
      cssVariable: "--font-gilda",
      provider: fontProviders.google(),
      weights: [400],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["Georgia", "serif"],
    },
    {
      name: "Figtree",
      cssVariable: "--font-figtree",
      provider: fontProviders.google(),
      weights: [400, 500, 600],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["system-ui", "sans-serif"],
    },
  ],
  vite: { build: { cssTarget: "safari15.4" } },
});
