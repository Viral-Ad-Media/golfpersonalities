import type { Metadata } from "next";
import { EditorPage } from "../../_components/EditorPage";

export const metadata: Metadata = { title: "Add New Post" };

export default function NewPostPage() {
  return <EditorPage type="post" />;
}
