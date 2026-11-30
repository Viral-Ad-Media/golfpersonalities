import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const s = await getSettings();
  if (s.discourageSearchEngines) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/sign-in", "/api/", "/setup"] },
    sitemap: `${SITE_URL}/sitemap_index.xml`,
  };
}
