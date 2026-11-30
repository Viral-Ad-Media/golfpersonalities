import { and, asc, desc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { category, comment, post, postCategory, postTag, tag } from "@/db/schema";
import { canManageContent, getSession } from "@/lib/session";
import { bulkPosts, rowAction } from "../_actions/posts";
import { BulkBar } from "./BulkBar";
import { CheckAll } from "./CheckAll";
import { DoneNotice, PageHeader, Pagination, SeoBadge, wpDate } from "./ui";

const PER_PAGE = 20;
type SP = Record<string, string | string[] | undefined>;

export async function PostsList({ type, sp }: { type: "post" | "page"; sp: SP }) {
  const session = await getSession();
  const role = (session?.user.role as string) ?? "";
  const base = type === "page" ? "/admin/pages" : "/admin/posts";
  const noun = type === "page" ? "page" : "post";
  const status = typeof sp.post_status === "string" ? sp.post_status : "all";
  const s = typeof sp.s === "string" ? sp.s.trim() : "";
  const cat = Number(sp.cat) || 0;
  const tagSlug = typeof sp.tag === "string" ? sp.tag : "";
  const seo = typeof sp.seo === "string" ? sp.seo : "";
  const page = Math.max(1, Number(sp.paged) || 1);
  const orderby = typeof sp.orderby === "string" ? sp.orderby : "date";
  const order = sp.order === "asc" ? "asc" : "desc";
  const mine = sp.author === "me" && session ? session.user.id : null;

  const typeCond = eq(post.type, type);
  const conds: (SQL | undefined)[] = [typeCond];
  if (status === "all") conds.push(ne(post.status, "trash"));
  else conds.push(eq(post.status, status));
  if (s) conds.push(or(ilike(post.title, `%${s}%`), ilike(post.content, `%${s}%`), ilike(post.focusKeyword, `%${s}%`)));
  if (cat) conds.push(inArray(post.id, db.select({ id: postCategory.postId }).from(postCategory).where(eq(postCategory.categoryId, cat))));
  if (tagSlug)
    conds.push(
      inArray(post.id, db.select({ id: postTag.postId }).from(postTag).innerJoin(tag, eq(tag.id, postTag.tagId)).where(eq(tag.slug, tagSlug))),
    );
  if (seo === "good") conds.push(sql`${post.seoScore} > 80`);
  if (seo === "ok") conds.push(sql`${post.seoScore} between 51 and 80`);
  if (seo === "bad") conds.push(sql`${post.seoScore} <= 50`);
  if (seo === "none") conds.push(sql`${post.seoScore} is null`);
  if (mine) conds.push(eq(post.authorId, mine));
  const where = and(...conds);

  const sortCol = orderby === "title" ? post.title : orderby === "seo" ? post.seoScore : orderby === "modified" ? post.updatedAt : post.publishedAt;
  const [rows, [{ n: total }], counts, cats] = await Promise.all([
    db
      .select({
        id: post.id,
        title: post.title,
        slug: post.slug,
        status: post.status,
        publishedAt: post.publishedAt,
        updatedAt: post.updatedAt,
        authorName: post.authorName,
        seoScore: post.seoScore,
        focusKeyword: post.focusKeyword,
        featuredImage: post.featuredImage,
      })
      .from(post)
      .where(where)
      .orderBy(order === "asc" ? sql`${sortCol} asc nulls first` : sql`${sortCol} desc nulls last`, asc(post.id))
      .limit(PER_PAGE)
      .offset((page - 1) * PER_PAGE),
    db.select({ n: sql<number>`count(*)::int` }).from(post).where(where),
    db.select({ status: post.status, n: sql<number>`count(*)::int` }).from(post).where(typeCond).groupBy(post.status),
    type === "post" ? db.select({ id: category.id, name: category.name }).from(category).orderBy(category.name) : Promise.resolve([]),
  ]);

  const ids = rows.map((r) => r.id);
  const [catLinks, tagLinks, commentCounts] = ids.length
    ? await Promise.all([
        db.select({ postId: postCategory.postId, id: category.id, name: category.name }).from(postCategory).innerJoin(category, eq(category.id, postCategory.categoryId)).where(inArray(postCategory.postId, ids)),
        db.select({ postId: postTag.postId, slug: tag.slug, name: tag.name }).from(postTag).innerJoin(tag, eq(tag.id, postTag.tagId)).where(inArray(postTag.postId, ids)),
        db.select({ postId: comment.postId, n: sql<number>`count(*)::int`, pending: sql<number>`count(*) filter (where ${comment.status} = 'pending')::int` }).from(comment).where(and(inArray(comment.postId, ids), ne(comment.status, "trash"), ne(comment.status, "spam"))).groupBy(comment.postId),
      ])
    : [[], [], []];

  const count = (st: string) => counts.find((c) => c.status === st)?.n ?? 0;
  const all = counts.filter((c) => c.status !== "trash").reduce((a, c) => a + c.n, 0);
  const views = [
    { key: "all", label: "All", n: all },
    { key: "published", label: "Published", n: count("published") },
    { key: "draft", label: "Drafts", n: count("draft") },
    { key: "pending", label: "Pending", n: count("pending") },
    { key: "private", label: "Private", n: count("private") },
    { key: "trash", label: "Trash", n: count("trash") },
  ].filter((v) => v.key === "all" || v.n > 0);

  const qs = (over: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    const merged = { post_status: status === "all" ? undefined : status, s: s || undefined, cat: cat || undefined, tag: tagSlug || undefined, seo: seo || undefined, orderby: orderby === "date" ? undefined : orderby, order: order === "desc" ? undefined : order, ...over };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "") u.set(k, String(v));
    const q = u.toString();
    return q ? `${base}?${q}` : base;
  };
  const back = qs({ paged: page > 1 ? page : undefined });
  const sortLink = (col: string, label: string) => {
    const active = orderby === col;
    const next = active && order === "desc" ? "asc" : "desc";
    return (
      <Link href={qs({ orderby: col, order: next })}>
        {label} {active ? (order === "asc" ? "▲" : "▼") : ""}
      </Link>
    );
  };

  const formId = `${type}-list`;
  const isTrash = status === "trash";
  const bulkOptions = isTrash
    ? [
        { value: "restore", label: "Restore" },
        { value: "delete", label: "Delete permanently" },
      ]
    : [
        ...(type === "post" ? [{ value: "edit", label: "Edit" }] : []),
        { value: "publish", label: "Publish" },
        { value: "draft", label: "Move to draft" },
        { value: "rescore", label: "Recalculate SEO score" },
        { value: "trash", label: "Move to Trash" },
      ];
  const cols = type === "post" ? 9 : 6;

  return (
    <>
      <PageHeader title={type === "page" ? "Pages" : "Posts"} action={{ href: `${base}/new`, label: type === "page" ? "Add New Page" : "Add New Post" }}>
        {s && <span className="wpa-desc" style={{ marginLeft: 8 }}>Search results for: <strong>{s}</strong></span>}
      </PageHeader>
      <DoneNotice done={sp.done} noun={noun} />

      <ul className="subsubsub">
        {views.map((v) => (
          <li key={v.key}>
            <Link href={v.key === "all" ? base : `${base}?post_status=${v.key}`} className={status === v.key ? "current" : ""}>
              {v.label} <span className="count">({v.n})</span>
            </Link>
          </li>
        ))}
        {canManageContent(role) && (
          <li>
            <Link href={`${base}?author=me`} className={mine ? "current" : ""}>
              Mine
            </Link>
          </li>
        )}
      </ul>

      <form className="search-box" method="get" action={base} role="search">
        {status !== "all" && <input type="hidden" name="post_status" value={status} />}
        <label className="sr-only" htmlFor="post-search-input">
          Search {type === "page" ? "Pages" : "Posts"}
        </label>
        <input type="search" id="post-search-input" name="s" defaultValue={s} />
        <button className="button">Search {type === "page" ? "Pages" : "Posts"}</button>
      </form>

      <form id={`${formId}-filter`} method="get" action={base} hidden>
        {status !== "all" && <input type="hidden" name="post_status" value={status} />}
        {s && <input type="hidden" name="s" value={s} />}
      </form>
      <form id={formId} action={bulkPosts.bind(null, type)}>
        <input type="hidden" name="back" value={back} />
      </form>

      <div className="tablenav top">
        <BulkBar formId={formId} options={bulkOptions} categories={type === "post" ? cats : undefined} />
        <div className="actions">
          {type === "post" && (
            <select name="cat" defaultValue={cat || ""} form={`${formId}-filter`} aria-label="Filter by category">
              <option value="">All Categories</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <select name="seo" defaultValue={seo} form={`${formId}-filter`} aria-label="Filter by SEO score">
            <option value="">All SEO Scores</option>
            <option value="good">Good (81+)</option>
            <option value="ok">OK (51-80)</option>
            <option value="bad">Bad (50 or less)</option>
            <option value="none">No focus keyword</option>
          </select>
          <button className="button" form={`${formId}-filter`}>
            Filter
          </button>
        </div>
        <Pagination total={total} page={page} perPage={PER_PAGE} href={(p) => qs({ paged: p > 1 ? p : undefined })} />
      </div>

      <table className="widefat striped">
        <thead>
          <tr>
            <td className="check-column">
              <CheckAll formId={formId} />
            </td>
            <th scope="col" className="column-title">{sortLink("title", "Title")}</th>
            <th scope="col" className="column-author hide-sm">Author</th>
            {type === "post" && <th scope="col" className="column-categories hide-sm">Categories</th>}
            {type === "post" && <th scope="col" className="column-tags hide-sm">Tags</th>}
            <th scope="col" className="column-comments hide-sm" title="Comments">💬</th>
            <th scope="col" className="column-date">{sortLink("date", "Date")}</th>
            <th scope="col" className="column-seo">{sortLink("seo", "SEO Details")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr className="no-items">
              <td colSpan={cols}>No {noun}s found{isTrash ? " in Trash" : ""}.</td>
            </tr>
          )}
          {rows.map((r) => {
            const edit = `${base}/${r.id}`;
            const cc = commentCounts.find((c) => c.postId === r.id);
            return (
              <tr key={r.id}>
                <th scope="row" className="check-column">
                  <input type="checkbox" name="ids" value={r.id} form={formId} aria-label={`Select ${r.title}`} />
                </th>
                <td className="column-title">
                  <strong>
                    {isTrash ? r.title : <Link href={edit}>{r.title}</Link>}
                    {status === "all" && r.status !== "published" && <span className="post-state"> — {r.status === "pending" ? "Pending" : r.status === "private" ? "Private" : "Draft"}</span>}
                  </strong>
                  <div className="row-actions">
                    {isTrash ? (
                      <>
                        <span>
                          <button formAction={rowAction.bind(null, "restore", r.id, back)} form={formId}>Restore</button>
                        </span>
                        <span className="delete">
                          <button formAction={rowAction.bind(null, "delete", r.id, back)} form={formId}>Delete Permanently</button>
                        </span>
                      </>
                    ) : (
                      <>
                        <span>
                          <Link href={edit}>Edit</Link>
                        </span>
                        <span className="trash">
                          <button formAction={rowAction.bind(null, "trash", r.id, back)} form={formId}>Trash</button>
                        </span>
                        <span>
                          <Link href={`/${r.slug}`} target="_blank">
                            {r.status === "published" ? "View" : "Preview"}
                          </Link>
                        </span>
                      </>
                    )}
                  </div>
                </td>
                <td className="column-author hide-sm">{r.authorName ?? "—"}</td>
                {type === "post" && (
                  <td className="column-categories hide-sm">
                    {catLinks.filter((c) => c.postId === r.id).map((c, i) => (
                      <span key={c.id}>
                        {i > 0 && ", "}
                        <Link href={qs({ cat: c.id, paged: undefined })}>{c.name}</Link>
                      </span>
                    )) }
                    {!catLinks.some((c) => c.postId === r.id) && "—"}
                  </td>
                )}
                {type === "post" && (
                  <td className="column-tags hide-sm">
                    {tagLinks.filter((t) => t.postId === r.id).map((t, i) => (
                      <span key={t.slug}>
                        {i > 0 && ", "}
                        <Link href={qs({ tag: t.slug, paged: undefined })}>{t.name}</Link>
                      </span>
                    ))}
                    {!tagLinks.some((t) => t.postId === r.id) && "—"}
                  </td>
                )}
                <td className="column-comments hide-sm">
                  {cc ? <Link href={`/admin/comments?p=${r.id}`}>{cc.n}{cc.pending ? <span className="wpa-count">{cc.pending}</span> : null}</Link> : "—"}
                </td>
                <td className="column-date">
                  {r.status === "published" ? "Published" : "Last Modified"}
                  <br />
                  {wpDate(r.status === "published" ? r.publishedAt : r.updatedAt)}
                </td>
                <td className="column-seo">
                  <SeoBadge score={r.seoScore} keyword={r.focusKeyword} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="tablenav bottom">
        <Pagination total={total} page={page} perPage={PER_PAGE} href={(p) => qs({ paged: p > 1 ? p : undefined })} />
      </div>
    </>
  );
}
