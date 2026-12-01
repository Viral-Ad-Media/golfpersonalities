"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { category, comment, post, postCategory, postTag, tag } from "@/db/schema";
import { relativizeSiteUrls, sanitizePostHtml } from "@/lib/sanitize";
import { refreshScore } from "@/lib/seo/server";
import { requireAdmin } from "@/lib/session";
import { slugify } from "@/lib/slug";
import type { WxrItem } from "@/lib/wxr";

export type ImportResult = { created: number; updated: number; skipped: number; comments: number; errors: string[] };

type Opts = { keepStatus: boolean; overwrite: boolean; importComments: boolean };

/** WXR items arrive in small batches, parsed in the browser, so file size never hits the request limit. */
export async function importWxrBatch(items: WxrItem[], opts: Opts): Promise<ImportResult> {
  const session = await requireAdmin();
  const res: ImportResult = { created: 0, updated: 0, skipped: 0, comments: 0, errors: [] };

  for (const it of items.slice(0, 50)) {
    try {
      const slug = slugify(it.slug || it.title).slice(0, 200);
      if (!slug || !it.title) {
        res.skipped++;
        continue;
      }
      const [existing] = await db.select({ id: post.id }).from(post).where(eq(post.slug, slug));
      if (existing && !opts.overwrite) {
        res.skipped++;
        continue;
      }
      const values = {
        slug,
        type: it.type === "page" ? "page" : "post",
        title: it.title.slice(0, 300),
        content: sanitizePostHtml(relativizeSiteUrls(it.content ?? ""), { forceNofollow: true }),
        excerpt: it.excerpt ? it.excerpt.replace(/<[^>]+>/g, "").slice(0, 1000) : null,
        status: opts.keepStatus ? it.status : "draft",
        publishedAt: it.date ? new Date(it.date) : null,
        featuredImage: it.featuredImage ? relativizeSiteUrls(it.featuredImage) : null,
        seoTitle: it.seoTitle,
        seoDescription: it.seoDescription,
        focusKeyword: it.focusKeyword,
        authorName: it.author,
        authorId: session.user.id,
        updatedAt: new Date(),
      };
      let id: number;
      if (existing) {
        await db.update(post).set(values).where(eq(post.id, existing.id));
        id = existing.id;
        res.updated++;
      } else {
        const [row] = await db.insert(post).values(values).returning({ id: post.id });
        id = row.id;
        res.created++;
      }

      await db.delete(postCategory).where(eq(postCategory.postId, id));
      for (const c of it.categories ?? []) {
        const cs = slugify(c.slug || c.name);
        if (!cs) continue;
        await db.insert(category).values({ slug: cs, name: c.name }).onConflictDoNothing();
        const [row] = await db.select({ id: category.id }).from(category).where(eq(category.slug, cs));
        await db.insert(postCategory).values({ postId: id, categoryId: row.id }).onConflictDoNothing();
      }
      await db.delete(postTag).where(eq(postTag.postId, id));
      for (const t of it.tags ?? []) {
        const ts = slugify(t.slug || t.name);
        if (!ts) continue;
        await db.insert(tag).values({ slug: ts, name: t.name }).onConflictDoNothing();
        const [row] = await db.select({ id: tag.id }).from(tag).where(eq(tag.slug, ts));
        await db.insert(postTag).values({ postId: id, tagId: row.id }).onConflictDoNothing();
      }
      if (opts.importComments && it.comments?.length && !existing) {
        for (const c of it.comments.slice(0, 500)) {
          if (!c.content?.trim()) continue;
          await db.insert(comment).values({
            postId: id,
            authorName: (c.author || "Anonymous").slice(0, 200),
            authorEmail: (c.email || "").slice(0, 200),
            authorUrl: c.url ? c.url.slice(0, 300) : null,
            content: c.content.replace(/<[^>]+>/g, "").slice(0, 10000),
            status: c.approved ? "approved" : "pending",
            createdAt: c.date ? new Date(c.date) : new Date(),
          });
          res.comments++;
        }
      }
      await refreshScore(id);
    } catch (e) {
      res.errors.push(`${it.title}: ${e instanceof Error ? e.message : "failed"}`);
    }
  }
  revalidatePath("/", "layout");
  return res;
}
