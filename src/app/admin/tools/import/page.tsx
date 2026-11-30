import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { Importer } from "./Importer";

export const metadata: Metadata = { title: "Import" };

export default async function ImportPage() {
  await requireAdmin();
  return (
    <>
      <h1 className="wpa-title">Import</h1>
      <hr className="wpa-end" />
      <p className="wpa-desc">
        Import posts, pages, categories, tags and comments from a WordPress export file (WXR, the .xml file from <strong>Tools › Export</strong> in WordPress). Rank Math
        titles, descriptions and focus keywords come across too. Links are set to nofollow and scripts are removed.
      </p>
      <Importer />
    </>
  );
}
