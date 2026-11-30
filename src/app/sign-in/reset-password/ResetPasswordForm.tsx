"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 10) s++;
  if (pw.length >= 14) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return pw.length < 10 ? "Too short" : s <= 2 ? "Weak" : s <= 3 ? "Medium" : "Strong";
}

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword: pw, token });
    setPending(false);
    if (error) {
      setError(error.message || "Could not reset the password. The link may have expired.");
      return;
    }
    router.push("/sign-in?reset=done");
  }

  return (
    <>
      {error && (
        <p className="msg error" role="alert">
          <strong>Error:</strong> {error}
        </p>
      )}
      <form method="post" onSubmit={onSubmit} name="resetpassform">
        <label htmlFor="pass1">New password</label>
        <input id="pass1" name="password" type="text" minLength={10} required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <p style={{ margin: "-10px 0 16px", fontSize: 13 }} aria-live="polite">
          Strength: <strong>{pw ? strength(pw) : "—"}</strong>
        </p>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="submit" disabled={pending || pw.length < 10}>
            {pending ? "Saving…" : "Save Password"}
          </button>
        </div>
      </form>
    </>
  );
}
