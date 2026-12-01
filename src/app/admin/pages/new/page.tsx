import type { Metadata } from "next";
import { EditorPage } from "../../_components/EditorPage";

export const metadata: Metadata = { title: "Add New Page" };

export default function NewPagePage() {
  return <EditorPage type="page" />;
}
