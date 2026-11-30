"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { affiliateHtml, DEFAULT_PRODUCT, type AffiliateProduct } from "@/lib/blocks";
import { saveWidgets } from "../../_actions/appearance";
import { AffiliateDialog } from "../../_components/BlockDialogs";
import type { MediaItem } from "../../_components/MediaPicker";

type W =
  | { id: string; type: "recentPosts"; title: string; count: number }
  | { id: string; type: "categories"; title: string }
  | { id: string; type: "tags"; title: string }
  | { id: string; type: "search"; title: string }
  | { id: string; type: "text"; title: string; html: string }
  | { id: string; type: "product"; title: string; product: AffiliateProduct };
type Areas = { sidebar: W[]; footer: W[] };

const TYPES: { type: W["type"]; label: string; desc: string }[] = [
  { type: "product", label: "Affiliate Product", desc: "A product box with image, link and button." },
  { type: "recentPosts", label: "Recent Posts", desc: "Your site's most recent posts." },
  { type: "categories", label: "Categories", desc: "A list of categories." },
  { type: "tags", label: "Tag Cloud", desc: "Your most used tags." },
  { type: "search", label: "Search", desc: "A search form for your site." },
  { type: "text", label: "Custom HTML", desc: "Text or HTML (sanitized)." },
];

function make(type: W["type"]): W {
  const id = Math.random().toString(36).slice(2, 9);
  switch (type) {
    case "recentPosts":
      return { id, type, title: "Recent Posts", count: 5 };
    case "text":
      return { id, type, title: "", html: "<p></p>" };
    case "product":
      return { id, type, title: "Recommended", product: { ...DEFAULT_PRODUCT, layout: "vertical" } };
    default:
      return { id, type, title: type === "categories" ? "Categories" : type === "tags" ? "Tags" : "Search" } as W;
  }
}

export function WidgetEditor({ initial, library }: { initial: Areas; library: MediaItem[] }) {
  const [areas, setAreas] = useState<Areas>(initial);
  const [lib, setLib] = useState(library);
  const [editing, setEditing] = useState<{ area: keyof Areas; id: string } | null>(null);
  const [msg, setMsg] = useState<{ ok?: boolean; error?: string } | null>(null);
  const [pending, start] = useTransition();

  const update = (area: keyof Areas, id: string, patch: Partial<W>) =>
    setAreas((a) => ({ ...a, [area]: a[area].map((w) => (w.id === id ? ({ ...w, ...patch } as W) : w)) }));
  const move = (area: keyof Areas, i: number, d: number) =>
    setAreas((a) => {
      const list = [...a[area]];
      const j = i + d;
      if (j < 0 || j >= list.length) return a;
      [list[i], list[j]] = [list[j], list[i]];
      return { ...a, [area]: list };
    });
  const editingWidget = editing ? areas[editing.area].find((w) => w.id === editing.id) : null;

  return (
    <>
      {msg?.ok && <div className="wpa-notice success"><p>Widgets saved.</p></div>}
      {msg?.error && <div className="wpa-notice error"><p>{msg.error}</p></div>}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 280px) 1fr 1fr", gap: 20, alignItems: "start" }} className="col-wrap">
        <div>
          <h2 className="wpa-h2" style={{ marginTop: 0 }}>Available Widgets</h2>
          <p className="wpa-desc">Add a widget to an area, then set it up.</p>
          {TYPES.map((t) => (
            <div key={t.type} className="postbox" style={{ padding: 10, marginBottom: 8 }}>
              <strong>{t.label}</strong>
              <p className="wpa-desc">{t.desc}</p>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="button" onClick={() => setAreas((a) => ({ ...a, sidebar: [...a.sidebar, make(t.type)] }))}>+ Sidebar</button>
                <button type="button" className="button" onClick={() => setAreas((a) => ({ ...a, footer: [...a.footer, make(t.type)] }))}>+ Footer</button>
              </div>
            </div>
          ))}
        </div>
        {(["sidebar", "footer"] as const).map((area) => (
          <div key={area} className="postbox" style={{ margin: 0 }}>
            <div className="postbox-header">
              <h2>{area === "sidebar" ? "Post Sidebar" : "Footer"}</h2>
            </div>
            <div className="inside" style={{ display: "grid", gap: 8 }}>
              <p className="wpa-desc" style={{ margin: 0 }}>{area === "sidebar" ? "Shown next to articles on wide screens, and below them on phones." : "Shown in the site footer."}</p>
              {areas[area].length === 0 && <p>No widgets.</p>}
              {areas[area].map((w, i) => (
                <div key={w.id} style={{ border: "1px solid #dcdcde", background: "#f6f7f7" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 8px", background: "#fff", borderBottom: "1px solid #dcdcde" }}>
                    <strong>
                      {TYPES.find((t) => t.type === w.type)?.label}
                      {w.title ? `: ${w.title}` : ""}
                    </strong>
                    <span style={{ display: "flex", gap: 2 }}>
                      <button type="button" className="button" aria-label="Move up" onClick={() => move(area, i, -1)}><ArrowUp size={14} /></button>
                      <button type="button" className="button" aria-label="Move down" onClick={() => move(area, i, 1)}><ArrowDown size={14} /></button>
                      <button type="button" className="button" aria-label="Delete widget" onClick={() => setAreas((a) => ({ ...a, [area]: a[area].filter((x) => x.id !== w.id) }))}><Trash2 size={14} /></button>
                    </span>
                  </div>
                  <div style={{ padding: 8, display: "grid", gap: 6 }}>
                    <label>
                      Title <input type="text" className="large-text" value={w.title} onChange={(e) => update(area, w.id, { title: e.target.value })} />
                    </label>
                    {w.type === "recentPosts" && (
                      <label>
                        Number of posts to show <input type="number" min={1} max={10} className="small-text" value={w.count} onChange={(e) => update(area, w.id, { count: Number(e.target.value) } as Partial<W>)} />
                      </label>
                    )}
                    {w.type === "text" && (
                      <label>
                        Content (HTML)
                        <textarea rows={5} className="large-text" value={w.html} onChange={(e) => update(area, w.id, { html: e.target.value } as Partial<W>)} />
                      </label>
                    )}
                    {w.type === "product" && (
                      <>
                        <div style={{ background: "#fff", padding: 8, border: "1px dashed #c3c4c7" }} dangerouslySetInnerHTML={{ __html: w.product.name ? affiliateHtml(w.product) : "<p>No product set up yet.</p>" }} />
                        <button type="button" className="button" onClick={() => setEditing({ area, id: w.id })}>Design product box</button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="submit">
        <button type="button" className="button button-primary button-large" disabled={pending} onClick={() => start(async () => setMsg(await saveWidgets(areas as never)))}>
          Save Widgets
        </button>
      </p>
      {editing && editingWidget?.type === "product" && (
        <AffiliateDialog
          initial={editingWidget.product.name ? editingWidget.product : { ...editingWidget.product }}
          library={lib}
          onUploaded={(m) => setLib((l) => [m, ...l])}
          onClose={() => setEditing(null)}
          onInsert={(html) => {
            const m = html.match(/data-aff="([^"]*)"/);
            if (m) {
              const json = m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
              update(editing.area, editing.id, { product: JSON.parse(json) } as Partial<W>);
            }
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
