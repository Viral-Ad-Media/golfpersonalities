import type { Metadata } from "next";
import { EditorPage } from "../../_components/EditorPage";

export const metadata: Metadata = { title: "Edit Post" };

export default async function EditPostPage({ params, searchParams }: PageProps<"/admin/posts/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  return <EditorPage type="post" id={Number(id)} message={typeof sp.message === "string" ? sp.message : undefined} />;
}
