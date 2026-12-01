import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { updateSettings } from "../../_actions/settings";
import { SettingsForm } from "../../_components/SettingsForm";

export const metadata: Metadata = { title: "Reading Settings" };

export default async function Reading() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <>
      <h1 className="wpa-title">Reading Settings</h1>
      <hr className="wpa-end" />
      <SettingsForm
        action={updateSettings.bind(null, ["postsPerPage", "discourageSearchEngines"])}
        fields={[
          { key: "postsPerPage", label: "Blog pages show at most", type: "number", value: s.postsPerPage, help: "posts" },
          { key: "discourageSearchEngines", label: "Search engine visibility", type: "checkbox", value: s.discourageSearchEngines, text: "Discourage search engines from indexing this site", help: "It is up to search engines to honor this request. Adds noindex to every page and blocks crawling in robots.txt." },
        ]}
      />
    </>
  );
}
