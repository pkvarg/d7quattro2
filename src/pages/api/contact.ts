import type { APIRoute } from "astro";
import { getSecret } from "astro:env/server";
import { clientIp, handleContact } from "@/lib/contact.ts";

const DEFAULT_API = "https://hono-api.pictusweb.com/api/d7quattro/contact";

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const result = await handleContact(
    await request.text(),
    clientIp(request.headers, clientAddress),
    getSecret("CONTACT_API_URL") || DEFAULT_API,
    getSecret("D7QUATTRO_API_SECRET"),
  );
  const body =
    result.status === 200
      ? { success: true }
      : { success: false, message: result.message };
  return new Response(JSON.stringify(body), {
    status: result.status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
};
