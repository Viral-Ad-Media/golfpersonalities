import type { Metadata } from "next";
import { eq, ilike, or } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { media, post } from "@/db/schema";
import { SITE_URL } from "@/lib/format";
import { deleteMedia } from "../../_actions/media";
import { wpDate } from "../../_components/ui";
import { MediaDetails } from "./MediaDetails";

export const metadata: Metadata = { title: "Edit Media" };

export default async function EditMedia({ params }: PageProps<"/admin/media/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [m] = await db
    .select({ id: media.id, url: media.url, filename: media.filename, alt: media.alt, title: media.title, caption: media.caption, mimeType: media.mimeType, size: media.size, width: media.width, height: media.height, createdAt: media.createdAt })
    .from(media)
    .where(eq(media.id, id));
  if (!m) notFound();
  const usedIn = await db
    .select({ id: post.id, title: post.title, type: post.type })
    .from(post)
    .where(or(eq(post.featuredImage, m.url), ilike(post.content, `%${m.url}%`)))
    .limit(20);

  return (
    <>
      <h1 className="wpa-title">Edit Media</h1>
      <Link href="/admin/media/new" className="wpa-page-title-action">
        Add New Media File
      </Link>
      <hr className="wpa-end" />
      <MediaDetails item={{ ...m, createdAt: wpDate(m.createdAt) }} absoluteUrl={m.url.startsWith("/") ? `${SITE_URL}${m.url}` : m.url} />
      <div className="postbox" style={{ marginTop: 20 }}>
        <div className="postbox-header">
          <h2>Used in</h2>
        </div>
        <div className="inside">
          {usedIn.length ? (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {usedIn.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/${p.type === "page" ? "pages" : "posts"}/${p.id}`}>{p.title}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="wpa-desc">Not used in any post or page yet.</p>
          )}
        </div>
      </div>
      <form action={deleteMedia.bind(null, m.id)}>
        <button className="button-link button-link-delete">Delete permanently</button>
      </form>
    </>
  );
}
