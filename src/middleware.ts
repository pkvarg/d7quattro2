import type { MiddlewareHandler } from "astro";
import { DEFAULT_LOCALE, isLocale } from "./i18n/locales.ts";
import { getSessionAdmin } from "./lib/auth.ts";
import { loadContent } from "./lib/content.ts";

const preferredLocale = (header: string | null) => {
  const first = header?.split(",")[0]?.trim().slice(0, 2).toLowerCase();
  return isLocale(first) ? first : DEFAULT_LOCALE;
};

/** Sends the root to the visitor's language, guards the admin and loads content. */
export const onRequest: MiddlewareHandler = async (context, next) => {
  const { pathname } = context.url;

  if (pathname === "/") {
    const locale = preferredLocale(
      context.request.headers.get("accept-language"),
    );
    return context.redirect(`/${locale}/`, 302);
  }

  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");

  if (isAdmin) {
    context.locals.admin = await getSessionAdmin(context.cookies);
    const isLogin = pathname.replace(/\/$/, "") === "/admin/login";
    if (!context.locals.admin && !isLogin)
      return context.redirect("/admin/login/", 302);
    if (context.locals.admin && isLogin)
      return context.redirect("/admin/", 302);
  }

  await loadContent();

  const response = await next();
  if (response.headers.get("content-type")?.includes("text/html")) {
    response.headers.set("Cache-Control", isAdmin ? "no-store" : "no-cache");
  }
  return response;
};
