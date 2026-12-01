"use client";

import { Calendar, Eye, Key, MapPin, MessageSquare, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Post } from "@/db/schema";
import { slugify } from "@/lib/slug";
import { autosave, rowAction, savePost, type SaveState } from "../_actions/posts";
import { ClassicEditor, type EditorHandle } from "./ClassicEditor";
import { MediaPicker, type MediaItem } from "./MediaPicker";
import { SeoBox, type SeoFields } from "./SeoBox";

type Props = {
  type: "post" | "page";
  post?: Post;
  categories: { id: number; name: string }[];
  selectedCategories: number[];
  tags: string[];
  allTags: string[];
  library: MediaItem[];
  usedKeywords: string[];
  revisions: { id: number; createdAt: string; authorName: string | null; autosave: boolean }[];
  newerAutosave?: { id: number; createdAt: string } | null;
  canPublish: boolean;
  siteUrl: string;
  siteTitle: string;
  separator: string;
  message?: string;
};

const STATUS_TEXT: Record<string, string> = { published: "Published", draft: "Draft", pending: "Pending Review", private: "Privately Published" };

function localInput(d?: Date | null) {
  if (!d) return "";
  const t = new Date(d);
  return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function PostEditor(props: Props) {
  const { type, post } = props;
  const id = post?.id ?? null;
  const [state, formAction, pending] = useActionState<SaveState, FormData>(savePost.bind(null, type, id), {});
  const editor = useRef<EditorHandle>(null);
  const form = useRef<HTMLFormElement>(null);

  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(post));
  const [editingSlug, setEditingSlug] = useState(false);
  const [content, setContent] = useState(post?.content ?? "");
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [status, setStatus] = useState(post?.status && post.status !== "trash" ? post.status : "draft");
  const [publishedAt, setPublishedAt] = useState(localInput(post?.publishedAt));
  const [featured, setFeatured] = useState(post?.featuredImage ?? "");
  const [featuredAlt, setFeaturedAlt] = useState(post?.featuredImageAlt ?? "");
  const [showToc, setShowToc] = useState(post?.showToc ?? type === "post");
  const [comments, setComments] = useState(post?.commentStatus ?? (type === "post" ? "open" : "closed"));
  const [tags, setTags] = useState<string[]>(props.tags);
  const [tagDraft, setTagDraft] = useState("");
  const [library, setLibrary] = useState(props.library);
  const [picker, setPicker] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [autosaved, setAutosaved] = useState<string | null>(null);
  const [seo, setSeo] = useState<SeoFields>({
    focusKeyword: post?.focusKeyword ?? "",
    seoTitle: post?.seoTitle ?? "",
    seoDescription: post?.seoDescription ?? "",
    canonicalUrl: post?.canonicalUrl ?? "",
    robots: post?.robots ?? "",
    ogTitle: post?.ogTitle ?? "",
    ogDescription: post?.ogDescription ?? "",
    ogImage: post?.ogImage ?? "",
    schemaType: post?.schemaType ?? "",
  });

  const effectiveSlug = slug || slugify(title);
  const seoInput = useMemo(
    () => ({
      title,
      excerpt,
      slug: effectiveSlug,
      content,
      featuredImage: featured || null,
      featuredImageAlt: featuredAlt,
      hasToc: showToc,
      usedKeywords: props.usedKeywords,
      siteHost: "golfpersonalities.com",
    }),
    [title, excerpt, effectiveSlug, content, featured, featuredAlt, showToc, props.usedKeywords],
  );

  const touch = useCallback(() => setDirty(true), []);
  // After a successful save, clear the dirty flag once per result.
  const [seenAt, setSeenAt] = useState(state.at);
  if (state.at !== seenAt) {
    setSeenAt(state.at);
    if (state.ok) {
      setDirty(false);
      if (state.status) setStatus(state.status);
    }
  }

  // Warn before leaving with unsaved changes, like WordPress.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty && !pending) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty, pending]);

  // Autosave every 60 seconds while there are unsaved changes.
  useEffect(() => {
    if (!id || !dirty) return;
    const t = setTimeout(async () => {
      const html = editor.current?.getHtml() ?? content;
      const r = await autosave(id, { title, content: html, excerpt });
      if (r.ok) setAutosaved(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
    }, 60_000);
    return () => clearTimeout(t);
  }, [id, dirty, title, content, excerpt]);

  // Ctrl/Cmd+S saves.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        form.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const base = type === "page" ? "/admin/pages" : "/admin/posts";
  const isPublished = post?.status === "published";
  const primaryLabel = !props.canPublish ? "Submit for Review" : status === "published" || status === "private" ? (isPublished ? "Update" : "Publish") : isPublished ? "Update" : "Publish";
  const message =
    state.error ??
    (state.ok ? state.message : null) ??
    (props.message === "published" ? `${type === "page" ? "Page" : "Post"} published.` : props.message === "saved" ? "Draft saved." : props.message === "restored" ? "Revision restored." : null);

  function addTags(v: string) {
    const next = [...tags];
    for (const t of v.split(",").map((s) => s.trim()).filter(Boolean)) if (!next.some((x) => x.toLowerCase() === t.toLowerCase())) next.push(t);
    setTags(next);
    setTagDraft("");
    touch();
  }

  return (
    <>
      <h1 className="wpa-title">{post ? `Edit ${type === "page" ? "Page" : "Post"}` : `Add New ${type === "page" ? "Page" : "Post"}`}</h1>
      {post && (
        <Link href={`${base}/new`} className="wpa-page-title-action">
          Add New {type === "page" ? "Page" : "Post"}
        </Link>
      )}
      <hr className="wpa-end" />
      {message && (
        <div className={`wpa-notice ${state.error ? "error" : "success"}`} role={state.error ? "alert" : "status"}>
          <p>
            {message}{" "}
            {!state.error && post && (
              <Link href={`/${effectiveSlug}`} target="_blank">
                View {type}
              </Link>
            )}
          </p>
        </div>
      )}
      {props.newerAutosave && (
        <div className="wpa-notice warning">
          <p>
            There is an autosave of this {type} that is more recent than the version below.{" "}
            <Link href={`/admin/revisions/${props.newerAutosave.id}`}>View the autosave</Link>
          </p>
        </div>
      )}

      <form
        ref={form}
        action={(fd) => {
          fd.set("content", editor.current?.getHtml() ?? content);
          formAction(fd);
        }}
        onChange={touch}
      >
        <div className="poststuff">
          <div style={{ minWidth: 0 }}>
            <div id="titlewrap">
              <label className="sr-only" htmlFor="title">
                Add title
              </label>
              <input
                id="title"
                name="title"
                type="text"
                placeholder="Add title"
                value={title}
                autoComplete="off"
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!slugTouched) setSlug(slugify(e.target.value));
                }}
              />
            </div>
            <div className="edit-slug-box">
              <strong>Permalink:</strong>
              {editingSlug ? (
                <>
                  <span>{props.siteUrl}/</span>
                  <input
                    type="text"
                    aria-label="Permalink"
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.target.value);
                      setSlugTouched(true);
                    }}
                  />
                  <button type="button" className="button" onClick={() => { setSlug(slugify(slug)); setEditingSlug(false); }}>
                    OK
                  </button>
                </>
              ) : (
                <>
                  <a href={`/${effectiveSlug}`} target="_blank" rel="noreferrer">
                    {props.siteUrl}/<strong>{effectiveSlug}</strong>
                  </a>
                  <button type="button" className="button" style={{ minHeight: 24, lineHeight: "22px" }} onClick={() => setEditingSlug(true)}>
                    Edit
                  </button>
                </>
              )}
              <input type="hidden" name="slug" value={effectiveSlug} />
            </div>

            <ClassicEditor
              ref={editor}
              initialHtml={content}
              library={library}
              onLibraryAdd={(m) => setLibrary((l) => [m, ...l])}
              onChange={(h) => {
                setContent(h);
                touch();
              }}
            />

            <div style={{ marginTop: 20 }}>
              <SeoBox
                input={seoInput}
                fields={seo}
                setField={(k, v) => {
                  setSeo((s) => ({ ...s, [k]: v }));
                  touch();
                }}
                siteUrl={props.siteUrl}
                siteTitle={props.siteTitle}
                separator={props.separator}
              />
            </div>

            <div className="postbox">
              <div className="postbox-header">
                <h2>Excerpt</h2>
              </div>
              <div className="inside">
                <label className="sr-only" htmlFor="excerpt">
                  Excerpt
                </label>
                <textarea id="excerpt" name="excerpt" rows={3} className="large-text" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
                <p className="wpa-desc">Excerpts are optional hand-crafted summaries of your content that can be used in your theme.</p>
              </div>
            </div>

            <div className="postbox">
              <div className="postbox-header">
                <h2>Discussion</h2>
              </div>
              <div className="inside">
                <label>
                  <input type="checkbox" checked={comments === "open"} onChange={(e) => setComments(e.target.checked ? "open" : "closed")} /> Allow comments
                </label>
                <input type="hidden" name="commentStatus" value={comments} />
              </div>
            </div>

            {post && (
              <div className="postbox">
                <div className="postbox-header">
                  <h2>Revisions</h2>
                </div>
                <div className="inside">
                  {props.revisions.length === 0 ? (
                    <p className="wpa-desc">No revisions yet. One is saved every time you update.</p>
                  ) : (
                    <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                      {props.revisions.slice(0, 10).map((r) => (
                        <li key={r.id} style={{ padding: "3px 0" }}>
                          <Link href={`/admin/revisions/${r.id}`}>
                            {r.autosave ? "Autosave" : r.authorName ?? "Revision"}, {new Date(r.createdAt).toLocaleString()}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="postbox" id="submitdiv">
              <div className="postbox-header">
                <h2>Publish</h2>
              </div>
              <div className="inside" style={{ padding: 0, margin: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", padding: 10 }}>
                  {status !== "published" && status !== "private" ? (
                    <button type="submit" name="intent" value="draft" className="button" disabled={pending}>
                      Save {status === "pending" ? "as Pending" : "Draft"}
                    </button>
                  ) : (
                    <span />
                  )}
                  {post && (
                    <Link className="button" href={`/${effectiveSlug}`} target="_blank">
                      <Eye size={14} /> {isPublished ? "View" : "Preview"}
                    </Link>
                  )}
                </div>
                <div className="misc-pub-section">
                  <Key /> Status: <strong>{STATUS_TEXT[status]}</strong>
                  <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} style={{ marginLeft: "auto", minHeight: 26, fontSize: 13 }}>
                    {props.canPublish && <option value="published">Published</option>}
                    {props.canPublish && <option value="private">Private</option>}
                    <option value="pending">Pending Review</option>
                    <option value="draft">Draft</option>
                  </select>
                  <input type="hidden" name="status" value={status} />
                </div>
                <div className="misc-pub-section">
                  <MapPin /> Visibility: <strong>{status === "private" ? "Private" : "Public"}</strong>
                </div>
                <div className="misc-pub-section">
                  <Calendar /> {isPublished ? "Published on:" : "Publish"}
                  <input
                    type="datetime-local"
                    aria-label="Publish date"
                    value={publishedAt}
                    onChange={(e) => setPublishedAt(e.target.value)}
                    style={{ fontSize: 13, minHeight: 26, width: "100%" }}
                  />
                  <input type="hidden" name="publishedAt" value={publishedAt ? new Date(publishedAt).toISOString() : ""} />
                </div>
                {post && (
                  <div className="misc-pub-section">
                    <RotateCcw /> Revisions: <strong>{props.revisions.filter((r) => !r.autosave).length}</strong>
                  </div>
                )}
                <div className="misc-pub-section">
                  <MessageSquare />
                  <span className="wpa-desc" style={{ margin: 0 }}>{autosaved ? `Autosaved at ${autosaved}.` : dirty ? "Unsaved changes." : "All changes saved."}</span>
                </div>
                <div id="major-publishing-actions">
                  {post ? (
                    <button
                      type="submit"
                      className="button-link button-link-delete"
                      formAction={rowAction.bind(null, "trash", post.id, base)}
                      formNoValidate
                    >
                      Move to Trash
                    </button>
                  ) : (
                    <span />
                  )}
                  <button type="submit" name="intent" value="publish" className="button button-primary button-large" disabled={pending}>
                    {pending ? "Saving…" : primaryLabel}
                  </button>
                </div>
              </div>
            </div>

            {type === "post" && (
              <div className="postbox">
                <div className="postbox-header">
                  <h2>Categories</h2>
                </div>
                <div className="inside">
                  <div className="categorydiv">
                    {props.categories.map((c) => (
                      <label key={c.id}>
                        <input type="checkbox" name="categoryIds" value={c.id} defaultChecked={props.selectedCategories.includes(c.id)} /> {c.name}
                      </label>
                    ))}
                  </div>
                  <p style={{ marginTop: 8 }}>
                    <Link href="/admin/categories">+ Add New Category</Link>
                  </p>
                </div>
              </div>
            )}

            {type === "post" && (
              <div className="postbox">
                <div className="postbox-header">
                  <h2>Tags</h2>
                </div>
                <div className="inside">
                  <div style={{ display: "flex", gap: 4 }}>
                    <input
                      type="text"
                      list="all-tags"
                      aria-label="Add New Tag"
                      value={tagDraft}
                      onChange={(e) => setTagDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addTags(tagDraft);
                        }
                      }}
                      style={{ flex: 1, minWidth: 0 }}
                    />
                    <button type="button" className="button" onClick={() => addTags(tagDraft)}>
                      Add
                    </button>
                  </div>
                  <datalist id="all-tags">
                    {props.allTags.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                  <p className="wpa-desc">Separate tags with commas</p>
                  <div className="tagchecklist">
                    {tags.map((t) => (
                      <span key={t}>
                        <button type="button" aria-label={`Remove term: ${t}`} onClick={() => { setTags(tags.filter((x) => x !== t)); touch(); }}>
                          ×
                        </button>
                        {t}
                      </span>
                    ))}
                  </div>
                  <input type="hidden" name="tags" value={tags.join(", ")} />
                </div>
              </div>
            )}

            <div className="postbox">
              <div className="postbox-header">
                <h2>Table of Contents</h2>
              </div>
              <div className="inside">
                <label>
                  <input type="checkbox" name="showToc" checked={showToc} onChange={(e) => setShowToc(e.target.checked)} /> Show a table of contents
                </label>
                <p className="wpa-desc">Built from the H2 and H3 headings and shown above the content. Turn it off for short posts.</p>
              </div>
            </div>

            <div className="postbox">
              <div className="postbox-header">
                <h2>Featured image</h2>
              </div>
              <div className="inside">
                {featured ? (
                  <>
                    <button type="button" onClick={() => setPicker(true)} style={{ padding: 0, border: 0, background: "none", cursor: "pointer", width: "100%" }} aria-label="Replace featured image">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={featured} alt="" style={{ width: "100%", height: "auto", display: "block" }} />
                    </button>
                    <label style={{ display: "block", marginTop: 8 }}>
                      Alt text
                      <input type="text" className="large-text" value={featuredAlt} onChange={(e) => setFeaturedAlt(e.target.value)} />
                    </label>
                    <p style={{ display: "flex", gap: 10, marginTop: 6 }}>
                      <button type="button" className="button-link" onClick={() => setPicker(true)}>
                        Replace
                      </button>
                      <button type="button" className="button-link button-link-delete" onClick={() => { setFeatured(""); setFeaturedAlt(""); touch(); }}>
                        Remove featured image
                      </button>
                    </p>
                  </>
                ) : (
                  <button type="button" className="button-link" onClick={() => setPicker(true)}>
                    Set featured image
                  </button>
                )}
                <input type="hidden" name="featuredImage" value={featured} />
                <input type="hidden" name="featuredImageAlt" value={featuredAlt} />
              </div>
            </div>
          </div>
        </div>
      </form>

      {picker && (
        <MediaPicker
          library={library}
          title="Featured image"
          button="Set featured image"
          onUploaded={(m) => setLibrary((l) => [m, ...l])}
          onClose={() => setPicker(false)}
          onSelect={([m]) => {
            setFeatured(m.url);
            setFeaturedAlt(m.alt || featuredAlt);
            setPicker(false);
            touch();
          }}
        />
      )}
    </>
  );
}
