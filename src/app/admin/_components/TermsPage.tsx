import { eq, ilike, sql } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { category, post, postCategory, postTag, tag } from "@/db/schema";
import { requireEditor } from "@/lib/session";
import { deleteTerm, deleteTerms, saveTerm } from "../_actions/terms";
import { CheckAll } from "./CheckAll";
import { TermForm } from "./TermForm";
import { DoneNotice } from "./ui";

export async function TermsPage({ tax, sp }: { tax: "category" | "tag"; sp: Record<string, string | string[] | undefined> }) {
  await requireEditor();
  const s = typeof sp.s === "string" ? sp.s : "";
  const isCat = tax === "category";
  const t = isCat ? category : tag;
  const link = isCat ? postCategory : postTag;
  const linkCol = isCat ? postCategory.categoryId : postTag.tagId;
  const rows = await db
    .select({
      id: t.id,
      name: t.name,
      slug: t.slug,
      description: t.description,
      count: sql<number>`count(${post.id}) filter (where ${post.status} <> 'trash')::int`,
    })
    .from(t)
    .leftJoin(link, eq(linkCol, t.id))
    .leftJoin(post, eq(post.id, link.postId))
    .where(s ? ilike(t.name, `%${s}%`) : undefined)
    .groupBy(t.id)
    .orderBy(t.name);
  const parents = isCat ? await db.select({ id: category.id, name: category.name }).from(category).orderBy(category.name) : [];
  const label = isCat ? "Categories" : "Tags";
  const one = isCat ? "Category" : "Tag";
  const base = isCat ? "/admin/categories" : "/admin/tags";
  const formId = `${tax}-terms`;

  return (
    <>
      <h1 className="wpa-title">{label}</h1>
      <hr className="wpa-end" />
      <DoneNotice done={sp.done} noun={one.toLowerCase()} />
      <form className="search-box" method="get" action={base} role="search">
        <input type="search" name="s" defaultValue={s} aria-label={`Search ${label}`} />
        <button className="button">Search {label}</button>
      </form>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(240px, 35%) 1fr", gap: 24, clear: "both", alignItems: "start" }} className="col-wrap">
        <div>
          <h2 className="wpa-h2" style={{ marginTop: 0 }}>Add New {one}</h2>
          <TermForm action={saveTerm.bind(null, tax, null)} parents={isCat ? parents : undefined} one={one} />
        </div>
        <div>
          <form id={formId} action={deleteTerms.bind(null, tax)} />
          <div className="tablenav top">
            <div className="actions">
              <select name="action" form={formId} defaultValue="" aria-label="Bulk actions">
                <option value="">Bulk actions</option>
                <option value="delete">Delete</option>
                <option value="merge">Merge into first selected</option>
              </select>
              <button className="button" form={formId}>
                Apply
              </button>
            </div>
            <div className="tablenav-pages">{rows.length} items</div>
          </div>
          <table className="widefat striped">
            <thead>
              <tr>
                <td className="check-column">
                  <CheckAll formId={formId} />
                </td>
                <th className="column-name">Name</th>
                <th className="hide-sm">Description</th>
                <th>Slug</th>
                <th style={{ width: 60, textAlign: "center" }}>Count</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr className="no-items">
                  <td colSpan={5}>No {label.toLowerCase()} found.</td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id}>
                  <th className="check-column">
                    <input type="checkbox" name="ids" value={r.id} form={formId} aria-label={`Select ${r.name}`} />
                  </th>
                  <td className="column-name">
                    <strong>
                      <Link href={`${base}/${r.id}`}>{r.name}</Link>
                    </strong>
                    <div className="row-actions">
                      <span>
                        <Link href={`${base}/${r.id}`}>Edit</Link>
                      </span>
                      <span className="delete">
                        <button formAction={deleteTerm.bind(null, tax, r.id)} form={formId}>
                          Delete
                        </button>
                      </span>
                      <span>
                        <Link href={isCat ? `/category/${r.slug}` : `/tag/${r.slug}`} target="_blank">
                          View
                        </Link>
                      </span>
                    </div>
                  </td>
                  <td className="hide-sm">{r.description || <span aria-hidden>—</span>}</td>
                  <td>{r.slug}</td>
                  <td style={{ textAlign: "center" }}>
                    <Link href={`/admin/posts?${isCat ? `cat=${r.id}` : `tag=${r.slug}`}`}>{r.count}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="wpa-desc" style={{ marginTop: 10 }}>
            Deleting a {one.toLowerCase()} does not delete the posts in it. Use “Merge” to combine duplicates. To add or remove {label.toLowerCase()} on many posts at once, use Bulk actions › Edit on the Posts screen.
          </p>
        </div>
      </div>
    </>
  );
}
