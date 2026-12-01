import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { setting } from "@/db/schema";
import type { AffiliateProduct } from "@/lib/blocks";

export type MenuItem = { label: string; url: string; newTab?: boolean };
export type Menus = { header: MenuItem[]; footer: MenuItem[] };

export type Widget =
  | { id: string; type: "recentPosts"; title: string; count: number }
  | { id: string; type: "categories"; title: string }
  | { id: string; type: "tags"; title: string }
  | { id: string; type: "search"; title: string }
  | { id: string; type: "text"; title: string; html: string }
  | { id: string; type: "product"; title: string; product: AffiliateProduct };
export type Widgets = { sidebar: Widget[]; footer: Widget[] };

export const DEFAULT_MENUS: Menus = {
  header: [
    { label: "Home", url: "/" },
    { label: "Blog", url: "/blog" },
    { label: "Golf", url: "/category/golf" },
    { label: "Equipment", url: "/category/golf-equipment" },
    { label: "19th Hole", url: "/category/19th-hole" },
  ],
  footer: [
    { label: "Blog", url: "/blog" },
    { label: "Sitemap", url: "/sitemap_index.xml" },
  ],
};

export const DEFAULT_WIDGETS: Widgets = {
  sidebar: [
    { id: "w1", type: "search", title: "Search" },
    { id: "w2", type: "recentPosts", title: "Latest articles", count: 5 },
    { id: "w3", type: "categories", title: "Categories" },
  ],
  footer: [
    {
      id: "w4",
      type: "text",
      title: "About Golf Personalities",
      html: "<p>Profiles, stories and guides about golf's biggest personalities, their families, and the game around them.</p>",
    },
  ],
};

async function read<T>(key: string, fallback: T): Promise<T> {
  try {
    const [row] = await db.select().from(setting).where(eq(setting.key, key));
    return (row?.value as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export const getMenus = cache(() => read<Menus>("menus", DEFAULT_MENUS));
export const getWidgets = cache(() => read<Widgets>("widgets", DEFAULT_WIDGETS));

export async function writeOption(key: "menus" | "widgets", value: unknown) {
  await db
    .insert(setting)
    .values({ key, value: value as never, updatedAt: new Date() })
    .onConflictDoUpdate({ target: setting.key, set: { value: value as never, updatedAt: new Date() } });
}
