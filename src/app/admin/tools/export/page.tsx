import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Export" };

export default async function ExportPage() {
  await requireAdmin();
  return (
    <>
      <h1 className="wpa-title">Export</h1>
      <hr className="wpa-end" />
      <p className="wpa-desc">
        When you click the button below, we will create an XML file for you to save to your computer. This format, called WordPress eXtended RSS (WXR), contains your
        posts, pages, comments, categories and tags, plus SEO titles, descriptions and focus keywords. WordPress can import it with its own importer.
      </p>
      <h2>Choose what to export</h2>
      <form method="get" action="/api/admin/export">
        <fieldset style={{ border: 0, padding: 0 }}>
          <legend className="screen-reader-text">Content to export</legend>
          <label style={{ display: "block", margin: "8px 0" }}>
            <input type="radio" name="content" value="all" defaultChecked /> All content
          </label>
          <label style={{ display: "block", margin: "8px 0" }}>
            <input type="radio" name="content" value="post" /> Posts
          </label>
          <label style={{ display: "block", margin: "8px 0" }}>
            <input type="radio" name="content" value="page" /> Pages
          </label>
        </fieldset>
        <label style={{ display: "block", margin: "8px 0" }}>
          <input type="checkbox" name="published" value="1" /> Published content only
        </label>
        <p>
          <button className="button button-primary">Download Export File</button>
        </p>
      </form>
    </>
  );
}
