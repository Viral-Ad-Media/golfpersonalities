import type { Metadata } from "next";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { comment, post } from "@/db/schema";
import { requireEditor } from "@/lib/session";
import { bulkComments, commentRow } from "../_actions/comments";
import { CheckAll } from "../_components/CheckAll";
import { DoneNotice, Pagination, wpDate } from "../_components/ui";

export const metadata: Metadata = { title: "Comments" };
const PER_PAGE = 20;

export default async function Comments({ searchParams }: PageProps<"/admin/comments">) {
  await requireEditor();
  const sp = await searchParams;
  const status = typeof sp.comment_status === "string" ? sp.comment_status : "all";
  const s = typeof sp.s === "string" ? sp.s : "";
  const postId = Number(sp.p) || 0;
  const page = Math.max(1, Number(sp.paged) || 1);
  const conds: (SQL | undefined)[] = [];
  if (status === "all") conds.push(sql`${comment.status} in ('pending','approved')`);
  else conds.push(eq(comment.status, status));
  if (s) conds.push(or(ilike(comment.content, `%${s}%`), ilike(comment.authorName, `%${s}%`), ilike(comment.authorEmail, `%${s}%`)));
  if (postId) conds.push(eq(comment.postId, postId));
  const where = and(...conds);
  const [rows, [{ n }], counts] = await Promise.all([
    db
      .select({ c: comment, title: post.title, slug: post.slug, postId: post.id })
      .from(comment)
      .innerJoin(post, eq(post.id, comment.postId))
      .where(where)
      .orderBy(desc(comment.createdAt))
      .limit(PER_PAGE)
      .offset((page - 1) * PER_PAGE),
    db.select({ n: sql<number>`count(*)::int` }).from(comment).where(where),
    db.select({ status: comment.status, n: sql<number>`count(*)::int` }).from(comment).groupBy(comment.status),
  ]);
  const cnt = (st: string) => counts.find((c) => c.status === st)?.n ?? 0;
  const views = [
    ["all", "All", cnt("pending") + cnt("approved")],
    ["pending", "Pending", cnt("pending")],
    ["approved", "Approved", cnt("approved")],
    ["spam", "Spam", cnt("spam")],
    ["trash", "Trash", cnt("trash")],
  ] as const;
  const back = `/admin/comments${status !== "all" ? `?comment_status=${status}` : ""}`;
  const formId = "comments-list";
  const bulk =
    status === "trash"
      ? [["restore", "Restore"], ["delete", "Delete permanently"]]
      : status === "spam"
        ? [["notspam", "Not spam"], ["delete", "Delete permanently"]]
        : [["unapprove", "Unapprove"], ["approve", "Approve"], ["spam", "Mark as spam"], ["trash", "Move to Trash"]];

  return (
    <>
      <h1 className="wpa-title">Comments</h1>
      <hr className="wpa-end" />
      <DoneNotice done={sp.done} noun="comment" />
      <ul className="subsubsub">
        {views.map(([k, label, c]) => (
          <li key={k}>
            <Link href={k === "all" ? "/admin/comments" : `/admin/comments?comment_status=${k}`} className={status === k ? "current" : ""}>
              {label} <span className="count">({c})</span>
            </Link>
          </li>
        ))}
      </ul>
      <form className="search-box" method="get" action="/admin/comments" role="search">
        <input type="search" name="s" defaultValue={s} aria-label="Search comments" />
        <button className="button">Search Comments</button>
      </form>
      <form id={formId} action={bulkComments}>
        <input type="hidden" name="back" value={back} />
      </form>
      <div className="tablenav top">
        <div className="actions">
          <select name="action" form={formId} defaultValue="" aria-label="Bulk actions">
            <option value="">Bulk actions</option>
            {bulk.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <button className="button" form={formId}>
            Apply
          </button>
        </div>
        <Pagination total={n} page={page} perPage={PER_PAGE} href={(p) => `${back}${back.includes("?") ? "&" : "?"}paged=${p}`} />
      </div>
      <table className="widefat striped">
        <thead>
          <tr>
            <td className="check-column">
              <CheckAll formId={formId} />
            </td>
            <th style={{ width: "18%" }}>Author</th>
            <th>Comment</th>
            <th className="hide-sm" style={{ width: "18%" }}>In response to</th>
            <th className="column-date hide-sm">Submitted on</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr className="no-items">
              <td colSpan={5}>No comments found.</td>
            </tr>
          )}
          {rows.map(({ c, title, slug, postId: pid }) => (
            <tr key={c.id} style={c.status === "pending" ? { background: "#fef7f1", boxShadow: "inset 4px 0 0 #d63638" } : undefined}>
              <th className="check-column">
                <input type="checkbox" name="ids" value={c.id} form={formId} aria-label={`Select comment by ${c.authorName}`} />
              </th>
              <td>
                <strong>{c.authorName}</strong>
                <br />
                <a href={`mailto:${c.authorEmail}`}>{c.authorEmail}</a>
                {c.authorUrl && (
                  <>
                    <br />
                    <span className="wpa-desc">{c.authorUrl.replace(/^https?:\/\//, "")}</span>
                  </>
                )}
                {c.ip && <span className="wpa-desc" style={{ display: "block" }}>{c.ip}</span>}
              </td>
              <td>
                <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{c.content}</p>
                <div className="row-actions">
                  {c.status === "trash" || c.status === "spam" ? (
                    <>
                      <span>
                        <button form={formId} formAction={commentRow.bind(null, c.status === "spam" ? "notspam" : "restore", c.id, back)}>
                          {c.status === "spam" ? "Not Spam" : "Restore"}
                        </button>
                      </span>
                      <span className="delete">
                        <button form={formId} formAction={commentRow.bind(null, "delete", c.id, back)}>Delete Permanently</button>
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {c.status === "pending" ? (
                          <button form={formId} formAction={commentRow.bind(null, "approve", c.id, back)} style={{ color: "#007017" }}>Approve</button>
                        ) : (
                          <button form={formId} formAction={commentRow.bind(null, "unapprove", c.id, back)} style={{ color: "#996800" }}>Unapprove</button>
                        )}
                      </span>
                      <span className="spam">
                        <button form={formId} formAction={commentRow.bind(null, "spam", c.id, back)}>Spam</button>
                      </span>
                      <span className="trash">
                        <button form={formId} formAction={commentRow.bind(null, "trash", c.id, back)}>Trash</button>
                      </span>
                    </>
                  )}
                </div>
              </td>
              <td className="hide-sm">
                <Link href={`/admin/posts/${pid}`}>{title}</Link>
                <br />
                <Link href={`/${slug}#comments`} target="_blank">
                  View Post
                </Link>
              </td>
              <td className="column-date hide-sm">{wpDate(c.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
