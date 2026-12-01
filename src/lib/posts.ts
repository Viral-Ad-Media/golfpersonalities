import "server-only";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { category, comment, post, postCategory, postTag, tag } from "@/db/schema";

const published = eq(post.status, "published");
const isPost = eq(post.type, "post");
const listed = and(published, isPost);

function searchCond(q?: string) {
  const term = q?.trim();
  if (!term) return undefined;
  const like = `%${term.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
  return or(ilike(post.title, like), ilike(post.excerpt, like), ilike(post.content, like));
}

export async function getLatestPosts(limit = 12, offset = 0, q?: string) {
  return db
    .select()
    .from(post)
    .where(and(listed, searchCond(q)))
    .orderBy(desc(post.publishedAt))
    .limit(limit)
    .offset(offset);
}

export async function countPublished(q?: string) {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(post).where(and(listed, searchCond(q)));
  return row?.n ?? 0;
}

export async function getPostBySlug(slug: string, includeDrafts = false) {
  const [row] = await db
    .select()
    .from(post)
    .where(includeDrafts ? and(eq(post.slug, slug), sql`${post.status} <> 'trash'`) : and(eq(post.slug, slug), or(published, eq(post.status, "private"))))
    .limit(1);
  return row ?? null;
}

export async function getCategoriesForPost(postId: number) {
  return db
    .select({ id: category.id, slug: category.slug, name: category.name })
    .from(postCategory)
    .innerJoin(category, eq(postCategory.categoryId, category.id))
    .where(eq(postCategory.postId, postId));
}

export async function getTagsForPost(postId: number) {
  return db
    .select({ id: tag.id, slug: tag.slug, name: tag.name })
    .from(postTag)
    .innerJoin(tag, eq(postTag.tagId, tag.id))
    .where(eq(postTag.postId, postId));
}

export async function getCategories() {
  return db
    .select({
      id: category.id,
      slug: category.slug,
      name: category.name,
      description: category.description,
      count: sql<number>`count(${post.id}) filter (where ${post.status} = 'published' and ${post.type} = 'post')::int`,
    })
    .from(category)
    .leftJoin(postCategory, eq(postCategory.categoryId, category.id))
    .leftJoin(post, eq(postCategory.postId, post.id))
    .groupBy(category.id)
    .orderBy(category.name);
}

export async function getTags() {
  return db
    .select({
      id: tag.id,
      slug: tag.slug,
      name: tag.name,
      count: sql<number>`count(${post.id}) filter (where ${post.status} = 'published' and ${post.type} = 'post')::int`,
    })
    .from(tag)
    .leftJoin(postTag, eq(postTag.tagId, tag.id))
    .leftJoin(post, eq(postTag.postId, post.id))
    .groupBy(tag.id)
    .orderBy(tag.name);
}

export async function getCategoryBySlug(slug: string) {
  const [row] = await db.select().from(category).where(eq(category.slug, slug)).limit(1);
  return row ?? null;
}

export async function getTagBySlug(slug: string) {
  const [row] = await db.select().from(tag).where(eq(tag.slug, slug)).limit(1);
  return row ?? null;
}

export async function getPostsInCategory(categoryId: number) {
  return db
    .select({ post })
    .from(post)
    .innerJoin(postCategory, eq(postCategory.postId, post.id))
    .where(and(eq(postCategory.categoryId, categoryId), listed))
    .orderBy(desc(post.publishedAt))
    .then((rows) => rows.map((r) => r.post));
}

export async function getPostsInTag(tagId: number) {
  return db
    .select({ post })
    .from(post)
    .innerJoin(postTag, eq(postTag.postId, post.id))
    .where(and(eq(postTag.tagId, tagId), listed))
    .orderBy(desc(post.publishedAt))
    .then((rows) => rows.map((r) => r.post));
}

/** Posts sharing a category come first, then the newest of the rest. */
export async function getRelatedPosts(postId: number, limit = 3) {
  const cats = await db.select({ id: postCategory.categoryId }).from(postCategory).where(eq(postCategory.postId, postId));
  const ids = cats.map((c) => c.id);
  const sameCat = ids.length
    ? await db
        .selectDistinct({ post })
        .from(post)
        .innerJoin(postCategory, eq(postCategory.postId, post.id))
        .where(and(listed, inArray(postCategory.categoryId, ids), sql`${post.id} <> ${postId}`))
        .orderBy(desc(post.publishedAt))
        .limit(limit)
        .then((r) => r.map((x) => x.post))
    : [];
  if (sameCat.length >= limit) return sameCat;
  const exclude = [postId, ...sameCat.map((p) => p.id)];
  const more = await db
    .select()
    .from(post)
    .where(and(listed, sql`${post.id} not in (${sql.join(exclude.map((i) => sql`${i}`), sql`, `)})`))
    .orderBy(desc(post.publishedAt))
    .limit(limit - sameCat.length);
  return [...sameCat, ...more];
}

export async function getApprovedComments(postId: number) {
  return db
    .select({ id: comment.id, parentId: comment.parentId, authorName: comment.authorName, authorUrl: comment.authorUrl, content: comment.content, createdAt: comment.createdAt })
    .from(comment)
    .where(and(eq(comment.postId, postId), eq(comment.status, "approved")))
    .orderBy(comment.createdAt);
}

/** First category of each post, for card labels. */
export async function getPrimaryCategories(postIds: number[]) {
  if (!postIds.length) return new Map<number, { name: string; slug: string }>();
  const rows = await db
    .select({ postId: postCategory.postId, name: category.name, slug: category.slug })
    .from(postCategory)
    .innerJoin(category, eq(postCategory.categoryId, category.id))
    .where(inArray(postCategory.postId, postIds));
  const map = new Map<number, { name: string; slug: string }>();
  for (const r of rows) if (!map.has(r.postId)) map.set(r.postId, { name: r.name, slug: r.slug });
  return map;
}

/** Newest post with an image in each category, for topic tiles. */
export async function getCategoryCovers() {
  const rows = await db
    .select({ categoryId: postCategory.categoryId, image: post.featuredImage, publishedAt: post.publishedAt })
    .from(postCategory)
    .innerJoin(post, eq(postCategory.postId, post.id))
    .where(and(listed, sql`${post.featuredImage} is not null`))
    .orderBy(desc(post.publishedAt));
  const map = new Map<number, string>();
  for (const r of rows) if (!map.has(r.categoryId) && r.image) map.set(r.categoryId, r.image);
  return map;
}
