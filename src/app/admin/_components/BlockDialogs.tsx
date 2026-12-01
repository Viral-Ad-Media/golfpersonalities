"use client";

import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  affiliateHtml,
  buttonsHtml,
  DEFAULT_PRODUCT,
  galleryHtml,
  type AffiliateProduct,
  type ButtonSpec,
  type GalleryImage,
} from "@/lib/blocks";
import { MediaPicker, type MediaItem } from "./MediaPicker";

function Dialog({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer: ReactNode; wide?: boolean }) {
  return (
    <div className="media-picker" role="dialog" aria-modal="true" aria-label={title}>
      <div style={{ width: wide ? "min(1150px, 100%)" : "min(720px, 100%)" }}>
        <header>
          <h2>{title}</h2>
          <button type="button" className="button-link" onClick={onClose} aria-label="Close dialog">
            <X />
          </button>
        </header>
        <main>{children}</main>
        <footer>{footer}</footer>
      </div>
    </div>
  );
}

const ACCENTS: AffiliateProduct["accent"][] = ["green", "blue", "orange", "red", "black", "gold"];

/** Affiliate product box: edit fields on the left, live preview on the right. */
export function AffiliateDialog({
  initial,
  library,
  onClose,
  onInsert,
  onUploaded,
}: {
  initial?: AffiliateProduct | null;
  library: MediaItem[];
  onClose: () => void;
  onInsert: (html: string) => void;
  onUploaded?: (m: MediaItem) => void;
}) {
  const [p, setP] = useState<AffiliateProduct>(initial ?? DEFAULT_PRODUCT);
  const [picker, setPicker] = useState(false);
  const set = <K extends keyof AffiliateProduct>(k: K, v: AffiliateProduct[K]) => setP((x) => ({ ...x, [k]: v }));
  const valid = p.name.trim() && /^(https?:\/\/|\/)/.test(p.url.trim());

  return (
    <Dialog
      wide
      title={initial ? "Edit Product Box" : "Insert Product Box"}
      onClose={onClose}
      footer={
        <>
          {!valid && <span className="wpa-desc" style={{ marginRight: "auto" }}>Add a product name and a product URL (https://…).</span>}
          <button type="button" className="button button-large" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="button button-primary button-large" disabled={!valid} onClick={() => onInsert(affiliateHtml(p))}>
            {initial ? "Update product box" : "Insert product box"}
          </button>
        </>
      }
    >
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 20, paddingTop: 12 }} className="aff-dialog">
        <div style={{ display: "grid", gap: 10, alignContent: "start" }}>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 10 }}>
            <legend style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Product</legend>
            <label>
              Product name *
              <input type="text" className="large-text" value={p.name} onChange={(e) => set("name", e.target.value)} />
            </label>
            <label>
              Product URL (affiliate link) *
              <input type="url" className="large-text" placeholder="https://www.amazon.com/dp/…?tag=…" value={p.url} onChange={(e) => set("url", e.target.value)} />
            </label>
            <div>
              Product image
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4 }}>
                {p.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image} alt="" style={{ width: 64, height: 64, objectFit: "contain", background: "#f6f7f7", border: "1px solid #dcdcde" }} />
                ) : null}
                <button type="button" className="button" onClick={() => setPicker(true)}>
                  {p.image ? "Replace image" : "Select or upload image"}
                </button>
                {p.image && (
                  <button type="button" className="button-link button-link-delete" onClick={() => set("image", "")}>
                    Remove
                  </button>
                )}
              </div>
              <p className="wpa-desc">The image links to the product URL.</p>
            </div>
            <label>
              Image alt text
              <input type="text" className="large-text" value={p.imageAlt} onChange={(e) => set("imageAlt", e.target.value)} />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <label>
                Price
                <input type="text" className="large-text" placeholder="$129.99" value={p.price ?? ""} onChange={(e) => set("price", e.target.value)} />
              </label>
              <label>
                Old price
                <input type="text" className="large-text" placeholder="$159.99" value={p.oldPrice ?? ""} onChange={(e) => set("oldPrice", e.target.value)} />
              </label>
              <label>
                Rating (0-5)
                <input type="number" min={0} max={5} step={0.1} className="large-text" value={p.rating ?? 0} onChange={(e) => set("rating", Number(e.target.value))} />
              </label>
            </div>
            <label>
              Badge
              <input type="text" className="large-text" placeholder="Best Overall" value={p.badge ?? ""} onChange={(e) => set("badge", e.target.value)} />
            </label>
            <label>
              Short description
              <textarea rows={2} className="large-text" value={p.description ?? ""} onChange={(e) => set("description", e.target.value)} />
            </label>
            <label>
              Pros (one per line)
              <textarea rows={3} className="large-text" value={(p.features ?? []).join("\n")} onChange={(e) => set("features", e.target.value.split("\n"))} />
            </label>
            <label>
              Cons (one per line)
              <textarea rows={2} className="large-text" value={(p.cons ?? []).join("\n")} onChange={(e) => set("cons", e.target.value.split("\n"))} />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label>
                Button text
                <input type="text" className="large-text" value={p.buttonText} onChange={(e) => set("buttonText", e.target.value)} />
              </label>
              <label>
                Link type
                <select className="large-text" value={p.rel} onChange={(e) => set("rel", e.target.value as AffiliateProduct["rel"])}>
                  <option value="sponsored">Sponsored (recommended for affiliate links)</option>
                  <option value="nofollow">Nofollow</option>
                  <option value="dofollow">Normal (dofollow)</option>
                </select>
              </label>
              <label>
                Second button text
                <input type="text" className="large-text" placeholder="Read reviews" value={p.secondaryText ?? ""} onChange={(e) => set("secondaryText", e.target.value)} />
              </label>
              <label>
                Second button URL
                <input type="url" className="large-text" value={p.secondaryUrl ?? ""} onChange={(e) => set("secondaryUrl", e.target.value)} />
              </label>
            </div>
          </fieldset>
        </div>

        <div style={{ display: "grid", gap: 12, alignContent: "start" }}>
          <fieldset style={{ border: "1px solid #dcdcde", padding: 12, margin: 0, display: "grid", gap: 10 }}>
            <legend style={{ fontWeight: 600, fontSize: 14, padding: "0 4px" }}>Design</legend>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="radiogroup" aria-label="Layout">
              {(["horizontal", "vertical", "compact"] as const).map((l) => (
                <button key={l} type="button" className={`button ${p.layout === l ? "button-primary" : ""}`} aria-pressed={p.layout === l} onClick={() => set("layout", l)}>
                  {l[0].toUpperCase() + l.slice(1)}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }} role="radiogroup" aria-label="Accent color">
              Accent:
              {ACCENTS.map((a) => (
                <button
                  key={a}
                  type="button"
                  title={a}
                  aria-label={a}
                  aria-pressed={p.accent === a}
                  onClick={() => set("accent", a)}
                  className={`aff-swatch aff-accent-${a}`}
                  style={{ width: 26, height: 26, borderRadius: "50%", border: p.accent === a ? "3px solid #1d2327" : "2px solid #fff", boxShadow: "0 0 0 1px #c3c4c7", cursor: "pointer" }}
                />
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <label>
                Button
                <select className="large-text" value={p.buttonStyle} onChange={(e) => set("buttonStyle", e.target.value as AffiliateProduct["buttonStyle"])}>
                  <option value="solid">Solid</option>
                  <option value="outline">Outline</option>
                  <option value="pill">Pill</option>
                </select>
              </label>
              <label>
                Image size
                <select className="large-text" value={p.imageSize} onChange={(e) => set("imageSize", e.target.value as AffiliateProduct["imageSize"])}>
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </label>
              <label>
                Align
                <select className="large-text" value={p.align} onChange={(e) => set("align", e.target.value as AffiliateProduct["align"])}>
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                </select>
              </label>
            </div>
          </fieldset>
          <div>
            <strong>Live preview</strong>
            <div className="aff-preview" style={{ marginTop: 8, padding: 16, background: "#fff", border: "1px dashed #c3c4c7" }} dangerouslySetInnerHTML={{ __html: affiliateHtml(p) }} />
          </div>
        </div>
      </div>
      {picker && (
        <MediaPicker
          library={library}
          title="Product image"
          button="Use this image"
          onUploaded={onUploaded}
          onClose={() => setPicker(false)}
          onSelect={([m]) => {
            setP((x) => ({ ...x, image: m.url, imageAlt: x.imageAlt || m.alt || x.name }));
            setPicker(false);
          }}
        />
      )}
    </Dialog>
  );
}

export function GalleryDialog({ library, onClose, onInsert, onUploaded }: { library: MediaItem[]; onClose: () => void; onInsert: (html: string) => void; onUploaded?: (m: MediaItem) => void }) {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [cols, setCols] = useState(3);
  const [link, setLink] = useState(false);
  const [picker, setPicker] = useState(true);
  return (
    <Dialog
      title="Create Gallery"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button" onClick={() => setPicker(true)}>
            Add images
          </button>
          <button type="button" className="button button-primary button-large" disabled={!images.length} onClick={() => onInsert(galleryHtml(images, cols, link))}>
            Insert gallery
          </button>
        </>
      }
    >
      <div style={{ display: "flex", gap: 16, padding: "12px 0", flexWrap: "wrap" }}>
        <label>
          Columns{" "}
          <select value={cols} onChange={(e) => setCols(Number(e.target.value))}>
            {[2, 3, 4, 5, 6].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} /> Link images to the full-size file
        </label>
      </div>
      <div className="wp-gallery-edit" style={{ display: "grid", gap: 8 }}>
        {images.map((img, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "64px 1fr 1fr auto", gap: 8, alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt="" style={{ width: 64, height: 48, objectFit: "cover" }} />
            <input type="text" aria-label="Alt text" placeholder="Alt text" value={img.alt} onChange={(e) => setImages((xs) => xs.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} />
            <input type="text" aria-label="Caption" placeholder="Caption" value={img.caption ?? ""} onChange={(e) => setImages((xs) => xs.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))} />
            <button type="button" className="button-link button-link-delete" onClick={() => setImages((xs) => xs.filter((_, j) => j !== i))}>
              Remove
            </button>
          </div>
        ))}
        {!images.length && <p className="wpa-desc">No images yet. Click “Add images”.</p>}
      </div>
      {picker && (
        <MediaPicker
          multiple
          library={library}
          title="Add images to gallery"
          button="Add to gallery"
          onUploaded={onUploaded}
          onClose={() => setPicker(false)}
          onSelect={(ms) => {
            setImages((xs) => [...xs, ...ms.map((m) => ({ url: m.url, alt: m.alt }))]);
            setPicker(false);
          }}
        />
      )}
    </Dialog>
  );
}

export function ButtonsDialog({ onClose, onInsert }: { onClose: () => void; onInsert: (html: string) => void }) {
  const blank: ButtonSpec = { text: "", url: "", style: "fill", color: "green", newTab: false };
  const [buttons, setButtons] = useState<ButtonSpec[]>([{ ...blank, text: "Learn more" }]);
  const [align, setAlign] = useState<"left" | "center" | "right">("left");
  const upd = (i: number, patch: Partial<ButtonSpec>) => setButtons((bs) => bs.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  return (
    <Dialog
      title="Insert Buttons"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button" onClick={() => setButtons((b) => [...b, { ...blank }])}>
            Add another button
          </button>
          <button type="button" className="button button-primary button-large" onClick={() => onInsert(buttonsHtml(buttons, align))}>
            Insert buttons
          </button>
        </>
      }
    >
      <div style={{ display: "grid", gap: 12, paddingTop: 12 }}>
        {buttons.map((b, i) => (
          <fieldset key={i} style={{ border: "1px solid #dcdcde", padding: 10, display: "grid", gap: 8, gridTemplateColumns: "1fr 1fr" }}>
            <legend>Button {i + 1}</legend>
            <label>
              Text <input type="text" className="large-text" value={b.text} onChange={(e) => upd(i, { text: e.target.value })} />
            </label>
            <label>
              URL <input type="url" className="large-text" value={b.url} onChange={(e) => upd(i, { url: e.target.value })} />
            </label>
            <label>
              Style{" "}
              <select value={b.style} onChange={(e) => upd(i, { style: e.target.value as ButtonSpec["style"] })}>
                <option value="fill">Fill</option>
                <option value="outline">Outline</option>
              </select>
            </label>
            <label>
              Color{" "}
              <select value={b.color} onChange={(e) => upd(i, { color: e.target.value as ButtonSpec["color"] })}>
                {ACCENTS.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <label>
              <input type="checkbox" checked={b.newTab} onChange={(e) => upd(i, { newTab: e.target.checked })} /> Open in new tab
            </label>
            <label>
              Rel{" "}
              <select value={b.rel ?? ""} onChange={(e) => upd(i, { rel: e.target.value || undefined })}>
                <option value="">Normal</option>
                <option value="sponsored">Sponsored</option>
                <option value="nofollow">Nofollow</option>
              </select>
            </label>
          </fieldset>
        ))}
        <label>
          Alignment{" "}
          <select value={align} onChange={(e) => setAlign(e.target.value as typeof align)}>
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </label>
        <div>
          <strong>Preview</strong>
          <div style={{ padding: 12, border: "1px dashed #c3c4c7", marginTop: 6 }} dangerouslySetInnerHTML={{ __html: buttonsHtml(buttons, align) }} />
        </div>
      </div>
    </Dialog>
  );
}
