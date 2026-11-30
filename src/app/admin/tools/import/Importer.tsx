"use client";

import { useState } from "react";
import { parseWxr, type WxrItem } from "@/lib/wxr";
import { importWxrBatch, type ImportResult } from "../../_actions/tools";
import { Notice, Postbox } from "../../_components/ui";

/** Splits items so each server request stays well under the 1 MB action limit. */
function batches(items: WxrItem[], maxBytes = 600_000, maxItems = 15) {
  const out: WxrItem[][] = [];
  let cur: WxrItem[] = [];
  let size = 0;
  for (const it of items) {
    const n = JSON.stringify(it).length;
    if (cur.length && (size + n > maxBytes || cur.length >= maxItems)) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(it);
    size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}

export function Importer() {
  const [items, setItems] = useState<WxrItem[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [opts, setOpts] = useState({ keepStatus: false, overwrite: false, importComments: true });
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  async function onFile(f: File | undefined) {
    setError(null);
    setResult(null);
    setItems(null);
    if (!f) return;
    setFileName(f.name);
    try {
      const parsed = parseWxr(await f.text());
      if (!parsed.length) throw new Error("No posts or pages were found in that file. Is it a WordPress export (.xml)?");
      setItems(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
    }
  }

  async function run() {
    if (!items) return;
    const total: ImportResult = { created: 0, updated: 0, skipped: 0, comments: 0, errors: [] };
    const groups = batches(items);
    for (let i = 0; i < groups.length; i++) {
      setProgress(`Importing… ${Math.round((i / groups.length) * 100)}%`);
      try {
        const r = await importWxrBatch(groups[i], opts);
        total.created += r.created;
        total.updated += r.updated;
        total.skipped += r.skipped;
        total.comments += r.comments;
        total.errors.push(...r.errors);
      } catch (e) {
        total.errors.push(`Batch ${i + 1}: ${e instanceof Error ? e.message : "failed"}`);
      }
    }
    setProgress(null);
    setResult(total);
    setItems(null);
  }

  const posts = items?.filter((i) => i.type === "post").length ?? 0;
  const pages = items?.filter((i) => i.type === "page").length ?? 0;
  const comments = items?.reduce((n, i) => n + i.comments.length, 0) ?? 0;

  return (
    <div style={{ maxWidth: 720 }}>
      {error && <Notice type="error">{error}</Notice>}
      {result && (
        <Notice type={result.errors.length ? "warning" : "success"}>
          All done. {result.created} created, {result.updated} updated, {result.skipped} skipped, {result.comments} comments imported.
          {result.errors.length > 0 && <> {result.errors.length} failed: {result.errors.slice(0, 5).join("; ")}</>}
        </Notice>
      )}
      <Postbox title="WordPress">
        <p>
          <label className="button" style={{ cursor: "pointer" }}>
            Choose file
            <input type="file" accept=".xml,text/xml,application/xml" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          </label>{" "}
          <span>{fileName || "No file chosen"}</span>
        </p>
        {items && (
          <>
            <p>
              Found <strong>{posts}</strong> posts, <strong>{pages}</strong> pages and <strong>{comments}</strong> comments.
            </p>
            <fieldset style={{ border: 0, padding: 0 }}>
              <legend className="screen-reader-text">Import options</legend>
              <label style={{ display: "block", margin: "6px 0" }}>
                <input type="checkbox" checked={opts.keepStatus} onChange={(e) => setOpts({ ...opts, keepStatus: e.target.checked })} /> Keep the original status
                (otherwise everything comes in as a draft for review)
              </label>
              <label style={{ display: "block", margin: "6px 0" }}>
                <input type="checkbox" checked={opts.overwrite} onChange={(e) => setOpts({ ...opts, overwrite: e.target.checked })} /> Overwrite posts that already
                exist with the same permalink
              </label>
              <label style={{ display: "block", margin: "6px 0" }}>
                <input type="checkbox" checked={opts.importComments} onChange={(e) => setOpts({ ...opts, importComments: e.target.checked })} /> Import comments
              </label>
            </fieldset>
            <p>
              <button type="button" className="button button-primary" disabled={!!progress} onClick={run}>
                {progress ?? "Run Importer"}
              </button>
            </p>
          </>
        )}
      </Postbox>
    </div>
  );
}
