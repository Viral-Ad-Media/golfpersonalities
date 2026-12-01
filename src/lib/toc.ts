import { decodeEntities } from "@/lib/seo/analyzer";
import { slugify } from "@/lib/slug";

export type TocItem = { id: string; text: string; level: 2 | 3 };

/**
 * Gives every H2/H3 an id (keeping ones the author set) and returns the
 * headings for a table of contents. Runs on sanitized HTML.
 */
export function addHeadingIds(html: string): { html: string; toc: TocItem[] } {
  const used = new Set<string>();
  const toc: TocItem[] = [];
  const out = html.replace(/<h([23])(\s[^>]*)?>([\s\S]*?)<\/h\1>/gi, (_m, lvl: string, attrs: string | undefined, inner: string) => {
    const text = decodeEntities(inner.replace(/<[^>]+>/g, "")).trim();
    if (!text) return _m;
    const existing = attrs?.match(/\sid="([^"]+)"/)?.[1];
    let id = existing || slugify(text).slice(0, 60) || `section-${toc.length + 1}`;
    if (!existing) {
      const base = id;
      let n = 2;
      while (used.has(id)) id = `${base}-${n++}`;
    }
    used.add(id);
    toc.push({ id, text, level: Number(lvl) as 2 | 3 });
    const rest = (attrs ?? "").replace(/\sid="[^"]*"/, "");
    return `<h${lvl} id="${id}"${rest}>${inner}</h${lvl}>`;
  });
  return { html: out, toc };
}

export function readingMinutes(html: string) {
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}
