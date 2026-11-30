import type { Metadata } from "next";
import { and, eq, ne } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { post } from "@/db/schema";
import { analyzeSeo, parseKeywords } from "@/lib/seo/analyzer";
import { requireEditor } from "@/lib/session";
import { rescoreAll } from "../_actions/seo";
import { DoneNotice, SeoBadge } from "../_components/ui";
import { SeoTabs } from "./SeoTabs";

export const metadata: Metadata = { title: "SEO Analysis" };

export default async function SeoAnalysis({ searchParams }: PageProps<"/admin/seo">) {
  await requireEditor();
  const sp = await searchParams;
  const rows = await db.select().from(post).where(and(ne(post.status, "trash"))).orderBy(post.title);
  const all = rows.map((p) => ({ id: p.id, kw: parseKeywords(p.focusKeyword)[0]?.toLowerCase() }));
  const results = rows.map((p) => {
    const used = all.filter((x) => x.id !== p.id && x.kw).map((x) => x.kw!);
    const r = analyzeSeo({ ...p, hasToc: p.showToc, usedKeywords: used, siteHost: "golfpersonalities.com" });
    return { p, r, failing: r.tests.filter((t) => t.group !== "extra" && t.status !== "pass") };
  });
  results.sort((a, b) => (a.r.keyword ? a.r.score : -1) - (b.r.keyword ? b.r.score : -1));
  const scored = results.filter((x) => x.r.keyword);
  const avg = scored.length ? Math.round(scored.reduce((a, x) => a + x.r.score, 0) / scored.length) : 0;
  const dupes = new Map<string, number>();
  for (const x of all) if (x.kw) dupes.set(x.kw, (dupes.get(x.kw) ?? 0) + 1);

  return (
    <>
      <h1 className="wpa-title">SEO Analysis</h1>
      <hr className="wpa-end" />
      <SeoTabs current="analysis" />
      <DoneNotice done={sp.done} noun="item" />
      <div className="dash-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", marginBottom: 16 }}>
        {[
          ["Average score", `${avg} / 100`],
          ["Good (81+)", scored.filter((x) => x.r.score > 80).length],
          ["Needs work", scored.filter((x) => x.r.score <= 80).length],
          ["No focus keyword", results.length - scored.length],
          ["Duplicate keywords", [...dupes.values()].filter((n) => n > 1).length],
        ].map(([label, v]) => (
          <div key={String(label)} className="postbox" style={{ padding: 14, margin: 0 }}>
            <div className="wpa-desc">{label}</div>
            <div style={{ fontSize: 26, fontWeight: 600, marginTop: 4 }}>{v}</div>
          </div>
        ))}
      </div>
      <form action={rescoreAll} style={{ marginBottom: 10 }}>
        <button className="button">Recalculate all scores</button>
      </form>
      <table className="widefat striped">
        <thead>
          <tr>
            <th>Title</th>
            <th style={{ width: "12em" }}>Score</th>
            <th className="hide-sm">Words</th>
            <th className="hide-sm">Density</th>
            <th>What to fix</th>
          </tr>
        </thead>
        <tbody>
          {results.map(({ p, r, failing }) => (
            <tr key={p.id}>
              <td className="column-title">
                <strong>
                  <Link href={`/admin/${p.type === "page" ? "pages" : "posts"}/${p.id}#seo-box`}>{p.title}</Link>
                </strong>
                <span className="wpa-desc">
                  {p.type === "page" ? "Page" : "Post"} · {p.status}
                </span>
              </td>
              <td>
                <SeoBadge score={r.keyword ? r.score : null} keyword={r.keyword} />
              </td>
              <td className="hide-sm">{r.stats.words}</td>
              <td className="hide-sm">{r.keyword ? `${r.stats.density.toFixed(2)}%` : "—"}</td>
              <td>
                {!r.keyword ? (
                  "Set a focus keyword."
                ) : failing.length === 0 ? (
                  <span style={{ color: "#007017" }}>All checks pass.</span>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 16 }}>
                    {failing.slice(0, 4).map((t) => (
                      <li key={t.id}>{t.message}</li>
                    ))}
                    {failing.length > 4 && <li>…and {failing.length - 4} more</li>}
                  </ul>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
