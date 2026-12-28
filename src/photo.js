// Photos are redrawn on a canvas, so the saved copy never carries hidden data such as GPS.

const MAX_FILE = 30 * 1024 * 1024;

export class PhotoError extends Error {}

// Reads the photo's own GPS position, if it has one, before that data is thrown away.
async function photoPosition(file) {
  try {
    const { gps } = await import("exifr/dist/lite.esm.mjs");
    const found = await gps(file);
    const at = { lat: found?.latitude, lng: found?.longitude };
    const real = Number.isFinite(at.lat) && Number.isFinite(at.lng) && (at.lat !== 0 || at.lng !== 0);
    return real ? at : null;
  } catch {
    return null;
  }
}

async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoError("photo.cantOpen");
  }
}

function draw(source, max) {
  const scale = Math.min(1, max / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // see-through PNGs would turn black as JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function openPhoto(file) {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) throw new PhotoError("photo.notPhoto");
  if (file.size > MAX_FILE) throw new PhotoError("photo.tooBig");
  const [bitmap, position] = await Promise.all([decode(file), photoPosition(file)]);
  if (Math.min(bitmap.width, bitmap.height) < 200) throw new PhotoError("photo.tooSmall");
  const canvas = draw(bitmap, 1280);
  bitmap.close?.();
  return { canvas, position };
}

// Replaces an area with a handful of averaged colours. The detail is gone, not just covered.
export function blurArea(ctx, { x, y, w, h }) {
  const cells = 5;
  const tiny = document.createElement("canvas");
  tiny.width = w >= h ? cells : Math.max(1, Math.round((cells * w) / h));
  tiny.height = h >= w ? cells : Math.max(1, Math.round((cells * h) / w));
  const small = tiny.getContext("2d", { willReadFrequently: true });
  const pixels = ctx.getImageData(x, y, w, h);
  const out = small.createImageData(tiny.width, tiny.height);
  for (let ty = 0; ty < tiny.height; ty++) {
    for (let tx = 0; tx < tiny.width; tx++) {
      const x0 = Math.floor((tx * w) / tiny.width), x1 = Math.max(x0 + 1, Math.floor(((tx + 1) * w) / tiny.width));
      const y0 = Math.floor((ty * h) / tiny.height), y1 = Math.max(y0 + 1, Math.floor(((ty + 1) * h) / tiny.height));
      let r = 0, g = 0, b = 0, n = 0;
      for (let py = y0; py < y1; py++) {
        for (let px = x0; px < x1; px++) {
          const i = (py * w + px) * 4;
          r += pixels.data[i]; g += pixels.data[i + 1]; b += pixels.data[i + 2]; n++;
        }
      }
      out.data.set([r / n, g / n, b / n, 255], (ty * tiny.width + tx) * 4);
    }
  }
  small.putImageData(out, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tiny, 0, 0, tiny.width, tiny.height, x, y, w, h);
}

function toJpeg(canvas, max, limit) {
  let size = max;
  for (;;) {
    const small = draw(canvas, size);
    for (const quality of [0.8, 0.65, 0.5]) {
      const url = small.toDataURL("image/jpeg", quality);
      if (url.length <= limit) return url;
    }
    size = Math.round(size * 0.75);
  }
}

// Firestore allows 1 MB per document. The full photo gets its own document; the report keeps the thumbnail.
export const savePhoto = (canvas) => ({ full: toJpeg(canvas, 1280, 900_000), thumb: toJpeg(canvas, 480, 90_000) });
