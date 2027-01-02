type Kind = "json" | "profile" | "upload" | "analyze" | "logout" | "auth";

export function guardWrite(req: Request, kind: Kind = "json") {
  const reject = (status: number, error: string) => Response.json({ error }, { status });
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  const referrer = req.headers.get("referer");
  if (site && site !== "same-origin") return reject(403, "Asal permintaan ditolak.");
  if (origin !== null || referrer !== null) {
    try {
      const source = new URL(origin ?? referrer!);
      const host = req.headers.get("host") ?? new URL(req.url).host;
      const protocol = process.env.FORCE_HTTPS === "true" ? "https:" : new URL(req.url).protocol;
      const target = new URL(process.env.APP_ORIGIN || protocol + "//" + host);
      if (source.origin !== target.origin || (origin !== null && origin !== source.origin))
        return reject(403, "Asal permintaan ditolak.");
    } catch {
      return reject(403, "Asal permintaan tidak valid.");
    }
  }
  if (kind === "logout") return;
  const type = req.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const multipart = type === "multipart/form-data";
  if (!(multipart && (kind === "upload" || kind === "analyze")) &&
      !(type === "application/json" && kind !== "upload"))
    return reject(415, "Format permintaan tidak didukung.");
  const size = req.headers.get("content-length");
  const limit = multipart ? 21 * 1024 * 1024 : kind === "profile" ? 192000 : kind === "auth" ? 16384 : 2 * 1024 * 1024;
  if (size === null && req.body && !multipart && (kind === "auth" || kind === "profile"))
    return reject(411, "Ukuran permintaan diperlukan.");
  if (size !== null && (!/^\d+$/.test(size) || Number(size) > limit))
    return reject(413, "Permintaan terlalu besar.");
}