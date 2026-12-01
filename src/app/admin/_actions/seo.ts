"use server";

import { eq, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { post, redirect as redirectTable } from "@/db/schema";
import { refreshScore } from "@/lib/seo/server";
import { requireEditor } from "@/lib/session";

export async function rescoreAll() {
  await requireEditor();
  const rows = await db.select({ id: post.id }).from(post).where(ne(post.status, "trash"));
  for (const r of rows) await refreshScore(r.id);
  revalidatePath("/admin", "layout");
  redirect(`/admin/seo?done=rescore:${rows.length}`);
}

function normSource(s: string) {
  let v = s.trim();
  try {
    if (/^https?:\/\//i.test(v)) v = new URL(v).pathname;
  } catch {}
  if (!v.startsWith("/")) v = `/${v}`;
  return v.replace(/\/+$/, "") || "/";
}

export async function saveRedirect(_prev: { error?: string; ok?: boolean }, fd: FormData): Promise<{ error?: string; ok?: boolean }> {
  await requireEditor();
  const id = Number(fd.get("id")) || null;
  const source = normSource(String(fd.get("source") ?? ""));
  const destination = String(fd.get("destination") ?? "").trim();
  const statusCode = [301, 302, 307, 308, 410, 451].includes(Number(fd.get("statusCode"))) ? Number(fd.get("statusCode")) : 301;
  if (source === "/") return { error: "Enter the old URL path to redirect, e.g. /old-post." };
  if (statusCode < 400 && !/^(\/|https?:\/\/)/.test(destination)) return { error: "Destination must start with / or https://." };
  if (statusCode < 400 && normSource(destination) === source) return { error: "Source and destination are the same." };
  try {
    if (id) await db.update(redirectTable).set({ source, destination, statusCode }).where(eq(redirectTable.id, id));
    else await db.insert(redirectTable).values({ source, destination: statusCode >= 400 ? "" : destination, statusCode });
  } catch {
    return { error: "A redirect for that source URL already exists." };
  }
  revalidatePath("/admin/seo/redirections");
  return { ok: true };
}

export async function deleteRedirects(fd: FormData) {
  await requireEditor();
  const ids = fd.getAll("ids").map(Number).filter(Number.isInteger);
  if (ids.length) await db.delete(redirectTable).where(inArray(redirectTable.id, ids));
  revalidatePath("/admin/seo/redirections");
  redirect(`/admin/seo/redirections?done=delete:${ids.length}`);
}
