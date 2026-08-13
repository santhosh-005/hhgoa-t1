/**
 * Format A — the PFP frame.
 *
 * Design constraint that drives everything: X masks avatars to a circle, and
 * the result has to still read at 48×48px in a timeline. So the ring is built
 * from flat colour blocks rather than gradients or texture — at thumbnail size
 * a two-tone horizon still reads as a horizon, where a gradient just turns to
 * mud.
 *
 * The square corners are designed too (they show in the downloaded file), but
 * nothing load-bearing lives there.
 */

import { EVENT, HH } from '../brand';
import {
  MONO,
  arcText,
  azulejoBand,
  goaGlyph,
  halftone,
  makeRng,
  studioMark,
  sunburst,
  trackedText,
  vignette,
  waveLines,
} from '../art';
import { drawPhotoCover } from '../image';
import { SIZES, THEMES, type Config, type Theme } from './types';

/** The stamp is printed on cream in every colourway, so its ink is fixed. */
const STAMP_INK = HH.green;

/** Ring geometry, as fractions of the canvas edge. */
const R_OUTER = 0.487; // a hair inside the inscribed circle, so the mask can't clip the stroke
const R_INNER = 0.37;
const R_PHOTO = 0.358;

export function renderPfp(ctx: CanvasRenderingContext2D, config: Config) {
  const S = SIZES.pfp.w;
  const theme = THEMES[config.theme];
  const person = config.people[0];
  const cx = S / 2;
  const cy = S / 2;

  const rOuter = S * R_OUTER;
  const rInner = S * R_INNER;
  const rPhoto = S * R_PHOTO;

  ctx.clearRect(0, 0, S, S);

  /* ---- corners (cropped away in an avatar, designed for the download) ---- */
  ctx.fillStyle = theme.backdrop;
  ctx.fillRect(0, 0, S, S);
  if (config.showGrain) halftone(ctx, 0, 0, S, S, { color: HH.cream, spacing: 9, alpha: 0.07 });

  studioMark(ctx, S * 0.035, S * 0.075, S * 0.052, 'rgba(255,251,232,0.4)');
  if (config.showGlyph) {
    ctx.save();
    ctx.translate(S * 0.845, S * 0.845);
    ctx.rotate(-Math.PI / 12);
    goaGlyph(ctx, 0, 0, S * 0.115, HH.cream, 0.4);
    ctx.restore();
  }

  /* ---- ring ---- */
  if (config.pfpStyle === 'tiles') drawTileRing(ctx, cx, cy, rOuter, rInner, theme, config);
  else if (config.pfpStyle === 'stamp') drawStampRing(ctx, cx, cy, rOuter, rInner, theme);
  else drawSunriseRing(ctx, cx, cy, rOuter, rInner, theme);

  /* ---- photo ---- */
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rPhoto, 0, Math.PI * 2);
  ctx.clip();

  if (person?.photo) {
    drawPhotoCover(ctx, person.photo, cx - rPhoto, cy - rPhoto, rPhoto * 2, rPhoto * 2, person.transform);
    vignette(ctx, cx, cy, rPhoto * 0.66, rPhoto, 0.26);
  } else {
    drawPlaceholder(ctx, cx, cy, rPhoto, theme);
  }
  ctx.restore();

  // Hairline separating photo from frame.
  ctx.strokeStyle = ringInk(config, theme);
  ctx.lineWidth = S * 0.008;
  ctx.beginPath();
  ctx.arc(cx, cy, rPhoto + S * 0.004, 0, Math.PI * 2);
  ctx.stroke();

  /* ---- lettering ---- */
  const bandMid = (rOuter + rInner) / 2;
  const palette = ringText(config, theme);

  arcText(ctx, EVENT.name, cx, cy, bandMid, {
    centerAngle: -Math.PI / 2,
    font: `700 ${S * 0.052}px ${MONO}`,
    fill: palette.top,
    letterSpacing: S * 0.007,
  });

  // Anticlockwise so the bottom label still reads left-to-right.
  arcText(ctx, `${EVENT.datesShort} · ${EVENT.year}`, cx, cy, bandMid, {
    centerAngle: Math.PI / 2,
    clockwise: false,
    font: `700 ${S * 0.042}px ${MONO}`,
    fill: palette.bottom,
    letterSpacing: S * 0.006,
  });

  // Diamonds mark where sky meets sun, at 3 and 9 o'clock.
  for (const angle of [0, Math.PI]) {
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * bandMid, cy + Math.sin(angle) * bandMid);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = palette.mark;
    const d = S * 0.022;
    ctx.fillRect(-d / 2, -d / 2, d, d);
    ctx.restore();
  }

  return ctx.canvas;
}

/* ------------------------------------------------------------------ */

function ringInk(config: Config, theme: Theme) {
  if (config.pfpStyle === 'stamp') return STAMP_INK;
  return theme.key === 'midnight' ? HH.yellow : HH.cream;
}

function ringText(config: Config, theme: Theme) {
  if (config.pfpStyle === 'stamp') {
    // The stamp's stock is always light, so its type is always dark — using
    // theme.band here would print Midnight's yellow onto cream.
    return { top: STAMP_INK, bottom: STAMP_INK, mark: theme.accent2 };
  }
  if (config.pfpStyle === 'tiles') {
    return { top: HH.cream, bottom: HH.cream, mark: theme.bandAccent };
  }
  // Sunrise: cream on the green sky, dark on the yellow sun.
  return {
    top: HH.cream,
    bottom: theme.key === 'midnight' ? HH.ink : HH.green,
    mark: theme.accent2,
  };
}

function ringPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, rO: number, rI: number) {
  ctx.beginPath();
  ctx.arc(cx, cy, rO, 0, Math.PI * 2);
  ctx.arc(cx, cy, rI, 0, Math.PI * 2, true);
  ctx.closePath();
}

/**
 * The default: the ring *is* a horizon. Green sky above, sun below, split by a
 * wave line that lands at 3 and 9 o'clock. Two flat colours, no gradient —
 * which is both the brand's illustration style and the only thing that
 * survives being shrunk to a timeline avatar.
 */
function drawSunriseRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rO: number,
  rI: number,
  theme: Theme,
) {
  const S = ctx.canvas.width;

  ctx.save();
  ringPath(ctx, cx, cy, rO, rI);
  ctx.clip();

  // Sky.
  ctx.fillStyle = theme.key === 'midnight' ? HH.greenDeep : theme.band;
  ctx.fillRect(cx - rO, cy - rO, rO * 2, rO * 2);

  // Thin rays fanning up through the sky, kept clear of the top-centre text.
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = S * 0.005;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.7;
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * 1.02 + (i / 13) * Math.PI * 0.96;
    if (a > Math.PI * 1.26 && a < Math.PI * 1.74) continue; // wordmark arc
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rI, cy + Math.sin(a) * rI);
    ctx.lineTo(cx + Math.cos(a) * rO, cy + Math.sin(a) * rO);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Sun: everything below the horizon, filled flat.
  const horizonY = cy;
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.moveTo(cx - rO, horizonY);
  for (let x = -rO; x <= rO; x += rO / 24) {
    ctx.lineTo(cx + x, horizonY + Math.sin((x / rO) * Math.PI * 3) * S * 0.008);
  }
  ctx.lineTo(cx + rO, cy + rO);
  ctx.lineTo(cx - rO, cy + rO);
  ctx.closePath();
  ctx.fill();

  waveLines(ctx, cx - rO, cy + rO * 0.62, rO * 2, 2, {
    gap: S * 0.03,
    amp: S * 0.005,
    lineWidth: S * 0.005,
    color: theme.key === 'midnight' ? 'rgba(4,36,26,0.45)' : 'rgba(11,104,57,0.4)',
    seed: 9,
  });

  halftone(ctx, cx - rO, cy - rO, rO * 2, rO * 2, { color: HH.ink, spacing: 8, alpha: 0.05 });
  ctx.restore();

  edgeStrokes(ctx, cx, cy, rO, theme);
}

/** Fontainhas tilework at full strength, with solid banners under the type. */
function drawTileRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rO: number,
  rI: number,
  theme: Theme,
  config: Config,
) {
  const S = ctx.canvas.width;

  ctx.save();
  ringPath(ctx, cx, cy, rO, rI);
  ctx.clip();
  if (config.showTiles) {
    azulejoBand(ctx, cx - rO, cy - rO, rO * 2, rO * 2, S * 0.125, {
      ink: theme.band,
      ground: HH.cream,
      accent: theme.accent2,
    });
  } else {
    ctx.fillStyle = HH.cream;
    ctx.fillRect(cx - rO, cy - rO, rO * 2, rO * 2);
  }
  ctx.restore();

  // Solid arcs behind the two labels, so type never fights the pattern.
  const bandMid = (rO + rI) / 2;
  const bandW = rO - rI;
  ctx.save();
  ctx.strokeStyle = theme.band;
  ctx.lineWidth = bandW * 0.74;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(cx, cy, bandMid, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, bandMid, Math.PI * 0.17, Math.PI * 0.83);
  ctx.stroke();
  ctx.restore();

  edgeStrokes(ctx, cx, cy, rO, theme);
}

/** A franked postage stamp: cream stock, perforated rim, postmark. */
function drawStampRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rO: number,
  rI: number,
  theme: Theme,
) {
  const S = ctx.canvas.width;

  ctx.save();
  ringPath(ctx, cx, cy, rO, rI);
  ctx.clip();
  ctx.fillStyle = theme.key === 'midnight' ? HH.cream : theme.stock;
  ctx.fillRect(cx - rO, cy - rO, rO * 2, rO * 2);
  halftone(ctx, cx - rO, cy - rO, rO * 2, rO * 2, { color: STAMP_INK, spacing: 7, alpha: 0.14 });

  // Postmark: concentric arcs at the lower left, like a cancellation.
  ctx.strokeStyle = theme.accent2;
  ctx.lineWidth = S * 0.004;
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(cx - rO * 0.72, cy + rO * 0.72, S * (0.05 + i * 0.022), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Scallop the outer edge into perforations.
  const teeth = 46;
  const rng = makeRng(17);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rO, cy + Math.sin(a) * rO, S * 0.0138 * (0.92 + rng() * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Re-lay the backdrop beneath the bites so nothing exports transparent.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = theme.backdrop;
  ctx.fillRect(0, 0, S, S);
  ctx.restore();

  ctx.strokeStyle = STAMP_INK;
  ctx.lineWidth = S * 0.005;
  ctx.beginPath();
  ctx.arc(cx, cy, rI + S * 0.013, 0, Math.PI * 2);
  ctx.stroke();
}

function edgeStrokes(ctx: CanvasRenderingContext2D, cx: number, cy: number, rO: number, theme: Theme) {
  const S = ctx.canvas.width;
  ctx.strokeStyle = theme.accent2;
  ctx.lineWidth = S * 0.006;
  ctx.beginPath();
  ctx.arc(cx, cy, rO - S * 0.003, 0, Math.PI * 2);
  ctx.stroke();
}

/** Shown before an upload, so the ring never previews as an empty hole. */
function drawPlaceholder(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  theme: Theme,
) {
  ctx.fillStyle = theme.key === 'midnight' ? HH.ink : HH.greenDeep;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  sunburst(ctx, cx, cy + r * 0.34, r * 0.36, {
    color: theme.accent,
    rays: 11,
    rayLen: r * 0.28,
    rayWidth: r * 0.02,
    half: true,
  });
  waveLines(ctx, cx - r, cy + r * 0.52, r * 2, 3, {
    gap: r * 0.17,
    amp: r * 0.03,
    lineWidth: r * 0.018,
    color: HH.cream,
    seed: 4,
  });
  trackedText(ctx, 'YOUR PHOTO', cx, cy - r * 0.22, {
    font: `600 ${r * 0.13}px ${MONO}`,
    fill: 'rgba(255,251,232,0.8)',
    tracking: r * 0.02,
    align: 'center',
  });
}
