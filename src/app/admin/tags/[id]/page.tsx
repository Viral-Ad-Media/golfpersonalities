import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { tag } from "@/db/schema";
import { requireEditor } from "@/lib/session";
import { saveTerm } from "../../_actions/terms";
import { TermForm } from "../../_components/TermForm";

export const metadata: Metadata = { title: "Edit Tag" };

export default async function EditTag({ params }: PageProps<"/admin/tags/[id]">) {
  await requireEditor();
  const id = Number((await params).id);
  const [t] = Number.isInteger(id) ? await db.select().from(tag).where(eq(tag.id, id)) : [];
  if (!t) notFound();
  return (
    <>
      <h1 className="wpa-title">Edit Tag</h1>
      <hr className="wpa-end" />
      <div style={{ maxWidth: 640 }}>
        <TermForm action={saveTerm.bind(null, "tag", id)} one="Tag" initial={t} />
      </div>
    </>
  );
}
