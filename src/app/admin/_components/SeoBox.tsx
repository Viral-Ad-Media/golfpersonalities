"use client";

import { ChevronDown, ChevronUp, Code2, Settings2, Share2, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { analyzeSeo, GROUP_LABELS, parseKeywords, type SeoGroup, type SeoInput } from "@/lib/seo/analyzer";

export type SeoFields = {
  focusKeyword: string;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  robots: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  schemaType: string;
};

function LenBar({ len, min, max }: { len: number; min: number; max: number }) {
  const pct = Math.min(100, (len / max) * 100);
  const color = len === 0 ? "#dcdcde" : len < min ? "#f5a623" : len <= max ? "#10ac84" : "#ed5e5e";
  return (
    <div className="rm-len" aria-hidden>
      <span style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

function highlight(text: string, kw: string): ReactNode {
  if (!kw) return text;
  const i = text.toLowerCase().indexOf(kw.toLowerCase());
  if (i === -1) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + kw.length)}</mark>
      {text.slice(i + kw.length)}
    </>
  );
}

/**
 * The SEO meta box under the editor: snippet preview and editor, focus
 * keywords, a live 0-100 score, grouped checks, plus advanced/schema/social tabs.
 */
export function SeoBox({
  input,
  fields,
  setField,
  siteUrl,
  siteTitle,
  separator,
}: {
  input: Omit<SeoInput, "focusKeyword" | "seoTitle" | "seoDescription">;
  fields: SeoFields;
  setField: (k: keyof SeoFields, v: string) => void;
  siteUrl: string;
  siteTitle: string;
  separator: string;
}) {
  const [tab, setTab] = useState<"general" | "advanced" | "schema" | "social">("general");
  const [kwDraft, setKwDraft] = useState("");
  const [open, setOpen] = useState<Record<SeoGroup, boolean>>({ basic: true, additional: true, title: true, content: true, extra: false });
  const [editSnippet, setEditSnippet] = useState(false);

  const result = useMemo(
    () => analyzeSeo({ ...input, focusKeyword: fields.focusKeyword, seoTitle: fields.seoTitle, seoDescription: fields.seoDescription }),
    [input, fields.focusKeyword, fields.seoTitle, fields.seoDescription],
  );
  const keywords = parseKeywords(fields.focusKeyword);
  const title = `${result.effectiveTitle} ${separator} ${siteTitle}`;
  const desc = result.effectiveDescription || "Add a meta description. Search engines show it under the title.";
  const host = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");

  function addKeyword(v: string) {
    const next = [...keywords, ...parseKeywords(v)].slice(0, 5);
    setField("focusKeyword", next.join(", "));
    setKwDraft("");
  }
  function removeKeyword(i: number) {
    setField("focusKeyword", keywords.filter((_, j) => j !== i).join(", "));
  }

  const groups: SeoGroup[] = ["basic", "additional", "title", "content", "extra"];

  return (
    <div className="postbox rm-box" id="seo-box">
      <div className="rm-head">
        <h2>SEO</h2>
        <span className={`rm-score ${result.rating}`} aria-live="polite">
          {result.keyword ? `${result.score} / 100` : "Not set"}
        </span>
      </div>
      <div className="rm-tabs" role="tablist">
        {(
          [
            ["general", "General", <Settings2 key="g" size={15} />],
            ["advanced", "Advanced", <SlidersHorizontal key="a" size={15} />],
            ["schema", "Schema", <Code2 key="s" size={15} />],
            ["social", "Social", <Share2 key="so" size={15} />],
          ] as const
        ).map(([k, label, icon]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>
            {icon} {label}
          </button>
        ))}
      </div>

      <div className="rm-panel" hidden={tab !== "general"}>
        <div className="rm-snippet">
          <div className="url">
            <span className="fav">⛳</span>
            <span>
              {siteTitle}
              <br />
              <span style={{ color: "#4d5156", fontSize: 12 }}>
                {host} › {input.slug}
              </span>
            </span>
          </div>
          <div className="title">{highlight(title.length > 65 ? title.slice(0, 62) + "..." : title, result.keyword)}</div>
          <div className="desc">{highlight(desc.length > 160 ? desc.slice(0, 157) + "..." : desc, result.keyword)}</div>
        </div>
        <button type="button" className="button" style={{ marginTop: 10 }} onClick={() => setEditSnippet((v) => !v)}>
          {editSnippet ? "Close" : "Edit Snippet"}
        </button>
        {editSnippet && (
          <div>
            <div className="rm-field">
              <label htmlFor="seoTitle">
                <span>Title</span>
                <span className="wpa-desc">
                  {result.stats.seoTitleLength} / 60 (characters)
                </span>
              </label>
              <input id="seoTitle" type="text" value={fields.seoTitle} placeholder={input.title} onChange={(e) => setField("seoTitle", e.target.value)} />
              <LenBar len={result.stats.seoTitleLength} min={30} max={60} />
            </div>
            <div className="rm-field">
              <label htmlFor="permalink-mirror">
                <span>Permalink</span>
                <span className="wpa-desc">{result.stats.urlLength} / 75 (characters)</span>
              </label>
              <input id="permalink-mirror" type="text" value={input.slug} readOnly aria-describedby="permalink-hint" />
              <p id="permalink-hint" className="wpa-desc">Edit the permalink under the post title.</p>
            </div>
            <div className="rm-field">
              <label htmlFor="seoDescription">
                <span>Description</span>
                <span className="wpa-desc">{result.stats.descriptionLength} / 160 (characters)</span>
              </label>
              <textarea id="seoDescription" rows={3} value={fields.seoDescription} placeholder={input.excerpt ?? ""} onChange={(e) => setField("seoDescription", e.target.value)} />
              <LenBar len={result.stats.descriptionLength} min={120} max={160} />
            </div>
          </div>
        )}

        <div className="rm-field">
          <label htmlFor="focus-kw">
            <span>Focus Keyword</span>
            <span className="wpa-desc">Up to 5. The first one is scored.</span>
          </label>
          <div className="rm-kw">
            {keywords.map((k, i) => (
              <span key={k} className={i === 0 ? "primary" : ""}>
                {k}
                {i === 0 && result.keyword && <em className={`rm-score ${result.rating}`} style={{ padding: "0 4px" }}>{result.score}</em>}
                <button type="button" className="button-link" aria-label={`Remove ${k}`} onClick={() => removeKeyword(i)} style={{ textDecoration: "none" }}>
                  <X size={12} />
                </button>
              </span>
            ))}
            <input
              id="focus-kw"
              type="text"
              value={kwDraft}
              placeholder={keywords.length ? "Add another keyword" : "Example: Rank Math SEO"}
              onChange={(e) => {
                const v = e.target.value;
                if (v.includes(",")) addKeyword(v);
                else setKwDraft(v);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (kwDraft.trim()) addKeyword(kwDraft);
                }
              }}
              onBlur={() => kwDraft.trim() && addKeyword(kwDraft)}
            />
          </div>
        </div>

        <p className="wpa-desc" style={{ marginTop: 8 }}>
          {result.stats.words} words · keyword density {result.stats.density.toFixed(2)}% · {result.stats.internalLinks} internal and {result.stats.externalLinks} external links ·{" "}
          {result.stats.images} images
        </p>

        {groups.map((g) => {
          const tests = result.tests.filter((t) => t.group === g);
          if (!tests.length) return null;
          const errors = tests.filter((t) => t.status !== "pass").length;
          return (
            <div className="rm-group" key={g}>
              <button type="button" aria-expanded={open[g]} onClick={() => setOpen((o) => ({ ...o, [g]: !o[g] }))}>
                <span>{GROUP_LABELS[g]}</span>
                <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                  <span className={`rm-errors ${errors ? "has" : "none"}`}>{errors ? `${errors} ${g === "extra" ? "Warning" : "Error"}${errors === 1 ? "" : "s"}` : "All Good"}</span>
                  {open[g] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </span>
              </button>
              {open[g] && (
                <ul>
                  {tests.map((t) => (
                    <li key={t.id}>
                      <span className={`ico ${t.status}`} aria-label={t.status}>
                        {t.status === "pass" ? "✓" : t.status === "warn" ? "!" : "✕"}
                      </span>
                      <span>
                        {t.message}
                        {t.tip && t.status !== "pass" && <small>{t.tip}</small>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <div className="rm-panel" hidden={tab !== "advanced"}>
        <div className="rm-field">
          <label htmlFor="robots">Robots Meta</label>
          <select id="robots" value={fields.robots || "index,follow"} onChange={(e) => setField("robots", e.target.value)}>
            <option value="index,follow">Index, Follow (default)</option>
            <option value="noindex,follow">No Index, Follow</option>
            <option value="index,nofollow">Index, No Follow</option>
            <option value="noindex,nofollow">No Index, No Follow</option>
          </select>
          <p className="wpa-desc">No Index removes the post from search results and from the sitemap.</p>
        </div>
        <div className="rm-field">
          <label htmlFor="canonical">Canonical URL</label>
          <input id="canonical" type="url" value={fields.canonicalUrl} placeholder={`${siteUrl}/${input.slug}`} onChange={(e) => setField("canonicalUrl", e.target.value)} />
          <p className="wpa-desc">Leave empty to use the post&apos;s own URL.</p>
        </div>
      </div>

      <div className="rm-panel" hidden={tab !== "schema"}>
        <div className="rm-field">
          <label htmlFor="schemaType">Schema Type</label>
          <select id="schemaType" value={fields.schemaType || ""} onChange={(e) => setField("schemaType", e.target.value)}>
            <option value="">Default (from SEO settings)</option>
            <option value="BlogPosting">Article: Blog Post</option>
            <option value="Article">Article</option>
            <option value="NewsArticle">Article: News Article</option>
            <option value="Review">Review</option>
            <option value="WebPage">Web Page</option>
            <option value="none">None</option>
          </select>
          <p className="wpa-desc">
            JSON-LD is added to the page automatically: the chosen type plus BreadcrumbList, Organization and WebSite. Review uses the first product box&apos;s rating.
          </p>
        </div>
      </div>

      <div className="rm-panel" hidden={tab !== "social"}>
        <p className="wpa-desc">Used for Facebook, X/Twitter, LinkedIn and messaging previews. Empty fields fall back to the SEO title, description and featured image.</p>
        <div className="rm-field">
          <label htmlFor="ogTitle">Social title</label>
          <input id="ogTitle" type="text" value={fields.ogTitle} placeholder={result.effectiveTitle} onChange={(e) => setField("ogTitle", e.target.value)} />
        </div>
        <div className="rm-field">
          <label htmlFor="ogDescription">Social description</label>
          <textarea id="ogDescription" rows={3} value={fields.ogDescription} placeholder={result.effectiveDescription} onChange={(e) => setField("ogDescription", e.target.value)} />
        </div>
        <div className="rm-field">
          <label htmlFor="ogImage">Social image URL</label>
          <input id="ogImage" type="text" value={fields.ogImage} placeholder="Leave empty to use the branded share card" onChange={(e) => setField("ogImage", e.target.value)} aria-describedby="ogImage-hint" />
          <p id="ogImage-hint" className="description">Empty: Facebook, X and LinkedIn get a Golf Personalities card with the title and featured image (shown below after saving).</p>
        </div>
        <div className="rm-snippet" style={{ marginTop: 14, padding: 0, overflow: "hidden" }}>
          {(fields.ogImage || input.slug) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fields.ogImage || `/og/${encodeURIComponent(input.slug)}`} alt="" style={{ width: "100%", aspectRatio: "1.91", objectFit: "cover", display: "block" }} />
          )}
          <div style={{ padding: "10px 12px", background: "#f0f2f5" }}>
            <div style={{ fontSize: 12, color: "#606770", textTransform: "uppercase" }}>{host}</div>
            <div style={{ fontWeight: 600, fontSize: 16, color: "#1d2129" }}>{fields.ogTitle || result.effectiveTitle}</div>
            <div style={{ fontSize: 14, color: "#606770" }}>{(fields.ogDescription || result.effectiveDescription).slice(0, 110)}</div>
          </div>
        </div>
      </div>

      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
    </div>
  );
}
