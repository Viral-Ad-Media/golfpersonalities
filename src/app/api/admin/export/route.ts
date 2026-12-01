import { and, eq, inArray, ne } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { category, comment, post, postCategory, postTag, tag } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { buildWxr } from "@/lib/wxr";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "admin") return new Response("Forbidden", { status: 403 });
  const url = new URL(req.url);
  const content = url.searchParams.get("content");
  const onlyPublished = url.searchParams.get("published") === "1";

  const conds = [ne(post.status, "trash")];
  if (content === "post" || content === "page") conds.push(eq(post.type, content));
  if (onlyPublished) conds.push(eq(post.status, "published"));
  const posts = await db.select().from(post).where(and(...conds));
  const ids = posts.map((p) => p.id);

  const [cats, tags, pc, pt, comments, settings] = await Promise.all([
    db.select().from(category),
    db.select().from(tag),
    ids.length ? db.select().from(postCategory).where(inArray(postCategory.postId, ids)) : [],
    ids.length ? db.select().from(postTag).where(inArray(postTag.postId, ids)) : [],
    ids.length ? db.select().from(comment).where(and(inArray(comment.postId, ids), ne(comment.status, "trash"))) : [],
    getSettings(),
  ]);
  const catById = new Map(cats.map((c) => [c.id, c]));
  const tagById = new Map(tags.map((t) => [t.id, t]));
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || url.origin).replace(/\/$/, "");

  const xml = buildWxr({
    siteTitle: settings.siteTitle,
    siteUrl,
    description: settings.tagline,
    categories: cats.map((c) => ({ slug: c.slug, name: c.name })),
    tags: tags.map((t) => ({ slug: t.slug, name: t.name })),
    posts: posts.map((p) => ({
      ...p,
      categories: pc.filter((r) => r.postId === p.id).map((r) => catById.get(r.categoryId)!).filter(Boolean),
      tags: pt.filter((r) => r.postId === p.id).map((r) => tagById.get(r.tagId)!).filter(Boolean),
      comments: comments.filter((c) => c.postId === p.id),
    })),
  });
  const date = new Date().toISOString().slice(0, 10);
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="golfpersonalities.wordpress.${date}.xml"`,
      "Cache-Control": "no-store",
    },
  });
}
