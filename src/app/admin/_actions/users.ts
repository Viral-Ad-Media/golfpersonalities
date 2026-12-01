"use server";

import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { account, post, session as sessionTable, user } from "@/db/schema";
import { MIN_PASSWORD_LENGTH } from "@/lib/admin-user";
import { ROLES, requireAdmin, requireStaff } from "@/lib/session";

type State = { error?: string; ok?: boolean; message?: string };
const roleOk = (r: string) => r in ROLES;

async function setPassword(userId: string, password: string) {
  const hash = await hashPassword(password);
  const [cred] = await db.select().from(account).where(and(eq(account.userId, userId), eq(account.providerId, "credential")));
  if (cred) await db.update(account).set({ password: hash, updatedAt: new Date() }).where(eq(account.id, cred.id));
  else await db.insert(account).values({ id: randomUUID(), accountId: userId, providerId: "credential", userId, password: hash });
}

export async function createUser(_prev: State, fd: FormData): Promise<State> {
  await requireAdmin();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const name = String(fd.get("name") ?? "").trim() || email.split("@")[0];
  const role = String(fd.get("role") ?? "reader");
  const password = String(fd.get("password") ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Please enter a valid email address." };
  if (!roleOk(role)) return { error: "Unknown role." };
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `Use at least ${MIN_PASSWORD_LENGTH} characters for the password.` };
  const [exists] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  if (exists) return { error: "This email address is already registered." };
  const id = randomUUID();
  await db.insert(user).values({ id, email, name, role, emailVerified: true });
  await setPassword(id, password);
  revalidatePath("/admin/users");
  redirect("/admin/users?done=saved:1");
}

export async function updateUser(id: string, _prev: State, fd: FormData): Promise<State> {
  const me = await requireStaff();
  const isAdmin = me.user.role === "admin";
  if (!isAdmin && me.user.id !== id) return { error: "Sorry, you are not allowed to edit this user." };
  const name = String(fd.get("name") ?? "").trim();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const role = String(fd.get("role") ?? "");
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (!name) return { error: "Please enter a display name." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Please enter a valid email address." };
  const [clash] = await db.select({ id: user.id }).from(user).where(and(eq(user.email, email), ne(user.id, id)));
  if (clash) return { error: "This email address is already used by another account." };
  const patch: Partial<typeof user.$inferInsert> = { name, email, updatedAt: new Date() };
  if (isAdmin && role && roleOk(role)) {
    if (me.user.id === id && role !== "admin") return { error: "You can't remove your own administrator role." };
    patch.role = role;
  }
  if (password) {
    if (password.length < MIN_PASSWORD_LENGTH) return { error: `Use at least ${MIN_PASSWORD_LENGTH} characters for the password.` };
    if (password !== confirm) return { error: "The passwords don't match." };
    await setPassword(id, password);
  }
  await db.update(user).set(patch).where(eq(user.id, id));
  await db.update(post).set({ authorName: name }).where(eq(post.authorId, id));
  revalidatePath("/admin", "layout");
  return { ok: true, message: me.user.id === id ? "Profile updated." : "User updated." };
}

export async function deleteUser(id: string) {
  const me = await requireAdmin();
  if (me.user.id === id) redirect("/admin/users?error=self");
  await db.update(post).set({ authorId: me.user.id, authorName: me.user.name }).where(eq(post.authorId, id));
  await db.delete(user).where(eq(user.id, id));
  revalidatePath("/admin/users");
  redirect("/admin/users?done=delete:1");
}

export async function bulkUsers(fd: FormData) {
  const me = await requireAdmin();
  const ids = fd.getAll("ids").map(String).filter((x) => x && x !== me.user.id);
  const role = String(fd.get("newRole") ?? "");
  const action = String(fd.get("action") ?? "");
  if (ids.length && role && roleOk(role)) await db.update(user).set({ role }).where(inArray(user.id, ids));
  if (ids.length && action === "delete") {
    await db.update(post).set({ authorId: me.user.id, authorName: me.user.name }).where(inArray(post.authorId, ids));
    await db.delete(user).where(inArray(user.id, ids));
  }
  if (ids.length && action === "logout") await db.delete(sessionTable).where(inArray(sessionTable.userId, ids));
  revalidatePath("/admin/users");
  redirect(`/admin/users?done=edit:${ids.length}`);
}

export async function signOutEverywhere(id: string) {
  const me = await requireStaff();
  if (me.user.role !== "admin" && me.user.id !== id) return;
  await db.delete(sessionTable).where(and(eq(sessionTable.userId, id), me.user.id === id ? ne(sessionTable.id, me.session.id) : sql`true`));
  revalidatePath("/admin/users");
}
