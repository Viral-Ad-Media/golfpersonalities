"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { post, postCategory, postTag, redirect as redirectTable, revision, tag } from "@/db/schema";
import { sanitizePostHtml } from "@/lib/sanitize";
import { refreshScore } from "@/lib/seo/server";
import { canManageContent, canPublish, requireStaff } from "@/lib/session";
import { slugify } from "@/lib/slug";

const optionalText = (max: number) => z.string().trim().max(max).optional();

const PostInput = z.object({
  title: z.string().trim().min(1, "Please enter a title.").max(300),
  slug: z.string().trim().toLowerCase().max(200).optional(),
  excerpt: optionalText(1000),
  content: z.string().max(1_000_000),
  featuredImage: z
    .string()
    .trim()
    .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//.test(v), "Featured image must be a /path or https:// URL.")
    .optional(),
  featuredImageAlt: optionalText(300),
  status: z.enum(["draft", "pending", "published", "private"]),
  publishedAt: z.string().optional(),
  seoTitle: optionalText(200),
  seoDescription: optionalText(400),
  focusKeyword: optionalText(300),
  canonicalUrl: optionalText(500),
  robots: optionalText(100),
  ogTitle: optionalText(200),
  ogDescription: optionalText(400),
  ogImage: optionalText(500),
  schemaType: optionalText(40),
  showToc: z.boolean(),
  commentStatus: z.enum(["open", "closed"]),
  categoryIds: z.array(z.coerce.number().int()).default([]),
  tags: z.string().optional(),
});

export type SaveState = { error?: string; ok?: boolean; message?: string; at?: number; status?: string };

function str(fd: FormData, k: string) {
  const v = fd.get(k);
  return v == null ? undefined : String(v);
}

async function syncTags(postId: number, raw: string | undefined) {
  const names = [...new Set((raw ?? "").split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 30);
  await db.delete(postTag).where(eq(postTag.postId, postId));
  for (const name of names) {
    const slug = slugify(name);
    if (!slug) continue;
    await db.insert(tag).values({ name, slug }).onConflictDoNothing();
    const [t] = await db.select({ id: tag.id }).from(tag).where(eq(tag.slug, slug));
    await db.insert(postTag).values({ postId, tagId: t.id }).onConflictDoNothing();
  }
}

export async function savePost(type: "post" | "page", id: number | null, _prev: SaveState, fd: FormData): Promise<SaveState> {
  const session = await requireStaff();
  const role = session.user.role as string;
  if (type === "page" && !canManageContent(role)) return { error: "You are not allowed to edit pages." };

  const parsed = PostInput.safeParse({
    title: str(fd, "title"),
    slug: str(fd, "slug"),
    excerpt: str(fd, "excerpt"),
    content: str(fd, "content") ?? "",
    featuredImage: str(fd, "featuredImage"),
    featuredImageAlt: str(fd, "featuredImageAlt"),
    status: str(fd, "status") ?? "draft",
    publishedAt: str(fd, "publishedAt"),
    seoTitle: str(fd, "seoTitle"),
    seoDescription: str(fd, "seoDescription"),
    focusKeyword: str(fd, "focusKeyword"),
    canonicalUrl: str(fd, "canonicalUrl"),
    robots: str(fd, "robots"),
    ogTitle: str(fd, "ogTitle"),
    ogDescription: str(fd, "ogDescription"),
    ogImage: str(fd, "ogImage"),
    schemaType: str(fd, "schemaType"),
    showToc: fd.get("showToc") === "on",
    commentStatus: fd.get("commentStatus") === "open" ? "open" : "closed",
    categoryIds: fd.getAll("categoryIds"),
    tags: str(fd, "tags"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const d = parsed.data;

  // Contributors can write but not publish; their posts go to review.
  let status = d.status;
  const intent = fd.get("intent");
  if (intent === "publish" && (status === "draft" || status === "pending")) status = "published";
  if (intent === "draft" && status !== "pending") status = "draft";
  if (!canPublish(role) && (status === "published" || status === "private")) status = "pending";

  const slug = slugify(d.slug || d.title);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return { error: "The permalink can only use lowercase letters, numbers and dashes." };

  const [before] = id ? await db.select().from(post).where(eq(post.id, id)) : [];
  if (id && !before) return { error: "This item no longer exists." };
  if (before && !canManageContent(role) && before.authorId !== session.user.id) return { error: "You can only edit your own posts." };

  const publishedAt = d.publishedAt ? new Date(d.publishedAt) : status === "published" ? new Date() : null;
  const values = {
    type,
    title: d.title,
    slug,
    excerpt: d.excerpt || null,
    content: sanitizePostHtml(d.content),
    featuredImage: d.featuredImage || null,
    featuredImageAlt: d.featuredImageAlt || null,
    status,
    publishedAt,
    seoTitle: d.seoTitle || null,
    seoDescription: d.seoDescription || null,
    focusKeyword: d.focusKeyword || null,
    canonicalUrl: d.canonicalUrl || null,
    robots: d.robots || null,
    ogTitle: d.ogTitle || null,
    ogDescription: d.ogDescription || null,
    ogImage: d.ogImage || null,
    schemaType: d.schemaType || null,
    showToc: d.showToc,
    commentStatus: d.commentStatus,
    updatedAt: new Date(),
  };

  let postId = id;
  try {
    if (id) {
      await db.update(post).set(values).where(eq(post.id, id));
      // Keep a revision whenever the title, content or excerpt changes.
      if (before.title !== values.title || before.content !== values.content || (before.excerpt ?? null) !== values.excerpt) {
        await db.insert(revision).values({
          postId: id,
          title: values.title,
          content: values.content,
          excerpt: values.excerpt,
          authorId: session.user.id,
          authorName: session.user.name,
        });
      }
      // Like Rank Math: when a published permalink changes, redirect the old URL.
      if (before.slug !== slug && before.status === "published") {
        await db
          .insert(redirectTable)
          .values({ source: `/${before.slug}`, destination: `/${slug}`, statusCode: 301 })
          .onConflictDoUpdate({ target: redirectTable.source, set: { destination: `/${slug}` } });
        await db.delete(redirectTable).where(eq(redirectTable.source, `/${slug}`));
      }
      await db.delete(revision).where(and(eq(revision.postId, id), eq(revision.autosave, true)));
    } else {
      const [row] = await db
        .insert(post)
        .values({ ...values, authorId: session.user.id, authorName: session.user.name })
        .returning({ id: post.id });
      postId = row.id;
      await db.insert(revision).values({
        postId: row.id,
        title: values.title,
        content: values.content,
        excerpt: values.excerpt,
        authorId: session.user.id,
        authorName: session.user.name,
      });
    }
    if (type === "post") {
      await db.delete(postCategory).where(eq(postCategory.postId, postId!));
      if (d.categoryIds.length) await db.insert(postCategory).values(d.categoryIds.map((categoryId) => ({ postId: postId!, categoryId })));
      await syncTags(postId!, d.tags);
    }
    await refreshScore(postId!);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { error: /unique|duplicate/i.test(msg) ? "Another post or page already uses that permalink." : "Could not save. Please try again." };
  }

  revalidatePath("/", "layout");
  const base = type === "page" ? "/admin/pages" : "/admin/posts";
  if (!id) redirect(`${base}/${postId}?message=${status === "published" ? "published" : "saved"}`);
  return {
    ok: true,
    at: Date.now(),
    status,
    message: status === "published" ? `${type === "page" ? "Page" : "Post"} updated.` : status === "pending" ? "Submitted for review." : "Draft saved.",
  };
}

type Bulk = "trash" | "restore" | "delete" | "publish" | "draft" | "rescore";

export async function bulkPosts(type: "post" | "page", fd: FormData) {
  const session = await requireStaff();
  const role = session.user.role as string;
  if (fd.get("action") === "edit") return bulkEdit(fd);
  const action = String(fd.get("action") || fd.get("action2") || "") as Bulk | "";
  const ids = fd.getAll("ids").map(Number).filter(Number.isInteger);
  const back = String(fd.get("back") || (type === "page" ? "/admin/pages" : "/admin/posts"));
  if (!action || !ids.length) redirect(back);
  await applyBulk(action, ids, role, session.user.id);
  revalidatePath("/", "layout");
  redirect(withParam(back, "done", `${action}:${ids.length}`));
}

/** Single-row actions from the list table (Trash, Restore, Delete Permanently). */
export async function rowAction(action: Bulk, id: number, back: string) {
  const session = await requireStaff();
  await applyBulk(action, [id], session.user.role as string, session.user.id);
  revalidatePath("/", "layout");
  redirect(withParam(back, "done", `${action}:1`));
}

function withParam(url: string, k: string, v: string) {
  const u = new URL(url, "http://x");
  u.searchParams.set(k, v);
  return u.pathname + u.search;
}

async function applyBulk(action: Bulk, ids: number[], role: string, userId: string) {
  let scope = inArray(post.id, ids);
  if (!canManageContent(role)) scope = and(scope, eq(post.authorId, userId))!;
  const rows = await db.select({ id: post.id, status: post.status, trashedFrom: post.trashedFrom }).from(post).where(scope);
  for (const r of rows) {
    if (action === "trash" && r.status !== "trash") {
      await db.update(post).set({ status: "trash", trashedFrom: r.status, updatedAt: new Date() }).where(eq(post.id, r.id));
    } else if (action === "restore" && r.status === "trash") {
      await db.update(post).set({ status: r.trashedFrom || "draft", trashedFrom: null }).where(eq(post.id, r.id));
    } else if (action === "delete" && r.status === "trash") {
      await db.delete(post).where(eq(post.id, r.id));
    } else if (action === "publish" && canPublish(role) && r.status !== "trash") {
      const [cur] = await db.select({ publishedAt: post.publishedAt }).from(post).where(eq(post.id, r.id));
      await db.update(post).set({ status: "published", publishedAt: cur?.publishedAt ?? new Date(), updatedAt: new Date() }).where(eq(post.id, r.id));
    } else if (action === "draft" && r.status !== "trash") {
      await db.update(post).set({ status: "draft", updatedAt: new Date() }).where(eq(post.id, r.id));
    } else if (action === "rescore") {
      await refreshScore(r.id);
    }
  }
}

/** Quick Draft widget on the dashboard. */
export async function quickDraft(_prev: SaveState, fd: FormData): Promise<SaveState> {
  const session = await requireStaff();
  const title = String(fd.get("title") ?? "").trim();
  const content = String(fd.get("content") ?? "").trim();
  if (!title) return { error: "Add a title for your draft." };
  const base = slugify(title) || "draft";
  const slug = `${base}-${Date.now().toString(36)}`;
  const html = content
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!)}</p>`)
    .join("");
  await db.insert(post).values({ title, slug, content: html, status: "draft", authorId: session.user.id, authorName: session.user.name });
  revalidatePath("/admin");
  return { ok: true, message: "Draft saved.", at: Date.now() };
}

/** Autosave: stores the editor's current state without touching the live post. */
export async function autosave(id: number, data: { title: string; content: string; excerpt?: string }) {
  const session = await requireStaff();
  const [p] = await db.select({ id: post.id, authorId: post.authorId }).from(post).where(eq(post.id, id));
  if (!p) return { ok: false };
  if (!canManageContent(session.user.role as string) && p.authorId !== session.user.id) return { ok: false };
  const content = sanitizePostHtml(String(data.content).slice(0, 1_000_000));
  await db.delete(revision).where(and(eq(revision.postId, id), eq(revision.autosave, true), eq(revision.authorId, session.user.id)));
  await db.insert(revision).values({
    postId: id,
    title: String(data.title).slice(0, 300) || "(no title)",
    content,
    excerpt: data.excerpt ? String(data.excerpt).slice(0, 1000) : null,
    authorId: session.user.id,
    authorName: session.user.name,
    autosave: true,
  });
  return { ok: true, at: Date.now() };
}

/** Restores a revision into the post (the current version is kept as a revision first). */
export async function restoreRevision(revisionId: number) {
  const session = await requireStaff();
  const [r] = await db.select().from(revision).where(eq(revision.id, revisionId));
  if (!r) redirect("/admin/posts");
  const [p] = await db.select().from(post).where(eq(post.id, r.postId));
  if (!p) redirect("/admin/posts");
  if (!canManageContent(session.user.role as string) && p.authorId !== session.user.id) redirect("/admin?error=cap");
  await db.insert(revision).values({ postId: p.id, title: p.title, content: p.content, excerpt: p.excerpt, authorId: session.user.id, authorName: session.user.name });
  await db.update(post).set({ title: r.title, content: r.content, excerpt: r.excerpt, updatedAt: new Date() }).where(eq(post.id, p.id));
  await refreshScore(p.id);
  revalidatePath("/", "layout");
  redirect(`/admin/${p.type === "page" ? "pages" : "posts"}/${p.id}?message=restored`);
}

/** Bulk edit from the list table: add/remove categories and tags, change status. */
export async function bulkEdit(fd: FormData) {
  const session = await requireStaff();
  const role = session.user.role as string;
  const ids = fd.getAll("ids").map(Number).filter(Number.isInteger);
  const back = String(fd.get("back") || "/admin/posts");
  if (!ids.length) redirect(back);
  let scope = inArray(post.id, ids);
  if (!canManageContent(role)) scope = and(scope, eq(post.authorId, session.user.id))!;
  const rows = await db.select({ id: post.id }).from(post).where(scope);
  const addCats = fd.getAll("addCategory").map(Number).filter(Number.isInteger);
  const removeCats = fd.getAll("removeCategory").map(Number).filter(Number.isInteger);
  const addTags = String(fd.get("addTags") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const removeTags = String(fd.get("removeTags") ?? "").split(",").map((s) => slugify(s)).filter(Boolean);
  const status = String(fd.get("bulkStatus") ?? "");
  const comments = String(fd.get("bulkComments") ?? "");
  for (const { id } of rows) {
    for (const c of addCats) await db.insert(postCategory).values({ postId: id, categoryId: c }).onConflictDoNothing();
    if (removeCats.length) await db.delete(postCategory).where(and(eq(postCategory.postId, id), inArray(postCategory.categoryId, removeCats)));
    for (const name of addTags) {
      const slug = slugify(name);
      if (!slug) continue;
      await db.insert(tag).values({ name, slug }).onConflictDoNothing();
      const [t] = await db.select({ id: tag.id }).from(tag).where(eq(tag.slug, slug));
      await db.insert(postTag).values({ postId: id, tagId: t.id }).onConflictDoNothing();
    }
    if (removeTags.length) {
      const ts = await db.select({ id: tag.id }).from(tag).where(inArray(tag.slug, removeTags));
      if (ts.length) await db.delete(postTag).where(and(eq(postTag.postId, id), inArray(postTag.tagId, ts.map((t) => t.id))));
    }
    if (["draft", "pending", "published", "private"].includes(status) && (canPublish(role) || status === "draft" || status === "pending")) {
      await db.update(post).set({ status, updatedAt: new Date() }).where(eq(post.id, id));
    }
    if (comments === "open" || comments === "closed") await db.update(post).set({ commentStatus: comments }).where(eq(post.id, id));
  }
  revalidatePath("/", "layout");
  redirect(withParam(back, "done", `edit:${rows.length}`));
}
