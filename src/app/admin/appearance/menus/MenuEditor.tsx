"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { saveMenus } from "../../_actions/appearance";

type Item = { label: string; url: string; newTab?: boolean };
type Menus = { header: Item[]; footer: Item[] };

export function MenuEditor({ initial, sources }: { initial: Menus; sources: Record<string, Item[]> }) {
  const [menus, setMenus] = useState<Menus>(initial);
  const [loc, setLoc] = useState<keyof Menus>("header");
  const [custom, setCustom] = useState({ label: "", url: "https://" });
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<{ ok?: boolean; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const items = menus[loc];
  const set = (next: Item[]) => setMenus((m) => ({ ...m, [loc]: next }));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
  };

  return (
    <>
      {msg?.ok && <div className="wpa-notice success"><p>Menu saved.</p></div>}
      {msg?.error && <div className="wpa-notice error"><p>{msg.error}</p></div>}
      <div className="nav-tab-wrapper">
        {(["header", "footer"] as const).map((k) => (
          <button key={k} type="button" className={`nav-tab ${loc === k ? "nav-tab-active" : ""}`} onClick={() => setLoc(k)}>
            {k === "header" ? "Primary menu (header)" : "Footer menu"}
          </button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(240px, 300px) 1fr", gap: 20, alignItems: "start" }} className="col-wrap">
        <div>
          <h2 className="wpa-h2" style={{ marginTop: 0 }}>Add menu items</h2>
          {Object.entries(sources).map(([group, list]) => (
            <details key={group} className="postbox" open={group === "Pages" || group === "Categories"}>
              <summary style={{ padding: "8px 12px", fontWeight: 600, cursor: "pointer" }}>{group}</summary>
              <div className="inside">
                <div className="categorydiv">
                  {list.length === 0 && <span className="wpa-desc">Nothing here yet.</span>}
                  {list.map((it) => {
                    const key = `${group}:${it.url}`;
                    return (
                      <label key={key}>
                        <input type="checkbox" checked={!!checked[key]} onChange={(e) => setChecked((c) => ({ ...c, [key]: e.target.checked }))} /> {it.label}
                      </label>
                    );
                  })}
                </div>
                <p style={{ textAlign: "right", marginTop: 8 }}>
                  <button
                    type="button"
                    className="button"
                    onClick={() => {
                      const add = list.filter((it) => checked[`${group}:${it.url}`]);
                      set([...items, ...add]);
                      setChecked({});
                    }}
                  >
                    Add to Menu
                  </button>
                </p>
              </div>
            </details>
          ))}
          <details className="postbox" open>
            <summary style={{ padding: "8px 12px", fontWeight: 600, cursor: "pointer" }}>Custom Links</summary>
            <div className="inside" style={{ display: "grid", gap: 8 }}>
              <label>
                URL <input type="text" className="large-text" value={custom.url} onChange={(e) => setCustom((c) => ({ ...c, url: e.target.value }))} />
              </label>
              <label>
                Link Text <input type="text" className="large-text" value={custom.label} onChange={(e) => setCustom((c) => ({ ...c, label: e.target.value }))} />
              </label>
              <p style={{ textAlign: "right", margin: 0 }}>
                <button
                  type="button"
                  className="button"
                  disabled={!custom.label || custom.url.length < 2}
                  onClick={() => {
                    set([...items, { label: custom.label, url: custom.url, newTab: /^https?:\/\//.test(custom.url) }]);
                    setCustom({ label: "", url: "https://" });
                  }}
                >
                  Add to Menu
                </button>
              </p>
            </div>
          </details>
        </div>
        <div className="postbox" style={{ margin: 0 }}>
          <div className="postbox-header">
            <h2>Menu structure</h2>
          </div>
          <div className="inside">
            <p className="wpa-desc">Use the arrows to reorder. Changes show on the site after you save.</p>
            {items.length === 0 && <p>This menu is empty.</p>}
            <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6 }}>
              {items.map((it, i) => (
                <li key={i} style={{ border: "1px solid #dcdcde", background: "#f6f7f7", padding: 8, display: "grid", gridTemplateColumns: "1fr 1fr auto auto", gap: 8, alignItems: "center" }}>
                  <input type="text" aria-label="Navigation label" value={it.label} onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                  <input type="text" aria-label="URL" value={it.url} onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                  <label style={{ whiteSpace: "nowrap" }}>
                    <input type="checkbox" checked={!!it.newTab} onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, newTab: e.target.checked } : x)))} /> New tab
                  </label>
                  <span style={{ display: "flex", gap: 2 }}>
                    <button type="button" className="button" aria-label="Move up" onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
                    <button type="button" className="button" aria-label="Move down" onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
                    <button type="button" className="button" aria-label="Remove" onClick={() => set(items.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div id="major-publishing-actions" style={{ display: "flex", justifyContent: "flex-end", padding: 10, borderTop: "1px solid #dcdcde", background: "#f6f7f7" }}>
            <button type="button" className="button button-primary" disabled={pending} onClick={() => start(async () => setMsg(await saveMenus(menus)))}>
              Save Menu
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
