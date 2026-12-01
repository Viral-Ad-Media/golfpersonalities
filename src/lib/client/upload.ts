"use client";

export type UploadedMedia = {
  id: number;
  url: string;
  filename: string;
  alt: string;
  title: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  size: number;
};

const CHUNK = 3 * 1024 * 1024;
/** Same idea as WordPress's "big image" threshold: huge photos are scaled down. */
const BIG_IMAGE = 2560;

async function imageSize(blob: Blob): Promise<{ width: number; height: number } | null> {
  try {
    const bmp = await createImageBitmap(blob);
    const s = { width: bmp.width, height: bmp.height };
    bmp.close();
    return s;
  } catch {
    return null;
  }
}

/** Scales JPEG/PNG/WebP images wider or taller than 2560px. */
export async function scaleBigImage(file: File): Promise<{ blob: Blob; width: number | null; height: number | null }> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return { blob: file, ...((await imageSize(file)) ?? { width: null, height: null }) };
  const bmp = await createImageBitmap(file);
  const { width, height } = bmp;
  if (Math.max(width, height) <= BIG_IMAGE) {
    bmp.close();
    return { blob: file, width, height };
  }
  const r = BIG_IMAGE / Math.max(width, height);
  const w = Math.round(width * r);
  const h = Math.round(height * r);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob: Blob = await new Promise((res) => canvas.toBlob((b) => res(b!), file.type === "image/png" ? "image/png" : "image/jpeg", 0.88));
  return { blob, width: w, height: h };
}

export async function uploadBlob(
  blob: Blob,
  filename: string,
  opts: { width?: number | null; height?: number | null; onProgress?: (pct: number) => void } = {},
): Promise<UploadedMedia> {
  const uploadId = crypto.randomUUID();
  const total = Math.max(1, Math.ceil(blob.size / CHUNK));
  let result: UploadedMedia | null = null;
  for (let i = 0; i < total; i++) {
    const q = new URLSearchParams({
      uploadId,
      index: String(i),
      total: String(total),
      filename,
      type: blob.type || "application/octet-stream",
      ...(opts.width ? { width: String(opts.width) } : {}),
      ...(opts.height ? { height: String(opts.height) } : {}),
    });
    let res: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      res = await fetch(`/api/admin/upload?${q}`, { method: "POST", body: blob.slice(i * CHUNK, (i + 1) * CHUNK) });
      if (res.ok || res.status < 500) break;
    }
    const json = await res!.json().catch(() => ({}));
    if (!res!.ok) throw new Error(json.error || `Upload failed (${res!.status})`);
    opts.onProgress?.(Math.round(((i + 1) / total) * 100));
    if (json.media) result = json.media;
  }
  if (!result) throw new Error("Upload failed.");
  return result;
}

export async function uploadFile(file: File, onProgress?: (pct: number) => void) {
  const { blob, width, height } = await scaleBigImage(file);
  return uploadBlob(blob, file.name, { width, height, onProgress });
}
