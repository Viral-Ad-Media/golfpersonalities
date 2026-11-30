import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { createUser } from "../../_actions/users";
import { UserForm } from "../../_components/UserForm";

export const metadata: Metadata = { title: "Add New User" };

export default async function NewUser() {
  await requireAdmin();
  return (
    <>
      <h1 className="wpa-title">Add New User</h1>
      <hr className="wpa-end" />
      <p>Create a brand new user and add them to this site.</p>
      <UserForm action={createUser} canSetRole isNew />
    </>
  );
}
