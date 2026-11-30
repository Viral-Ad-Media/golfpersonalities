import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { post, revision } from "@/db/schema";
import { htmlToText } from "@/lib/seo/analyzer";
import { canManageContent, requireStaff } from "@/lib/session";
import { restoreRevision } from "../../_actions/posts";
import { wpDate } from "../../_components/ui";

export const metadata: Metadata = { title: "Compare Revisions" };

function lines(html: string) {
  return html
    .split(/(?=<(?:p|h[1-6]|li|figure|blockquote|div|tr)\b)/i)
    .map((s) => htmlToText(s))
    .filter(Boolean);
}

/** Minimal LCS line diff. */
function diff(a: string[], b: string[]) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: { t: "same" | "del" | "add"; s: string }[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ t: "same", s: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ t: "del", s: a[i++] });
    else out.push({ t: "add", s: b[j++] });
  }
  while (i < m) out.push({ t: "del", s: a[i++] });
  while (j < n) out.push({ t: "add", s: b[j++] });
  return out;
}

export default async function RevisionPage({ params }: PageProps<"/admin/revisions/[id]">) {
  const session = await requireStaff();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [r] = await db.select().from(revision).where(eq(revision.id, id));
  if (!r) notFound();
  const [p] = await db.select().from(post).where(eq(post.id, r.postId));
  if (!p) notFound();
  if (!canManageContent(session.user.role as string) && p.authorId !== session.user.id) notFound();
  const all = await db.select({ id: revision.id, createdAt: revision.createdAt, authorName: revision.authorName, autosave: revision.autosave }).from(revision).where(eq(revision.postId, p.id)).orderBy(desc(revision.createdAt));
  const d = diff(lines(p.content), lines(r.content));
  const base = p.type === "page" ? "/admin/pages" : "/admin/posts";

  return (
    <>
      <h1 className="wpa-title">
        Compare Revisions of “<Link href={`${base}/${p.id}`}>{p.title}</Link>”
      </h1>
      <hr className="wpa-end" />
      <p>
        <Link href={`${base}/${p.id}`}>← Return to editor</Link>
      </p>
      <div className="postbox" style={{ padding: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div>
            <strong>{r.autosave ? "Autosave" : "Revision"} by {r.authorName ?? "unknown"}</strong>, {wpDate(r.createdAt)}
            <br />
            <span className="wpa-desc">Red lines are in the current version only. Green lines are in this revision only.</span>
          </div>
          <form action={restoreRevision.bind(null, r.id)}>
            <button className="button button-primary">Restore This {r.autosave ? "Autosave" : "Revision"}</button>
          </form>
        </div>
        <h2 className="wpa-h2">Title</h2>
        {p.title === r.title ? <p>{r.title}</p> : (
          <>
            <p style={{ background: "#fcf0f1" }}>− {p.title}</p>
            <p style={{ background: "#edfaef" }}>+ {r.title}</p>
          </>
        )}
        <h2 className="wpa-h2">Content</h2>
        <div style={{ fontFamily: "Consolas, monospace", fontSize: 13 }}>
          {d.map((x, i) => (
            <p key={i} style={{ margin: 0, padding: "3px 8px", background: x.t === "del" ? "#fcf0f1" : x.t === "add" ? "#edfaef" : undefined }}>
              {x.t === "del" ? "− " : x.t === "add" ? "+ " : "  "}
              {x.s}
            </p>
          ))}
        </div>
      </div>
      <div className="postbox">
        <div className="postbox-header">
          <h2>All revisions</h2>
        </div>
        <div className="inside">
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {all.map((x) => (
              <li key={x.id} style={{ padding: "3px 0" }}>
                {x.id === r.id ? <strong>{wpDate(x.createdAt)}</strong> : <Link href={`/admin/revisions/${x.id}`}>{wpDate(x.createdAt)}</Link>} · {x.autosave ? "Autosave" : x.authorName}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
