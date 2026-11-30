"use client";

import { Crop, FlipHorizontal, FlipVertical, RotateCcw, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { uploadBlob } from "@/lib/client/upload";
import { updateMedia } from "../../_actions/media";

type Item = {
  id: number;
  url: string;
  filename: string;
  alt: string | null;
  title: string | null;
  caption: string | null;
  mimeType: string;
  size: number | null;
  width: number | null;
  height: number | null;
  createdAt: string;
};

type Ops = { rotate: number; flipH: boolean; flipV: boolean; crop: { x: number; y: number; w: number; h: number } | null; scale: number };

export function MediaDetails({ item, absoluteUrl }: { item: Item; absoluteUrl: string }) {
  const [state, action, pending] = useActionState(updateMedia.bind(null, item.id), {});
  const [editing, setEditing] = useState(false);
  const isImage = /^image\/(jpeg|png|webp|gif|avif)$/.test(item.mimeType);
  return (
    <div className="poststuff" style={{ gridTemplateColumns: "minmax(0,1fr) 340px" }}>
      <div className="postbox" style={{ padding: 16 }}>
        {editing ? (
          <ImageEditor item={item} onCancel={() => setEditing(false)} />
        ) : (
          <>
            {item.mimeType.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.url} alt={item.alt ?? ""} style={{ maxWidth: "100%", maxHeight: 520, display: "block", margin: "0 auto" }} />
            ) : (
              <p>
                <a href={item.url}>{item.filename}</a>
              </p>
            )}
            {isImage && (
              <p style={{ textAlign: "center", marginTop: 12 }}>
                <button type="button" className="button" onClick={() => setEditing(true)}>
                  Edit Image
                </button>
              </p>
            )}
          </>
        )}
      </div>
      <div>
        <div className="postbox">
          <div className="postbox-header">
            <h2>Attachment details</h2>
          </div>
          <form className="inside" action={action} style={{ display: "grid", gap: 10 }}>
            <p className="wpa-desc" style={{ margin: 0 }}>
              Uploaded on: <strong>{item.createdAt}</strong>
              <br />
              File name: <strong>{item.filename}</strong>
              <br />
              File type: <strong>{item.mimeType}</strong>
              {item.size ? (
                <>
                  <br />
                  File size: <strong>{item.size > 1048576 ? `${(item.size / 1048576).toFixed(1)} MB` : `${Math.round(item.size / 1024)} KB`}</strong>
                </>
              ) : null}
              {item.width ? (
                <>
                  <br />
                  Dimensions: <strong>{item.width} by {item.height} pixels</strong>
                </>
              ) : null}
            </p>
            <label>
              Alternative Text
              <textarea name="alt" rows={2} className="large-text" defaultValue={item.alt ?? ""} />
            </label>
            <p className="wpa-desc" style={{ margin: 0 }}>Describe the purpose of the image. Leave empty if the image is purely decorative.</p>
            <label>
              Title
              <input type="text" name="title" className="large-text" defaultValue={item.title ?? ""} />
            </label>
            <label>
              Caption
              <textarea name="caption" rows={2} className="large-text" defaultValue={item.caption ?? ""} />
            </label>
            <label>
              File URL
              <input type="text" readOnly className="large-text" value={absoluteUrl} onFocus={(e) => e.currentTarget.select()} />
            </label>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button className="button button-primary" disabled={pending}>
                Update
              </button>
              {state.ok && <span>Media file updated.</span>}
              {state.error && <span style={{ color: "#b32d2e" }}>{state.error}</span>}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/**
 * Crop, rotate, flip and scale in the browser. The result is saved as a new
 * media file so posts that use the original keep working (like WordPress,
 * which keeps the original too).
 */
function ImageEditor({ item, onCancel }: { item: Item; onCancel: () => void }) {
  const router = useRouter();
  const [ops, setOps] = useState<Ops>({ rotate: 0, flipH: false, flipV: false, crop: null, scale: 100 });
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [cropMode, setCropMode] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const img = useRef<HTMLImageElement>(null);
  const box = useRef<HTMLDivElement>(null);

  function rel(e: React.PointerEvent) {
    const r = box.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) };
  }

  async function save() {
    setBusy("Saving…");
    try {
      const src = new Image();
      src.crossOrigin = "anonymous";
      src.src = item.url;
      await src.decode();
      // 1. rotate + flip onto a canvas
      const rot = ((ops.rotate % 360) + 360) % 360;
      const swap = rot === 90 || rot === 270;
      const c1 = document.createElement("canvas");
      c1.width = swap ? src.naturalHeight : src.naturalWidth;
      c1.height = swap ? src.naturalWidth : src.naturalHeight;
      const g1 = c1.getContext("2d")!;
      g1.translate(c1.width / 2, c1.height / 2);
      g1.rotate((rot * Math.PI) / 180);
      g1.scale(ops.flipH ? -1 : 1, ops.flipV ? -1 : 1);
      g1.drawImage(src, -src.naturalWidth / 2, -src.naturalHeight / 2);
      // 2. crop (in rotated space) and scale
      const cr = ops.crop ?? { x: 0, y: 0, w: 1, h: 1 };
      const sx = Math.round(cr.x * c1.width);
      const sy = Math.round(cr.y * c1.height);
      const sw = Math.max(1, Math.round(cr.w * c1.width));
      const sh = Math.max(1, Math.round(cr.h * c1.height));
      const k = ops.scale / 100;
      const c2 = document.createElement("canvas");
      c2.width = Math.max(1, Math.round(sw * k));
      c2.height = Math.max(1, Math.round(sh * k));
      c2.getContext("2d")!.drawImage(c1, sx, sy, sw, sh, 0, 0, c2.width, c2.height);
      const type = item.mimeType === "image/png" ? "image/png" : item.mimeType === "image/webp" ? "image/webp" : "image/jpeg";
      const blob: Blob = await new Promise((res) => c2.toBlob((b) => res(b!), type, 0.9));
      const name = item.filename.replace(/(\.[^.]+)?$/, (ext) => `-edited${ext || ".jpg"}`);
      const m = await uploadBlob(blob, name, { width: c2.width, height: c2.height, onProgress: (p) => setBusy(`Saving… ${p}%`) });
      router.push(`/admin/media/${m.id}`);
    } catch (e) {
      setBusy(null);
      alert(e instanceof Error ? e.message : "Could not save the edited image.");
    }
  }

  const transform = `rotate(${ops.rotate}deg) scale(${ops.flipH ? -1 : 1}, ${ops.flipV ? -1 : 1})`;
  return (
    <div>
      <div className="wp-editor-toolbar" role="toolbar" aria-label="Image editing" style={{ borderBottom: "1px solid #dcdcde" }}>
        <button type="button" title="Crop" aria-pressed={cropMode} onClick={() => setCropMode((v) => !v)} style={cropMode ? { background: "#fff", borderColor: "#8c8f94" } : undefined}>
          <Crop size={16} />
        </button>
        <button type="button" title="Rotate left" onClick={() => setOps((o) => ({ ...o, rotate: o.rotate - 90, crop: null }))}>
          <RotateCcw size={16} />
        </button>
        <button type="button" title="Rotate right" onClick={() => setOps((o) => ({ ...o, rotate: o.rotate + 90, crop: null }))}>
          <RotateCw size={16} />
        </button>
        <button type="button" title="Flip horizontal" onClick={() => setOps((o) => ({ ...o, flipH: !o.flipH }))}>
          <FlipHorizontal size={16} />
        </button>
        <button type="button" title="Flip vertical" onClick={() => setOps((o) => ({ ...o, flipV: !o.flipV }))}>
          <FlipVertical size={16} />
        </button>
        <label style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: 10 }}>
          Scale
          <input type="number" min={10} max={100} value={ops.scale} onChange={(e) => setOps((o) => ({ ...o, scale: Math.max(10, Math.min(100, Number(e.target.value) || 100)) }))} style={{ width: 70 }} />%
        </label>
      </div>
      <p className="wpa-desc">{cropMode ? "Drag on the image to select the area to keep." : "Rotate and flip apply first, then the crop."}</p>
      <div style={{ display: "grid", placeItems: "center", padding: 16, background: "#f6f7f7", overflow: "hidden" }}>
        <div style={{ transform, transition: "transform .2s" }}>
          <div
            ref={box}
            style={{ position: "relative", cursor: cropMode ? "crosshair" : "default", touchAction: "none", userSelect: "none" }}
            onPointerDown={(e) => {
              if (!cropMode || ops.rotate % 360 !== 0) return;
              const p = rel(e);
              setDrag(p);
              setOps((o) => ({ ...o, crop: { x: p.x, y: p.y, w: 0, h: 0 } }));
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drag) return;
              const p = rel(e);
              setOps((o) => ({ ...o, crop: { x: Math.min(drag.x, p.x), y: Math.min(drag.y, p.y), w: Math.abs(p.x - drag.x), h: Math.abs(p.y - drag.y) } }));
            }}
            onPointerUp={() => setDrag(null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={img} src={item.url} alt="" draggable={false} style={{ maxWidth: "100%", maxHeight: 460, display: "block" }} />
            {ops.crop && ops.crop.w > 0 && (
              <div
                style={{
                  position: "absolute",
                  left: `${ops.crop.x * 100}%`,
                  top: `${ops.crop.y * 100}%`,
                  width: `${ops.crop.w * 100}%`,
                  height: `${ops.crop.h * 100}%`,
                  outline: "2px dashed #fff",
                  boxShadow: "0 0 0 9999px rgba(0,0,0,.5)",
                }}
              />
            )}
          </div>
        </div>
      </div>
      {cropMode && ops.rotate % 360 !== 0 && <p className="wpa-desc">Save the rotation first, then crop the new image.</p>}
      <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center" }}>
        <button type="button" className="button button-primary" onClick={save} disabled={Boolean(busy)}>
          Save edits as new image
        </button>
        <button type="button" className="button" onClick={() => setOps({ rotate: 0, flipH: false, flipV: false, crop: null, scale: 100 })}>
          Reset
        </button>
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
        {busy && <span>{busy}</span>}
      </div>
    </div>
  );
}
