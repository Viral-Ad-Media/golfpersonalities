import type { Metadata } from "next";
import { PostsList } from "../_components/PostsList";

export const metadata: Metadata = { title: "Posts" };

export default async function PostsPage({ searchParams }: PageProps<"/admin/posts">) {
  return <PostsList type="post" sp={await searchParams} />;
}
