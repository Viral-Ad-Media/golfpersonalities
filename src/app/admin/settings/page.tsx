import type { Metadata } from "next";
import { SITE_URL } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { updateSettings } from "../_actions/settings";
import { SettingsForm } from "../_components/SettingsForm";

export const metadata: Metadata = { title: "General Settings" };

export default async function General() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <>
      <h1 className="wpa-title">General Settings</h1>
      <hr className="wpa-end" />
      <SettingsForm
        action={updateSettings.bind(null, ["siteTitle", "tagline", "adminEmail"])}
        fields={[
          { key: "siteTitle", label: "Site Title", type: "text", value: s.siteTitle },
          { key: "tagline", label: "Tagline", type: "text", value: s.tagline, className: "large-text", help: "In a few words, explain what this site is about. Used as the home page meta description." },
          { key: "siteUrl", label: "Site Address (URL)", type: "static", value: <code>{SITE_URL}</code>, help: "Set with the NEXT_PUBLIC_SITE_URL environment variable in Vercel." },
          { key: "adminEmail", label: "Administration Email Address", type: "email", value: s.adminEmail, help: "Where new comment notifications go (needs RESEND_API_KEY)." },
        ]}
      />
    </>
  );
}
