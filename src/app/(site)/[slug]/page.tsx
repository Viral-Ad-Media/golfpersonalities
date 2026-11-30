import { CalendarDays, Clock, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CommentForm } from "@/components/CommentForm";
import { JsonLd } from "@/components/JsonLd";
import { PostCard } from "@/components/PostCard";
import { Toc } from "@/components/Toc";
import { WidgetArea } from "@/components/Widgets";
import { getWidgets } from "@/lib/appearance";
import { formatDate } from "@/lib/format";
import { getApprovedComments, getCategoriesForPost, getPostBySlug, getRelatedPosts, getTagsForPost } from "@/lib/posts";
import { postJsonLd, postMetadata } from "@/lib/seo/meta";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { addHeadingIds, readingMinutes } from "@/lib/toc";

const STAFF = ["admin", "editor", "author", "contributor"];

async function loadPost(slug: string) {
  const session = await getSession();
  const isStaff = STAFF.includes(session?.user.role as string);
  return { post: await getPostBySlug(slug, isStaff), session, isStaff };
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [{ post }, settings] = await Promise.all([loadPost(slug), getSettings()]);
  return post ? postMetadata(post, settings) : {};
}

export default async function PostPage({ params }: PageProps<"/[slug]">) {
  await connection();
  const { slug } = await params;
  const { post, session, isStaff } = await loadPost(slug);
  if (!post) notFound();
  if (post.status === "private" && !isStaff) notFound();

  const isPage = post.type === "page";
  const [categories, tags, related, comments, settings, widgets] = await Promise.all([
    getCategoriesForPost(post.id),
    getTagsForPost(post.id),
    isPage ? Promise.resolve([]) : getRelatedPosts(post.id),
    getApprovedComments(post.id),
    getSettings(),
    getWidgets(),
  ]);
  const { html, toc } = addHeadingIds(post.content ?? "");
  const minutes = readingMinutes(html);
  const commentsOpen = settings.commentsEnabled && post.commentStatus === "open" && post.status === "published";
  const sidebar = !isPage && widgets.sidebar.length > 0;

  return (
    <article>
      <JsonLd data={postJsonLd(post, settings, categories, tags)} />
      <header className="relative isolate overflow-hidden bg-brand-900 text-white">
        {post.featuredImage && <Image src={post.featuredImage} alt="" fill priority sizes="100vw" className="-z-10 object-cover opacity-35" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-brand-900 via-brand-900/60 to-transparent" />
        <div className="mx-auto max-w-4xl px-4 pt-16 pb-24 text-center sm:pt-24 sm:pb-32">
          <nav aria-label="Breadcrumb" className="mb-5 text-xs text-white/70">
            <ol className="flex flex-wrap justify-center gap-1.5">
              <li>
                <Link href="/" className="hover:text-white">
                  Home
                </Link>{" "}
                ›
              </li>
              {!isPage && (
                <li>
                  <Link href="/blog" className="hover:text-white">
                    Blog
                  </Link>{" "}
                  ›
                </li>
              )}
              {categories[0] && (
                <li>
                  <Link href={`/category/${categories[0].slug}`} className="hover:text-white">
                    {categories[0].name}
                  </Link>
                </li>
              )}
            </ol>
          </nav>
          {categories.length > 0 && (
            <ul className="mb-4 flex flex-wrap justify-center gap-2">
              {categories.map((c) => (
                <li key={c.id}>
                  <Link href={`/category/${c.slug}`} className="rounded-full bg-brand-500 px-3 py-1 text-xs font-bold tracking-wide uppercase hover:bg-brand-600">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <h1 className="font-display text-3xl leading-tight font-extrabold text-balance sm:text-5xl">{post.title}</h1>
          {!isPage && (
            <p className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-white/80">
              {post.authorName && <span>By {post.authorName}</span>}
              {post.publishedAt && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={15} aria-hidden="true" />
                  <time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt)}</time>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Clock size={15} aria-hidden="true" /> {minutes} min read
              </span>
              {comments.length > 0 && (
                <a href="#comments" className="inline-flex items-center gap-1.5 hover:text-white">
                  <MessageCircle size={15} aria-hidden="true" /> {comments.length}
                </a>
              )}
            </p>
          )}
        </div>
      </header>

      <div className={`relative z-10 mx-auto -mt-14 grid gap-8 px-4 ${sidebar ? "max-w-6xl lg:grid-cols-[minmax(0,1fr)_300px]" : "max-w-3xl"}`}>
        <div className="min-w-0">
          <div className="rounded-2xl bg-white p-6 shadow-lg ring-1 ring-black/5 sm:p-10">
            {post.status !== "published" && (
              <p className="mb-6 rounded-lg bg-sun/40 p-3 text-sm">
                {post.status === "private" ? "Private" : "Draft"} preview, visible to signed-in staff only.{" "}
                <Link className="font-semibold underline" href={`/admin/${isPage ? "pages" : "posts"}/${post.id}`}>
                  Edit
                </Link>
              </p>
            )}
            {post.showToc && <Toc items={toc} />}
            {html ? (
              // Content is sanitized on save and on import (src/lib/sanitize.ts).
              <div
                className="entry-content prose prose-lg max-w-none prose-headings:scroll-mt-24 prose-headings:font-display prose-a:text-brand-700 prose-img:rounded-xl"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            ) : (
              <p className="text-muted">This article hasn&apos;t been restored yet.</p>
            )}
            {tags.length > 0 && (
              <ul className="mt-8 flex flex-wrap gap-2 border-t border-black/5 pt-6 text-sm" aria-label="Tags">
                {tags.map((t) => (
                  <li key={t.id}>
                    <Link href={`/tag/${t.slug}`} className="inline-block rounded-full bg-brand-50 px-3 py-1 text-brand-700 hover:bg-brand-100">
                      #{t.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {isStaff && post.status === "published" && (
              <p className="mt-6 text-right text-sm">
                <Link className="font-semibold text-brand-700 underline" href={`/admin/${isPage ? "pages" : "posts"}/${post.id}`}>
                  Edit {isPage ? "page" : "post"}
                </Link>
              </p>
            )}
          </div>

          {(comments.length > 0 || commentsOpen) && (
            <section id="comments" className="mt-10 scroll-mt-24">
              <h2 className="font-display text-2xl font-bold">
                {comments.length === 0 ? "Comments" : `${comments.length} ${comments.length === 1 ? "comment" : "comments"}`}
              </h2>
              {comments.length > 0 && (
                <ol className="mt-5 space-y-4">
                  {comments.map((c) => (
                    <li key={c.id} className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5 ${c.parentId ? "ml-8" : ""}`}>
                      <p className="flex items-center gap-3 text-sm">
                        <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 font-bold text-brand-700" aria-hidden="true">
                          {c.authorName.slice(0, 1).toUpperCase()}
                        </span>
                        <span>
                          <strong className="block text-ink">
                            {c.authorUrl ? (
                              <a href={c.authorUrl} rel="nofollow ugc noopener" target="_blank" className="hover:underline">
                                {c.authorName}
                              </a>
                            ) : (
                              c.authorName
                            )}
                          </strong>
                          <time className="text-xs text-muted" dateTime={c.createdAt.toISOString()}>
                            {formatDate(c.createdAt)}
                          </time>
                        </span>
                      </p>
                      <p className="mt-3 whitespace-pre-line text-ink/90">{c.content}</p>
                    </li>
                  ))}
                </ol>
              )}
              {commentsOpen && <CommentForm postId={post.id} loggedInAs={session?.user.name || session?.user.email} />}
            </section>
          )}
        </div>
        {sidebar && <WidgetArea widgets={widgets.sidebar} className="space-y-6 lg:sticky lg:top-24 lg:self-start lg:pt-20" />}
      </div>

      {related.length > 0 && (
        <section className="mx-auto mt-16 max-w-6xl px-4">
          <h2 className="mb-6 font-display text-2xl font-bold">Keep reading</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
