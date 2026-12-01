import { and, desc, eq, gt } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { category, media, post, postCategory, postTag, revision, tag } from "@/db/schema";
import { SITE_URL } from "@/lib/format";
import { usedKeywords } from "@/lib/seo/server";
import { canManageContent, canPublish, requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { PostEditor } from "./PostEditor";

export async function EditorPage({ type, id, message }: { type: "post" | "page"; id?: number; message?: string }) {
  const session = await requireStaff();
  const role = session.user.role as string;
  if (type === "page" && !canManageContent(role)) redirect("/admin?error=cap");

  let row = undefined;
  if (id !== undefined) {
    if (!Number.isInteger(id)) notFound();
    [row] = await db.select().from(post).where(eq(post.id, id));
    if (!row || row.type !== type) notFound();
    if (!canManageContent(role) && row.authorId !== session.user.id) redirect("/admin?error=cap");
    if (row.status === "trash") redirect(`/admin/${type === "page" ? "pages" : "posts"}?post_status=trash`);
  }

  const [cats, links, tagRows, allTags, lib, used, revs, settings] = await Promise.all([
    db.select({ id: category.id, name: category.name }).from(category).orderBy(category.name),
    row ? db.select().from(postCategory).where(eq(postCategory.postId, row.id)) : Promise.resolve([]),
    row ? db.select({ name: tag.name }).from(postTag).innerJoin(tag, eq(tag.id, postTag.tagId)).where(eq(postTag.postId, row.id)) : Promise.resolve([]),
    db.select({ name: tag.name }).from(tag).orderBy(tag.name),
    db
      .select({ id: media.id, url: media.url, filename: media.filename, alt: media.alt, title: media.title, mimeType: media.mimeType })
      .from(media)
      .orderBy(desc(media.createdAt), desc(media.id)),
    usedKeywords(row?.id),
    row
      ? db
          .select({ id: revision.id, createdAt: revision.createdAt, authorName: revision.authorName, autosave: revision.autosave })
          .from(revision)
          .where(eq(revision.postId, row.id))
          .orderBy(desc(revision.createdAt))
          .limit(30)
      : Promise.resolve([]),
    getSettings(),
  ]);

  const [newer] = row
    ? await db
        .select({ id: revision.id, createdAt: revision.createdAt })
        .from(revision)
        .where(and(eq(revision.postId, row.id), eq(revision.autosave, true), gt(revision.createdAt, row.updatedAt)))
        .limit(1)
    : [];

  return (
    <PostEditor
      key={row ? `${row.id}-${row.updatedAt.getTime()}` : "new"}
      type={type}
      post={row}
      categories={cats}
      selectedCategories={links.map((l) => l.categoryId)}
      tags={tagRows.map((t) => t.name)}
      allTags={allTags.map((t) => t.name)}
      library={lib}
      usedKeywords={used}
      revisions={revs.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))}
      newerAutosave={newer ? { id: newer.id, createdAt: newer.createdAt.toISOString() } : null}
      canPublish={canPublish(role)}
      siteUrl={SITE_URL}
      siteTitle={settings.siteTitle}
      separator={settings.titleSeparator}
      message={message}
    />
  );
}
