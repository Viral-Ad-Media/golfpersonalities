"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { uploadFile } from "@/lib/client/upload";

type Row = { name: string; pct: number; error?: string; id?: number; url?: string };

export function Uploader() {
  const [rows, setRows] = useState<Row[]>([]);
  const input = useRef<HTMLInputElement>(null);

  async function handle(files: FileList | null) {
    if (!files) return;
    for (const f of Array.from(files)) {
      const idx = rows.length;
      setRows((r) => [...r, { name: f.name, pct: 0 }]);
      try {
        const m = await uploadFile(f, (pct) => setRows((r) => r.map((x, i) => (x.name === f.name && i >= idx ? { ...x, pct } : x))));
        setRows((r) => r.map((x) => (x.name === f.name ? { ...x, pct: 100, id: m.id, url: m.url } : x)));
      } catch (e) {
        setRows((r) => r.map((x) => (x.name === f.name ? { ...x, error: e instanceof Error ? e.message : "Upload failed" } : x)));
      }
    }
  }

  return (
    <>
      <div
        className="upload-ui"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handle(e.dataTransfer.files);
        }}
      >
        <p style={{ fontSize: 20, margin: "0 0 12px" }}>Drop files to upload</p>
        <p>or</p>
        <button type="button" className="button button-large" onClick={() => input.current?.click()}>
          Select Files
        </button>
        <input ref={input} type="file" multiple hidden accept="image/*,video/mp4,video/webm,audio/*,application/pdf" onChange={(e) => handle(e.target.files)} />
      </div>
      <p className="wpa-desc">Maximum upload file size: 64 MB. Large files are sent in pieces, and photos over 2560 pixels are scaled down.</p>
      <div style={{ display: "grid", gap: 6, marginTop: 12 }}>
        {rows.map((r, i) => (
          <div key={i} className="postbox" style={{ display: "flex", gap: 12, alignItems: "center", padding: 8, margin: 0 }}>
            {r.url && /\.(png|jpe?g|gif|webp|avif|svg)/i.test(r.name) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.url} alt="" width={48} height={48} style={{ objectFit: "cover" }} />
            )}
            <strong style={{ flex: 1 }}>{r.name}</strong>
            {r.error ? (
              <span style={{ color: "#b32d2e" }}>{r.error}</span>
            ) : r.id ? (
              <Link href={`/admin/media/${r.id}`}>Edit</Link>
            ) : (
              <progress value={r.pct} max={100} aria-label={`Uploading ${r.name}`} />
            )}
          </div>
        ))}
      </div>
    </>
  );
}
