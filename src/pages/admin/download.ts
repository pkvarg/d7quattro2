import type { APIRoute } from "astro";
import { contentDisposition, loadDownload } from "@/lib/download.ts";

export const GET: APIRoute = async ({ url, locals }) => {
  if (!locals.admin) return new Response("Unauthorized", { status: 401 });
  const kind = url.searchParams.get("kind") ?? "";
  const id = url.searchParams.get("id") ?? "";
  try {
    const file = await loadDownload(kind, id);
    if (!file) return new Response("Not found", { status: 404 });
    return new Response(file.body, {
      headers: {
        "Content-Type": file.type,
        "Content-Disposition": contentDisposition(file.name),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[d7quattro:download] failed", error);
    return new Response("Download failed", { status: 502 });
  }
};
