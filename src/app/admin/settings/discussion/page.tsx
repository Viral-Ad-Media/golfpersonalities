import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { updateSettings } from "../../_actions/settings";
import { SettingsForm } from "../../_components/SettingsForm";

export const metadata: Metadata = { title: "Discussion Settings" };

export default async function Discussion() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <>
      <h1 className="wpa-title">Discussion Settings</h1>
      <hr className="wpa-end" />
      <SettingsForm
        action={updateSettings.bind(null, ["commentsEnabled", "commentModeration", "commentRequireNameEmail"])}
        fields={[
          { key: "commentsEnabled", label: "Default post settings", type: "checkbox", value: s.commentsEnabled, text: "Allow people to submit comments on new posts", help: "Individual posts can override this in the Discussion box." },
          { key: "commentRequireNameEmail", label: "Other comment settings", type: "checkbox", value: s.commentRequireNameEmail, text: "Comment author must fill out name and email" },
          { key: "commentModeration", label: "Before a comment appears", type: "checkbox", value: s.commentModeration, text: "Comment must be manually approved" },
        ]}
      />
    </>
  );
}
