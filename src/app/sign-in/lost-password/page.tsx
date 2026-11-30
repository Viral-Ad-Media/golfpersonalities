import type { Metadata } from "next";
import Link from "next/link";
import { LostPasswordForm } from "./LostPasswordForm";

export const metadata: Metadata = { title: "Lost Password", robots: { index: false } };

export default function LostPasswordPage() {
  return (
    <>
      <p className="msg">Please enter your email address. You will receive an email message with instructions on how to reset your password.</p>
      <LostPasswordForm />
      <p className="nav">
        <Link href="/sign-in">Log in</Link>
      </p>
    </>
  );
}
