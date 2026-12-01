import type { Metadata } from "next";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { FileText, MessageSquare, Pin, Search } from "lucide-react";
import Link from "next/link";
import { db } from "@/db";
import { comment, media, post } from "@/db/schema";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { QuickDraft } from "./_components/QuickDraft";
import { Notice, Postbox, SeoBadge, wpDate } from "./_components/ui";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const session = await getSession();
  const [settings, counts, [mediaCount], commentCounts, recent, scheduled, recentComments, seoRows, drafts] = await Promise.all([
    getSettings(),
    db.select({ type: post.type, status: post.status, n: sql<number>`count(*)::int` }).from(post).groupBy(post.type, post.status),
    db.select({ n: sql<number>`count(*)::int` }).from(media),
    db.select({ status: comment.status, n: sql<number>`count(*)::int` }).from(comment).groupBy(comment.status),
    db.select({ id: post.id, title: post.title, publishedAt: post.publishedAt }).from(post).where(and(eq(post.status, "published"), eq(post.type, "post"), sql`${post.publishedAt} <= now()`)).orderBy(desc(post.publishedAt)).limit(5),
    db.select({ id: post.id, title: post.title, publishedAt: post.publishedAt }).from(post).where(and(eq(post.status, "published"), sql`${post.publishedAt} > now()`)).orderBy(post.publishedAt).limit(5),
    db.select({ id: comment.id, authorName: comment.authorName, content: comment.content, status: comment.status, postId: comment.postId, title: post.title }).from(comment).innerJoin(post, eq(post.id, comment.postId)).where(ne(comment.status, "trash")).orderBy(desc(comment.createdAt)).limit(5),
    db.select({ id: post.id, title: post.title, seoScore: post.seoScore, focusKeyword: post.focusKeyword }).from(post).where(and(ne(post.status, "trash"), eq(post.type, "post"))).orderBy(sql`${post.seoScore} asc nulls first`),
    db.select({ id: post.id, title: post.title, updatedAt: post.updatedAt }).from(post).where(and(eq(post.status, "draft"), eq(post.authorId, session?.user.id ?? ""))).orderBy(desc(post.updatedAt)).limit(3),
  ]);

  const n = (type: string, status?: string) => counts.filter((c) => c.type === type && (status ? c.status === status : c.status !== "trash")).reduce((a, c) => a + c.n, 0);
  const cn = (s: string) => commentCounts.find((c) => c.status === s)?.n ?? 0;
  const scored = seoRows.filter((r) => r.seoScore != null);
  const good = scored.filter((r) => r.seoScore! > 80).length;
  const ok = scored.filter((r) => r.seoScore! > 50 && r.seoScore! <= 80).length;
  const bad = scored.filter((r) => r.seoScore! <= 50).length;
  const none = seoRows.length - scored.length;
  const avg = scored.length ? Math.round(scored.reduce((a, r) => a + r.seoScore!, 0) / scored.length) : 0;
  const total = Math.max(1, seoRows.length);

  return (
    <>
      <h1 className="wpa-title">Dashboard</h1>
      <hr className="wpa-end" />
      {sp.error === "cap" && <Notice type="error">Sorry, you are not allowed to access that page.</Notice>}

      <div className="dash-welcome">
        <h2>Welcome to {settings.siteTitle}!</h2>
        <p className="wpa-desc">Here are some links to get you started.</p>
        <div className="cols">
          <div>
            <h3>Get Started</h3>
            <Link href="/admin/posts/new" className="button button-primary button-large">
              Write your first post
            </Link>
            <p>
              or, <Link href="/admin/settings">change your site settings</Link>
            </p>
          </div>
          <div>
            <h3>Next Steps</h3>
            <ul>
              <li>
                <Pin size={16} /> <Link href="/admin/posts/new">Write a blog post</Link>
              </li>
              <li>
                <FileText size={16} /> <Link href="/admin/pages/new">Add an About page</Link>
              </li>
              <li>
                <Search size={16} /> <Link href="/admin/seo">Review SEO scores</Link>
              </li>
            </ul>
          </div>
          <div>
            <h3>More Actions</h3>
            <ul>
              <li>
                <Link href="/admin/appearance/menus">Manage menus</Link>
              </li>
              <li>
                <Link href="/admin/appearance/widgets">Manage widgets</Link>
              </li>
              <li>
                <Link href="/">View your site</Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="dash-grid">
        <div>
          <Postbox title="At a Glance">
            <ul className="glance">
              <li>
                <Link href="/admin/posts">
                  <Pin size={16} /> {n("post")} Posts
                </Link>
              </li>
              <li>
                <Link href="/admin/pages">
                  <FileText size={16} /> {n("page")} Pages
                </Link>
              </li>
              <li>
                <Link href="/admin/comments">
                  <MessageSquare size={16} /> {cn("approved")} Comments
                </Link>
              </li>
              <li>
                <Link href="/admin/comments?comment_status=pending">{cn("pending")} in moderation</Link>
              </li>
              <li>
                <Link href="/admin/media">{mediaCount?.n ?? 0} Media items</Link>
              </li>
              <li>
                <Link href="/admin/posts?post_status=draft">{n("post", "draft")} Drafts</Link>
              </li>
            </ul>
            <p className="wpa-desc" style={{ marginTop: 12 }}>
              Search engines are {settings.discourageSearchEngines ? <strong>discouraged</strong> : "allowed"} to index this site.
            </p>
          </Postbox>

          <Postbox title="Activity">
            {scheduled.length > 0 && (
              <>
                <h3 style={{ fontSize: 14, margin: "0 0 6px" }}>Publishing Soon</h3>
                <ul className="activity-list">
                  {scheduled.map((p) => (
                    <li key={p.id}>
                      <span>{wpDate(p.publishedAt)}</span>
                      <Link href={`/admin/posts/${p.id}`}>{p.title}</Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h3 style={{ fontSize: 14, margin: "8px 0 6px" }}>Recently Published</h3>
            <ul className="activity-list">
              {recent.map((p) => (
                <li key={p.id}>
                  <span>{wpDate(p.publishedAt)}</span>
                  <Link href={`/admin/posts/${p.id}`}>{p.title}</Link>
                </li>
              ))}
            </ul>
            <h3 style={{ fontSize: 14, margin: "12px 0 6px" }}>Recent Comments</h3>
            {recentComments.length === 0 ? (
              <p className="wpa-desc">No comments yet.</p>
            ) : (
              <ul className="activity-list">
                {recentComments.map((c) => (
                  <li key={c.id} style={{ gridTemplateColumns: "1fr" }}>
                    <span>
                      From <strong>{c.authorName}</strong> on <Link href={`/admin/posts/${c.postId}`}>{c.title}</Link>
                      {c.status === "pending" && <span className="post-state"> [Pending]</span>}
                      <br />
                      <span style={{ color: "#1d2327" }}>{c.content.slice(0, 120)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p style={{ marginTop: 8 }}>
              <Link href="/admin/comments">All</Link> | <Link href="/admin/comments?comment_status=pending">Pending ({cn("pending")})</Link> |{" "}
              <Link href="/admin/comments?comment_status=approved">Approved ({cn("approved")})</Link> | <Link href="/admin/comments?comment_status=spam">Spam ({cn("spam")})</Link>
            </p>
          </Postbox>
        </div>

        <div>
          <Postbox title="SEO Overview">
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontSize: 36, fontWeight: 600 }}>{avg}</span>
              <span className="wpa-desc">average SEO score across {scored.length} posts</span>
            </div>
            <div className="seo-dist" role="img" aria-label={`${good} good, ${ok} ok, ${bad} bad, ${none} without keyword`}>
              <span style={{ width: `${(good / total) * 100}%`, background: "#10ac84" }} />
              <span style={{ width: `${(ok / total) * 100}%`, background: "#f5a623" }} />
              <span style={{ width: `${(bad / total) * 100}%`, background: "#ed5e5e" }} />
            </div>
            <ul className="glance">
              <li>
                <Link href="/admin/posts?seo=good"><span className="seo-badge good">{good}</span> Good (81+)</Link>
              </li>
              <li>
                <Link href="/admin/posts?seo=ok"><span className="seo-badge ok">{ok}</span> OK (51-80)</Link>
              </li>
              <li>
                <Link href="/admin/posts?seo=bad"><span className="seo-badge bad">{bad}</span> Needs work</Link>
              </li>
              <li>
                <Link href="/admin/posts?seo=none"><span className="seo-badge">{none}</span> No keyword</Link>
              </li>
            </ul>
            <h3 style={{ fontSize: 14, margin: "14px 0 6px" }}>Lowest scores</h3>
            <ul className="activity-list">
              {seoRows.slice(0, 5).map((r) => (
                <li key={r.id} style={{ gridTemplateColumns: "1fr auto" }}>
                  <Link href={`/admin/posts/${r.id}`}>{r.title}</Link>
                  <SeoBadge score={r.seoScore} />
                </li>
              ))}
            </ul>
          </Postbox>

          <Postbox title="Quick Draft">
            <QuickDraft />
            {drafts.length > 0 && (
              <>
                <h3 style={{ fontSize: 14, margin: "14px 0 6px" }}>Your Recent Drafts</h3>
                <ul className="activity-list">
                  {drafts.map((d) => (
                    <li key={d.id}>
                      <span>{wpDate(d.updatedAt)}</span>
                      <Link href={`/admin/posts/${d.id}`}>{d.title}</Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Postbox>
        </div>
      </div>
    </>
  );
}
