// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { fitWithin } from "@/lib/admin";

// Plan images are redrawn in the browser before upload (design 7.2): this
// drops EXIF data such as GPS, applies the camera's rotation, and keeps the
// file under the server's 4MB limit.
const MAX_SIDE = 2400;
const MIN_SIDE = 100;
const MAX_BYTES = 4 * 1024 * 1024;

export type PreparedImage = { ok: true; blob: Blob } | { ok: false; problem: "unreadable" | "too_small" | "too_large" };

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function prepareImage(file: Blob): Promise<PreparedImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return { ok: false, problem: "unreadable" };
  }
  const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_SIDE);
  if (Math.min(width, height) < MIN_SIDE) {
    bitmap.close();
    return { ok: false, problem: "too_small" };
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return { ok: false, problem: "unreadable" };
  }
  // Image pixels, not a theme colour: transparent parts of a PNG become paper white.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  for (const quality of [0.85, 0.7, 0.5]) {
    // Some browsers can't encode WebP and quietly return PNG; JPEG is the fallback.
    const webp = await toBlob(canvas, "image/webp", quality);
    if (webp?.type === "image/webp" && webp.size <= MAX_BYTES) return { ok: true, blob: webp };
    const jpeg = await toBlob(canvas, "image/jpeg", quality);
    if (jpeg && jpeg.size <= MAX_BYTES) return { ok: true, blob: jpeg };
  }
  return { ok: false, problem: "too_large" };
}
