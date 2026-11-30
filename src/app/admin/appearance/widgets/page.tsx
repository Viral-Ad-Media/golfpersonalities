import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";
import { getWidgets } from "@/lib/appearance";
import { requireAdmin } from "@/lib/session";
import { WidgetEditor } from "./WidgetEditor";

export const metadata: Metadata = { title: "Widgets" };

export default async function WidgetsPage() {
  await requireAdmin();
  const [widgets, lib] = await Promise.all([
    getWidgets(),
    db.select({ id: media.id, url: media.url, filename: media.filename, alt: media.alt, title: media.title, mimeType: media.mimeType }).from(media).orderBy(desc(media.createdAt)),
  ]);
  return (
    <>
      <h1 className="wpa-title">Widgets</h1>
      <hr className="wpa-end" />
      <WidgetEditor initial={widgets} library={lib} />
    </>
  );
}
