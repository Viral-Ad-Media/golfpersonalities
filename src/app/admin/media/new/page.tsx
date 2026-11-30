import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { canUpload, requireStaff } from "@/lib/session";
import { Uploader } from "./Uploader";

export const metadata: Metadata = { title: "Upload New Media" };

export default async function NewMedia() {
  const s = await requireStaff();
  if (!canUpload(s.user.role as string)) redirect("/admin?error=cap");
  return (
    <>
      <h1 className="wpa-title">Upload New Media</h1>
      <hr className="wpa-end" />
      <Uploader />
    </>
  );
}
