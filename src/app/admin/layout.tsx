import type { Metadata } from "next";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { comment } from "@/db/schema";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { AdminShell } from "./_components/AdminShell";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s ‹ Golf Personalities — Dashboard" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const session = await requireStaff();
  const [settings, [pending]] = await Promise.all([
    getSettings(),
    db.select({ n: sql<number>`count(*)::int` }).from(comment).where(and(eq(comment.status, "pending"))),
  ]);
  return (
    <AdminShell
      user={{ name: session.user.name, email: session.user.email, role: session.user.role as string }}
      siteTitle={settings.siteTitle}
      pendingComments={pending?.n ?? 0}
    >
      {children}
    </AdminShell>
  );
}
