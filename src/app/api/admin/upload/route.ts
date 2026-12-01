import { and, asc, eq, lt } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { media, uploadChunk } from "@/db/schema";
import { auth } from "@/lib/auth";
import { canUpload } from "@/lib/session";

/**
 * Chunked uploads. Vercel caps a request body at about 4.5 MB, so the browser
 * sends files in 3 MB pieces. Pieces are stored in Postgres and joined into a
 * media row when the last piece arrives, which allows files up to MAX_BYTES.
 *
 * Query: uploadId, index, total, filename, type, [replace=mediaId]
 */
export const maxDuration = 60;
const MAX_BYTES = 64 * 1024 * 1024;
const ALLOWED = /^(image\/(jpeg|png|gif|webp|avif|svg\+xml)|video\/(mp4|webm)|audio\/(mpeg|mp4|wav)|application\/pdf)$/;

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session || !canUpload(session.user.role as string)) return NextResponse.json({ error: "Sorry, you are not allowed to upload files." }, { status: 403 });

  const q = req.nextUrl.searchParams;
  const uploadId = q.get("uploadId") ?? "";
  const index = Number(q.get("index"));
  const total = Number(q.get("total"));
  const filename = (q.get("filename") ?? "file").replace(/[^\w.\- ]+/g, "").replace(/\s+/g, "-").slice(0, 120) || "file";
  const type = q.get("type") ?? "";
  const width = Number(q.get("width")) || null;
  const height = Number(q.get("height")) || null;
  if (!/^[\w-]{8,64}$/.test(uploadId) || !Number.isInteger(index) || !Number.isInteger(total) || index < 0 || total < 1 || index >= total || total > 30)
    return NextResponse.json({ error: "Bad upload request." }, { status: 400 });
  if (!ALLOWED.test(type)) return NextResponse.json({ error: "Sorry, this file type is not permitted." }, { status: 415 });

  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > 3.5 * 1024 * 1024) return NextResponse.json({ error: "Chunk too large." }, { status: 413 });
  await db.insert(uploadChunk).values({ uploadId, idx: index, data: buf }).onConflictDoNothing();

  if (index < total - 1) return NextResponse.json({ ok: true, received: index });

  const parts = await db.select().from(uploadChunk).where(eq(uploadChunk.uploadId, uploadId)).orderBy(asc(uploadChunk.idx));
  if (parts.length !== total) return NextResponse.json({ error: "Upload incomplete, please retry." }, { status: 409 });
  const data = Buffer.concat(parts.map((p) => Buffer.from(p.data)));
  await db.delete(uploadChunk).where(eq(uploadChunk.uploadId, uploadId));
  // Clean up abandoned uploads older than a day.
  await db.delete(uploadChunk).where(lt(uploadChunk.createdAt, new Date(Date.now() - 86_400_000)));
  if (data.length > MAX_BYTES) return NextResponse.json({ error: "File is larger than 64 MB." }, { status: 413 });

  const title = filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
  const [row] = await db
    .insert(media)
    .values({ url: `pending-${uploadId}`, filename, mimeType: type, size: data.length, width, height, title, data, uploadedBy: session.user.id })
    .returning({ id: media.id });
  const url = `/media/${row.id}/${encodeURIComponent(filename)}`;
  await db.update(media).set({ url }).where(and(eq(media.id, row.id)));
  return NextResponse.json({ ok: true, media: { id: row.id, url, filename, alt: "", title, mimeType: type, width, height, size: data.length } });
}
