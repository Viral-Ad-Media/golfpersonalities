import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { category, post } from "@/db/schema";
import { getMenus } from "@/lib/appearance";
import { requireAdmin } from "@/lib/session";
import { MenuEditor } from "./MenuEditor";

export const metadata: Metadata = { title: "Menus" };

export default async function MenusPage() {
  await requireAdmin();
  const [menus, pages, cats, posts] = await Promise.all([
    getMenus(),
    db.select({ title: post.title, slug: post.slug }).from(post).where(and(eq(post.type, "page"), eq(post.status, "published"))).orderBy(post.title),
    db.select({ name: category.name, slug: category.slug }).from(category).orderBy(category.name),
    db.select({ title: post.title, slug: post.slug }).from(post).where(and(eq(post.type, "post"), eq(post.status, "published"))).orderBy(post.title),
  ]);
  return (
    <>
      <h1 className="wpa-title">Menus</h1>
      <hr className="wpa-end" />
      <MenuEditor
        initial={menus}
        sources={{
          Pages: pages.map((p) => ({ label: p.title, url: `/${p.slug}` })),
          Categories: cats.map((c) => ({ label: c.name, url: `/category/${c.slug}` })),
          Posts: posts.map((p) => ({ label: p.title, url: `/${p.slug}` })),
        }}
      />
    </>
  );
}
