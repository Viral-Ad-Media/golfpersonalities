import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { updateUser } from "../../_actions/users";
import { UserForm } from "../../_components/UserForm";

export const metadata: Metadata = { title: "Edit User" };

export default async function EditUser({ params }: PageProps<"/admin/users/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const [u] = await db.select().from(user).where(eq(user.id, id));
  if (!u) notFound();
  return (
    <>
      <h1 className="wpa-title">Edit User {u.name}</h1>
      <hr className="wpa-end" />
      <UserForm action={updateUser.bind(null, u.id)} initial={{ name: u.name, email: u.email, role: u.role }} canSetRole />
    </>
  );
}
