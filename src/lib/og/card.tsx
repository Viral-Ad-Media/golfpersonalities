import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/**
 * The branded 1200×630 share card used for Open Graph and X/Twitter previews.
 * Fonts and the mark are read from the repo once per server instance.
 */
export const OG_SIZE = { width: 1200, height: 630 };

const root = process.cwd();
const assets = Promise.all([
  readFile(join(root, "src/lib/og/fonts/outfit-latin-800-normal.woff")),
  readFile(join(root, "src/lib/og/fonts/inter-latin-500-normal.woff")),
  readFile(join(root, "src/lib/og/fonts/inter-latin-600-normal.woff")),
  readFile(join(root, "brand/mark.svg"), "base64"),
]);

const C = {
  deep: "#143b0f",
  mid: "#1d5a15",
  brand: "#2f8a22",
  light: "#9be08a",
  sun: "#fcef48",
  white: "#ffffff",
};

export type CardImage = { src: string; width: number; height: number };

function titleSize(t: string) {
  if (t.length <= 30) return 76;
  if (t.length <= 52) return 64;
  if (t.length <= 78) return 54;
  return 46;
}

export async function renderOgCard({ title, kicker, image }: { title: string; kicker?: string; image?: CardImage | null }) {
  const [outfit, inter500, inter600, markB64] = await assets;
  const mark = `data:image/svg+xml;base64,${markB64}`;
  const text = title.length > 110 ? `${title.slice(0, 107).trimEnd()}…` : title;

  // Fit the featured image inside a 470×470 box without cropping (many have text baked in).
  let img: (CardImage & { w: number; h: number }) | null = null;
  if (image) {
    const scale = Math.min(470 / image.width, 470 / image.height);
    img = { ...image, w: Math.round(image.width * scale), h: Math.round(image.height * scale) };
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          backgroundImage: `linear-gradient(135deg, ${C.deep} 0%, ${C.mid} 60%, ${C.brand} 100%)`,
          fontFamily: "Inter",
          color: C.white,
        }}
      >
        {/* fairway arcs */}
        <div style={{ position: "absolute", right: -260, bottom: -420, width: 900, height: 900, borderRadius: 9999, border: "2px solid rgba(255,255,255,0.07)", display: "flex" }} />
        <div style={{ position: "absolute", right: -160, bottom: -320, width: 700, height: 700, borderRadius: 9999, border: "2px solid rgba(255,255,255,0.06)", display: "flex" }} />
        {!img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mark} width={360} height={360} alt="" style={{ position: "absolute", right: 80, top: 135, borderRadius: 82, boxShadow: "0 30px 80px rgba(0,0,0,0.35)" }} />
        )}

        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 0 56px 72px", width: 680, height: "100%" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", width: 72, height: 6, borderRadius: 3, background: C.sun, marginBottom: 28 }} />
            {kicker && (
              <div style={{ display: "flex", fontSize: 24, fontWeight: 600, letterSpacing: 3, textTransform: "uppercase", color: C.sun, marginBottom: 18 }}>{kicker}</div>
            )}
            <div style={{ display: "flex", fontFamily: "Outfit", fontWeight: 800, fontSize: titleSize(text), lineHeight: 1.08, letterSpacing: -1 }}>{text}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mark} width={56} height={56} alt="" style={{ borderRadius: 13 }} />
            <div style={{ display: "flex", marginLeft: 16, fontFamily: "Outfit", fontWeight: 800, fontSize: 34, letterSpacing: -0.5 }}>
              Golf<span style={{ color: C.light }}>Personalities</span>
            </div>
            <div style={{ display: "flex", marginLeft: 20, fontSize: 22, fontWeight: 500, color: "rgba(255,255,255,0.7)" }}>golfpersonalities.com</div>
          </div>
        </div>

        {img && (
          <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, width: 470, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.src}
              width={img.w}
              height={img.h}
              alt=""
              style={{ borderRadius: 22, border: "6px solid rgba(255,255,255,0.14)", boxShadow: "0 30px 70px rgba(0,0,0,0.45)", objectFit: "cover" }}
            />
          </div>
        )}
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Outfit", data: outfit, weight: 800, style: "normal" },
        { name: "Inter", data: inter500, weight: 500, style: "normal" },
        { name: "Inter", data: inter600, weight: 600, style: "normal" },
      ],
    },
  );
}

/** Reads width/height from PNG or JPEG bytes. Returns null for other formats (e.g. WebP), which Satori cannot draw. */
export function imageInfo(buf: Uint8Array): { type: "png" | "jpeg"; width: number; height: number } | null {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf.length > 24 && v.getUint32(0) === 0x89504e47) return { type: "png", width: v.getUint32(16), height: v.getUint32(20) };
  if (buf.length > 4 && v.getUint16(0) === 0xffd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) return null;
      const marker = buf[i + 1];
      const len = v.getUint16(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { type: "jpeg", height: v.getUint16(i + 5), width: v.getUint16(i + 7) };
      }
      i += 2 + len;
    }
  }
  return null;
}
