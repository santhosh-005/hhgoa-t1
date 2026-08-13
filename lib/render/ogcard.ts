/**
 * The 1200×630 composite used for link previews.
 *
 * X crops OG images to roughly 1.91:1. A square PFP or a 4:5 pass dropped into
 * that slot gets its top and bottom sliced off, which is exactly the
 * "blank/default thumbnail" failure the brief warns about — just subtler.
 *
 * So the shared *link* gets its own artwork: the finished graphic placed whole
 * on a beach scene, with the event lockup beside it. The downloaded file is
 * still the real format at full size; only the preview is recomposed.
 *
 * The canvas is split into two panels — a quiet left column for type and a
 * scene on the right — because scenery running under the headline is the one
 * thing that makes a preview look accidental rather than designed.
 */

import { EVENT, HH } from '../brand';
import {
  DISPLAY,
  MONO,
  halftone,
  hills,
  palm,
  roundRectPath,
  sunReflection,
  sunriseScene,
  trackedText,
  waveLines,
  zigzagRule,
} from '../art';
import { THEMES, type Config } from './types';
import { renderToOffscreen, outputSize } from './index';

export const OG_SIZE = { w: 1200, h: 630 } as const;

/** Where the type column ends and the scene begins. */
const SPLIT = 0.46;

export function renderOgCard(config: Config): HTMLCanvasElement {
  const { w: W, h: H } = OG_SIZE;
  const theme = THEMES[config.theme];
  const artwork = renderToOffscreen(config);
  const art = outputSize(config);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  /* ---- ground ---- */
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, HH.greenDeep);
  sky.addColorStop(1, HH.green);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  /* ---- artwork geometry, needed before the scene can be built around it ---- */
  // A 16:9 team card needs width; a square PFP or 4:5 pass needs height.
  const panelX = W * SPLIT;
  const wide = art.w / art.h > 1.3;
  const boxW = wide ? W * 0.5 : W * 0.4;
  const boxH = wide ? H * 0.66 : H * 0.84;
  const scale = Math.min(boxW / art.w, boxH / art.h);
  const dw = art.w * scale;
  const dh = art.h * scale;
  const dx = panelX + (W - panelX) / 2 - dw / 2;
  const dy = (H - dh) / 2;
  const artCx = dx + dw / 2;
  const artCy = dy + dh / 2;

  /* ---- right panel: the scene, kept strictly off the type ---- */
  ctx.save();
  ctx.beginPath();
  ctx.rect(panelX, 0, W - panelX, H);
  ctx.clip();

  // The sun is concentric with the artwork and slightly larger, so it reads as
  // a corona behind it. A sun placed anywhere else on this panel just ends up
  // hidden behind the graphic.
  const sunR = Math.max(dw, dh) * 0.62;
  ctx.strokeStyle = HH.yellow;
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const len = i % 2 ? H * 0.05 : H * 0.09;
    ctx.beginPath();
    ctx.moveTo(artCx + Math.cos(a) * (sunR + 14), artCy + Math.sin(a) * (sunR + 14));
    ctx.lineTo(artCx + Math.cos(a) * (sunR + 14 + len), artCy + Math.sin(a) * (sunR + 14 + len));
    ctx.stroke();
  }
  ctx.fillStyle = HH.yellow;
  ctx.beginPath();
  ctx.arc(artCx, artCy, sunR, 0, Math.PI * 2);
  ctx.fill();

  const horizonY = H * 0.76;
  hills(ctx, panelX, horizonY, W - panelX, H * 0.09, HH.greenMid, 11);
  ctx.fillStyle = HH.greenMid;
  ctx.fillRect(panelX, horizonY, W - panelX, H - horizonY);
  sunReflection(ctx, artCx, horizonY + H * 0.02, H * 0.2, 5);
  waveLines(ctx, panelX, horizonY + H * 0.1, W - panelX, 2, {
    gap: H * 0.07,
    amp: H * 0.008,
    lineWidth: 4,
    color: HH.cream,
    seed: 7,
  });

  // Two small palms on the shoreline. Kept short and low deliberately: at any
  // real height their crowns land behind the artwork and their pale trunks
  // read as poles across the sun.
  palm(ctx, panelX + H * 0.05, H * 1.01, H * 0.34, { lean: 0.3, seed: 12, fronds: 7 });
  palm(ctx, W - H * 0.035, H * 1.01, H * 0.3, { lean: 0.3, seed: 33, fronds: 7, flip: true });
  ctx.restore();

  halftone(ctx, 0, 0, W, H, { color: HH.ink, spacing: 9, alpha: 0.07 });

  ctx.save();
  ctx.shadowColor = 'rgba(4,36,26,0.55)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 16;
  if (config.format === 'pfp') {
    // Preview the avatar the way the platform will actually mask it.
    ctx.beginPath();
    ctx.arc(dx + dw / 2, dy + dh / 2, dw / 2, 0, Math.PI * 2);
  } else {
    roundRectPath(ctx, dx, dy, dw, dh, 16);
  }
  ctx.fillStyle = theme.backdrop;
  ctx.fill();
  ctx.restore();

  ctx.save();
  if (config.format === 'pfp') {
    ctx.beginPath();
    ctx.arc(dx + dw / 2, dy + dh / 2, dw / 2, 0, Math.PI * 2);
    ctx.clip();
  } else {
    roundRectPath(ctx, dx, dy, dw, dh, 16);
    ctx.clip();
  }
  ctx.drawImage(artwork, dx, dy, dw, dh);
  ctx.restore();

  /* ---- left panel: the lockup ---- */
  // A soft scrim guarantees contrast even if the scene ever creeps left.
  const scrim = ctx.createLinearGradient(0, 0, W * 0.58, 0);
  scrim.addColorStop(0, 'rgba(3,103,53,0.92)');
  scrim.addColorStop(0.7, 'rgba(3,103,53,0.72)');
  scrim.addColorStop(1, 'rgba(3,103,53,0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W * 0.58, H);

  const pad = W * 0.055;

  trackedText(ctx, `${EVENT.datesShort}  ·  ${EVENT.year}`, pad, H * 0.235, {
    font: `700 ${H * 0.036}px ${MONO}`,
    fill: HH.yellow,
    tracking: W * 0.005,
  });

  ctx.save();
  ctx.font = `800 ${H * 0.135}px ${DISPLAY}`;
  ctx.fillStyle = HH.cream;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('HACKER', pad, H * 0.4);
  ctx.fillText('HOUSE GOA', pad, H * 0.555);
  ctx.restore();

  zigzagRule(ctx, pad, H * 0.635, W * 0.33, { size: 13, color: HH.cream, accent: HH.pink });

  const who = (config.people[0]?.name ?? '').trim();
  const label = who ? `${who.toUpperCase()} IS IN` : EVENT.tagline;
  trackedText(ctx, label.slice(0, 26), pad, H * 0.755, {
    font: `700 ${H * 0.038}px ${MONO}`,
    fill: HH.cream,
    tracking: W * 0.003,
  });

  trackedText(ctx, EVENT.hashtag.toUpperCase(), pad, H * 0.86, {
    font: `700 ${H * 0.044}px ${MONO}`,
    fill: HH.pink,
    tracking: W * 0.004,
  });

  return canvas;
}

/**
 * The site's own link preview — no user photo involved.
 *
 * Baked to `public/og.jpg` by `scripts/shoot.mjs` rather than rendered per
 * request, because it never changes and a static file is one less thing for a
 * crawler to wait on.
 */
export function renderBrandOg(): HTMLCanvasElement {
  const { w: W, h: H } = OG_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  sunriseScene(ctx, 0, 0, W, H, { horizon: 0.62, seed: 5, sunScale: 1.15, sunAt: 0.66 });
  palm(ctx, W * 0.055, H * 1.02, H * 0.74, { lean: 0.3, seed: 12, fronds: 7 });
  palm(ctx, W * 0.945, H * 1.02, H * 0.62, { lean: 0.3, seed: 33, fronds: 7, flip: true });
  halftone(ctx, 0, 0, W, H, { color: HH.ink, spacing: 9, alpha: 0.07 });

  // Scrim only the type column. A full-bleed scrim flattens the sun and the
  // palms into the sky and the whole thing turns to one shade of green.
  const scrim = ctx.createLinearGradient(0, 0, W * 0.62, 0);
  scrim.addColorStop(0, 'rgba(3,103,53,0.94)');
  scrim.addColorStop(0.62, 'rgba(3,103,53,0.7)');
  scrim.addColorStop(1, 'rgba(3,103,53,0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W * 0.62, H);

  const pad = W * 0.06;

  trackedText(ctx, `${EVENT.place}  ·  ${EVENT.dates}`, pad, H * 0.16, {
    font: `700 ${H * 0.034}px ${MONO}`,
    fill: HH.yellow,
    tracking: W * 0.005,
  });

  ctx.save();
  ctx.font = `800 ${H * 0.2}px ${DISPLAY}`;
  ctx.fillStyle = HH.cream;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('FRAME', pad, H * 0.42);
  ctx.fillStyle = HH.yellow;
  ctx.fillText('IN GOA', pad, H * 0.63);
  ctx.restore();

  zigzagRule(ctx, pad, H * 0.7, W * 0.42, { size: 14, color: HH.cream, accent: HH.pink });

  const barH = H * 0.14;
  ctx.fillStyle = HH.green;
  ctx.fillRect(0, H - barH, W, barH);
  halftone(ctx, 0, H - barH, W, barH, { color: HH.ink, spacing: 8, alpha: 0.07 });

  trackedText(ctx, 'PFP FRAME  ·  BUILDER PASS  ·  NO LOGIN', pad, H - barH * 0.36, {
    font: `700 ${H * 0.032}px ${MONO}`,
    fill: HH.cream,
    tracking: W * 0.004,
  });

  trackedText(ctx, EVENT.hashtag.toUpperCase(), W - pad, H - barH * 0.33, {
    font: `700 ${H * 0.042}px ${MONO}`,
    fill: HH.yellow,
    tracking: W * 0.004,
    align: 'right',
  });

  return canvas;
}
