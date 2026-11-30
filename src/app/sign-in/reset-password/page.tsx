import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const metadata: Metadata = { title: "Reset Password", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/sign-in/reset-password">) {
  const { token, error } = await searchParams;
  if (error || typeof token !== "string")
    return (
      <>
        <p className="msg error">Your password reset link appears to be invalid or has expired. Please request a new link below.</p>
        <p className="nav">
          <Link href="/sign-in/lost-password">Get a new link</Link>
        </p>
      </>
    );
  return (
    <>
      <p className="msg">Enter your new password below. Use at least 10 characters.</p>
      <ResetPasswordForm token={token} />
    </>
  );
}
