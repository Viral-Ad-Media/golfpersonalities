import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Archive } from "@/components/Archive";
import { getCategoryBySlug, getPostsInCategory, getPrimaryCategories } from "@/lib/posts";
import { siteSocial } from "@/lib/seo/meta";
import { getSettings } from "@/lib/settings";

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [cat, s] = await Promise.all([getCategoryBySlug(slug), getSettings()]);
  if (!cat) return {};
  const posts = await getPostsInCategory(cat.id);
  return {
    ...siteSocial(s, { title: `${cat.name} Articles ${s.titleSeparator} ${s.siteTitle}`, description: cat.description || `Every ${cat.name} article on ${s.siteTitle}: player profiles, stories and guides.`, url: `/category/${cat.slug}` }),
    title: { absolute: `${cat.name} Articles ${s.titleSeparator} ${s.siteTitle}` },
    description: cat.description || `Every ${cat.name} article on ${s.siteTitle}: player profiles, stories and guides.`,
    alternates: { canonical: `/category/${cat.slug}` },
    robots: s.noindexEmptyTaxonomies && posts.length === 0 ? { index: false, follow: true } : undefined,
  };
}

export default async function CategoryPage({ params }: PageProps<"/category/[slug]">) {
  await connection();
  const { slug } = await params;
  const cat = await getCategoryBySlug(slug);
  if (!cat) notFound();
  const posts = await getPostsInCategory(cat.id);
  const cats = await getPrimaryCategories(posts.map((p) => p.id));
  return <Archive kind="Category" name={cat.name} description={cat.description} posts={posts} cats={cats} />;
}
