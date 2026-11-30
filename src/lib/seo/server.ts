import "server-only";
import { and, eq, ne, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { post } from "@/db/schema";
import { SITE_URL } from "@/lib/format";
import { analyzeSeo, parseKeywords, type SeoInput } from "./analyzer";

export const SITE_HOST = new URL(SITE_URL).host;

/** Primary focus keywords used by every other post (lowercase). */
export async function usedKeywords(excludeId?: number | null) {
  const rows = await db
    .select({ id: post.id, kw: post.focusKeyword })
    .from(post)
    .where(and(isNotNull(post.focusKeyword), ne(post.status, "trash"), excludeId ? ne(post.id, excludeId) : undefined));
  return rows.map((r) => parseKeywords(r.kw)[0]?.toLowerCase()).filter(Boolean) as string[];
}

export async function scorePost(input: Omit<SeoInput, "usedKeywords" | "siteHost">, id?: number | null) {
  return analyzeSeo({ ...input, usedKeywords: await usedKeywords(id), siteHost: "golfpersonalities.com" });
}

/** Re-scores one post and stores the result. */
export async function refreshScore(id: number) {
  const [p] = await db.select().from(post).where(eq(post.id, id));
  if (!p) return null;
  const r = await scorePost(
    {
      title: p.title,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      excerpt: p.excerpt,
      slug: p.slug,
      content: p.content,
      focusKeyword: p.focusKeyword,
      featuredImage: p.featuredImage,
      featuredImageAlt: p.featuredImageAlt,
      hasToc: p.showToc,
    },
    p.id,
  );
  const score = r.keyword ? r.score : null;
  await db.update(post).set({ seoScore: score }).where(eq(post.id, id));
  return r;
}
