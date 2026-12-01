import type { Metadata } from "next";
import { EditorPage } from "../../_components/EditorPage";

export const metadata: Metadata = { title: "Edit Page" };

export default async function EditPagePage({ params, searchParams }: PageProps<"/admin/pages/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  return <EditorPage type="page" id={Number(id)} message={typeof sp.message === "string" ? sp.message : undefined} />;
}
