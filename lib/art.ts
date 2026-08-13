/**
 * Procedural Goa art engine.
 *
 * Everything the frames are made of is drawn with canvas primitives rather than
 * loaded as PNGs. Three reasons: the output stays razor sharp at any export
 * size, there is nothing to download before the first render (the brief asks
 * for near-instant), and the whole engine costs a few KB of JS instead of a few
 * MB of artwork.
 *
 * The visual language copies hhgoa.com's illustrations: flat fills, heavy dark
 * outlines, a low sun over the Arabian Sea, and Portuguese-colonial tilework
 * from Goa's Latin Quarter.
 */

import { HH } from './brand';
import { goaDevanagariPath, GOA_DEVANAGARI_VIEWBOX } from './goaGlyph';

type Ctx = CanvasRenderingContext2D;

/* ------------------------------------------------------------------ *
 * Deterministic randomness
 *
 * Frames must render identically every time — a palm that jitters between the
 * on-screen preview and the exported PNG would be a bug, not charm.
 * ------------------------------------------------------------------ */

export function makeRng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/* ------------------------------------------------------------------ *
 * Small helpers
 * ------------------------------------------------------------------ */

export function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/**
 * A Goan-colonial arched window: square-shouldered with a semicircular head.
 * This is the shape every photo sits inside on the Builder Pass — it is the
 * single most recognisably-Goa silhouette in the whole design.
 */
export function archPath(ctx: Ctx, x: number, y: number, w: number, h: number, foot = 10) {
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + h - foot);
  ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, 0);
  ctx.lineTo(x + w, y + h - foot);
  ctx.arcTo(x + w, y + h, x + w - foot, y + h, foot);
  ctx.lineTo(x + foot, y + h);
  ctx.arcTo(x, y + h, x, y + h - foot, foot);
  ctx.closePath();
}

/** Text laid along a circular arc — used for the curved lettering on the PFP ring. */
export function arcText(
  ctx: Ctx,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  opts: {
    /** Centre angle in radians. -PI/2 is straight up. */
    centerAngle: number;
    /** Per-character advance in radians; tune to taste rather than measuring. */
    letterSpacing?: number;
    /** false flips glyphs to read correctly along the bottom of a circle. */
    clockwise?: boolean;
    font: string;
    fill: string;
  },
) {
  const { centerAngle, clockwise = true, font, fill } = opts;
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const chars = [...text];
  // Advance each glyph by its own width so proportional and mono text both sit evenly.
  const widths = chars.map((c) => ctx.measureText(c).width + (opts.letterSpacing ?? 0));
  const total = widths.reduce((a, b) => a + b, 0);
  const totalAngle = total / radius;

  let angle = centerAngle - (clockwise ? totalAngle / 2 : -totalAngle / 2);
  for (let i = 0; i < chars.length; i++) {
    const step = widths[i] / radius;
    const a = angle + (clockwise ? step / 2 : -step / 2);
    ctx.save();
    ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.rotate(clockwise ? a + Math.PI / 2 : a - Math.PI / 2);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
    angle += clockwise ? step : -step;
  }
  ctx.restore();
}

/** Mono label with real letter-spacing. Canvas `letterSpacing` is still patchy on Safari. */
export function trackedText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  opts: { font: string; fill: string; tracking?: number; align?: 'left' | 'center' | 'right' },
) {
  const { font, fill, tracking = 0, align = 'left' } = opts;
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);

  let cx = align === 'left' ? x : align === 'center' ? x - total / 2 : x - total;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cx, y);
    cx += widths[i] + tracking;
  }
  ctx.restore();
  return total;
}

/** Width `trackedText` would occupy — needed to size chips around their label. */
export function trackedWidth(ctx: Ctx, text: string, font: string, tracking = 0) {
  ctx.save();
  ctx.font = font;
  const chars = [...text];
  const w =
    chars.reduce((a, c) => a + ctx.measureText(c).width, 0) +
    tracking * Math.max(0, chars.length - 1);
  ctx.restore();
  return w;
}

/** Shrink-to-fit: steps the size down until the string fits `maxWidth`. */
export function fitFont(
  ctx: Ctx,
  text: string,
  maxWidth: number,
  build: (size: number) => string,
  start: number,
  min: number,
  tracking = 0,
): number {
  let size = start;
  while (size > min && trackedWidth(ctx, text, build(size), tracking) > maxWidth) size -= 1;
  return size;
}

/* ------------------------------------------------------------------ *
 * Texture
 * ------------------------------------------------------------------ */

/**
 * Tile cache.
 *
 * Both textures below are drawn as repeating patterns. Building the tile is the
 * only expensive part, and the arguments repeat constantly across re-renders
 * (every pointer move during a drag re-renders the whole graphic), so the tiles
 * are cached by their parameters. This is what keeps dragging at 60fps.
 */
const tileCache = new Map<string, HTMLCanvasElement>();

function cachedTile(key: string, build: () => HTMLCanvasElement) {
  let tile = tileCache.get(key);
  if (!tile) {
    tile = build();
    // Bounded so a long session with many theme flips can't grow unbounded.
    if (tileCache.size > 48) tileCache.clear();
    tileCache.set(key, tile);
  }
  return tile;
}

/**
 * Riso-print halftone. Their illustrations have a screen-printed quality; a
 * faint dot grid over flat fills reproduces it without looking like noise.
 *
 * Drawn as a 2×2-dot pattern rather than per-dot: filling a 1200×1500 card one
 * arc at a time is ~25k draw calls, and this is one.
 */
export function halftone(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { color?: string; spacing?: number; radius?: number; alpha?: number } = {},
) {
  const { color = '#000000', spacing = 7, radius = 1.1, alpha = 0.07 } = opts;
  const s = Math.max(2, Math.round(spacing));

  const tile = cachedTile(`ht:${color}:${s}:${radius}`, () => {
    const c = document.createElement('canvas');
    c.width = s * 2;
    c.height = s * 2;
    const t = c.getContext('2d');
    if (!t) return c;
    t.fillStyle = color;
    // Two rows, the second offset by half a step, so the grid reads as a
    // screen rather than graph paper.
    for (const [cx, cy] of [
      [0, 0],
      [s * 2, 0],
      [0, s * 2],
      [s * 2, s * 2],
      [s, s],
    ] as const) {
      t.beginPath();
      t.arc(cx, cy, radius, 0, Math.PI * 2);
      t.fill();
    }
    return c;
  });

  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pattern;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Vignette that darkens toward the edge — keeps a bright photo from fighting the frame. */
export function vignette(ctx: Ctx, cx: number, cy: number, r0: number, r1: number, alpha = 0.35) {
  const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
  g.addColorStop(0, 'rgba(4,36,26,0)');
  g.addColorStop(1, `rgba(4,36,26,${alpha})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r1, 0, Math.PI * 2);
  ctx.fill();
}

/* ------------------------------------------------------------------ *
 * Brand furniture
 * ------------------------------------------------------------------ */

/**
 * The zigzag rule from hhgoa.com's buttons — a row of diamonds with pink
 * triangles tucked underneath. Rebuilt here rather than traced so it tiles at
 * any width.
 */
export function zigzagRule(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  opts: { size?: number; color?: string; accent?: string } = {},
) {
  const { size = 12, color = HH.green, accent = HH.pink } = opts;
  const step = size * 1.75;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y - size, w, size * 2.2);
  ctx.clip();
  for (let i = 0, gx = x; gx < x + w + step; gx += step, i++) {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(gx - size * 0.62, y + size * 0.78);
    ctx.lineTo(gx, y + size * 0.06);
    ctx.lineTo(gx + size * 0.62, y + size * 0.78);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(gx, y - size * 0.5);
    ctx.lineTo(gx + size * 0.5, y);
    ctx.lineTo(gx, y + size * 0.5);
    ctx.lineTo(gx - size * 0.5, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The गोवा logotype, scaled into a box and filled flat. */
export function goaGlyph(ctx: Ctx, x: number, y: number, size: number, fill: string, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(size / GOA_DEVANAGARI_VIEWBOX, size / GOA_DEVANAGARI_VIEWBOX);
  ctx.fillStyle = fill;
  ctx.fill(goaDevanagariPath(), 'nonzero');
  ctx.restore();
}

/**
 * The 2:47 pm Studio mark, drawn as type. The real logo is a 32KB SVG of
 * outlines; at the sizes we use it, set type is indistinguishable and free.
 */
export function studioMark(ctx: Ctx, x: number, y: number, size: number, fill: string) {
  ctx.save();
  ctx.font = `700 ${size}px ${DISPLAY}`;
  ctx.fillStyle = fill;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('2:47', x, y);
  const w = ctx.measureText('2:47').width;
  ctx.font = `500 ${size * 0.26}px ${MONO}`;
  ctx.fillText('PM', x + w + size * 0.07, y - size * 0.02);
  ctx.restore();
}

export const DISPLAY = `'Imbue', ui-serif, Georgia, serif`;
export const MONO = `'Victor Mono', ui-monospace, Menlo, monospace`;

/* ------------------------------------------------------------------ *
 * Azulejo tilework
 *
 * Fontainhas — Panaji's Latin Quarter — is faced in Portuguese azulejo tiles.
 * Rendering them in the HH palette instead of the traditional cobalt blue is
 * the main "this is Goa, and only Goa" move in the design.
 * ------------------------------------------------------------------ */

export function azulejoTile(size: number, ink: string, ground: string, accent: string) {
  const s = Math.max(8, Math.round(size));
  return cachedTile(`az:${s}:${ink}:${ground}:${accent}`, () => buildAzulejoTile(s, ink, ground, accent));
}

function buildAzulejoTile(s: number, ink: string, ground: string, accent: string) {
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const t = c.getContext('2d');
  if (!t) return c;
  t.fillStyle = ground;
  t.fillRect(0, 0, s, s);

  t.strokeStyle = ink;
  t.fillStyle = ink;
  t.lineWidth = s * 0.035;
  t.lineCap = 'round';

  // Quarter-arcs at each corner: when tiles butt together these become the
  // full circles that read as classic azulejo work.
  const r = s * 0.3;
  for (const [cx, cy, a0] of [
    [0, 0, 0],
    [s, 0, Math.PI / 2],
    [s, s, Math.PI],
    [0, s, -Math.PI / 2],
  ] as const) {
    t.beginPath();
    t.arc(cx, cy, r, a0, a0 + Math.PI / 2);
    t.stroke();
  }

  // Central four-petal floret.
  const m = s / 2;
  const petal = s * 0.19;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    t.save();
    t.translate(m, m);
    t.rotate(a);
    t.beginPath();
    t.moveTo(0, 0);
    t.quadraticCurveTo(petal * 0.85, -petal * 0.5, 0, -petal * 1.5);
    t.quadraticCurveTo(-petal * 0.85, -petal * 0.5, 0, 0);
    t.fillStyle = i % 2 ? accent : ink;
    t.fill();
    t.restore();
  }

  t.fillStyle = ground;
  t.beginPath();
  t.arc(m, m, s * 0.055, 0, Math.PI * 2);
  t.fill();

  // Diagonal ticks in the gaps between floret and corner arcs.
  t.strokeStyle = accent;
  t.lineWidth = s * 0.028;
  for (const [dx, dy] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ] as const) {
    t.beginPath();
    t.moveTo(m + dx * s * 0.3, m + dy * s * 0.3);
    t.lineTo(m + dx * s * 0.38, m + dy * s * 0.38);
    t.stroke();
  }

  return c;
}

/** Fills a rect with the azulejo pattern. Cheap — the tile is a reusable canvas pattern. */
export function azulejoBand(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  tileSize: number,
  colors: { ink: string; ground: string; accent: string },
) {
  const tile = azulejoTile(tileSize, colors.ink, colors.ground, colors.accent);
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/* ------------------------------------------------------------------ *
 * Landscape
 * ------------------------------------------------------------------ */

/** The white squiggle waves from their sea illustration. */
export function waveLines(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  rows: number,
  opts: { color?: string; amp?: number; lineWidth?: number; gap?: number; seed?: number } = {},
) {
  const { color = HH.white, amp = 5, lineWidth = 3, gap = 16, seed = 7 } = opts;
  const rng = makeRng(seed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  for (let r = 0; r < rows; r++) {
    const yy = y + r * gap;
    // Rows are short, offset dashes rather than full-width lines — matches the art.
    const segments = 2 + Math.floor(rng() * 2);
    let cursor = x + rng() * w * 0.25;
    for (let s = 0; s < segments && cursor < x + w; s++) {
      const len = w * (0.16 + rng() * 0.22);
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const px = cursor + t * len;
        const py = yy + Math.sin(t * Math.PI * 2.4 + r) * amp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      cursor += len + w * (0.08 + rng() * 0.1);
    }
  }
  ctx.restore();
}

/** Low sun with the long spoke rays from their hero art. */
export function sunburst(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  opts: { color?: string; rays?: number; rayLen?: number; rayWidth?: number; half?: boolean } = {},
) {
  const { color = HH.yellow, rays = 12, rayLen = r * 0.75, rayWidth = 4, half = false } = opts;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = rayWidth;
  for (let i = 0; i < rays; i++) {
    // Sweep only the upper half when the sun is sitting on a horizon.
    const a = half ? Math.PI + (i / (rays - 1)) * Math.PI : (i / rays) * Math.PI * 2;
    const inner = r * 1.22;
    const outer = inner + rayLen * (i % 2 ? 0.62 : 1);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  if (half) {
    ctx.arc(cx, cy, r, Math.PI, 0);
    ctx.closePath();
  } else {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

/** Sun reflection on water: stacked lozenges shrinking toward the horizon. */
export function sunReflection(
  ctx: Ctx,
  cx: number,
  y: number,
  width: number,
  rows: number,
  color = HH.yellow,
) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < rows; i++) {
    const t = i / rows;
    const w = width * (1 - t * 0.72) * (i % 2 ? 0.68 : 1);
    const h = 6 + i * 1.2;
    const yy = y + i * (h * 1.5);
    ctx.beginPath();
    ctx.ellipse(cx + (i % 2 ? -w * 0.1 : w * 0.08), yy, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * A coconut palm in their line-art style: a long curved trunk with a yellow
 * highlight down one edge, and fronds built from a spine plus barbs.
 */
export function palm(
  ctx: Ctx,
  x: number,
  y: number,
  height: number,
  opts: {
    lean?: number;
    frondColor?: string;
    trunkColor?: string;
    ink?: string;
    highlight?: string;
    fronds?: number;
    seed?: number;
    flip?: boolean;
  } = {},
) {
  const {
    lean = 0.28,
    frondColor = HH.greenMid,
    trunkColor = HH.white,
    ink = HH.greenDeep,
    highlight = HH.yellow,
    fronds = 7,
    seed = 3,
    flip = false,
  } = opts;

  const rng = makeRng(seed);
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);

  const topX = height * lean;
  const topY = -height;

  // Trunk — a tapered curve, outlined, with a highlight stripe.
  ctx.beginPath();
  ctx.moveTo(-height * 0.035, 0);
  ctx.quadraticCurveTo(height * 0.02, -height * 0.55, topX - height * 0.012, topY);
  ctx.lineTo(topX + height * 0.012, topY);
  ctx.quadraticCurveTo(height * 0.075, -height * 0.55, height * 0.035, 0);
  ctx.closePath();
  ctx.fillStyle = trunkColor;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.5, height * 0.008);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-height * 0.02, -height * 0.02);
  ctx.quadraticCurveTo(height * 0.035, -height * 0.55, topX - height * 0.004, topY);
  ctx.strokeStyle = highlight;
  ctx.lineWidth = Math.max(1.2, height * 0.009);
  ctx.stroke();

  // Fronds fan out from the crown.
  const spread = Math.PI * 1.15;
  for (let i = 0; i < fronds; i++) {
    const t = fronds === 1 ? 0.5 : i / (fronds - 1);
    const a = -Math.PI / 2 - spread / 2 + t * spread + (rng() - 0.5) * 0.12;
    const len = height * (0.38 + rng() * 0.16);

    ctx.save();
    ctx.translate(topX, topY);
    ctx.rotate(a + Math.PI / 2);

    // Leaf blade: two mirrored curves meeting at the tip.
    const droop = len * 0.42;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.35, -len * 0.3, len, droop * 0.25);
    ctx.quadraticCurveTo(len * 0.42, droop * 0.16, 0, 0);
    ctx.closePath();
    ctx.fillStyle = frondColor;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.2, height * 0.006);
    ctx.stroke();

    // Barbs along the spine give the frond its serrated read.
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.8, height * 0.0035);
    for (let b = 1; b < 7; b++) {
      const bt = b / 7;
      const bx = len * bt;
      const by = -len * 0.14 * Math.sin(bt * Math.PI) + droop * 0.1 * bt;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + len * 0.06, by - len * 0.1 * (1 - bt * 0.5));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Coconuts.
  ctx.fillStyle = ink;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(topX + (i - 1) * height * 0.022, topY + height * 0.022, height * 0.014, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** Rolling headland silhouettes on the horizon. */
export function hills(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  seed = 11,
) {
  const rng = makeRng(seed);
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  let cursor = x;
  while (cursor < x + w) {
    const bw = w * (0.18 + rng() * 0.22);
    const bh = h * (0.45 + rng() * 0.55);
    ctx.quadraticCurveTo(cursor + bw / 2, y - bh, cursor + bw, y);
    cursor += bw;
  }
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * The full hero scene: green sky, sun on the horizon, headlands, sea with
 * reflection and waves. Used as the backdrop on both formats.
 */
export function sunriseScene(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { horizon?: number; seed?: number; sunScale?: number; sunAt?: number } = {},
) {
  // `sunAt` is a fraction of the width. Callers that lay type over the scene
  // need to move the sun out from under it.
  const { horizon = 0.56, seed = 5, sunScale = 1, sunAt = 0.5 } = opts;
  const hy = y + h * horizon;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Sky: deep at the top, warming toward the horizon.
  const sky = ctx.createLinearGradient(0, y, 0, hy);
  sky.addColorStop(0, HH.greenDeep);
  sky.addColorStop(1, HH.green);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, hy - y);

  const sunR = Math.min(w, h) * 0.13 * sunScale;
  const cx = x + w * sunAt;
  sunburst(ctx, cx, hy, sunR, {
    rays: 13,
    rayLen: sunR * 1.5,
    rayWidth: Math.max(2, w * 0.004),
    half: true,
  });

  hills(ctx, x, hy, w, h * 0.14, HH.greenMid, seed);

  // Sea: a shade lighter than the sky so the horizon line reads.
  const sea = ctx.createLinearGradient(0, hy, 0, y + h);
  sea.addColorStop(0, HH.greenMid);
  sea.addColorStop(1, HH.green);
  ctx.fillStyle = sea;
  ctx.fillRect(x, hy, w, y + h - hy);

  sunReflection(ctx, cx, hy + h * 0.02, sunR * 2.1, 6);
  waveLines(ctx, x, hy + h * 0.14, w, 3, {
    gap: h * 0.09,
    amp: h * 0.008,
    lineWidth: Math.max(2, w * 0.0035),
    seed: seed + 2,
  });

  ctx.restore();
}
