import "server-only";

/**
 * Sends a transactional email through Resend's HTTP API. Set RESEND_API_KEY
 * (and EMAIL_FROM, an address on a domain verified in Resend) in Vercel.
 */
export async function sendEmail({ to, subject, html, text }: { to: string; subject: string; html: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Golf Personalities <no-reply@golfpersonalities.com>";
  if (!key) {
    console.warn(`[email] RESEND_API_KEY is not set, so "${subject}" to ${to} was not sent.`);
    if (process.env.NODE_ENV !== "production") console.info(`[email] ${text}`);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, text }),
  });
  if (!res.ok) console.error(`[email] Resend refused the message: ${res.status} ${await res.text()}`);
  return res.ok;
}

export function resetPasswordEmail(name: string, url: string) {
  const safeUrl = url.replace(/"/g, "%22");
  const text = `Someone has requested a password reset for the following account: ${name}\n\nIf this was a mistake, ignore this email and nothing will happen.\n\nTo reset your password, visit the following address (the link works for one hour):\n\n${url}\n`;
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;color:#1d2327;line-height:1.5">
<p>Someone has requested a password reset for the following account: <strong>${name.replace(/</g, "&lt;")}</strong></p>
<p>If this was a mistake, ignore this email and nothing will happen.</p>
<p><a href="${safeUrl}" style="display:inline-block;background:#2271b1;color:#fff;padding:10px 16px;border-radius:3px;text-decoration:none">Reset your password</a></p>
<p style="color:#646970;font-size:13px">The link works for one hour. If the button does not work, paste this address into your browser:<br>${safeUrl}</p></div>`;
  return { subject: "[Golf Personalities] Password Reset", html, text };
}
