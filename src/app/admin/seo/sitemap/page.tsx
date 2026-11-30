import type { Metadata } from "next";
import { SITE_URL } from "@/lib/format";
import { requireEditor } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { updateSettings } from "../../_actions/settings";
import { SettingsForm } from "../../_components/SettingsForm";
import { SeoTabs } from "../SeoTabs";

export const metadata: Metadata = { title: "Sitemap Settings" };

export default async function Sitemap() {
  await requireEditor();
  const s = await getSettings();
  return (
    <>
      <h1 className="wpa-title">Sitemap Settings</h1>
      <hr className="wpa-end" />
      <SeoTabs current="sitemap" />
      <div className="wpa-notice info">
        <p>
          Your sitemap index can be found here: <a href="/sitemap_index.xml" target="_blank">{SITE_URL}/sitemap_index.xml</a>. It uses the same file names as the old Rank Math sitemaps
          (post-sitemap.xml, page-sitemap.xml, category-sitemap.xml), so Google Search Console keeps working. Posts and pages set to No Index are left out.
        </p>
      </div>
      <SettingsForm
        action={updateSettings.bind(null, ["sitemapIncludeImages", "sitemapIncludeCategories", "sitemapIncludeTags"])}
        fields={[
          { key: "sitemapIncludeImages", label: "Include Images", type: "checkbox", value: s.sitemapIncludeImages, text: "Add featured and content images to the post sitemaps" },
          { key: "sitemapIncludeCategories", label: "Categories", type: "checkbox", value: s.sitemapIncludeCategories, text: "Include categories in the sitemap" },
          { key: "sitemapIncludeTags", label: "Tags", type: "checkbox", value: s.sitemapIncludeTags, text: "Include tags in the sitemap" },
        ]}
      />
    </>
  );
}
