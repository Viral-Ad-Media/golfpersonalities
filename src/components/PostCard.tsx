import { Clock } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { Post } from "@/db/schema";
import { formatDate } from "@/lib/format";
import { makeExcerpt } from "@/lib/sanitize";
import { readingMinutes } from "@/lib/toc";

type Cat = { name: string; slug: string } | undefined;

export function PostCard({
  post,
  priority = false,
  featured = false,
  category,
  variant = "card",
}: {
  post: Post;
  priority?: boolean;
  featured?: boolean;
  category?: Cat;
  variant?: "card" | "row" | "overlay";
}) {
  const excerpt = post.excerpt || (post.content ? makeExcerpt(post.content, featured ? 50 : 28) : null);
  const minutes = readingMinutes(post.content ?? "");
  const alt = post.featuredImageAlt || "";

  if (variant === "overlay")
    return (
      <article className="group relative isolate flex min-h-[26rem] flex-col justify-end overflow-hidden rounded-3xl bg-brand-900 text-white shadow-xl">
        {post.featuredImage && (
          <Image src={post.featuredImage} alt={alt} fill priority={priority} sizes="(min-width: 1024px) 60vw, 100vw" className="-z-10 object-cover transition duration-500 group-hover:scale-[1.03]" />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
        <div className="p-6 sm:p-9">
          {category && <span className="mb-3 inline-block rounded-full bg-sun px-3 py-1 text-xs font-extrabold tracking-wide text-ink uppercase">{category.name}</span>}
          <h3 className="font-display text-2xl leading-tight font-extrabold text-balance sm:text-4xl">
            <Link href={`/${post.slug}`} className="after:absolute after:inset-0">
              {post.title}
            </Link>
          </h3>
          {excerpt && <p className="mt-3 line-clamp-2 max-w-2xl text-white/85">{excerpt}</p>}
          <p className="mt-4 flex items-center gap-3 text-xs font-medium text-white/75">
            {post.publishedAt && <time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt)}</time>}
            <span className="inline-flex items-center gap-1">
              <Clock size={13} aria-hidden="true" /> {minutes} min read
            </span>
          </p>
        </div>
      </article>
    );

  if (variant === "row")
    return (
      <article className="group relative flex gap-4 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5 transition hover:shadow-md">
        <div className="relative aspect-square w-28 shrink-0 overflow-hidden rounded-xl bg-brand-50 sm:w-32">
          {post.featuredImage ? (
            <Image src={post.featuredImage} alt={alt} fill sizes="128px" className="object-cover transition duration-300 group-hover:scale-105" />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-3xl text-brand-500/40" aria-hidden="true">
              ⛳
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-col justify-center gap-1.5">
          {category && <span className="text-[11px] font-extrabold tracking-wider text-brand-600 uppercase">{category.name}</span>}
          <h3 className="line-clamp-3 font-display leading-snug font-bold text-ink group-hover:text-brand-700">
            <Link href={`/${post.slug}`} className="after:absolute after:inset-0">
              {post.title}
            </Link>
          </h3>
          <span className="text-xs text-muted">{minutes} min read</span>
        </div>
      </article>
    );

  return (
    <article
      className={`group relative flex flex-col ${featured ? "md:grid md:grid-cols-[3fr_2fr]" : ""} overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-lg`}
    >
      <div className={`relative block aspect-[16/10] overflow-hidden bg-brand-50 ${featured ? "md:aspect-auto md:min-h-80" : ""}`}>
        {post.featuredImage ? (
          <Image
            src={post.featuredImage}
            alt={alt}
            fill
            priority={priority}
            sizes={featured ? "(min-width: 768px) 60vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
            className="object-cover transition duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center font-display text-4xl text-brand-500/40" aria-hidden="true">
            ⛳
          </span>
        )}
        {category && (
          <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-extrabold tracking-wider text-brand-700 uppercase shadow-sm">
            {category.name}
          </span>
        )}
      </div>
      <div className={`flex flex-1 flex-col gap-2 p-5 ${featured ? "md:justify-center md:p-8" : ""}`}>
        <h3 className={`font-display leading-snug font-bold text-ink group-hover:text-brand-700 ${featured ? "text-2xl md:text-3xl" : "text-lg"}`}>
          <Link href={`/${post.slug}`} className="after:absolute after:inset-0">
            {post.title}
          </Link>
        </h3>
        {excerpt && <p className={`text-muted ${featured ? "line-clamp-5" : "line-clamp-3 text-sm"}`}>{excerpt}</p>}
        <p className="mt-auto flex items-center gap-3 pt-2 text-xs font-medium text-muted">
          {post.publishedAt && <time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt)}</time>}
          <span className="inline-flex items-center gap-1">
            <Clock size={13} aria-hidden="true" /> {minutes} min
          </span>
        </p>
      </div>
    </article>
  );
}
