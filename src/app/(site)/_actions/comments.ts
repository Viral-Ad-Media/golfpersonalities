"use server";

import { and, eq, gt } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/db";
import { comment, post } from "@/db/schema";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export type CommentState = { error?: string; ok?: "approved" | "pending"; at?: number };

const Input = z.object({
  postId: z.coerce.number().int().positive(),
  parentId: z.coerce.number().int().positive().optional(),
  name: z.string().trim().max(100),
  email: z.string().trim().max(200),
  url: z.string().trim().max(300).optional(),
  content: z.string().trim().min(2, "Please type a comment.").max(5000, "That comment is too long."),
});

export async function submitComment(_prev: CommentState, fd: FormData): Promise<CommentState> {
  // Bots fill every field; people never see this one.
  if (String(fd.get("hp_website") ?? "") !== "") return { ok: "pending", at: Date.now() };

  const settings = await getSettings();
  if (!settings.commentsEnabled) return { error: "Comments are closed." };
  const parsed = Input.safeParse({
    postId: fd.get("postId"),
    parentId: fd.get("parentId") || undefined,
    name: fd.get("name") ?? "",
    email: fd.get("email") ?? "",
    url: fd.get("url") || undefined,
    content: fd.get("content") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;
  const session = await getSession();
  const name = session?.user.name || v.name;
  const email = session?.user.email || v.email;
  if (settings.commentRequireNameEmail && (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return { error: "Please enter your name and a valid email address." };
  if (v.url && !/^https?:\/\//.test(v.url)) return { error: "Website must start with http:// or https://." };

  const [target] = await db.select({ id: post.id, slug: post.slug, status: post.status, commentStatus: post.commentStatus }).from(post).where(eq(post.id, v.postId));
  if (!target || target.status !== "published" || target.commentStatus !== "open") return { error: "Comments are closed on this article." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || null;
  if (ip) {
    const recent = await db
      .select({ id: comment.id })
      .from(comment)
      .where(and(eq(comment.ip, ip), gt(comment.createdAt, new Date(Date.now() - 20_000))))
      .limit(1);
    if (recent.length) return { error: "You are posting comments too quickly. Slow down." };
  }

  const isStaff = !!session && ["admin", "editor"].includes(session.user.role as string);
  const status = isStaff || !settings.commentModeration ? "approved" : "pending";
  await db.insert(comment).values({
    postId: target.id,
    parentId: v.parentId ?? null,
    authorName: (name || "Anonymous").slice(0, 100),
    authorEmail: email.slice(0, 200),
    authorUrl: v.url ?? null,
    content: v.content,
    status,
    ip,
    userAgent: (h.get("user-agent") ?? "").slice(0, 300),
  });
  if (status === "approved") revalidatePath(`/${target.slug}`);
  revalidatePath("/admin", "layout");
  return { ok: status, at: Date.now() };
}
