import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Log In", robots: { index: false } };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const { error, setup, loggedout, reset } = await searchParams;
  return (
    <>
      {error === "forbidden" && <p className="msg error">That account doesn&apos;t have access to the dashboard.</p>}
      {setup === "done" && <p className="msg success">Admin account created. Log in to continue.</p>}
      {loggedout && <p className="msg">You are now logged out.</p>}
      {reset === "done" && <p className="msg success">Your password has been reset. Log in with your new password.</p>}
      <SignInForm />
      <p className="nav">
        <Link href="/sign-in/lost-password">Lost your password?</Link>
      </p>
    </>
  );
}
