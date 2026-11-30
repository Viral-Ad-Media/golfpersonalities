/**
 * On-page SEO analyzer modelled on the checks Rank Math runs in the WordPress
 * editor. It is plain TypeScript with no DOM or Node APIs, so the same code
 * scores a post live in the editor, on save, and in `npm run seo:audit`.
 *
 * The score is out of 100. Each test has a weight; a test can earn part of its
 * weight (content length, keyword density, images). Like Rank Math, 81+ is
 * "good" (green), 51-80 "ok" (orange) and 50 or below "bad" (red).
 */

export type SeoInput = {
  title: string;
  /** SEO title. Falls back to the post title, like Rank Math's %title% default. */
  seoTitle?: string | null;
  seoDescription?: string | null;
  excerpt?: string | null;
  slug: string;
  content: string;
  /** Comma separated. The first keyword is the primary one that is scored. */
  focusKeyword?: string | null;
  featuredImage?: string | null;
  featuredImageAlt?: string | null;
  /** True when the page renders a table of contents. */
  hasToc?: boolean;
  /** Primary focus keywords already used by other posts (lowercase). */
  usedKeywords?: string[];
  /** Host of this site, so absolute links to it count as internal. */
  siteHost?: string;
};

export type SeoGroup = "basic" | "additional" | "title" | "content" | "extra";

export type SeoTest = {
  id: string;
  group: SeoGroup;
  /** Maximum points (0 for informational extra checks). */
  weight: number;
  /** Points earned. */
  score: number;
  status: "pass" | "warn" | "fail";
  message: string;
  tip?: string;
};

export type SeoResult = {
  score: number;
  rating: "good" | "ok" | "bad" | "none";
  keyword: string;
  secondaryKeywords: string[];
  tests: SeoTest[];
  stats: {
    words: number;
    keywordCount: number;
    density: number;
    internalLinks: number;
    externalLinks: number;
    dofollowExternal: number;
    images: number;
    longestParagraph: number;
    seoTitleLength: number;
    descriptionLength: number;
    urlLength: number;
  };
  effectiveTitle: string;
  effectiveDescription: string;
};

export const GROUP_LABELS: Record<SeoGroup, string> = {
  basic: "Basic SEO",
  additional: "Additional",
  title: "Title Readability",
  content: "Content Readability",
  extra: "Content workflow checks",
};

/** Weights per test. Normalised to 100 below. */
const WEIGHTS = {
  keywordInTitle: 36,
  keywordInMetaDescription: 2,
  keywordInPermalink: 5,
  keywordIn10Percent: 3,
  keywordInContent: 3,
  lengthContent: 8,
  keywordInSubheadings: 3,
  keywordInImageAlt: 2,
  keywordDensity: 6,
  lengthPermalink: 4,
  linksHasExternals: 4,
  linksNotAllExternals: 2,
  linksHasInternal: 5,
  keywordNotUsed: 9,
  titleStartWithKeyword: 3,
  titleSentiment: 1,
  titleHasPowerWords: 1,
  titleHasNumber: 1,
  contentHasTOC: 2,
  contentHasShortParagraphs: 3,
  contentHasAssets: 6,
} as const;

const TOTAL_WEIGHT = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);

export const POWER_WORDS = new Set(
  `amazing astonishing awesome best bold brilliant definitive essential exclusive expert extraordinary famous fascinating
  fearless free genius greatest guaranteed hidden honest incredible insane inspiring jaw-dropping legend legendary
  little-known mind-blowing must-have powerful proven rare remarkable revealed secret secrets shocking simple
  smart spectacular staggering stunning surprising timeless top ultimate unbelievable unforgettable unique
  unusual vital winning wonderful iconic inside insider complete untold behind story stories record-breaking
  greatest champion elite essential perfect epic hilarious funny brutal dramatic heartwarming controversial
  controversy shocking scandal`
    .split(/\s+/)
    .filter(Boolean),
);

const POSITIVE_WORDS = `amazing awesome beautiful best brilliant celebrated champion charming epic excellent fantastic
  favorite favourite fun funny glorious good great greatest happy hilarious iconic incredible inspiring legend legendary
  love lovely loving perfect remarkable stunning success successful superb top ultimate unforgettable win winning wins
  wonderful wow essential smart`
  .split(/\s+/)
  .filter(Boolean);
const NEGATIVE_WORDS = `avoid bad brutal controversial controversy crisis disaster fail failure fear hate injury
  mistake mistakes nasty painful scandal shocking struggle terrible tragic ugly warning worst`
  .split(/\s+/)
  .filter(Boolean);
const SENTIMENT_WORDS = new Set([...POSITIVE_WORDS, ...NEGATIVE_WORDS]);

const ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&rsquo;": "'",
  "&lsquo;": "'",
  "&ldquo;": '"',
  "&rdquo;": '"',
  "&ndash;": "-",
  "&mdash;": "-",
  "&hellip;": "...",
  "&lt;": "<",
  "&gt;": ">",
};

export function decodeEntities(s: string) {
  return s
    .replace(/&[a-z#0-9]+;/gi, (m) => ENTITIES[m.toLowerCase()] ?? " ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"');
}

export function htmlToText(html: string) {
  return decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/** Lowercase, apostrophes unified, punctuation turned into spaces. */
function norm(s: string) {
  return decodeEntities(s)
    .toLowerCase()
    .replace(/[‘’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function countWords(text: string) {
  const m = text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
  return m ? m.length : 0;
}

function countPhrase(haystack: string, phrase: string) {
  const h = ` ${norm(haystack)} `;
  const p = ` ${norm(phrase)} `;
  if (p.trim() === "") return 0;
  let n = 0;
  let i = h.indexOf(p);
  while (i !== -1) {
    n++;
    i = h.indexOf(p, i + p.length - 1);
  }
  return n;
}

export function containsPhrase(haystack: string, phrase: string) {
  return countPhrase(haystack, phrase) > 0;
}

function attr(tag: string, name: string) {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(["'])([\\s\\S]*?)\\1`, "i"));
  return m ? decodeEntities(m[2]) : null;
}

export function parseKeywords(value?: string | null) {
  const seen = new Set<string>();
  return (value ?? "")
    .split(",")
    .map((k) => k.trim().replace(/\s+/g, " "))
    .filter((k) => {
      const key = k.toLowerCase();
      if (!k || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function extractHeadings(html: string) {
  return [...html.matchAll(/<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/gi)].map((m) => ({
    level: Number(m[1]),
    attrs: m[2],
    text: htmlToText(m[3]),
  }));
}

function lengthContentScore(words: number) {
  if (words >= 2500) return 1;
  if (words >= 2000) return 0.7;
  if (words >= 1500) return 0.6;
  if (words >= 1000) return 0.4;
  if (words >= 600) return 0.2;
  return 0;
}

function densityScore(d: number) {
  if (d >= 1 && d <= 2.5) return 1;
  if (d >= 0.75 && d < 1) return 0.66;
  if (d >= 0.5 && d < 0.75) return 0.33;
  return 0;
}

export function ratingFor(score: number, hasKeyword = true): SeoResult["rating"] {
  if (!hasKeyword) return "none";
  if (score > 80) return "good";
  if (score > 50) return "ok";
  return "bad";
}

export function analyzeSeo(input: SeoInput): SeoResult {
  const keywords = parseKeywords(input.focusKeyword);
  const keyword = keywords[0] ?? "";
  const secondary = keywords.slice(1);
  const html = input.content ?? "";
  const text = htmlToText(html);
  const words = countWords(text);
  const seoTitle = (input.seoTitle?.trim() || input.title || "").trim();
  const description = (input.seoDescription?.trim() || input.excerpt?.trim() || "").trim();
  const slug = input.slug ?? "";
  const host = (input.siteHost ?? "golfpersonalities.com").replace(/^www\./, "").toLowerCase();

  const headings = extractHeadings(html).filter((h) => h.level >= 2);
  const paragraphs = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => countWords(htmlToText(m[1])));
  const longestParagraph = paragraphs.length ? Math.max(...paragraphs) : words;

  const imgTags = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const videoCount = (html.match(/<(iframe|video)\b/gi) ?? []).length;
  const alts = imgTags.map((t) => attr(t, "alt") ?? "");
  if (input.featuredImage) alts.push(input.featuredImageAlt ?? "");
  const assetCount = imgTags.length + videoCount + (input.featuredImage ? 1 : 0);

  const links = [...html.matchAll(/<a\b([^>]*)>/gi)].map((m) => ({ href: attr(m[0], "href") ?? "", rel: (attr(m[0], "rel") ?? "").toLowerCase() }));
  const isExternal = (href: string) => {
    const m = href.match(/^https?:\/\/([^/?#]+)/i);
    return Boolean(m) && m![1].replace(/^www\./, "").toLowerCase() !== host;
  };
  const external = links.filter((l) => isExternal(l.href));
  const internal = links.filter((l) => l.href && !isExternal(l.href) && !l.href.startsWith("#") && !/^mailto:/i.test(l.href));
  const dofollow = external.filter((l) => !/\b(nofollow|sponsored|ugc)\b/.test(l.rel));

  const keywordCount = keyword ? countPhrase(text, keyword) : 0;
  const kwWords = keyword ? countWords(keyword) : 0;
  const density = words && keyword ? Math.round(((keywordCount * kwWords) / words) * 10000) / 100 : 0;
  const first10 = text.split(/\s+/).slice(0, Math.max(30, Math.ceil(words * 0.1))).join(" ");
  const titleNorm = norm(seoTitle);
  const kwNorm = norm(keyword);
  const kwPos = kwNorm ? titleNorm.indexOf(kwNorm) : -1;
  const titleWords = norm(seoTitle).split(" ");
  const titleWordsRaw = seoTitle.toLowerCase().split(/[^a-z0-9'-]+/);
  const urlLength = slug.length + 1;

  const tests: SeoTest[] = [];
  const add = (id: keyof typeof WEIGHTS, group: SeoGroup, fraction: number, message: string, tip?: string) => {
    const weight = WEIGHTS[id];
    const score = Math.round(weight * fraction * 100) / 100;
    tests.push({ id, group, weight, score, status: fraction >= 1 ? "pass" : fraction > 0 ? "warn" : "fail", message, tip });
  };

  if (!keyword) {
    return {
      score: 0,
      rating: "none",
      keyword,
      secondaryKeywords: secondary,
      tests: [
        { id: "focusKeyword", group: "basic", weight: 0, score: 0, status: "fail", message: "Set a Focus Keyword for this content." },
      ],
      stats: {
        words,
        keywordCount: 0,
        density: 0,
        internalLinks: internal.length,
        externalLinks: external.length,
        dofollowExternal: dofollow.length,
        images: assetCount,
        longestParagraph,
        seoTitleLength: seoTitle.length,
        descriptionLength: description.length,
        urlLength,
      },
      effectiveTitle: seoTitle,
      effectiveDescription: description,
    };
  }

  // Basic SEO
  const inTitle = kwPos !== -1;
  add("keywordInTitle", "basic", inTitle ? 1 : 0, inTitle ? "Hurray! You're using Focus Keyword in the SEO Title." : "Add Focus Keyword to the SEO title.");
  const inDesc = containsPhrase(description, keyword);
  add("keywordInMetaDescription", "basic", inDesc ? 1 : 0, inDesc ? "Focus Keyword used inside SEO Meta Description." : "Add Focus Keyword to your SEO Meta Description.");
  const inUrl = containsPhrase(slug.replace(/-/g, " "), keyword);
  add("keywordInPermalink", "basic", inUrl ? 1 : 0, inUrl ? "Focus Keyword used in the URL." : "Use Focus Keyword in the URL.");
  const in10 = containsPhrase(first10, keyword);
  add("keywordIn10Percent", "basic", in10 ? 1 : 0, in10 ? "Focus Keyword appears in the first 10% of the content." : "Use Focus Keyword at the beginning of your content.");
  add("keywordInContent", "basic", keywordCount > 0 ? 1 : 0, keywordCount > 0 ? "Focus Keyword found in the content." : "Use Focus Keyword in the content.");
  const lc = lengthContentScore(words);
  add(
    "lengthContent",
    "basic",
    lc,
    lc >= 1 ? `Content is ${words} words long. Good job!` : `Content is ${words} words long. Consider using at least 600 words.`,
    "Rank Math gives full marks from 2,500 words and partial marks from 600.",
  );

  // Additional
  const inSub = headings.some((h) => containsPhrase(h.text, keyword));
  add("keywordInSubheadings", "additional", inSub ? 1 : 0, inSub ? "Focus Keyword found in the subheading(s)." : "Use Focus Keyword in subheading(s) like H2, H3, H4, etc.");
  const inAlt = alts.some((a) => containsPhrase(a, keyword));
  add("keywordInImageAlt", "additional", inAlt ? 1 : 0, inAlt ? "Focus Keyword found in image alt attribute(s)." : "Add an image with your Focus Keyword as alt text.");
  const ds = densityScore(density);
  add(
    "keywordDensity",
    "additional",
    ds,
    `Keyword Density is ${density.toFixed(2)}%, the Focus Keyword appears ${keywordCount} time${keywordCount === 1 ? "" : "s"}.${ds < 1 ? (density > 2.5 ? " That's too high." : " Aim for around 1-1.5%.") : ""}`,
  );
  add("lengthPermalink", "additional", urlLength <= 75 ? 1 : 0, `URL is ${urlLength} characters long.${urlLength > 75 ? " Shorten it to 75 or fewer." : " Kudos!"}`);
  add("linksHasExternals", "additional", external.length ? 1 : 0, external.length ? "You're linking to external resources." : "Link out to external resources.");
  add(
    "linksNotAllExternals",
    "additional",
    dofollow.length ? 1 : 0,
    dofollow.length ? "At least one external link with DoFollow found in your content." : "Add DoFollow links pointing to external resources.",
  );
  add("linksHasInternal", "additional", internal.length ? 1 : 0, internal.length ? "You are linking to other resources on your website." : "Add internal links in your content.");
  const used = (input.usedKeywords ?? []).map((k) => k.toLowerCase()).includes(keyword.toLowerCase());
  add("keywordNotUsed", "additional", used ? 0 : 1, used ? "You've used this Focus Keyword before." : "You haven't used this Focus Keyword before.");

  // Title readability
  const nearStart = inTitle && kwPos <= Math.floor(titleNorm.length / 2);
  add(
    "titleStartWithKeyword",
    "title",
    nearStart ? 1 : 0,
    nearStart ? "Focus Keyword used at the beginning of SEO title." : "Use the Focus Keyword near the beginning of SEO title.",
  );
  const sentiment = titleWordsRaw.some((w) => SENTIMENT_WORDS.has(w)) || titleWords.some((w) => SENTIMENT_WORDS.has(w));
  add(
    "titleSentiment",
    "title",
    sentiment ? 1 : 0,
    sentiment ? "Your title has a positive or a negative sentiment." : "Your title doesn't contain a positive or negative sentiment word.",
  );
  const power = titleWordsRaw.some((w) => POWER_WORDS.has(w)) || titleWords.some((w) => POWER_WORDS.has(w));
  add("titleHasPowerWords", "title", power ? 1 : 0, power ? "Your title contains power word(s). Booyah!" : "Add power words to your title.");
  const hasNum = /\d/.test(seoTitle);
  add("titleHasNumber", "title", hasNum ? 1 : 0, hasNum ? "You are using a number in your SEO title." : "Use a number in your SEO title.");

  // Content readability
  const toc = Boolean(input.hasToc) || /class=["'][^"']*\btoc\b/i.test(html);
  add("contentHasTOC", "content", toc ? 1 : 0, toc ? "You seem to be using a Table of Contents to break down your text." : "Use Table of Content to break-down your text.");
  const shortP = longestParagraph <= 120;
  add(
    "contentHasShortParagraphs",
    "content",
    shortP ? 1 : 0,
    shortP ? "You are using short paragraphs." : `Add short and concise paragraphs for better readability (longest is ${longestParagraph} words).`,
  );
  const assets = assetCount >= 4 ? 1 : assetCount === 3 ? 0.85 : assetCount === 2 ? 0.7 : assetCount === 1 ? 0.4 : 0;
  add(
    "contentHasAssets",
    "content",
    assets,
    assetCount ? `Your content contains ${assetCount} image${assetCount === 1 ? "" : "s"} and/or video(s).` : "You are not using rich media like images or videos.",
    "Full marks from 4 images or videos, including the featured image.",
  );

  // Extra checks from the content workflow. These are shown but not scored.
  const extra = (id: string, ok: boolean, message: string) =>
    tests.push({ id, group: "extra", weight: 0, score: 0, status: ok ? "pass" : "warn", message });
  extra("noH1InContent", !/<h1\b/i.test(html), /<h1\b/i.test(html) ? "Content has an H1. The post title is already the H1." : "No extra H1 in the content.");
  extra("seoTitleLength", seoTitle.length > 0 && seoTitle.length <= 60, `SEO title is ${seoTitle.length} characters (keep it to 60).`);
  extra(
    "descriptionLength",
    description.length >= 120 && description.length <= 160,
    `Meta description is ${description.length} characters (aim for 120-160).`,
  );
  const conclusion = html.match(/<h2\b[^>]*>\s*(?:conclusion|final thoughts|final verdict|wrapping up|the bottom line)[\s\S]*$/i);
  extra(
    "keywordInConclusion",
    Boolean(conclusion && containsPhrase(htmlToText(conclusion[0]), keyword)),
    "Focus Keyword is used in a closing section (Conclusion, Final Thoughts, Wrapping Up).",
  );
  if (secondary[0]) {
    extra("secondaryInContent", containsPhrase(text, secondary[0]), `Secondary keyword "${secondary[0]}" is used in the content.`);
  }

  const raw = tests.reduce((a, t) => a + t.score, 0);
  const score = Math.round((raw / TOTAL_WEIGHT) * 100);
  return {
    score,
    rating: ratingFor(score),
    keyword,
    secondaryKeywords: secondary,
    tests,
    stats: {
      words,
      keywordCount,
      density,
      internalLinks: internal.length,
      externalLinks: external.length,
      dofollowExternal: dofollow.length,
      images: assetCount,
      longestParagraph,
      seoTitleLength: seoTitle.length,
      descriptionLength: description.length,
      urlLength,
    },
    effectiveTitle: seoTitle,
    effectiveDescription: description,
  };
}
