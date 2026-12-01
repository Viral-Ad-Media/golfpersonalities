"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { category, tag } from "@/db/schema";
import { requireEditor } from "@/lib/session";
import { slugify } from "@/lib/slug";

type Tax = "category" | "tag";
const table = (t: Tax) => (t === "category" ? category : tag);
const base = (t: Tax) => (t === "category" ? "/admin/categories" : "/admin/tags");

export async function saveTerm(tax: Tax, id: number | null, _prev: { error?: string; ok?: boolean }, fd: FormData) {
  await requireEditor();
  const name = String(fd.get("name") ?? "").trim();
  const slug = slugify(String(fd.get("slug") ?? "") || name);
  const description = String(fd.get("description") ?? "").trim() || null;
  const parentId = Number(fd.get("parentId")) || null;
  if (!name) return { error: "A name is required for this term." };
  if (!slug) return { error: "The slug can only use letters, numbers and dashes." };
  try {
    if (tax === "category") {
      const values = { name, slug, description, parentId: parentId && parentId !== id ? parentId : null };
      if (id) await db.update(category).set(values).where(eq(category.id, id));
      else await db.insert(category).values(values);
    } else {
      const values = { name, slug, description };
      if (id) await db.update(tag).set(values).where(eq(tag.id, id));
      else await db.insert(tag).values(values);
    }
  } catch (e) {
    return { error: /unique|duplicate/i.test(String(e)) ? "A term with the slug provided already exists." : "Could not save the term." };
  }
  revalidatePath("/", "layout");
  if (id) redirect(`${base(tax)}?done=saved:1`);
  return { ok: true };
}

export async function deleteTerms(tax: Tax, fd: FormData) {
  await requireEditor();
  const ids = fd.getAll("ids").map(Number).filter(Number.isInteger);
  const action = String(fd.get("action") ?? "");
  if (action === "delete" && ids.length) {
    await db.delete(table(tax)).where(inArray(table(tax).id, ids));
    revalidatePath("/", "layout");
    redirect(`${base(tax)}?done=delete:${ids.length}`);
  }
  if (action === "merge" && ids.length > 1) {
    // Merge every selected term into the first one.
    const { postCategory, postTag } = await import("@/db/schema");
    const [keep, ...rest] = ids;
    for (const r of rest) {
      if (tax === "category") {
        const links = await db.select().from(postCategory).where(eq(postCategory.categoryId, r));
        for (const l of links) await db.insert(postCategory).values({ postId: l.postId, categoryId: keep }).onConflictDoNothing();
      } else {
        const links = await db.select().from(postTag).where(eq(postTag.tagId, r));
        for (const l of links) await db.insert(postTag).values({ postId: l.postId, tagId: keep }).onConflictDoNothing();
      }
    }
    await db.delete(table(tax)).where(inArray(table(tax).id, rest));
    revalidatePath("/", "layout");
    redirect(`${base(tax)}?done=edit:${ids.length}`);
  }
  redirect(base(tax));
}

export async function deleteTerm(tax: Tax, id: number) {
  await requireEditor();
  await db.delete(table(tax)).where(eq(table(tax).id, id));
  revalidatePath("/", "layout");
  redirect(`${base(tax)}?done=delete:1`);
}
