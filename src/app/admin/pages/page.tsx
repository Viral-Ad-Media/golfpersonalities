import type { Metadata } from "next";
import { requireEditor } from "@/lib/session";
import { PostsList } from "../_components/PostsList";

export const metadata: Metadata = { title: "Pages" };

export default async function PagesPage({ searchParams }: PageProps<"/admin/pages">) {
  await requireEditor();
  return <PostsList type="page" sp={await searchParams} />;
}
