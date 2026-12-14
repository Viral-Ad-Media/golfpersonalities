import type { Metadata } from "next";
import { requireEditor } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { updateSettings } from "../../_actions/settings";
import { SettingsForm } from "../../_components/SettingsForm";
import { SeoTabs } from "../SeoTabs";

export const metadata: Metadata = { title: "Titles & Meta" };

export default async function Titles() {
  await requireEditor();
  const s = await getSettings();
  return (
    <>
      <h1 className="wpa-title">Titles &amp; Meta</h1>
      <hr className="wpa-end" />
      <SeoTabs current="titles" />
      <SettingsForm
        action={updateSettings.bind(null, ["titleSeparator", "organizationName", "defaultSchemaType", "defaultOgImage", "twitterHandle", "noindexEmptyTaxonomies"])}
        fields={[
          { key: "titleSeparator", label: "Separator Character", type: "select", value: s.titleSeparator, options: [["|", "|"], ["-", "-"], ["–", "–"], ["•", "•"], ["·", "·"], [">", ">"], ["»", "»"]], help: "Used between the post title and the site name: Post title | Golf Personalities." },
          { key: "organizationName", label: "Organization name", type: "text", value: s.organizationName, help: "Publisher name in the JSON-LD schema." },
          { key: "defaultSchemaType", label: "Default schema for posts", type: "select", value: s.defaultSchemaType, options: [["BlogPosting", "Blog Post"], ["Article", "Article"], ["NewsArticle", "News Article"]] },
          { key: "defaultOgImage", label: "Default social image", type: "text", value: s.defaultOgImage, className: "large-text", help: "1200×630 image for the home, blog, category and tag pages. Posts get their own generated card unless a social image is set on the post." },
          { key: "twitterHandle", label: "X / Twitter username", type: "text", value: s.twitterHandle, help: "Without the @." },
          { key: "noindexEmptyTaxonomies", label: "Noindex empty archives", type: "checkbox", value: s.noindexEmptyTaxonomies, text: "Add noindex to category and tag pages with no posts" },
        ]}
      />
    </>
  );
}
