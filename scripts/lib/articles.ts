import { readFileSync, readdirSync } from "node:fs";

export const articlesDir = new URL("../../content/articles/", import.meta.url);

export type Article = {
  slug: string;
  title: string;
  category: string;
  excerpt: string | null;
  focusKeyword: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  featuredImage: string | null;
  featuredImageAlt: string | null;
  tags: string[];
  body: string;
  firstImg: string | null;
};

/**
 * Article files start with a header comment:
 *
 *   <!--
 *   title: Best Golf Gifts for Golfers
 *   category: golf-equipment
 *   excerpt: Shopping for a golfer? ...
 *   focus_keyword: best golf gifts, gifts for golfers
 *   seo_title: 25 Best Golf Gifts for Golfers in 2026 (Tested Picks)
 *   seo_description: ...
 *   featured_image: /wp-content/uploads/...
 *   featured_image_alt: ...
 *   tags: Gifts, Accessories
 *   -->
 */
export function parseArticleSource(slug: string, raw: string): Article {
  const m = raw.match(/^\s*<!--([\s\S]*?)-->/);
  if (!m) throw new Error(`${slug}: missing header comment`);
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  if (!meta.title || !meta.category) throw new Error(`${slug}: header needs title and category`);
  const body = raw.slice(m[0].length).trim();
  return {
    slug,
    title: meta.title,
    category: meta.category,
    excerpt: meta.excerpt || null,
    focusKeyword: meta.focus_keyword || null,
    seoTitle: meta.seo_title || null,
    seoDescription: meta.seo_description || null,
    featuredImage: meta.featured_image || null,
    featuredImageAlt: meta.featured_image_alt || null,
    tags: (meta.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean),
    body,
    firstImg: body.match(/<img[^>]+src="([^"]+)"/)?.[1] ?? null,
  };
}

export function readArticles(): Article[] {
  return readdirSync(articlesDir)
    .filter((f) => f.endsWith(".html"))
    .sort()
    .map((f) => parseArticleSource(f.replace(/\.html$/, ""), readFileSync(new URL(f, articlesDir), "utf8")));
}
