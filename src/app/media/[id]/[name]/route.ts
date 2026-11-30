import { eq } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";

/** Serves files uploaded through the media library (stored in Postgres). */
export async function GET(_req: Request, ctx: RouteContext<"/media/[id]/[name]">) {
  const { id } = await ctx.params;
  const n = Number(id);
  if (!Number.isInteger(n)) return new Response("Not found", { status: 404 });
  const [m] = await db.select({ data: media.data, mimeType: media.mimeType, filename: media.filename }).from(media).where(eq(media.id, n));
  if (!m?.data) return new Response("Not found", { status: 404 });
  const body = new Uint8Array(m.data);
  return new Response(body, {
    headers: {
      "Content-Type": m.mimeType,
      "Content-Length": String(body.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": `inline; filename="${m.filename.replace(/"/g, "")}"`,
      "X-Content-Type-Options": "nosniff",
      ...(m.mimeType === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } : {}),
    },
  });
}
