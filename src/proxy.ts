import { eq, sql } from "drizzle-orm";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { db } from "@/db";
import { redirect as redirectTable } from "@/db/schema";

/**
 * Applies the redirects managed under SEO › Redirections. The table is read at
 * most once a minute per server instance, so normal page views cost nothing.
 */
type Rule = { id: number; destination: string; statusCode: number };
let cache: { at: number; rules: Map<string, Rule> } | null = null;
const TTL = 60_000;

async function rules() {
  if (cache && Date.now() - cache.at < TTL) return cache.rules;
  try {
    const rows = await db.select({ id: redirectTable.id, source: redirectTable.source, destination: redirectTable.destination, statusCode: redirectTable.statusCode }).from(redirectTable);
    cache = { at: Date.now(), rules: new Map(rows.map((r) => [normalize(r.source), r])) };
  } catch {
    cache = { at: Date.now(), rules: cache?.rules ?? new Map() };
  }
  return cache.rules;
}

function normalize(p: string) {
  let s = p.trim();
  try {
    s = decodeURI(s);
  } catch {}
  s = s.split("?")[0].toLowerCase();
  if (!s.startsWith("/")) s = `/${s}`;
  return s.length > 1 ? s.replace(/\/+$/, "") : s;
}

export async function proxy(req: NextRequest, event: NextFetchEvent) {
  if (!process.env.DATABASE_URL || (req.method !== "GET" && req.method !== "HEAD")) return NextResponse.next();
  const rule = (await rules()).get(normalize(req.nextUrl.pathname));
  if (!rule) return NextResponse.next();
  event.waitUntil(
    db
      .update(redirectTable)
      .set({ hits: sql`${redirectTable.hits} + 1` })
      .where(eq(redirectTable.id, rule.id))
      .then(() => undefined, () => undefined),
  );
  if (rule.statusCode === 410 || rule.statusCode === 451) return new NextResponse("Gone", { status: rule.statusCode });
  const target = new URL(rule.destination, req.url);
  if (target.href === req.nextUrl.href) return NextResponse.next();
  return NextResponse.redirect(target, [301, 302, 307, 308].includes(rule.statusCode) ? rule.statusCode : 301);
}

export const config = {
  matcher: ["/((?!_next/|api/|admin|media/|sign-in|setup|favicon.ico|icon.svg|apple-icon|manifest.webmanifest|icons/|og/|og-default.png|wp-content/).*)"],
};
