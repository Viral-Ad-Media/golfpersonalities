/**
 * HTML builders for the editor's blocks: affiliate product box, gallery,
 * columns, buttons and video embeds. The output only uses tags, classes and
 * attributes the sanitizer allows, and is styled by globals.css on both the
 * site and in the dashboard preview.
 */

export type AffiliateProduct = {
  name: string;
  url: string;
  image: string;
  imageAlt: string;
  price?: string;
  oldPrice?: string;
  rating?: number;
  badge?: string;
  description?: string;
  features?: string[];
  cons?: string[];
  buttonText: string;
  secondaryText?: string;
  secondaryUrl?: string;
  layout: "horizontal" | "vertical" | "compact";
  accent: "green" | "blue" | "orange" | "red" | "black" | "gold";
  buttonStyle: "solid" | "outline" | "pill";
  imageSize: "small" | "medium" | "large";
  rel: "sponsored" | "nofollow" | "dofollow";
  align: "left" | "center";
};

export const DEFAULT_PRODUCT: AffiliateProduct = {
  name: "",
  url: "",
  image: "",
  imageAlt: "",
  price: "",
  oldPrice: "",
  rating: 4.5,
  badge: "Editor's Pick",
  description: "",
  features: [],
  cons: [],
  buttonText: "Check Price",
  secondaryText: "",
  secondaryUrl: "",
  layout: "horizontal",
  accent: "green",
  buttonStyle: "solid",
  imageSize: "medium",
  rel: "sponsored",
  align: "left",
};

export function esc(s: string) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeUrl(u: string) {
  const v = String(u ?? "").trim();
  return /^(https?:\/\/|\/)/i.test(v) ? v : "";
}

function relFor(p: AffiliateProduct) {
  return p.rel === "dofollow" ? "noopener" : `${p.rel} noopener`;
}

export function stars(rating: number) {
  const full = Math.max(0, Math.min(5, Math.round(rating)));
  return "★".repeat(full) + "☆".repeat(5 - full);
}

export function affiliateHtml(p: AffiliateProduct) {
  const url = safeUrl(p.url);
  const img = safeUrl(p.image);
  const rel = relFor(p);
  const data = esc(JSON.stringify(p));
  const cls = `aff-box aff-${p.layout} aff-accent-${p.accent} aff-btn-${p.buttonStyle} aff-img-${p.imageSize} aff-align-${p.align}`;
  const link = (inner: string, extra = "") =>
    url ? `<a href="${esc(url)}" rel="${rel}" target="_blank"${extra}>${inner}</a>` : inner;
  const parts: string[] = [];
  parts.push(`<div class="${cls}" data-aff="${data}">`);
  if (img) {
    parts.push(
      `<div class="aff-media">${link(`<img src="${esc(img)}" alt="${esc(p.imageAlt || p.name)}" />`)}${p.badge ? `<span class="aff-badge">${esc(p.badge)}</span>` : ""}</div>`,
    );
  }
  parts.push(`<div class="aff-body">`);
  if (!img && p.badge) parts.push(`<span class="aff-badge">${esc(p.badge)}</span>`);
  parts.push(`<p class="aff-title">${link(esc(p.name || "Product name"))}</p>`);
  if (p.rating) parts.push(`<p class="aff-rating"><span class="aff-stars">${stars(p.rating)}</span> <span class="aff-score">${p.rating.toFixed(1)}/5</span></p>`);
  if (p.price || p.oldPrice)
    parts.push(
      `<p class="aff-price">${p.price ? `<strong>${esc(p.price)}</strong>` : ""}${p.oldPrice ? ` <s>${esc(p.oldPrice)}</s>` : ""}</p>`,
    );
  if (p.description) parts.push(`<p class="aff-desc">${esc(p.description)}</p>`);
  const feats = (p.features ?? []).filter(Boolean);
  const cons = (p.cons ?? []).filter(Boolean);
  if (feats.length) parts.push(`<ul class="aff-pros">${feats.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`);
  if (cons.length) parts.push(`<ul class="aff-cons">${cons.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`);
  const buttons = [
    url ? `<a class="aff-button" href="${esc(url)}" rel="${rel}" target="_blank">${esc(p.buttonText || "Check Price")}</a>` : "",
    p.secondaryText && safeUrl(p.secondaryUrl ?? "")
      ? `<a class="aff-button aff-button-alt" href="${esc(safeUrl(p.secondaryUrl!))}" rel="${rel}" target="_blank">${esc(p.secondaryText)}</a>`
      : "",
  ].filter(Boolean);
  if (buttons.length) parts.push(`<p class="aff-cta">${buttons.join(" ")}</p>`);
  parts.push(`</div></div>`);
  return parts.join("");
}

export function parseAffiliate(dataAttr: string | null | undefined): AffiliateProduct | null {
  if (!dataAttr) return null;
  try {
    return { ...DEFAULT_PRODUCT, ...JSON.parse(dataAttr) };
  } catch {
    return null;
  }
}

export type GalleryImage = { url: string; alt: string; caption?: string };

export function galleryHtml(images: GalleryImage[], columns = 3, link = false) {
  const items = images
    .map((i) => {
      const img = `<img src="${esc(i.url)}" alt="${esc(i.alt)}" />`;
      return `<figure>${link ? `<a href="${esc(i.url)}">${img}</a>` : img}${i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : ""}</figure>`;
    })
    .join("");
  return `<div class="wp-gallery cols-${Math.min(6, Math.max(1, columns))}">${items}</div>`;
}

export function columnsHtml(count: number) {
  const n = Math.min(4, Math.max(2, count));
  const cols = Array.from({ length: n }, (_, i) => `<div class="wp-column"><p>Column ${i + 1} text…</p></div>`).join("");
  return `<div class="wp-columns cols-${n}">${cols}</div><p></p>`;
}

export type ButtonSpec = { text: string; url: string; style: "fill" | "outline"; color: AffiliateProduct["accent"]; newTab: boolean; rel?: string };

export function buttonsHtml(buttons: ButtonSpec[], align: "left" | "center" | "right" = "left") {
  const html = buttons
    .filter((b) => b.text && safeUrl(b.url))
    .map(
      (b) =>
        `<a class="wp-btn wp-btn-${b.style} wp-btn-${b.color}" href="${esc(safeUrl(b.url))}"${b.newTab ? ` target="_blank"` : ""}${b.rel ? ` rel="${esc(b.rel)}"` : ""}>${esc(b.text)}</a>`,
    )
    .join(" ");
  return `<div class="wp-buttons align-${align}">${html}</div><p></p>`;
}

export function embedHtml(url: string) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `<figure class="wp-embed"><iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="YouTube video" width="560" height="315" allowfullscreen></iframe></figure><p></p>`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return `<figure class="wp-embed"><iframe src="https://player.vimeo.com/video/${vm[1]}" title="Vimeo video" width="560" height="315" allowfullscreen></iframe></figure><p></p>`;
  return "";
}
