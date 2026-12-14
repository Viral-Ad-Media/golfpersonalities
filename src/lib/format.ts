export function formatDate(d: Date) {
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(d);
}

const WWW_URL = "https://www.golfpersonalities.com";

/**
 * On the production deployment the sitemap, robots.txt and canonical links must use the
 * www address: the bare domain 308-redirects to it, and a *.vercel.app address makes Search
 * Console reject the sitemap. So on production an unset, *.vercel.app or bare-domain value
 * is replaced by WWW_URL. Previews and local dev keep what they are given.
 */
function productionSafe(raw: string, fallback: string) {
  const value = raw.trim().replace(/\/+$/, "");
  const env = process.env.VERCEL_ENV ?? process.env.NEXT_PUBLIC_VERCEL_ENV;
  if (env !== "production") return value || fallback;
  let host = "";
  try {
    host = value ? new URL(value).host : "";
  } catch {
    host = "";
  }
  if (!host || host.endsWith(".vercel.app") || host === new URL(WWW_URL).host.replace(/^www\./, "")) return WWW_URL;
  return value;
}

export const SITE_URL = productionSafe(process.env.NEXT_PUBLIC_SITE_URL ?? "", "http://localhost:3000");
