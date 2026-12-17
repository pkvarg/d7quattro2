const HOUR = 60 * 60 * 1000;
const PER_IP = 5;
const MAX_BODY = 20_000;
const FIELDS = [
  "name",
  "email",
  "phone",
  "mailMessage",
  "locale",
  "subject",
] as const;

const holder = globalThis as typeof globalThis & {
  __d7ContactHits?: Map<string, { count: number; resetAt: number }>;
};
const hits = (holder.__d7ContactHits ??= new Map());

export type ContactResult =
  | { status: 200; trapped?: boolean }
  | { status: 400 | 413 | 429 | 500 | 502; message: string };

export const clientIp = (headers: Headers, fallback: string) =>
  headers.get("cf-connecting-ip")?.trim() ||
  headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
  fallback;

export function takeHit(ip: string, now = Date.now()): boolean {
  for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  const entry = hits.get(ip);
  if (!entry) {
    hits.set(ip, { count: 1, resetAt: now + HOUR });
    return true;
  }
  entry.count += 1;
  return entry.count <= PER_IP;
}

export function readContact(
  raw: string,
): { fields: Record<string, string>; trapped: boolean } | undefined {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!data || typeof data !== "object") return undefined;
  const record = data as Record<string, unknown>;
  const fields: Record<string, string> = {};
  for (const key of FIELDS) {
    const value = record[key];
    if (typeof value === "string") fields[key] = value;
  }
  const trap = record.website;
  return { fields, trapped: typeof trap === "string" && trap.trim() !== "" };
}

export async function handleContact(
  raw: string,
  ip: string,
  apiUrl: string,
  secret: string | undefined,
  send: typeof fetch = fetch,
): Promise<ContactResult> {
  if (raw.length > MAX_BODY) return { status: 413, message: "Too large" };
  const parsed = readContact(raw);
  if (!parsed) return { status: 400, message: "Invalid request" };
  if (parsed.trapped) return { status: 200, trapped: true };
  if (!takeHit(ip)) return { status: 429, message: "Too many requests" };
  if (!secret) {
    console.error("[D7_CONTACT] D7QUATTRO_API_SECRET is not configured");
    return { status: 500, message: "Contact form is not configured" };
  }

  const answer = await send(apiUrl, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "x-d7quattro-secret": secret,
    },
    body: JSON.stringify(parsed.fields),
  }).catch((error: unknown) => {
    console.error("[D7_CONTACT] API unreachable", error);
    return undefined;
  });

  if (!answer?.ok) {
    if (answer) console.error(`[D7_CONTACT] API answered ${answer.status}`);
    return {
      status: answer?.status === 400 ? 400 : 502,
      message: "Message was not sent",
    };
  }
  return { status: 200 };
}
