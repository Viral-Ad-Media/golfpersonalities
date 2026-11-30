import type { Metadata } from "next";
import { and, desc, ilike, like, or, sql, type SQL } from "drizzle-orm";
import { Grid3x3, List } from "lucide-react";
import Link from "next/link";
import { db } from "@/db";
import { media } from "@/db/schema";
import { bulkMedia } from "../_actions/media";
import { CheckAll } from "../_components/CheckAll";
import { DoneNotice, PageHeader, Pagination, wpDate } from "../_components/ui";

export const metadata: Metadata = { title: "Media Library" };
const PER_PAGE = 60;

function size(n: number | null) {
  if (!n) return "—";
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
}

export default async function MediaLibrary({ searchParams }: PageProps<"/admin/media">) {
  const sp = await searchParams;
  const mode = sp.mode === "list" ? "list" : "grid";
  const s = typeof sp.s === "string" ? sp.s : "";
  const kind = typeof sp.type === "string" ? sp.type : "";
  const noAlt = sp.alt === "missing";
  const page = Math.max(1, Number(sp.paged) || 1);
  const conds: (SQL | undefined)[] = [];
  if (s) conds.push(or(ilike(media.filename, `%${s}%`), ilike(media.title, `%${s}%`), ilike(media.alt, `%${s}%`)));
  if (kind) conds.push(like(media.mimeType, `${kind}/%`));
  if (noAlt) conds.push(sql`coalesce(${media.alt}, '') = ''`);
  const where = and(...conds);
  const [rows, [{ n }], [{ missing }]] = await Promise.all([
    db
      .select({ id: media.id, url: media.url, filename: media.filename, alt: media.alt, title: media.title, mimeType: media.mimeType, size: media.size, width: media.width, height: media.height, createdAt: media.createdAt })
      .from(media)
      .where(where)
      .orderBy(desc(media.createdAt), desc(media.id))
      .limit(PER_PAGE)
      .offset((page - 1) * PER_PAGE),
    db.select({ n: sql<number>`count(*)::int` }).from(media).where(where),
    db.select({ missing: sql<number>`count(*) filter (where coalesce(${media.alt}, '') = '' and ${media.mimeType} like 'image/%')::int` }).from(media),
  ]);
  const qs = (o: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    const m = { mode: mode === "list" ? "list" : undefined, s: s || undefined, type: kind || undefined, alt: noAlt ? "missing" : undefined, ...o };
    for (const [k, v] of Object.entries(m)) if (v !== undefined && v !== "") u.set(k, String(v));
    return `/admin/media${u.size ? `?${u}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Media Library" action={{ href: "/admin/media/new", label: "Add New Media File" }} />
      <DoneNotice done={sp.done} noun="media file" />
      {missing > 0 && !noAlt && (
        <div className="wpa-notice warning">
          <p>
            {missing} images have no alt text. Alt text helps accessibility and image SEO. <Link href={qs({ alt: "missing" })}>Show them</Link>
          </p>
        </div>
      )}
      <form method="get" action="/admin/media" className="tablenav" style={{ background: "#fff", border: "1px solid #c3c4c7", padding: "8px 10px" }}>
        <Link href={qs({ mode: undefined })} aria-label="Grid view" className="button" aria-current={mode === "grid"} style={mode === "grid" ? { background: "#dcdcde" } : undefined}>
          <Grid3x3 size={16} />
        </Link>
        <Link href={qs({ mode: "list" })} aria-label="List view" className="button" aria-current={mode === "list"} style={mode === "list" ? { background: "#dcdcde" } : undefined}>
          <List size={16} />
        </Link>
        {mode === "list" && <input type="hidden" name="mode" value="list" />}
        <select name="type" defaultValue={kind} aria-label="Filter by type">
          <option value="">All media items</option>
          <option value="image">Images</option>
          <option value="video">Video</option>
          <option value="audio">Audio</option>
          <option value="application">Documents</option>
        </select>
        <label>
          <input type="checkbox" name="alt" value="missing" defaultChecked={noAlt} /> Missing alt text
        </label>
        <button className="button">Filter</button>
        <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
          <input type="search" name="s" defaultValue={s} aria-label="Search media" placeholder="Search media" />
        </span>
      </form>

      {mode === "grid" ? (
        <div className="media-grid">
          {rows.map((m) => (
            <Link key={m.id} href={`/admin/media/${m.id}`} title={m.filename}>
              {m.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.url} alt={m.alt ?? ""} loading="lazy" />
              ) : (
                <span style={{ display: "grid", placeItems: "center", height: "100%", fontSize: 12 }}>{m.filename}</span>
              )}
              {!m.alt && m.mimeType.startsWith("image/") && <span className="media-badge warn">No alt text</span>}
            </Link>
          ))}
          {rows.length === 0 && <p>No media files found.</p>}
        </div>
      ) : (
        <>
          <form id="media-list" action={bulkMedia} />
          <div className="tablenav top">
            <div className="actions">
              <select name="action" form="media-list" aria-label="Bulk actions" defaultValue="">
                <option value="">Bulk actions</option>
                <option value="delete">Delete permanently</option>
              </select>
              <button className="button" form="media-list">
                Apply
              </button>
            </div>
            <Pagination total={n} page={page} perPage={PER_PAGE} href={(p) => qs({ paged: p > 1 ? p : undefined })} />
          </div>
          <table className="widefat striped">
            <thead>
              <tr>
                <td className="check-column">
                  <CheckAll formId="media-list" />
                </td>
                <th className="column-title">File</th>
                <th className="hide-sm">Alt text</th>
                <th className="hide-sm">Size</th>
                <th className="column-date">Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <th className="check-column">
                    <input type="checkbox" name="ids" value={m.id} form="media-list" aria-label={`Select ${m.filename}`} />
                  </th>
                  <td className="column-title" style={{ display: "flex", gap: 10 }}>
                    {m.mimeType.startsWith("image/") && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.url} alt="" width={60} height={60} style={{ objectFit: "cover", width: 60, height: 60 }} loading="lazy" />
                    )}
                    <div>
                      <strong>
                        <Link href={`/admin/media/${m.id}`}>{m.title || m.filename}</Link>
                      </strong>
                      <span className="wpa-desc">{m.filename}</span>
                      <div className="row-actions">
                        <span>
                          <Link href={`/admin/media/${m.id}`}>Edit</Link>
                        </span>
                        <span>
                          <a href={m.url} target="_blank" rel="noreferrer">
                            View
                          </a>
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="hide-sm">{m.alt || <span style={{ color: "#b32d2e" }}>Missing</span>}</td>
                  <td className="hide-sm">
                    {size(m.size)}
                    {m.width ? <span className="wpa-desc">{m.width} × {m.height}</span> : null}
                  </td>
                  <td className="column-date">{wpDate(m.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {mode === "grid" && (
        <div className="tablenav">
          <Pagination total={n} page={page} perPage={PER_PAGE} href={(p) => qs({ paged: p > 1 ? p : undefined })} />
        </div>
      )}
    </>
  );
}
