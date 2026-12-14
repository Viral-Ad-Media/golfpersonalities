import "server-only";
import type { Metadata } from "next";
import type { Post } from "@/db/schema";
import { SITE_URL } from "@/lib/format";
import { makeExcerpt } from "@/lib/sanitize";
import type { Settings } from "@/lib/settings";

const abs = (u: string) => (u.startsWith("http") ? u : `${SITE_URL}${u.startsWith("/") ? "" : "/"}${u}`);

export function fullTitle(title: string, s: Settings) {
  return `${title} ${s.titleSeparator} ${s.siteTitle}`;
}

function robotsFrom(value: string | null | undefined, s: Settings): Metadata["robots"] {
  if (s.discourageSearchEngines) return { index: false, follow: false };
  const v = (value ?? "index,follow").toLowerCase();
  return { index: !v.includes("noindex"), follow: !v.includes("nofollow"), "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 };
}

export function describe(p: Post) {
  return p.seoDescription || p.excerpt || (p.content ? makeExcerpt(p.content, 28) : undefined);
}

/** The branded share card for a post. The version makes each edit a new, long-cacheable URL. */
export function ogCardUrl(p: Pick<Post, "slug" | "updatedAt">) {
  return `/og/${encodeURIComponent(p.slug)}?v=${p.updatedAt.getTime().toString(36)}`;
}

/** Default Open Graph / X image fields for pages without a post (home, blog, archives). */
export function siteSocial(s: Settings, page: { title: string; description?: string; url: string }): Pick<Metadata, "openGraph" | "twitter"> {
  const images = [{ url: s.defaultOgImage, width: 1200, height: 630, alt: s.siteTitle }];
  return {
    openGraph: { type: "website", siteName: s.siteTitle, locale: "en_US", url: page.url, title: page.title, description: page.description, images },
    twitter: { card: "summary_large_image", title: page.title, description: page.description, images: [s.defaultOgImage], site: s.twitterHandle ? `@${s.twitterHandle.replace(/^@/, "")}` : undefined },
  };
}

export function postMetadata(p: Post, s: Settings): Metadata {
  const description = describe(p);
  const title = p.seoTitle || fullTitle(p.title, s);
  // A social image set in the editor wins; otherwise the generated card (title + featured image).
  const image = p.ogImage
    ? { url: p.ogImage, alt: p.featuredImageAlt || p.title }
    : { url: ogCardUrl(p), width: 1200, height: 630, alt: p.title };
  const url = `/${p.slug}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: p.canonicalUrl || url },
    robots: p.status === "published" ? robotsFrom(p.robots, s) : { index: false, follow: false },
    openGraph: {
      type: p.type === "page" ? "website" : "article",
      url,
      siteName: s.siteTitle,
      locale: "en_US",
      title: p.ogTitle || title,
      description: p.ogDescription || description,
      publishedTime: p.publishedAt?.toISOString(),
      modifiedTime: p.updatedAt.toISOString(),
      authors: p.authorName ? [p.authorName] : undefined,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: p.ogTitle || title,
      description: p.ogDescription || description,
      images: [image.url],
      site: s.twitterHandle ? `@${s.twitterHandle.replace(/^@/, "")}` : undefined,
    },
  };
}

/** Rank Math style @graph: Organization, WebSite, WebPage, Article and breadcrumbs. */
export function postJsonLd(p: Post, s: Settings, categories: { name: string; slug: string }[], tags: { name: string }[]) {
  const url = `${SITE_URL}/${p.slug}`;
  const orgId = `${SITE_URL}/#organization`;
  const siteId = `${SITE_URL}/#website`;
  const image = p.featuredImage ? abs(p.featuredImage) : abs(s.defaultOgImage);
  const crumbs = [
    { name: "Home", item: `${SITE_URL}/` },
    ...(p.type === "post" ? [{ name: "Blog", item: `${SITE_URL}/blog` }] : []),
    ...(categories[0] ? [{ name: categories[0].name, item: `${SITE_URL}/category/${categories[0].slug}` }] : []),
    { name: p.title, item: url },
  ];
  const type = p.schemaType || (p.type === "page" ? "WebPage" : s.defaultSchemaType);
  const graph: Record<string, unknown>[] = [
    { "@type": "Organization", "@id": orgId, name: s.organizationName, url: `${SITE_URL}/`, logo: { "@type": "ImageObject", url: abs("/icons/icon-512.png"), width: 512, height: 512 } },
    {
      "@type": "WebSite",
      "@id": siteId,
      url: `${SITE_URL}/`,
      name: s.siteTitle,
      publisher: { "@id": orgId },
      potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/blog?s={search_term_string}`, "query-input": "required name=search_term_string" },
    },
    { "@type": "ImageObject", "@id": `${url}#primaryimage`, url: image, caption: p.featuredImageAlt || p.title },
    {
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.item })),
    },
    {
      "@type": "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: p.seoTitle || p.title,
      description: describe(p),
      isPartOf: { "@id": siteId },
      primaryImageOfPage: { "@id": `${url}#primaryimage` },
      breadcrumb: { "@id": `${url}#breadcrumb` },
      datePublished: p.publishedAt?.toISOString(),
      dateModified: p.updatedAt.toISOString(),
      inLanguage: "en-US",
    },
  ];
  if (type !== "none" && type !== "WebPage") {
    graph.push({
      "@type": type,
      "@id": `${url}#article`,
      headline: p.title.slice(0, 110),
      description: describe(p),
      keywords: p.focusKeyword || undefined,
      articleSection: categories.map((c) => c.name).join(", ") || undefined,
      about: tags.length ? tags.map((t) => ({ "@type": "Thing", name: t.name })) : undefined,
      datePublished: p.publishedAt?.toISOString(),
      dateModified: p.updatedAt.toISOString(),
      author: { "@type": "Person", name: p.authorName || s.organizationName },
      publisher: { "@id": orgId },
      image: { "@id": `${url}#primaryimage` },
      mainEntityOfPage: { "@id": `${url}#webpage` },
      isPartOf: { "@id": `${url}#webpage` },
      inLanguage: "en-US",
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

