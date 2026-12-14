import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Archive } from "@/components/Archive";
import { getPostsInTag, getPrimaryCategories, getTagBySlug } from "@/lib/posts";
import { siteSocial } from "@/lib/seo/meta";
import { getSettings } from "@/lib/settings";

export async function generateMetadata({ params }: PageProps<"/tag/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [t, s] = await Promise.all([getTagBySlug(slug), getSettings()]);
  if (!t) return {};
  const posts = await getPostsInTag(t.id);
  return {
    ...siteSocial(s, { title: `${t.name} ${s.titleSeparator} ${s.siteTitle}`, description: t.description || `Articles about ${t.name} on ${s.siteTitle}.`, url: `/tag/${t.slug}` }),
    title: { absolute: `${t.name} ${s.titleSeparator} ${s.siteTitle}` },
    description: t.description || `Articles about ${t.name} on ${s.siteTitle}.`,
    alternates: { canonical: `/tag/${t.slug}` },
    robots: s.noindexEmptyTaxonomies && posts.length === 0 ? { index: false, follow: true } : undefined,
  };
}

export default async function TagPage({ params }: PageProps<"/tag/[slug]">) {
  await connection();
  const { slug } = await params;
  const t = await getTagBySlug(slug);
  if (!t) notFound();
  const posts = await getPostsInTag(t.id);
  const cats = await getPrimaryCategories(posts.map((p) => p.id));
  return <Archive kind="Tag" name={t.name} description={t.description} posts={posts} cats={cats} />;
}
