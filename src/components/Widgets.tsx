import Link from "next/link";
import type { Widget } from "@/lib/appearance";
import { affiliateHtml } from "@/lib/blocks";
import { formatDate } from "@/lib/format";
import { getCategories, getLatestPosts, getTags } from "@/lib/posts";
import { sanitizePostHtml } from "@/lib/sanitize";

function Box({ title, children, dark }: { title: string; children: React.ReactNode; dark?: boolean }) {
  return (
    <section className={dark ? "" : "rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5"}>
      {title && <h2 className={`mb-3 font-display text-lg font-bold ${dark ? "text-white" : "text-ink"}`}>{title}</h2>}
      {children}
    </section>
  );
}

async function One({ w, dark }: { w: Widget; dark?: boolean }) {
  const link = dark ? "text-white/85 hover:text-white" : "text-ink/85 hover:text-brand-700";
  switch (w.type) {
    case "search":
      return (
        <Box title={w.title} dark={dark}>
          <form action="/blog" role="search" className="flex gap-2">
            <label className="sr-only" htmlFor={`s-${w.id}`}>
              Search articles
            </label>
            <input id={`s-${w.id}`} name="s" type="search" placeholder="Search articles…" className="input" />
            <button className="btn-primary">Search</button>
          </form>
        </Box>
      );
    case "recentPosts": {
      const posts = await getLatestPosts(Math.min(10, Math.max(1, w.count || 5)));
      return (
        <Box title={w.title} dark={dark}>
          <ul className="space-y-3 text-sm">
            {posts.map((p) => (
              <li key={p.id}>
                <Link href={`/${p.slug}`} className={`font-medium ${link}`}>
                  {p.title}
                </Link>
                {p.publishedAt && <span className={`block text-xs ${dark ? "text-white/60" : "text-muted"}`}>{formatDate(p.publishedAt)}</span>}
              </li>
            ))}
          </ul>
        </Box>
      );
    }
    case "categories": {
      const cats = (await getCategories()).filter((c) => c.count > 0);
      return (
        <Box title={w.title} dark={dark}>
          <ul className="space-y-1.5 text-sm">
            {cats.map((c) => (
              <li key={c.id} className="flex justify-between">
                <Link href={`/category/${c.slug}`} className={link}>
                  {c.name}
                </Link>
                <span className={dark ? "text-white/60" : "text-muted"}>{c.count}</span>
              </li>
            ))}
          </ul>
        </Box>
      );
    }
    case "tags": {
      const tags = (await getTags()).filter((t) => t.count > 0).slice(0, 40);
      return (
        <Box title={w.title} dark={dark}>
          <ul className="flex flex-wrap gap-1.5 text-xs">
            {tags.map((t) => (
              <li key={t.id}>
                <Link href={`/tag/${t.slug}`} className={`inline-block rounded-full px-2.5 py-1 ${dark ? "bg-white/10 text-white" : "bg-brand-50 text-brand-700 hover:bg-brand-100"}`}>
                  {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </Box>
      );
    }
    case "text":
      return (
        <Box title={w.title} dark={dark}>
          <div className={`prose prose-sm max-w-none ${dark ? "prose-invert" : ""}`} dangerouslySetInnerHTML={{ __html: sanitizePostHtml(w.html) }} />
        </Box>
      );
    case "product":
      return (
        <Box title={w.title} dark={dark}>
          <div className="widget-product" dangerouslySetInnerHTML={{ __html: sanitizePostHtml(affiliateHtml({ ...w.product, layout: "vertical" })) }} />
        </Box>
      );
  }
}

export async function WidgetArea({ widgets, dark = false, className = "" }: { widgets: Widget[]; dark?: boolean; className?: string }) {
  if (!widgets.length) return null;
  return (
    <div className={className}>
      {widgets.map((w) => (
        <One key={w.id} w={w} dark={dark} />
      ))}
    </div>
  );
}
