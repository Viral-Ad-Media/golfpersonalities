"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LostPasswordForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    setError(null);
    const email = String(new FormData(e.currentTarget).get("email"));
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/sign-in/reset-password" });
    if (error) {
      setState("idle");
      setError(error.message || "Could not send the email. Please try again later.");
      return;
    }
    setState("sent");
  }

  if (state === "sent")
    return (
      <p className="msg success" role="status">
        Check your email for the confirmation link, then visit the login page. If an account exists for that address, the link arrives within a few minutes.
      </p>
    );

  return (
    <>
      {error && (
        <p className="msg error" role="alert">
          <strong>Error:</strong> {error}
        </p>
      )}
      <form method="post" onSubmit={onSubmit} name="lostpasswordform">
        <label htmlFor="user_login">Email Address</label>
        <input id="user_login" name="email" type="email" required autoComplete="email" />
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="submit" disabled={state === "sending"}>
            {state === "sending" ? "Sending…" : "Get New Password"}
          </button>
        </div>
      </form>
    </>
  );
}
