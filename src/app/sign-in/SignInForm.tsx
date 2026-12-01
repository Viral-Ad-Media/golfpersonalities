"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function SignInForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const { error } = await authClient.signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
      rememberMe: form.get("remember") === "1",
    });
    setPending(false);
    if (error) {
      setError(error.message || error.statusText || "The email or password you entered is incorrect.");
      return;
    }
    router.push("/admin");
    router.refresh();
  }

  return (
    <>
      {error && (
        <p className="msg error" role="alert">
          <strong>Error:</strong> {error}
        </p>
      )}
      <form method="post" onSubmit={onSubmit} name="loginform">
        <label htmlFor="user_login">Email Address</label>
        <input id="user_login" name="email" type="email" required autoComplete="email" />
        <label htmlFor="user_pass">Password</label>
        <input id="user_pass" name="password" type="password" required autoComplete="current-password" />
        <div className="row">
          <label style={{ fontSize: 13, margin: 0 }}>
            <input type="checkbox" name="remember" value="1" defaultChecked /> Remember Me
          </label>
          <button disabled={pending} className="submit">
            {pending ? "Logging in…" : "Log In"}
          </button>
        </div>
      </form>
    </>
  );
}
