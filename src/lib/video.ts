const ID = /^[A-Za-z0-9_-]{11}$/;

/** Returns the YouTube video ID from a link, or `undefined` when the link is not a YouTube video. */
export function youtubeId(link: string): string | undefined {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return undefined;
  }
  const host = url.hostname.replace(/^(www|m)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  const id =
    host === "youtu.be"
      ? parts[0]
      : host === "youtube.com" || host === "youtube-nocookie.com"
        ? parts[0] === "watch"
          ? url.searchParams.get("v")
          : ["embed", "shorts", "live"].includes(parts[0] ?? "")
            ? parts[1]
            : undefined
        : undefined;
  return id && ID.test(id) ? id : undefined;
}
