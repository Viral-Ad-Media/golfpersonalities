import type { Metadata } from "next";
import { requireStaff } from "@/lib/session";
import { updateUser } from "../_actions/users";
import { UserForm } from "../_components/UserForm";

export const metadata: Metadata = { title: "Profile" };

export default async function Profile() {
  const s = await requireStaff();
  return (
    <>
      <h1 className="wpa-title">Profile</h1>
      <hr className="wpa-end" />
      <UserForm action={updateUser.bind(null, s.user.id)} initial={{ name: s.user.name, email: s.user.email, role: s.user.role as string }} canSetRole={false} />
    </>
  );
}
