"use client";

import { X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { uploadFile, type UploadedMedia } from "@/lib/client/upload";

export type MediaItem = { id: number; url: string; filename: string; alt: string | null; title: string | null; mimeType: string };

/**
 * "Add Media" modal with an upload tab and a library grid. Selecting returns
 * the chosen item(s) and the alt text, which can be edited before inserting.
 */
export function MediaPicker({
  library,
  onClose,
  onSelect,
  multiple = false,
  title = "Add Media",
  button = "Insert into post",
  onUploaded,
}: {
  library: MediaItem[];
  onClose: () => void;
  onSelect: (items: (MediaItem & { alt: string })[]) => void;
  multiple?: boolean;
  title?: string;
  button?: string;
  onUploaded?: (m: MediaItem) => void;
}) {
  const [tab, setTab] = useState<"library" | "upload">("library");
  const [items, setItems] = useState(library);
  const [selected, setSelected] = useState<number[]>([]);
  const [alts, setAlts] = useState<Record<number, string>>({});
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const shown = useMemo(
    () => items.filter((m) => m.mimeType.startsWith("image/") && (!q || `${m.filename} ${m.title ?? ""} ${m.alt ?? ""}`.toLowerCase().includes(q.toLowerCase()))),
    [items, q],
  );
  const current = items.find((m) => m.id === selected[selected.length - 1]);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const added: number[] = [];
    for (const f of Array.from(files)) {
      try {
        setBusy(`Uploading ${f.name}… 0%`);
        const m: UploadedMedia = await uploadFile(f, (pct) => setBusy(`Uploading ${f.name}… ${pct}%`));
        const item: MediaItem = { id: m.id, url: m.url, filename: m.filename, alt: "", title: m.title, mimeType: m.mimeType };
        setItems((xs) => [item, ...xs]);
        onUploaded?.(item);
        added.push(m.id);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed.");
      }
    }
    setBusy(null);
    if (added.length) {
      setSelected(multiple ? added : [added[0]]);
      setTab("library");
    }
  }

  function toggle(id: number) {
    setSelected((s) => (multiple ? (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]) : [id]));
  }

  return (
    <div className="media-picker" role="dialog" aria-modal="true" aria-label={title}>
      <div>
        <header>
          <h2>{title}</h2>
          <button type="button" className="button-link" onClick={onClose} aria-label="Close dialog">
            <X />
          </button>
        </header>
        <div className="nav-tab-wrapper" style={{ padding: "0 16px" }}>
          <button type="button" className={`nav-tab ${tab === "upload" ? "nav-tab-active" : ""}`} onClick={() => setTab("upload")}>
            Upload files
          </button>
          <button type="button" className={`nav-tab ${tab === "library" ? "nav-tab-active" : ""}`} onClick={() => setTab("library")}>
            Media Library
          </button>
        </div>
        <main style={{ display: "grid", gridTemplateColumns: tab === "library" && current ? "1fr 260px" : "1fr", gap: 16 }}>
          {tab === "upload" ? (
            <div
              className="upload-ui"
              style={{ marginTop: 16 }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                onFiles(e.dataTransfer.files);
              }}
            >
              <p style={{ fontSize: 20, margin: "0 0 12px" }}>Drop files to upload</p>
              <p>or</p>
              <button type="button" className="button button-large" onClick={() => fileRef.current?.click()}>
                Select Files
              </button>
              <input ref={fileRef} type="file" hidden multiple={multiple} accept="image/*" onChange={(e) => onFiles(e.target.files)} />
              <p className="wpa-desc" style={{ marginTop: 12 }}>
                Maximum upload file size: 64 MB. Images larger than 2560 pixels are scaled down.
              </p>
              {busy && <p>{busy}</p>}
              {error && <p style={{ color: "#b32d2e" }}>{error}</p>}
            </div>
          ) : (
            <div>
              <div style={{ display: "flex", justifyContent: "flex-end", padding: "10px 0" }}>
                <input type="search" placeholder="Search media" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search media" />
              </div>
              {busy && <p>{busy}</p>}
              <div className="media-grid">
                {shown.map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    className={selected.includes(m.id) ? "selected" : ""}
                    onClick={() => toggle(m.id)}
                    aria-pressed={selected.includes(m.id)}
                    title={m.filename}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt={m.alt ?? ""} loading="lazy" />
                  </button>
                ))}
              </div>
            </div>
          )}
          {tab === "library" && current && (
            <aside style={{ background: "#f6f7f7", padding: 12, marginTop: 10, alignSelf: "start" }}>
              <h3 style={{ margin: "0 0 8px", fontSize: 12, textTransform: "uppercase", color: "#646970" }}>Attachment details</h3>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={current.url} alt="" style={{ width: "100%", maxHeight: 150, objectFit: "contain", background: "#fff" }} />
              <p style={{ wordBreak: "break-all", fontWeight: 600 }}>{current.filename}</p>
              <label style={{ display: "block", marginTop: 8 }}>
                Alt Text
                <textarea
                  rows={3}
                  className="large-text"
                  value={alts[current.id] ?? current.alt ?? ""}
                  onChange={(e) => setAlts((a) => ({ ...a, [current.id]: e.target.value }))}
                />
              </label>
              <p className="wpa-desc">Describe the image. Include the focus keyword when it fits naturally.</p>
            </aside>
          )}
        </main>
        <footer>
          {multiple && <span style={{ marginRight: "auto" }}>{selected.length} selected</span>}
          <button
            type="button"
            className="button button-primary button-large"
            disabled={!selected.length}
            onClick={() => {
              const chosen = selected
                .map((id) => items.find((m) => m.id === id))
                .filter(Boolean)
                .map((m) => ({ ...m!, alt: alts[m!.id] ?? m!.alt ?? "" }));
              onSelect(chosen);
            }}
          >
            {button}
          </button>
        </footer>
      </div>
    </div>
  );
}
