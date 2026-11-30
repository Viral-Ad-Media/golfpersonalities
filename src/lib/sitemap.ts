import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { post } from "@/db/schema";
import { SITE_URL } from "@/lib/format";
import { getCategories, getTags } from "@/lib/posts";
import { getSettings } from "@/lib/settings";

const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const abs = (u: string) => (u.startsWith("http") ? u : `${SITE_URL}${u}`);

type Url = { loc: string; lastmod?: Date | null; images?: { loc: string; title?: string }[] };

export function xmlResponse(body: string) {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=600, stale-while-revalidate=3600", "X-Robots-Tag": "noindex, follow" },
  });
}

export function urlset(urls: Url[]) {
  const rows = urls.map((u) => {
    const imgs = (u.images ?? [])
      .map((i) => `<image:image><image:loc>${x(abs(i.loc))}</image:loc>${i.title ? `<image:title>${x(i.title)}</image:title>` : ""}</image:image>`)
      .join("");
    return `<url><loc>${x(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod.toISOString()}</lastmod>` : ""}${imgs}</url>`;
  });
  return `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${rows.join("\n")}\n</urlset>`;
}

function indexable(p: { robots: string | null; canonicalUrl: string | null; slug: string }) {
  if (p.robots?.includes("noindex")) return false;
  if (p.canonicalUrl && p.canonicalUrl !== `/${p.slug}` && p.canonicalUrl !== `${SITE_URL}/${p.slug}`) return false;
  return true;
}

export async function contentUrls(type: "post" | "page") {
  const s = await getSettings();
  const rows = await db
    .select({ slug: post.slug, updatedAt: post.updatedAt, robots: post.robots, canonicalUrl: post.canonicalUrl, featuredImage: post.featuredImage, featuredImageAlt: post.featuredImageAlt, title: post.title, content: post.content })
    .from(post)
    .where(and(eq(post.status, "published"), eq(post.type, type)))
    .orderBy(desc(post.updatedAt));
  const urls: Url[] = rows.filter(indexable).map((p) => {
    const images: Url["images"] = [];
    if (s.sitemapIncludeImages) {
      if (p.featuredImage) images.push({ loc: p.featuredImage, title: p.featuredImageAlt || p.title });
      for (const m of p.content.matchAll(/<img[^>]+src="([^"]+)"[^>]*>/g)) {
        const alt = m[0].match(/alt="([^"]*)"/)?.[1];
        if (!images.some((i) => i.loc === m[1])) images.push({ loc: m[1], title: alt || undefined });
      }
    }
    return { loc: `${SITE_URL}/${p.slug}`, lastmod: p.updatedAt, images };
  });
  if (type === "post") urls.unshift({ loc: `${SITE_URL}/blog`, lastmod: rows[0]?.updatedAt });
  if (type === "page") urls.unshift({ loc: `${SITE_URL}/`, lastmod: new Date() });
  return urls;
}

export async function taxonomyUrls(kind: "category" | "tag") {
  const s = await getSettings();
  const terms = kind === "category" ? await getCategories() : await getTags();
  return terms.filter((t) => !s.noindexEmptyTaxonomies || t.count > 0).map((t) => ({ loc: `${SITE_URL}/${kind}/${t.slug}` }));
}
