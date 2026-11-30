import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { category } from "@/db/schema";
import { requireEditor } from "@/lib/session";
import { saveTerm } from "../../_actions/terms";
import { TermForm } from "../../_components/TermForm";

export const metadata: Metadata = { title: "Edit Category" };

export default async function EditCategory({ params }: PageProps<"/admin/categories/[id]">) {
  await requireEditor();
  const id = Number((await params).id);
  const [c] = Number.isInteger(id) ? await db.select().from(category).where(eq(category.id, id)) : [];
  if (!c) notFound();
  const parents = await db.select({ id: category.id, name: category.name }).from(category).orderBy(category.name);
  return (
    <>
      <h1 className="wpa-title">Edit Category</h1>
      <hr className="wpa-end" />
      <div style={{ maxWidth: 640 }}>
        <TermForm action={saveTerm.bind(null, "category", id)} parents={parents} one="Category" initial={c} />
      </div>
    </>
  );
}
