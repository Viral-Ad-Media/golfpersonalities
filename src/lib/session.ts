import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export const ROLES = {
  admin: "Administrator",
  editor: "Editor",
  author: "Author",
  contributor: "Contributor",
  reader: "Subscriber",
} as const;
export type Role = keyof typeof ROLES;

/** Roles that can open the dashboard. */
const STAFF: string[] = ["admin", "editor", "author", "contributor"];

/** Authors and up can publish; contributors submit posts for review. */
export function canPublish(role?: string | null) {
  return role === "admin" || role === "editor" || role === "author";
}

/** Contributors can't upload files, like in WordPress. */
export function canUpload(role?: string | null) {
  return canPublish(role);
}

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export function canManageContent(role?: string | null) {
  return role === "admin" || role === "editor";
}

/** Redirects to sign-in unless the current user can use the dashboard. */
export async function requireStaff() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  if (!STAFF.includes(session.user.role as string)) redirect("/sign-in?error=forbidden");
  return session;
}

/** Redirects unless the user is an editor or administrator. */
export async function requireEditor() {
  const session = await requireStaff();
  if (!canManageContent(session.user.role as string)) redirect("/admin?error=cap");
  return session;
}

/** Redirects unless the user is an administrator. */
export async function requireAdmin() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  if (session.user.role !== "admin") redirect(STAFF.includes(session.user.role as string) ? "/admin?error=cap" : "/sign-in?error=forbidden");
  return session;
}
