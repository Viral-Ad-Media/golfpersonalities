"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireEditor } from "@/lib/session";
import { DEFAULT_SETTINGS, saveSettings, type Settings } from "@/lib/settings";

/** Saves the listed option keys from a settings form. Checkboxes absent from the form are saved as false. */
export async function updateSettings(keys: (keyof Settings)[], _prev: { ok?: boolean; error?: string }, fd: FormData) {
  const seoOnly = keys.every((k) => SEO_KEYS.includes(k));
  if (seoOnly) await requireEditor();
  else await requireAdmin();
  const values: Partial<Settings> = {};
  for (const k of keys) {
    const def = DEFAULT_SETTINGS[k];
    const raw = fd.get(k);
    if (typeof def === "boolean") (values as Record<string, unknown>)[k] = raw === "on";
    else if (typeof def === "number") {
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 1 || n > 100) return { error: "Please enter a number between 1 and 100." };
      (values as Record<string, unknown>)[k] = Math.round(n);
    } else (values as Record<string, unknown>)[k] = String(raw ?? "").trim().slice(0, 500);
  }
  await saveSettings(values);
  revalidatePath("/", "layout");
  return { ok: true };
}

const SEO_KEYS: (keyof Settings)[] = [
  "titleSeparator",
  "defaultOgImage",
  "defaultSchemaType",
  "organizationName",
  "twitterHandle",
  "sitemapIncludeCategories",
  "sitemapIncludeTags",
  "sitemapIncludeImages",
  "noindexEmptyTaxonomies",
];
