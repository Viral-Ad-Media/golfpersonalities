import { ArrowRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { JsonLd } from "@/components/JsonLd";
import { PostCard } from "@/components/PostCard";
import { SITE_URL } from "@/lib/format";
import { countPublished, getCategories, getCategoryCovers, getLatestPosts, getPrimaryCategories, getTags } from "@/lib/posts";
import { siteSocial } from "@/lib/seo/meta";
import { getSettings } from "@/lib/settings";

export async function generateMetadata({ searchParams }: PageProps<"/blog">): Promise<Metadata> {
  const sp = await searchParams;
  const s = await getSettings();
  const q = typeof sp.s === "string" ? sp.s : "";
  const page = Number(sp.page) || 1;
  const title = q ? `Search results for “${q}” ${s.titleSeparator} ${s.siteTitle}` : `Golf Blog: Player Profiles, Stories & Gear Guides ${s.titleSeparator} ${s.siteTitle}`;
  const description = "Read the Golf Personalities blog: in-depth profiles of PGA and LPGA stars, their families and careers, plus honest guides to golf equipment and the 19th hole.";
  return {
    ...siteSocial(s, { title, description, url: "/blog" }),
    title: { absolute: title },
    description,
    alternates: { canonical: page > 1 ? `/blog?page=${page}` : "/blog" },
    robots: q ? { index: false, follow: true } : undefined,
  };
}

export default async function BlogPage({ searchParams }: PageProps<"/blog">) {
  await connection();
  const sp = await searchParams;
  const q = typeof sp.s === "string" ? sp.s.trim().slice(0, 100) : "";
  const settings = await getSettings();
  const perPage = Math.max(6, Math.min(48, settings.postsPerPage || 12));
  const page = Math.max(1, Number(sp.page) || 1);
  const showcase = !q && page === 1;
  // The first page opens with a featured story and two side picks.
  const lead = showcase ? 3 : 0;
  const [posts, total, categories, tags, covers] = await Promise.all([
    getLatestPosts(perPage + lead, q ? (page - 1) * perPage : page === 1 ? 0 : (page - 1) * perPage + 3, q),
    countPublished(q),
    getCategories(),
    getTags(),
    getCategoryCovers(),
  ]);
  const cats = await getPrimaryCategories(posts.map((p) => p.id));
  const pages = Math.max(1, Math.ceil(Math.max(0, total - (q ? 0 : 3)) / perPage));
  const [featured, ...rest] = posts;
  const sidePicks = showcase ? rest.slice(0, 2) : [];
  const grid = showcase ? rest.slice(2) : posts;
  const topics = categories.filter((c) => c.count > 0);
  const popularTags = tags.filter((t) => t.count > 0).sort((a, b) => b.count - a.count).slice(0, 14);
  const href = (n: number) => `/blog?${new URLSearchParams({ ...(q ? { s: q } : {}), ...(n > 1 ? { page: String(n) } : {}) })}`.replace(/\?$/, "");

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Blog",
          name: `${settings.siteTitle} Blog`,
          url: `${SITE_URL}/blog`,
          blogPost: posts.slice(0, 10).map((p) => ({ "@type": "BlogPosting", headline: p.title, url: `${SITE_URL}/${p.slug}`, datePublished: p.publishedAt?.toISOString() })),
        }}
      />
      <section className="relative isolate overflow-hidden bg-brand-900 text-white">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(252,239,72,0.18),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(58,166,43,0.45),transparent_60%)]" />
        <svg className="absolute right-0 bottom-0 -z-10 h-full w-1/2 text-white/[0.04]" viewBox="0 0 400 400" aria-hidden="true">
          <circle cx="300" cy="300" r="260" fill="none" stroke="currentColor" strokeWidth="40" />
          <circle cx="300" cy="300" r="160" fill="none" stroke="currentColor" strokeWidth="30" />
        </svg>
        <div className="mx-auto max-w-6xl px-4 pt-14 pb-12 sm:pt-20 sm:pb-16">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-widest text-sun uppercase ring-1 ring-white/15">
            ⛳ The Golf Personalities Blog
          </p>
          <h1 className="mt-5 max-w-3xl font-display text-4xl leading-[1.05] font-extrabold text-balance sm:text-6xl">
            {q ? (
              <>
                Results for <span className="text-sun">“{q}”</span>
              </>
            ) : (
              <>
                The stars, the stories, <span className="text-sun">the gear.</span>
              </>
            )}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-white/80">
            {q
              ? `${total} ${total === 1 ? "article matches" : "articles match"} your search.`
              : "Profiles of golf's biggest names, the families behind them, tour life, and honest equipment guides. Fresh stories every week."}
          </p>
          <form id="search" action="/blog" role="search" className="mt-8 flex max-w-xl items-center gap-2 rounded-full bg-white p-1.5 shadow-lg ring-1 ring-black/5">
            <Search size={20} className="ml-3 shrink-0 text-muted" aria-hidden="true" />
            <label htmlFor="blog-search" className="sr-only">
              Search articles
            </label>
            <input id="blog-search" name="s" type="search" defaultValue={q} placeholder="Search players, gear, tournaments…" className="min-w-0 flex-1 bg-transparent px-1 py-2 text-ink outline-none placeholder:text-muted" />
            <button className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700">Search</button>
          </form>
          {!q && (
            <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4 text-sm">
              <div>
                <dt className="text-white/60">Articles</dt>
                <dd className="font-display text-3xl font-extrabold">{total}</dd>
              </div>
              <div>
                <dt className="text-white/60">Topics</dt>
                <dd className="font-display text-3xl font-extrabold">{topics.length}</dd>
              </div>
              <div>
                <dt className="text-white/60">Updated</dt>
                <dd className="font-display text-3xl font-extrabold">Weekly</dd>
              </div>
            </dl>
          )}
        </div>
      </section>

      <nav aria-label="Topics" className="border-b border-black/5 bg-white">
        <ul className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3 text-sm font-semibold whitespace-nowrap">
          <li>
            <Link href="/blog" aria-current={!q ? "page" : undefined} className="inline-block rounded-full bg-ink px-4 py-1.5 text-white">
              All stories
            </Link>
          </li>
          {topics.map((c) => (
            <li key={c.id}>
              <Link href={`/category/${c.slug}`} className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-4 py-1.5 text-brand-700 hover:bg-brand-100">
                {c.name} <span className="text-xs font-medium text-brand-700/60">{c.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mx-auto max-w-6xl px-4 pt-10">
        {posts.length === 0 && (
          <div className="rounded-3xl bg-brand-50 p-10 text-center">
            <p className="font-display text-2xl font-bold">Nothing found{q ? ` for “${q}”` : ""}.</p>
            <p className="mt-2 text-muted">Try another search, or browse a topic above.</p>
          </div>
        )}

        {showcase && featured && (
          <section aria-labelledby="featured-h" className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <h2 id="featured-h" className="sr-only">
              Featured stories
            </h2>
            <PostCard post={featured} variant="overlay" priority category={cats.get(featured.id)} />
            <div className="flex flex-col gap-4">
              <p className="font-display text-sm font-extrabold tracking-widest text-brand-600 uppercase">Editor&apos;s picks</p>
              {sidePicks.map((p) => (
                <PostCard key={p.id} post={p} variant="row" category={cats.get(p.id)} />
              ))}
              {popularTags.length > 0 && (
                <div className="mt-auto rounded-2xl bg-brand-50 p-5">
                  <p className="mb-3 font-display font-bold">Trending tags</p>
                  <ul className="flex flex-wrap gap-1.5 text-xs">
                    {popularTags.map((t) => (
                      <li key={t.id}>
                        <Link href={`/tag/${t.slug}`} className="inline-block rounded-full bg-white px-2.5 py-1 font-medium text-brand-700 ring-1 ring-brand-100 hover:ring-brand-500">
                          #{t.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {grid.length > 0 && (
          <section aria-labelledby="latest-h" className={showcase ? "mt-16" : ""}>
            <div className="mb-6 flex items-end justify-between gap-4">
              <h2 id="latest-h" className="font-display text-3xl font-extrabold">
                {q ? "Matching articles" : page > 1 ? `Latest stories, page ${page}` : "Latest stories"}
              </h2>
              {pages > 1 && <span className="text-sm text-muted">Page {page} of {pages}</span>}
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {grid.map((p, i) => (
                <PostCard key={p.id} post={p} priority={!showcase && i < 3} category={cats.get(p.id)} />
              ))}
            </div>
          </section>
        )}

        {pages > 1 && (
          <nav aria-label="Pagination" className="mt-12 flex flex-wrap items-center justify-center gap-2">
            {page > 1 && (
              <Link href={href(page - 1)} rel="prev" className="rounded-full px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                ← Newer
              </Link>
            )}
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <Link
                key={n}
                href={href(n)}
                aria-current={n === page ? "page" : undefined}
                className={`grid h-10 w-10 place-items-center rounded-full text-sm font-semibold ${n === page ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700 hover:bg-brand-100"}`}
              >
                {n}
              </Link>
            ))}
            {page < pages && (
              <Link href={href(page + 1)} rel="next" className="rounded-full px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                Older →
              </Link>
            )}
          </nav>
        )}

        {showcase && topics.length > 0 && (
          <section aria-labelledby="topics-h" className="mt-20">
            <h2 id="topics-h" className="mb-6 font-display text-3xl font-extrabold">
              Browse by topic
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {topics.map((c) => (
                <Link
                  key={c.id}
                  href={`/category/${c.slug}`}
                  className="group relative isolate flex min-h-44 flex-col justify-end overflow-hidden rounded-2xl bg-brand-700 p-6 text-white shadow-sm"
                >
                  {covers.get(c.id) && (
                    <Image src={covers.get(c.id)!} alt="" fill sizes="(min-width: 1024px) 33vw, 50vw" className="-z-10 object-cover opacity-50 transition duration-500 group-hover:scale-105 group-hover:opacity-60" />
                  )}
                  <span className="absolute inset-0 -z-10 bg-gradient-to-t from-brand-900/90 to-transparent" />
                  <span className="font-display text-2xl font-extrabold">{c.name}</span>
                  <span className="mt-1 inline-flex items-center gap-1 text-sm text-white/80">
                    {c.count} {c.count === 1 ? "article" : "articles"} <ArrowRight size={15} className="transition group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
