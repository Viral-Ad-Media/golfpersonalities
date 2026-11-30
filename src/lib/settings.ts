import "server-only";
import { inArray } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { setting } from "@/db/schema";

export const DEFAULT_SETTINGS = {
  siteTitle: "Golf Personalities",
  tagline: "Profiles, stories and guides about golf's biggest personalities",
  adminEmail: "",
  postsPerPage: 12,
  commentsEnabled: true,
  commentModeration: true,
  commentRequireNameEmail: true,
  discourageSearchEngines: false,
  titleSeparator: "|",
  defaultOgImage: "/wp-content/uploads/2026/09/golfpersonalities.jpg",
  defaultSchemaType: "BlogPosting",
  organizationName: "Golf Personalities",
  twitterHandle: "",
  sitemapIncludeCategories: true,
  sitemapIncludeTags: true,
  sitemapIncludeImages: true,
  noindexEmptyTaxonomies: true,
};

export type Settings = typeof DEFAULT_SETTINGS;

/** Reads all options, falling back to defaults (and to defaults when there is no DB). */
export const getSettings = cache(async (): Promise<Settings> => {
  try {
    const rows = await db.select().from(setting).where(inArray(setting.key, Object.keys(DEFAULT_SETTINGS)));
    const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const r of rows) out[r.key] = r.value;
    return out as Settings;
  } catch {
    return DEFAULT_SETTINGS;
  }
});

export async function saveSettings(values: Partial<Settings>) {
  for (const [key, value] of Object.entries(values)) {
    if (!(key in DEFAULT_SETTINGS) || value === undefined) continue;
    await db
      .insert(setting)
      .values({ key, value: value as never, updatedAt: new Date() })
      .onConflictDoUpdate({ target: setting.key, set: { value: value as never, updatedAt: new Date() } });
  }
}
