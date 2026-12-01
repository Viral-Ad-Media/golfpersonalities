/**
 * Seeds the site's categories, tags, articles and media library.
 *
 * Article text lives in content/articles/<slug>.html. Each file starts with a
 * header comment (see scripts/lib/articles.ts) holding the title, category,
 * excerpt, focus keyword, SEO title and description, featured image and tags.
 *
 * Dates come from content/recovered-posts.json, the post list recovered from
 * the old site's file backup.
 *
 * Admin edits are never overwritten. A post is only updated when its body is
 * empty or still exactly matches a version this script seeded before (the
 * SHA-256 of every seeded body is kept in content/seeded-hashes.json). Pass
 * --force to overwrite regardless.
 *
 *   npm run db:seed
 *   npm run db:seed -- --force
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { and, eq, isNotNull, ne } from "drizzle-orm";
import { db } from "../src/db";
import { category, media, post, postCategory, postTag, tag } from "../src/db/schema";
import { sanitizePostHtml } from "../src/lib/sanitize";
import { analyzeSeo, parseKeywords } from "../src/lib/seo/analyzer";
import { readArticles } from "./lib/articles";

type Recovered = {
  posts: { slug: string; title: string; updatedAt: string | null; featuredImage: string | null }[];
};

const CATEGORIES: { slug: string; name: string; description: string }[] = [
  { slug: "golf", name: "Golf", description: "Profiles and stories about golf's biggest personalities, past and present." },
  { slug: "19th-hole", name: "19th Hole", description: "Golf culture, traditions, slang and the stories told after the round." },
  { slug: "golf-equipment", name: "Golf Equipment", description: "Buying guides for clubs, wedges, carts, training aids and accessories." },
];

const force = process.argv.includes("--force");
const hashesFile = new URL("../content/seeded-hashes.json", import.meta.url);
const publicDir = new URL("../public/", import.meta.url).pathname;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml" };

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
}

async function seedMedia(alts: Map<string, string>) {
  const root = join(publicDir, "wp-content/uploads");
  // sharp ships with Next.js on most hosts; without it, media rows just lack dimensions.
  const sharp = await import("sharp").then((m) => m.default).catch(() => null);
  let added = 0;
  for (const file of walk(root)) {
    const mimeType = MIME[extname(file).toLowerCase()];
    if (!mimeType) continue;
    const url = "/" + relative(publicDir, file).split("\\").join("/");
    let width: number | null = null;
    let height: number | null = null;
    try {
      const m: { width?: number; height?: number } = sharp ? await sharp(file).metadata() : {};
      width = m.width ?? null;
      height = m.height ?? null;
    } catch {
      /* not a readable image; keep without dimensions */
    }
    const filename = file.split("/").pop()!;
    const res = await db
      .insert(media)
      .values({
        url,
        filename,
        mimeType,
        size: statSync(file).size,
        width,
        height,
        title: filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "),
        alt: alts.get(url) ?? null,
      })
      .onConflictDoNothing()
      .returning({ id: media.id });
    added += res.length;
  }
  return added;
}

async function main() {
  const recovered: Recovered = JSON.parse(readFileSync(new URL("../content/recovered-posts.json", import.meta.url), "utf8"));
  const bySlug = new Map(recovered.posts.map((p) => [p.slug, p]));
  const hashes: Record<string, string[]> = JSON.parse(readFileSync(hashesFile, "utf8"));

  const catIds = new Map<string, number>();
  for (const c of CATEGORIES) {
    await db.insert(category).values(c).onConflictDoNothing();
    const [row] = await db.select({ id: category.id, description: category.description }).from(category).where(eq(category.slug, c.slug));
    if (!row.description) await db.update(category).set({ description: c.description }).where(eq(category.id, row.id));
    catIds.set(c.slug, row.id);
  }

  async function tagId(name: string) {
    const slug = slugify(name);
    await db.insert(tag).values({ slug, name }).onConflictDoNothing();
    const [row] = await db.select({ id: tag.id }).from(tag).where(eq(tag.slug, slug));
    return row.id;
  }

  const articles = readArticles();
  const alts = new Map<string, string>();
  const touched: number[] = [];
  let created = 0,
    updated = 0,
    skipped = 0;

  for (const a of articles) {
    const catId = catIds.get(a.category);
    if (!catId) throw new Error(`${a.slug}: unknown category "${a.category}"`);
    const rec = bySlug.get(a.slug);
    const content = sanitizePostHtml(a.body);
    const featuredImage = a.featuredImage ?? rec?.featuredImage ?? a.firstImg;
    const publishedAt = rec?.updatedAt ? new Date(rec.updatedAt) : new Date();
    for (const m of a.body.matchAll(/<img[^>]+src="([^"]+)"[^>]*alt="([^"]*)"/g)) if (m[2]) alts.set(m[1], m[2]);
    if (featuredImage && a.featuredImageAlt) alts.set(featuredImage, a.featuredImageAlt);

    const values = {
      title: a.title,
      excerpt: a.excerpt,
      content,
      featuredImage,
      featuredImageAlt: a.featuredImageAlt,
      focusKeyword: a.focusKeyword,
      seoTitle: a.seoTitle,
      seoDescription: a.seoDescription,
      showToc: true,
      type: "post",
    };

    const [existing] = await db.select({ id: post.id, content: post.content, status: post.status }).from(post).where(eq(post.slug, a.slug));
    let postId: number;
    if (!existing) {
      const [row] = await db
        .insert(post)
        .values({ slug: a.slug, ...values, status: "published", publishedAt })
        .returning({ id: post.id });
      postId = row.id;
      created++;
    } else if (force || !existing.content.trim() || (hashes[a.slug] ?? []).includes(sha(existing.content))) {
      await db
        .update(post)
        .set({ ...values, status: existing.status === "trash" ? "trash" : "published", updatedAt: new Date() })
        .where(eq(post.id, existing.id));
      postId = existing.id;
      updated++;
    } else {
      skipped++;
      continue;
    }

    const h = sha(content);
    hashes[a.slug] = Array.from(new Set([...(hashes[a.slug] ?? []), h]));

    await db.delete(postCategory).where(eq(postCategory.postId, postId));
    await db.insert(postCategory).values({ postId, categoryId: catId });
    await db.delete(postTag).where(eq(postTag.postId, postId));
    for (const t of a.tags) await db.insert(postTag).values({ postId, tagId: await tagId(t) }).onConflictDoNothing();
    touched.push(postId);
  }

  // Score every post we wrote, with the other posts' keywords known so the
  // "focus keyword not used before" check is accurate.
  const kwRows = await db
    .select({ id: post.id, kw: post.focusKeyword })
    .from(post)
    .where(and(isNotNull(post.focusKeyword), ne(post.status, "trash")));
  const scores: number[] = [];
  for (const id of touched) {
    const [p] = await db.select().from(post).where(eq(post.id, id));
    const used = kwRows.filter((r) => r.id !== id).map((r) => parseKeywords(r.kw)[0]?.toLowerCase()).filter(Boolean) as string[];
    const r = analyzeSeo({
      title: p.title,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      excerpt: p.excerpt,
      slug: p.slug,
      content: p.content,
      focusKeyword: p.focusKeyword,
      featuredImage: p.featuredImage,
      featuredImageAlt: p.featuredImageAlt,
      hasToc: p.showToc,
      usedKeywords: used,
      siteHost: "golfpersonalities.com",
    });
    const score = r.keyword ? r.score : null;
    if (score !== null) scores.push(score);
    await db.update(post).set({ seoScore: score }).where(eq(post.id, id));
  }

  // The old site had an unused "equipment" category; remove it if empty.
  const [old] = await db.select({ id: category.id }).from(category).where(eq(category.slug, "equipment"));
  if (old) {
    const [used] = await db.select().from(postCategory).where(eq(postCategory.categoryId, old.id)).limit(1);
    if (!used) await db.delete(category).where(eq(category.id, old.id));
  }

  const mediaAdded = await seedMedia(alts);

  try {
    writeFileSync(hashesFile, JSON.stringify(Object.fromEntries(Object.entries(hashes).sort()), null, 1) + "\n");
  } catch {
    /* read-only filesystem on some build hosts; the hashes are only needed locally */
  }

  const avg = scores.length ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : 0;
  console.log(
    `Articles: ${articles.length}. Created ${created}, updated ${updated}, left alone ${skipped}${skipped ? " (edited in the admin; use --force to overwrite)" : ""}.`,
  );
  console.log(`SEO scores: ${scores.length} scored, average ${avg}, lowest ${scores.length ? Math.min(...scores) : "-"}. Media added: ${mediaAdded}.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
