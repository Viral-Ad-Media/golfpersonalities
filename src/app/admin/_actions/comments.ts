"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { comment } from "@/db/schema";
import { requireEditor } from "@/lib/session";

const MAP: Record<string, string | null> = { approve: "approved", unapprove: "pending", spam: "spam", trash: "trash", restore: "pending", notspam: "pending", delete: null };

async function apply(action: string, ids: number[]) {
  if (!(action in MAP) || !ids.length) return;
  if (action === "delete") await db.delete(comment).where(inArray(comment.id, ids));
  else await db.update(comment).set({ status: MAP[action]! }).where(inArray(comment.id, ids));
  revalidatePath("/", "layout");
}

export async function bulkComments(fd: FormData) {
  await requireEditor();
  const action = String(fd.get("action") ?? "");
  const ids = fd.getAll("ids").map(Number).filter(Number.isInteger);
  const back = String(fd.get("back") ?? "/admin/comments");
  await apply(action, ids);
  redirect(`${back}${back.includes("?") ? "&" : "?"}done=${action}:${ids.length}`);
}

export async function commentRow(action: string, id: number, back: string) {
  await requireEditor();
  await apply(action, [id]);
  redirect(`${back}${back.includes("?") ? "&" : "?"}done=${action}:1`);
}

export async function editComment(id: number, fd: FormData) {
  await requireEditor();
  const content = String(fd.get("content") ?? "").trim().slice(0, 5000);
  if (content) await db.update(comment).set({ content }).where(eq(comment.id, id));
  revalidatePath("/", "layout");
  redirect("/admin/comments?done=saved:1");
}
