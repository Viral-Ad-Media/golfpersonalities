"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { writeOption, type Menus, type Widgets } from "@/lib/appearance";
import { requireAdmin } from "@/lib/session";

const Url = z.string().trim().max(500).refine((u) => /^(\/|https?:\/\/|#|mailto:)/.test(u), "Menu links must start with /, https://, # or mailto:");
const Item = z.object({ label: z.string().trim().min(1).max(80), url: Url, newTab: z.boolean().optional() });
const MenusSchema = z.object({ header: z.array(Item).max(30), footer: z.array(Item).max(30) });

export async function saveMenus(menus: Menus) {
  await requireAdmin();
  const parsed = MenusSchema.safeParse(menus);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid menu." };
  await writeOption("menus", parsed.data);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveWidgets(widgets: Widgets) {
  await requireAdmin();
  const { sanitizePostHtml } = await import("@/lib/sanitize");
  const clean = (ws: Widgets["sidebar"]) =>
    ws.slice(0, 20).map((w) => {
      const title = String(w.title ?? "").slice(0, 120);
      if (w.type === "text") return { ...w, title, html: sanitizePostHtml(String(w.html ?? "")).slice(0, 20000) };
      if (w.type === "recentPosts") return { ...w, title, count: Math.max(1, Math.min(10, Number(w.count) || 5)) };
      return { ...w, title };
    });
  await writeOption("widgets", { sidebar: clean(widgets.sidebar ?? []), footer: clean(widgets.footer ?? []) });
  revalidatePath("/", "layout");
  return { ok: true };
}
