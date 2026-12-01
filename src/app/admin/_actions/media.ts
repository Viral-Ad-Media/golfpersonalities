"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { media } from "@/db/schema";
import { canManageContent, requireStaff } from "@/lib/session";

async function canEdit(id: number) {
  const s = await requireStaff();
  const [m] = await db.select({ uploadedBy: media.uploadedBy }).from(media).where(eq(media.id, id));
  if (!m) return null;
  if (!canManageContent(s.user.role as string) && m.uploadedBy !== s.user.id) return null;
  return s;
}

export async function updateMedia(id: number, _prev: { ok?: boolean; error?: string }, fd: FormData): Promise<{ ok?: boolean; error?: string }> {
  if (!(await canEdit(id))) return { error: "Sorry, you are not allowed to edit this item." };
  await db
    .update(media)
    .set({
      title: String(fd.get("title") ?? "").slice(0, 200) || null,
      alt: String(fd.get("alt") ?? "").slice(0, 300) || null,
      caption: String(fd.get("caption") ?? "").slice(0, 1000) || null,
    })
    .where(eq(media.id, id));
  revalidatePath("/admin/media");
  return { ok: true };
}

export async function setMediaAlt(id: number, alt: string) {
  if (!(await canEdit(id))) return;
  await db.update(media).set({ alt: alt.slice(0, 300) || null }).where(eq(media.id, id));
}

export async function deleteMedia(id: number) {
  if (!(await canEdit(id))) redirect("/admin/media");
  await db.delete(media).where(eq(media.id, id));
  revalidatePath("/admin/media");
  redirect("/admin/media?done=delete:1");
}

export async function bulkMedia(fd: FormData) {
  const s = await requireStaff();
  if (!canManageContent(s.user.role as string)) redirect("/admin/media");
  const ids = fd.getAll("ids").map(Number).filter(Number.isInteger);
  if (fd.get("action") === "delete" && ids.length) {
    await db.delete(media).where(inArray(media.id, ids));
    revalidatePath("/admin/media");
    redirect(`/admin/media?mode=list&done=delete:${ids.length}`);
  }
  redirect("/admin/media?mode=list");
}
