import type { NextRequest } from "next/server";
import { imageInfo, renderOgCard, type CardImage } from "@/lib/og/card";
import { getCategoriesForPost, getPostBySlug } from "@/lib/posts";
import { getSettings } from "@/lib/settings";

/**
 * Per-post share card: /og/<slug>?v=<updated-at>. postMetadata() adds the version, so
 * every edit gets a new URL and the CDN can keep each one for a year. The function only
 * runs the first time a URL is requested.
 */
const CACHE = "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400";

async function loadImage(src: string, origin: string): Promise<CardImage | null> {
  try {
    const res = await fetch(new URL(src, origin), { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > 4_000_000) return null;
    const info = imageInfo(buf);
    if (!info) return null;
    return { src: `data:image/${info.type};base64,${Buffer.from(buf).toString("base64")}`, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest, { params }: RouteContext<"/og/[slug]">) {
  const { slug } = await params;
  const [post, settings] = await Promise.all([getPostBySlug(slug).catch(() => null), getSettings()]);

  if (!post || post.status !== "published") {
    const res = await renderOgCard({ title: settings.siteTitle, kicker: "Golf's people, stories & gear" });
    res.headers.set("Cache-Control", "public, max-age=300, s-maxage=3600");
    return res;
  }

  const [cats, image] = await Promise.all([
    getCategoriesForPost(post.id).catch(() => []),
    post.featuredImage ? loadImage(post.featuredImage, req.nextUrl.origin) : Promise.resolve(null),
  ]);
  const res = await renderOgCard({ title: post.title, kicker: cats[0]?.name, image });
  // Unversioned URLs (the editor preview) must show edits right away.
  res.headers.set("Cache-Control", req.nextUrl.searchParams.has("v") ? CACHE : "public, max-age=0, s-maxage=60");
  return res;
}
