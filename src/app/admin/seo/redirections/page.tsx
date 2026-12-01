import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { redirect as redirectTable } from "@/db/schema";
import { requireEditor } from "@/lib/session";
import { deleteRedirects } from "../../_actions/seo";
import { CheckAll } from "../../_components/CheckAll";
import { DoneNotice } from "../../_components/ui";
import { SeoTabs } from "../SeoTabs";
import { RedirectForm } from "./RedirectForm";

export const metadata: Metadata = { title: "Redirections" };

export default async function Redirections({ searchParams }: PageProps<"/admin/seo/redirections">) {
  await requireEditor();
  const sp = await searchParams;
  const rows = await db.select().from(redirectTable).orderBy(desc(redirectTable.createdAt));
  return (
    <>
      <h1 className="wpa-title">Redirections</h1>
      <hr className="wpa-end" />
      <SeoTabs current="redirections" />
      <DoneNotice done={sp.done} noun="redirect" />
      <p className="wpa-desc">
        Send visitors and search engines from an old URL to a new one. When you change the permalink of a published post, a 301 redirect is added here automatically. Old
        /YYYY/MM/DD/slug links already redirect to /slug.
      </p>
      <div className="postbox" style={{ padding: 12 }}>
        <RedirectForm />
      </div>
      <form id="redirects" action={deleteRedirects} />
      <div className="tablenav top">
        <div className="actions">
          <button className="button" form="redirects">Delete selected</button>
        </div>
        <div className="tablenav-pages">{rows.length} items</div>
      </div>
      <table className="widefat striped">
        <thead>
          <tr>
            <td className="check-column"><CheckAll formId="redirects" /></td>
            <th>From</th>
            <th>To</th>
            <th>Type</th>
            <th style={{ width: 70 }}>Hits</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr className="no-items"><td colSpan={5}>No redirections yet.</td></tr>
          )}
          {rows.map((r) => (
            <tr key={r.id}>
              <th className="check-column"><input type="checkbox" name="ids" value={r.id} form="redirects" aria-label={`Select ${r.source}`} /></th>
              <td><code>{r.source}</code></td>
              <td>{r.statusCode >= 400 ? <em>Gone</em> : <code>{r.destination}</code>}</td>
              <td>{r.statusCode}</td>
              <td>{r.hits}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
