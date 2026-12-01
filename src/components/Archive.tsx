import Link from "next/link";
import type { Post } from "@/db/schema";
import { PostCard } from "./PostCard";

export function Archive({ kind, name, description, posts, cats }: { kind: "Category" | "Tag"; name: string; description?: string | null; posts: Post[]; cats: Map<number, { name: string; slug: string }> }) {
  const [first, ...rest] = posts;
  return (
    <>
      <section className="bg-gradient-to-b from-brand-50 to-white">
        <div className="mx-auto max-w-6xl px-4 pt-12 pb-8 sm:pt-16">
          <nav aria-label="Breadcrumb" className="text-xs text-muted">
            <Link href="/" className="hover:text-brand-700">
              Home
            </Link>{" "}
            ›{" "}
            <Link href="/blog" className="hover:text-brand-700">
              Blog
            </Link>{" "}
            › {name}
          </nav>
          <p className="mt-4 text-sm font-bold tracking-widest text-brand-600 uppercase">{kind}</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold sm:text-5xl">{kind === "Tag" ? `#${name}` : name}</h1>
          {description && <p className="mt-3 max-w-2xl text-lg text-muted">{description}</p>}
          <p className="mt-3 text-sm text-muted">
            {posts.length} {posts.length === 1 ? "article" : "articles"}
          </p>
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-4">
        {posts.length === 0 ? (
          <p className="mt-8 rounded-2xl bg-brand-50 p-8 text-center text-muted">No published articles here yet.</p>
        ) : (
          <>
            <PostCard post={first} featured priority category={cats.get(first.id)} />
            {rest.length > 0 && (
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((p) => (
                  <PostCard key={p.id} post={p} category={cats.get(p.id)} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
