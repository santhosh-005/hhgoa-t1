/**
 * Photo intake pipeline.
 *
 * The brief is explicit that people will not crop before uploading — portrait,
 * landscape, off-centre, straight off an iPhone. So this module does three
 * things: decode anything (including HEIC), fix EXIF rotation deterministically,
 * and work out where the subject actually is so the default framing is already
 * right before the user touches anything.
 */

export type Focal = { x: number; y: number };

export type Transform = {
  /** Multiplier over the "cover" scale. 1 = exactly fills the aperture. */
  zoom: number;
  /** Pan in aperture-widths, applied after zoom. 0 = centred on the focal point. */
  panX: number;
  panY: number;
};

export const IDENTITY_TRANSFORM: Transform = { zoom: 1, panX: 0, panY: 0 };

export type LoadedPhoto = {
  bitmap: ImageBitmap;
  width: number;
  height: number;
  focal: Focal;
};

/* ------------------------------------------------------------------ *
 * Decoding
 * ------------------------------------------------------------------ */

const HEIC_EXT = /\.(heic|heif)$/i;

function looksHeic(file: File) {
  return (
    HEIC_EXT.test(file.name) ||
    file.type === 'image/heic' ||
    file.type === 'image/heif' ||
    file.type === 'image/heic-sequence' ||
    file.type === 'image/heif-sequence'
  );
}

/**
 * EXIF orientation, read straight from the JPEG APP1 segment.
 *
 * We can't just trust `imageOrientation: 'from-image'`: browsers disagree about
 * whether it's the default and Safari has shipped both behaviours. Decoding
 * with 'none' and rotating by hand is the only way to get the same pixels
 * everywhere, which matters because the export must match the preview.
 */
async function readExifOrientation(file: File): Promise<number> {
  // The orientation tag lives in the first few KB; no need to read a 5MB photo.
  const head = await file.slice(0, 128 * 1024).arrayBuffer();
  const view = new DataView(head);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return 1; // not a JPEG

  let offset = 2;
  while (offset + 4 < view.byteLength) {
    if (view.getUint8(offset) !== 0xff) break;
    const marker = view.getUint8(offset + 1);
    const size = view.getUint16(offset + 2);

    if (marker === 0xe1) {
      const exifStart = offset + 4;
      // "Exif\0\0"
      if (view.getUint32(exifStart) !== 0x45786966) return 1;
      const tiff = exifStart + 6;
      if (tiff + 8 > view.byteLength) return 1;

      const little = view.getUint16(tiff) === 0x4949;
      const ifdOffset = view.getUint32(tiff + 4, little);
      const dir = tiff + ifdOffset;
      if (dir + 2 > view.byteLength) return 1;

      const entries = view.getUint16(dir, little);
      for (let i = 0; i < entries; i++) {
        const entry = dir + 2 + i * 12;
        if (entry + 12 > view.byteLength) break;
        if (view.getUint16(entry, little) === 0x0112) {
          const value = view.getUint16(entry + 8, little);
          return value >= 1 && value <= 8 ? value : 1;
        }
      }
      return 1;
    }

    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) offset += 2;
    else offset += 2 + size;
  }
  return 1;
}

/** Bakes an EXIF orientation into the pixels so nothing downstream has to care. */
async function applyOrientation(bitmap: ImageBitmap, orientation: number): Promise<ImageBitmap> {
  if (orientation === 1) return bitmap;

  const swap = orientation >= 5;
  const w = swap ? bitmap.height : bitmap.width;
  const h = swap ? bitmap.width : bitmap.height;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return bitmap;

  switch (orientation) {
    case 2: ctx.transform(-1, 0, 0, 1, w, 0); break;
    case 3: ctx.transform(-1, 0, 0, -1, w, h); break;
    case 4: ctx.transform(1, 0, 0, -1, 0, h); break;
    case 5: ctx.transform(0, 1, 1, 0, 0, 0); break;
    case 6: ctx.transform(0, 1, -1, 0, w, 0); break;
    case 7: ctx.transform(0, -1, -1, 0, w, h); break;
    case 8: ctx.transform(0, -1, 1, 0, 0, h); break;
  }

  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return createImageBitmap(canvas);
}

/**
 * Huge phone photos (48MP is normal now) cost more to sample and draw than
 * they're worth — nothing we export is wider than ~1500px.
 */
const MAX_EDGE = 2200;

async function downscale(bitmap: ImageBitmap): Promise<ImageBitmap> {
  const long = Math.max(bitmap.width, bitmap.height);
  if (long <= MAX_EDGE) return bitmap;

  const k = MAX_EDGE / long;
  const w = Math.round(bitmap.width * k);
  const h = Math.round(bitmap.height * k);
  const out = await createImageBitmap(bitmap, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
  bitmap.close();
  return out;
}

async function decodeBlob(blob: Blob): Promise<ImageBitmap> {
  if (typeof createImageBitmap === 'function') {
    try {
      // 'none' explicitly: we handle rotation ourselves, see readExifOrientation.
      return await createImageBitmap(blob, { imageOrientation: 'none' });
    } catch {
      /* fall through to the <img> path */
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('decode failed'));
      img.src = url;
    });
    return await createImageBitmap(img);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export class UnsupportedImageError extends Error {}

/** Decode → orient → downscale → locate the subject. */
export async function loadPhoto(file: File): Promise<LoadedPhoto> {
  let bitmap: ImageBitmap;
  let orientation = 1;

  if (looksHeic(file)) {
    try {
      // ~3MB of wasm, code-split into its own chunk. Only people who actually
      // hand us a HEIC ever download it.
      const { heicTo } = await import('heic-to');
      // HEIC rotation lives in the container and libheif has already applied it.
      bitmap = await heicTo({ blob: file, type: 'bitmap' });
    } catch {
      throw new UnsupportedImageError(
        "That HEIC wouldn't open. On iPhone, Settings → Camera → Formats → Most Compatible " +
          'saves as JPG, or just share the photo instead of picking the file.',
      );
    }
  } else {
    orientation = await readExifOrientation(file).catch(() => 1);
    try {
      bitmap = await decodeBlob(file);
    } catch {
      throw new UnsupportedImageError(
        `Couldn't read ${file.name || 'that file'}. Try a JPG, PNG, WebP or HEIC.`,
      );
    }
  }

  bitmap = await applyOrientation(bitmap, orientation);
  bitmap = await downscale(bitmap);

  return {
    bitmap,
    width: bitmap.width,
    height: bitmap.height,
    focal: findFocalPoint(bitmap),
  };
}

/* ------------------------------------------------------------------ *
 * Subject detection
 * ------------------------------------------------------------------ */

/**
 * Where's the person?
 *
 * Runs on a ~96px thumbnail, so it's sub-millisecond. Two signals:
 *
 *  1. Skin tone in YCbCr, which is the classic illumination-tolerant test and
 *     is what actually finds a face in an uncropped holiday photo.
 *  2. Edge energy, as a fallback for photos with no visible skin (masks,
 *     sunglasses, back-to-camera, logos, pets).
 *
 * For the skin path we deliberately take a point *above* the skin centroid: in
 * a head-and-shoulders shot the centroid lands on the neck, and framing a neck
 * looks wrong. The 30th percentile of skin rows sits on the face.
 */
export function findFocalPoint(bitmap: ImageBitmap): Focal {
  const SAMPLE = 96;
  const long = Math.max(bitmap.width, bitmap.height);
  const w = Math.max(8, Math.round((bitmap.width / long) * SAMPLE));
  const h = Math.max(8, Math.round((bitmap.height / long) * SAMPLE));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { x: 0.5, y: 0.5 };

  ctx.drawImage(bitmap, 0, 0, w, h);

  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return { x: 0.5, y: 0.5 }; // tainted canvas — shouldn't happen for local files
  }

  const skinX: number[] = [];
  const skinY: number[] = [];
  const luma = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      luma[y * w + x] = 0.299 * r + 0.587 * g + 0.114 * b;

      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

      // Chai & Ngan's skin-chrominance box, plus a brightness floor to reject
      // dark noise and a red-dominance test to reject wood, sand and terracotta.
      if (cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && r > 60 && r > b) {
        skinX.push(x);
        skinY.push(y);
      }
    }
  }

  const total = w * h;

  if (skinX.length > total * 0.012) {
    skinX.sort((a, b) => a - b);
    skinY.sort((a, b) => a - b);
    const median = (arr: number[]) => arr[Math.floor(arr.length * 0.5)];
    const pct = (arr: number[], p: number) => arr[Math.floor(arr.length * p)];

    return {
      x: clamp01(median(skinX) / w),
      // 30th percentile ≈ the face, not the chest.
      y: clamp01(pct(skinY, 0.3) / h),
    };
  }

  // No skin: fall back to detail. Weight by gradient magnitude, with a mild
  // centre bias so a busy background corner can't drag the crop off the subject.
  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = Math.abs(luma[i + 1] - luma[i - 1]);
      const gy = Math.abs(luma[i + w] - luma[i - w]);
      const edge = gx + gy;

      const dx = (x / w - 0.5) * 2;
      const dy = (y / h - 0.5) * 2;
      const centre = Math.exp(-(dx * dx + dy * dy) * 1.1);

      const weight = edge * centre;
      sx += x * weight;
      sy += y * weight;
      sw += weight;
    }
  }

  if (sw < 1e-6) return { x: 0.5, y: 0.5 };

  return {
    x: clamp01(sx / sw / w),
    // Nudge up: heads sit above the midline in almost every photo of a person.
    y: clamp01(sy / sw / h - 0.06),
  };
}

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

export function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

/* ------------------------------------------------------------------ *
 * Placement
 * ------------------------------------------------------------------ */

/**
 * Draws the photo to cover an aperture, centred on the focal point and offset
 * by the user's pan/zoom. Shared by every renderer so the preview and the
 * export can never disagree about framing.
 */
export function drawPhotoCover(
  ctx: CanvasRenderingContext2D,
  photo: LoadedPhoto,
  x: number,
  y: number,
  w: number,
  h: number,
  transform: Transform = IDENTITY_TRANSFORM,
) {
  const base = Math.max(w / photo.width, h / photo.height);
  const scale = base * Math.max(0.2, transform.zoom);

  const drawW = photo.width * scale;
  const drawH = photo.height * scale;

  // Put the focal point at the aperture centre...
  let dx = x + w / 2 - photo.focal.x * drawW;
  let dy = y + h / 2 - photo.focal.y * drawH;

  // ...then let the user shove it around.
  dx += transform.panX * w;
  dy += transform.panY * h;

  // Never let the frame show through: clamp so the photo always covers.
  if (drawW >= w) dx = clamp(dx, x + w - drawW, x);
  else dx = x + (w - drawW) / 2;
  if (drawH >= h) dy = clamp(dy, y + h - drawH, y);
  else dy = y + (h - drawH) / 2;

  ctx.drawImage(photo.bitmap, dx, dy, drawW, drawH);
}

/* ------------------------------------------------------------------ *
 * Export
 * ------------------------------------------------------------------ */

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png', quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the image.'))),
      type,
      quality,
    );
  });
}
