/**
 * Scores every article in content/articles with the same analyzer the admin
 * uses, and compares it with the version of the article before the SEO
 * rewrite (git commit given by --before, default 47dcf63).
 *
 *   npm run seo:audit                 # table in the terminal
 *   npm run seo:audit -- --md out.md  # also write a Markdown report
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { analyzeSeo } from "../src/lib/seo/analyzer";
import { sanitizePostHtml } from "../src/lib/sanitize";
import { parseArticleSource, readArticles } from "./lib/articles";

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const beforeRef = arg("--before") ?? "47dcf63";
const mdOut = arg("--md");

type Recovered = { posts: { slug: string; featuredImage: string | null }[] };
const recovered: Recovered = JSON.parse(readFileSync(new URL("../content/recovered-posts.json", import.meta.url), "utf8"));
const oldFeatured = new Map(recovered.posts.map((p) => [p.slug, p.featuredImage]));

const articles = readArticles();
const keywords = articles.map((a) => (a.focusKeyword ?? "").split(",")[0].trim().toLowerCase());

const rows = articles.map((a, i) => {
  const used = keywords.filter((_, j) => j !== i);
  const after = analyzeSeo({
    title: a.title,
    seoTitle: a.seoTitle,
    seoDescription: a.seoDescription,
    excerpt: a.excerpt,
    slug: a.slug,
    content: sanitizePostHtml(a.body),
    focusKeyword: a.focusKeyword,
    featuredImage: a.featuredImage ?? oldFeatured.get(a.slug) ?? a.firstImg,
    featuredImageAlt: a.featuredImageAlt,
    hasToc: true,
    usedKeywords: used,
    siteHost: "golfpersonalities.com",
  });
  let before = null as null | ReturnType<typeof analyzeSeo>;
  try {
    const raw = execFileSync("git", ["show", `${beforeRef}:content/articles/${a.slug}.html`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const old = parseArticleSource(a.slug, raw);
    // The old site had no focus keyword, SEO title, meta description or TOC,
    // so score it as it was, with the same focus keyword.
    before = analyzeSeo({
      title: old.title,
      excerpt: old.excerpt,
      slug: a.slug,
      content: sanitizePostHtml(old.body),
      focusKeyword: a.focusKeyword,
      featuredImage: oldFeatured.get(a.slug) ?? null,
      featuredImageAlt: null,
      hasToc: false,
      usedKeywords: used,
      siteHost: "golfpersonalities.com",
    });
  } catch {}
  const missed = after.tests.filter((t) => t.weight > 0 && t.status !== "pass").map((t) => t.id);
  return { slug: a.slug, title: a.seoTitle ?? a.title, keyword: after.keyword, before: before?.score ?? null, beforeWords: before?.stats.words ?? null, after: after.score, words: after.stats.words, density: after.stats.density, images: after.stats.images, missed };
});

const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length));
const pad = (s: string | number, n: number) => String(s).padEnd(n);
console.log(`${pad("Slug", 60)} ${pad("Keyword", 34)} Before  After  Words  Density`);
for (const r of rows) console.log(`${pad(r.slug.slice(0, 59), 60)} ${pad(r.keyword.slice(0, 33), 34)} ${pad(r.before ?? "-", 7)} ${pad(r.after, 6)} ${pad(r.words, 6)} ${r.density}%  ${r.missed.join(" ")}`);
const green = rows.filter((r) => r.after > 80).length;
console.log(`\nAverage before ${avg(rows.map((r) => r.before ?? 0))}, after ${avg(rows.map((r) => r.after))}. ${green}/${rows.length} posts score above 80.`);

if (mdOut) {
  const lines = [
    "# SEO audit: before and after",
    "",
    `Scored with the dashboard's Rank Math-style analyzer (src/lib/seo/analyzer.ts). "Before" is each article as it was at commit ${beforeRef}, scored with the same focus keyword. Green is above 80.`,
    "",
    `**Average score: ${avg(rows.map((r) => r.before ?? 0))} before, ${avg(rows.map((r) => r.after))} after. ${green} of ${rows.length} posts are green.**`,
    "",
    "| Post | Focus keyword | Before | After | Words before → after | Checks not at full marks |",
    "|---|---|---:|---:|---|---|",
    ...rows.map((r) => `| ${r.title.replace(/\|/g, "/")} | ${r.keyword} | ${r.before ?? "–"} | **${r.after}** | ${r.beforeWords ?? "–"} → ${r.words} | ${r.missed.join(", ") || "none"} |`),
    "",
    "Content length only gets full marks from 2,500 words, so a ~1,200 word article keeps a few points in reserve; that is expected.",
  ];
  writeFileSync(mdOut, lines.join("\n") + "\n");
  console.log(`Wrote ${mdOut}`);
}
