import { XMLParser } from "fast-xml-parser";
import { cleanWpContent, elementorToHtml } from "./wp-content";

/** WordPress eXtended RSS (WXR): the format of WordPress's Tools › Export. */

export type WxrItem = {
  wpId: number;
  type: "post" | "page";
  slug: string;
  title: string;
  content: string;
  excerpt: string;
  status: "published" | "draft" | "pending" | "private";
  date: Date | null;
  author: string | null;
  categories: { slug: string; name: string }[];
  tags: { slug: string; name: string }[];
  featuredImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  comments: { author: string; email: string; url: string; content: string; date: Date | null; approved: boolean }[];
};

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&#0?39;|&#8217;/g, "’").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const literal = (v: string | null | undefined) => (v && !v.includes("%") ? v : null);
const str = (v: unknown) => (v == null ? "" : typeof v === "object" && "#text" in (v as object) ? String((v as { "#text": unknown })["#text"]) : String(v));

function parseDate(gmt: string, local: string) {
  const v = gmt && !gmt.startsWith("0000") ? `${gmt}Z` : local && !local.startsWith("0000") ? local : null;
  const d = v ? new Date(v.replace(" ", "T")) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
}

function bodyFor(raw: string, elementorData: string | undefined) {
  const fromContent = cleanWpContent(raw ?? "");
  const textLen = fromContent.replace(/<[^>]+>/g, "").trim().length;
  if (elementorData && textLen < 200) {
    const fromElementor = elementorToHtml(elementorData);
    if (fromElementor.replace(/<[^>]+>/g, "").trim().length > textLen) return fromElementor;
  }
  return fromContent;
}

export function parseWxr(xml: string): WxrItem[] {
  const parser = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
    processEntities: true,
    isArray: (n) => ["item", "category", "wp:postmeta", "wp:comment"].includes(n),
  });
  const doc = parser.parse(xml);
  const items: Record<string, unknown>[] = doc?.rss?.channel?.item ?? [];
  const metaOf = (it: Record<string, unknown>) =>
    Object.fromEntries(((it["wp:postmeta"] as Record<string, unknown>[]) ?? []).map((m) => [str(m["wp:meta_key"]), str(m["wp:meta_value"])]));
  const attachments = new Map(items.filter((it) => str(it["wp:post_type"]) === "attachment").map((it) => [str(it["wp:post_id"]), str(it["wp:attachment_url"])]));
  const statusMap: Record<string, WxrItem["status"]> = { publish: "published", future: "published", draft: "draft", pending: "pending", private: "private" };

  return items
    .filter((it) => ["post", "page"].includes(str(it["wp:post_type"])) && str(it["wp:status"]) in statusMap)
    .map((it) => {
      const m = metaOf(it);
      const terms = (domain: string) =>
        ((it.category as Record<string, string>[]) ?? [])
          .filter((c) => c["@_domain"] === domain && c["@_nicename"] !== "uncategorized")
          .map((c) => ({ slug: c["@_nicename"], name: decode(str(c)) }));
      const featuredRaw = m._thumbnail_id ? attachments.get(m._thumbnail_id) : undefined;
      return {
        wpId: Number(str(it["wp:post_id"])) || 0,
        type: str(it["wp:post_type"]) as "post" | "page",
        slug: str(it["wp:post_name"]) || `post-${str(it["wp:post_id"])}`,
        title: decode(str(it.title)),
        content: bodyFor(str(it["content:encoded"]), m._elementor_data),
        excerpt: str(it["excerpt:encoded"]),
        status: statusMap[str(it["wp:status"])],
        date: parseDate(str(it["wp:post_date_gmt"]), str(it["wp:post_date"])),
        author: str(it["dc:creator"]) || null,
        categories: terms("category"),
        tags: terms("post_tag"),
        featuredImage: featuredRaw || null,
        seoTitle: literal(m.rank_math_title),
        seoDescription: literal(m.rank_math_description),
        focusKeyword: m.rank_math_focus_keyword || null,
        comments: ((it["wp:comment"] as Record<string, unknown>[]) ?? [])
          .filter((c) => str(c["wp:comment_type"]) === "" || str(c["wp:comment_type"]) === "comment")
          .map((c) => ({
            author: str(c["wp:comment_author"]).slice(0, 120) || "Anonymous",
            email: str(c["wp:comment_author_email"]).slice(0, 200),
            url: str(c["wp:comment_author_url"]).slice(0, 300),
            content: str(c["wp:comment_content"]).replace(/<[^>]+>/g, "").slice(0, 5000),
            date: parseDate(str(c["wp:comment_date_gmt"]), str(c["wp:comment_date"])),
            approved: str(c["wp:comment_approved"]) === "1",
          })),
      } satisfies WxrItem;
    });
}

const x = (s: string | null | undefined) => (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const cdata = (s: string | null | undefined) => `<![CDATA[${(s ?? "").replace(/\]\]>/g, "]]]]><![CDATA[>")}]]>`;
const wpDate = (d: Date | null | undefined) => (d ? d.toISOString().replace("T", " ").slice(0, 19) : "0000-00-00 00:00:00");

export type ExportPost = {
  id: number;
  type: string;
  slug: string;
  title: string;
  content: string;
  excerpt: string | null;
  status: string;
  publishedAt: Date | null;
  authorName: string | null;
  featuredImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  categories: { slug: string; name: string }[];
  tags: { slug: string; name: string }[];
  comments: { id: number; authorName: string; authorEmail: string; authorUrl: string | null; content: string; status: string; createdAt: Date }[];
};

export function buildWxr(opts: { siteTitle: string; siteUrl: string; description: string; posts: ExportPost[]; categories: { slug: string; name: string }[]; tags: { slug: string; name: string }[] }) {
  const status = (s: string) => (s === "published" ? "publish" : s === "trash" ? "trash" : s);
  const abs = (u: string) => (u.startsWith("/") ? `${opts.siteUrl}${u}` : u);
  const out: string[] = [];
  out.push(`<?xml version="1.0" encoding="UTF-8" ?>`);
  out.push(
    `<rss version="2.0" xmlns:excerpt="http://wordpress.org/export/1.2/excerpt/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:wfw="http://wellformedweb.org/CommentAPI/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:wp="http://wordpress.org/export/1.2/">`,
  );
  out.push(`<channel><title>${x(opts.siteTitle)}</title><link>${x(opts.siteUrl)}</link><description>${x(opts.description)}</description><language>en-US</language><wp:wxr_version>1.2</wp:wxr_version><wp:base_site_url>${x(opts.siteUrl)}</wp:base_site_url><wp:base_blog_url>${x(opts.siteUrl)}</wp:base_blog_url>`);
  for (const c of opts.categories) out.push(`<wp:category><wp:category_nicename>${cdata(c.slug)}</wp:category_nicename><wp:category_parent></wp:category_parent><wp:cat_name>${cdata(c.name)}</wp:cat_name></wp:category>`);
  for (const t of opts.tags) out.push(`<wp:tag><wp:tag_slug>${cdata(t.slug)}</wp:tag_slug><wp:tag_name>${cdata(t.name)}</wp:tag_name></wp:tag>`);
  let attachmentId = 900000;
  for (const p of opts.posts) {
    let thumbId: number | null = null;
    if (p.featuredImage) {
      thumbId = ++attachmentId;
      out.push(
        `<item><title>${x(p.featuredImage.split("/").pop())}</title><wp:post_id>${thumbId}</wp:post_id><wp:post_type>${cdata("attachment")}</wp:post_type><wp:status>${cdata("inherit")}</wp:status><wp:post_parent>${p.id}</wp:post_parent><wp:attachment_url>${cdata(abs(p.featuredImage))}</wp:attachment_url></item>`,
      );
    }
    const meta: [string, string | null][] = [
      ["_thumbnail_id", thumbId ? String(thumbId) : null],
      ["rank_math_title", p.seoTitle],
      ["rank_math_description", p.seoDescription],
      ["rank_math_focus_keyword", p.focusKeyword],
    ];
    out.push(`<item>`);
    out.push(`<title>${x(p.title)}</title><link>${x(`${opts.siteUrl}/${p.slug}`)}</link><dc:creator>${cdata(p.authorName ?? "admin")}</dc:creator>`);
    out.push(`<content:encoded>${cdata(p.content)}</content:encoded><excerpt:encoded>${cdata(p.excerpt)}</excerpt:encoded>`);
    out.push(`<wp:post_id>${p.id}</wp:post_id><wp:post_date>${cdata(wpDate(p.publishedAt))}</wp:post_date><wp:post_date_gmt>${cdata(wpDate(p.publishedAt))}</wp:post_date_gmt>`);
    out.push(`<wp:comment_status>${cdata("open")}</wp:comment_status><wp:post_name>${cdata(p.slug)}</wp:post_name><wp:status>${cdata(status(p.status))}</wp:status><wp:post_parent>0</wp:post_parent><wp:post_type>${cdata(p.type)}</wp:post_type>`);
    for (const c of p.categories) out.push(`<category domain="category" nicename="${x(c.slug)}">${cdata(c.name)}</category>`);
    for (const t of p.tags) out.push(`<category domain="post_tag" nicename="${x(t.slug)}">${cdata(t.name)}</category>`);
    for (const [k, v] of meta) if (v) out.push(`<wp:postmeta><wp:meta_key>${cdata(k)}</wp:meta_key><wp:meta_value>${cdata(v)}</wp:meta_value></wp:postmeta>`);
    for (const c of p.comments)
      out.push(
        `<wp:comment><wp:comment_id>${c.id}</wp:comment_id><wp:comment_author>${cdata(c.authorName)}</wp:comment_author><wp:comment_author_email>${cdata(c.authorEmail)}</wp:comment_author_email><wp:comment_author_url>${cdata(c.authorUrl ?? "")}</wp:comment_author_url><wp:comment_date>${cdata(wpDate(c.createdAt))}</wp:comment_date><wp:comment_date_gmt>${cdata(wpDate(c.createdAt))}</wp:comment_date_gmt><wp:comment_content>${cdata(c.content)}</wp:comment_content><wp:comment_approved>${cdata(c.status === "approved" ? "1" : c.status === "spam" ? "spam" : "0")}</wp:comment_approved><wp:comment_type>${cdata("comment")}</wp:comment_type><wp:comment_parent>0</wp:comment_parent></wp:comment>`,
      );
    out.push(`</item>`);
  }
  out.push(`</channel></rss>`);
  return out.join("\n");
}
