/**
 * The site's own 1200×630 link preview.
 *
 * Sharing is fully client-side: the finished graphic goes onto the clipboard
 * and the user pastes it into the X composer, so the tweet carries the real
 * image as an attachment. The link in the post is the generator itself, and
 * this is the card that link previews with — an invitation to make one, not a
 * stand-in for somebody's graphic.
 *
 * Baked to `public/og.jpg` by `scripts/shoot.mjs` rather than rendered per
 * request: it never changes, and a static file is one less thing for a crawler
 * to wait on.
 */

import { EVENT, HH } from '../brand';
import {
  DISPLAY,
  MONO,
  halftone,
  palm,
  sunriseScene,
  trackedText,
  zigzagRule,
} from '../art';

export const OG_SIZE = { w: 1200, h: 630 } as const;

export function renderBrandOg(): HTMLCanvasElement {
  const { w: W, h: H } = OG_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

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
