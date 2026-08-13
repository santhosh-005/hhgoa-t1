/**
 * The team frame.
 *
 * hhgoa.com's own Task #1 copy asks for something the PDF brief leaves out:
 * "use that same generator to bring your teammates into one combined frame."
 * So the same arch, the same palette and the same class generator get reused
 * across a row of up to four builders, on a 16:9 canvas that X shows whole.
 */

import { EVENT, HH, passId } from '../brand';
import {
  DISPLAY,
  MONO,
  archPath,
  azulejoBand,
  fitFont,
  goaGlyph,
  halftone,
  hills,
  roundRectPath,
  studioMark,
  trackedText,
  waveLines,
  zigzagRule,
} from '../art';
import { drawPhotoCover } from '../image';
import { SIZES, THEMES, type Config } from './types';

export function renderTeam(ctx: CanvasRenderingContext2D, config: Config) {
  const W = SIZES.team.w;
  const H = SIZES.team.h;
  const theme = THEMES[config.theme];
  const people = config.people.slice(0, 4);

  ctx.clearRect(0, 0, W, H);

  /*
   * The backdrop: sky, headland, sea, sand — and nothing else.
   *
   * A row of up to four arches leaves almost no clear canvas, so scenery that
   * works on the single-builder pass (a sun halo, palms) has nowhere to sit
   * here without colliding with a face.
   */
  const headerH = H * 0.135;
  const horizonY = H * 0.6;
  const sandY = H * 0.72;

  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, HH.greenDeep);
  sky.addColorStop(1, theme.key === 'midnight' ? HH.ink : HH.green);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY);

  // The sky stays flat on purpose. Rays, palms and a sun disc were all tried
  // here; with three or four arches across, every one of them reads as
  // scratches in the gaps rather than as scenery. The card is busy enough.

  hills(ctx, 0, horizonY, W, H * 0.09, HH.greenMid, 5);
  ctx.fillStyle = theme.key === 'midnight' ? HH.greenMid : HH.greenLeaf;
  ctx.fillRect(0, horizonY, W, sandY - horizonY + H * 0.05);
  waveLines(ctx, 0, horizonY + H * 0.05, W, 1, {
    gap: H * 0.03,
    amp: H * 0.005,
    lineWidth: W * 0.0022,
    color: 'rgba(255,251,232,0.5)',
    seed: 21,
  });

  // No palms here: at three or four across, the row of arches leaves no margin
  // wide enough to stand one in, and a clipped palm reads as a stray mark.

  // Sand shelf the portraits stand on.
  ctx.fillStyle = theme.key === 'midnight' ? HH.ink : HH.sand;
  ctx.beginPath();
  ctx.moveTo(0, sandY + H * 0.03);
  ctx.quadraticCurveTo(W * 0.5, sandY - H * 0.02, W, sandY + H * 0.03);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  if (config.showGrain) halftone(ctx, 0, 0, W, H, { color: HH.ink, spacing: 9, alpha: 0.06 });

  /* ---- header ---- */
  ctx.fillStyle = theme.band;
  ctx.fillRect(0, 0, W, headerH);
  halftone(ctx, 0, 0, W, headerH, { color: HH.ink, spacing: 8, alpha: 0.07 });

  const pad = W * 0.032;
  studioMark(ctx, pad, headerH * 0.62, H * 0.058, theme.onBand);

  trackedText(ctx, EVENT.name, W / 2, headerH * 0.46, {
    font: `700 ${H * 0.042}px ${MONO}`,
    fill: theme.bandAccent,
    tracking: W * 0.006,
    align: 'center',
  });
  trackedText(ctx, `${EVENT.dates}  ·  ${EVENT.place}`, W / 2, headerH * 0.78, {
    font: `500 ${H * 0.024}px ${MONO}`,
    fill: theme.onBand,
    tracking: W * 0.004,
    align: 'center',
  });

  if (config.showGlyph) {
    goaGlyph(ctx, W - pad - H * 0.07, headerH * 0.17, H * 0.07, theme.onBand, 0.95);
  }

  zigzagRule(ctx, 0, headerH + H * 0.006, W, {
    size: W * 0.014,
    color: theme.key === 'midnight' ? HH.yellow : HH.green,
    accent: theme.accent2,
  });

  /* ---- the row of builders ---- */
  const n = Math.max(1, people.length);
  const gap = W * 0.022;
  const slotW = Math.min((W - pad * 2 - gap * (n - 1)) / n, W * 0.3);
  const rowW = slotW * n + gap * (n - 1);
  const startX = (W - rowW) / 2;

  const archW = slotW * 0.82;
  const archH = archW * 1.14;
  const archY = headerH + H * 0.075;

  people.forEach((person, i) => {
    const slotX = startX + i * (slotW + gap);
    const ax = slotX + (slotW - archW) / 2;

    // Cream mount behind each arch so the portraits read as framed objects.
    ctx.save();
    archPath(ctx, ax - W * 0.008, archY - W * 0.008, archW + W * 0.016, archH + W * 0.016, W * 0.012);
    ctx.fillStyle = theme.stock;
    ctx.fill();
    ctx.restore();

    ctx.save();
    archPath(ctx, ax, archY, archW, archH, W * 0.009);
    ctx.clip();
    if (person.photo) {
      drawPhotoCover(ctx, person.photo, ax, archY, archW, archH, person.transform);
    } else {
      ctx.fillStyle = theme.band;
      ctx.fillRect(ax, archY, archW, archH);
      trackedText(ctx, `+ BUILDER ${i + 1}`, ax + archW / 2, archY + archH * 0.55, {
        font: `600 ${W * 0.016}px ${MONO}`,
        fill: 'rgba(255,251,232,0.75)',
        tracking: W * 0.004,
        align: 'center',
      });
    }
    ctx.restore();

    ctx.save();
    archPath(ctx, ax, archY, archW, archH, W * 0.009);
    ctx.strokeStyle = theme.key === 'midnight' ? HH.yellow : HH.green;
    ctx.lineWidth = W * 0.005;
    ctx.stroke();
    ctx.restore();

    // Name plate under each portrait.
    const plateY = archY + archH + H * 0.026;
    const plateH = H * 0.052;
    roundRectPath(ctx, slotX + slotW * 0.02, plateY, slotW * 0.96, plateH, plateH * 0.22);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.strokeStyle = theme.key === 'midnight' ? HH.cream : HH.green;
    ctx.lineWidth = W * 0.0025;
    ctx.stroke();

    const nm = (person.name || `BUILDER ${i + 1}`).toUpperCase();
    const nmSize = fitFont(
      ctx,
      nm,
      slotW * 0.86,
      (s) => `800 ${s}px ${DISPLAY}`,
      H * 0.05,
      H * 0.022,
      0,
    );
    trackedText(ctx, nm, slotX + slotW / 2, plateY + plateH * 0.72, {
      font: `800 ${nmSize}px ${DISPLAY}`,
      fill: HH.green,
      align: 'center',
    });

    const sub = (person.title || person.role || '').toUpperCase();
    if (sub) {
      const subSize = fitFont(
        ctx,
        sub,
        slotW * 0.94,
        (s) => `600 ${s}px ${MONO}`,
        H * 0.021,
        H * 0.012,
        W * 0.002,
      );
      trackedText(ctx, sub, slotX + slotW / 2, plateY + plateH + H * 0.032, {
        font: `600 ${subSize}px ${MONO}`,
        fill: theme.key === 'midnight' ? HH.cream : HH.green,
        tracking: W * 0.002,
        align: 'center',
      });
    }
  });

  /* ---- footer ---- */
  const footH = H * 0.088;
  const footY = H - footH;
  ctx.fillStyle = theme.band;
  ctx.fillRect(0, footY, W, footH);
  halftone(ctx, 0, footY, W, footH, { color: HH.ink, spacing: 8, alpha: 0.07 });

  if (config.showTiles) {
    azulejoBand(ctx, 0, footY - H * 0.026, W, H * 0.026, H * 0.04, {
      ink: theme.band,
      ground: theme.key === 'midnight' ? HH.cream : HH.sand,
      accent: theme.accent2,
    });
  }

  trackedText(ctx, EVENT.tagline, pad, footY + footH * 0.63, {
    font: `700 ${H * 0.034}px ${MONO}`,
    fill: theme.bandAccent,
    tracking: W * 0.004,
  });

  const crew = people
    .map((p) => passId(p.name || 'builder'))
    .join('  ·  ');
  trackedText(ctx, crew, W - pad, footY + footH * 0.63, {
    font: `500 ${H * 0.024}px ${MONO}`,
    fill: theme.onBand,
    tracking: W * 0.002,
    align: 'right',
  });

  return ctx.canvas;
}
