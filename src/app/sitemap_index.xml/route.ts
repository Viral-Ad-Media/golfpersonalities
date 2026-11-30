import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { post } from "@/db/schema";
import { SITE_URL } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { xmlResponse } from "@/lib/sitemap";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getSettings();
  const last = async (type: string) =>
    (await db.select({ u: post.updatedAt }).from(post).where(and(eq(post.status, "published"), eq(post.type, type))).orderBy(desc(post.updatedAt)).limit(1))[0]?.u;
  const maps: [string, Date | undefined][] = [
    ["post-sitemap.xml", await last("post")],
    ["page-sitemap.xml", await last("page")],
  ];
  if (s.sitemapIncludeCategories) maps.push(["category-sitemap.xml", undefined]);
  if (s.sitemapIncludeTags) maps.push(["post_tag-sitemap.xml", undefined]);
  const body = maps.map(([name, d]) => `<sitemap><loc>${SITE_URL}/${name}</loc>${d ? `<lastmod>${d.toISOString()}</lastmod>` : ""}</sitemap>`).join("\n");
  return xmlResponse(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>`);
}
