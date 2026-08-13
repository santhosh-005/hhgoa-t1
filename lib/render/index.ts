/**
 * Render orchestration.
 *
 * The whole pipeline is synchronous canvas work on the main thread. That sounds
 * wrong until you measure it: a full 1200×1500 pass is a few milliseconds, so
 * there's no worker, no server round-trip and no spinner between moving a
 * slider and seeing the result.
 */

import { canvasToBlob } from '../image';
import { PASS_PHOTO, renderPass } from './pass';
import { renderPfp } from './pfp';
import { renderTeam } from './team';
import { SIZES, type Config } from './types';

export * from './types';

export function outputSize(config: Config) {
  if (config.format === 'pfp') return SIZES.pfp;
  return config.people.length > 1 ? SIZES.team : SIZES.pass;
}

/**
 * How wide the photo aperture is, in output pixels.
 *
 * Pan is stored in aperture-widths, so dragging only tracks the finger exactly
 * if the UI converts through the same number the renderer uses. These mirror
 * the geometry in pfp.ts / pass.ts / team.ts.
 */
export function apertureWidth(config: Config) {
  if (config.format === 'pfp') return SIZES.pfp.w * 0.742;

  if (config.people.length > 1) {
    const W = SIZES.team.w;
    const n = Math.min(4, Math.max(1, config.people.length));
    const pad = W * 0.032;
    const gap = W * 0.022;
    const slotW = Math.min((W - pad * 2 - gap * (n - 1)) / n, W * 0.3);
    return slotW * 0.82;
  }

  // Derived from the renderer's own constants rather than restated, so a
  // change to the aperture can't silently desync dragging from drawing.
  const cardH = SIZES.pass.h - SIZES.pass.w * PASS_PHOTO.cardMargin * 2;
  return cardH * PASS_PHOTO.heightRatio * PASS_PHOTO.aspect;
}

/** Draws `config` into `canvas`, resizing it to match the format first. */
export function renderToCanvas(canvas: HTMLCanvasElement, config: Config) {
  const { w, h } = outputSize(config);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable in this browser.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (config.format === 'pfp') renderPfp(ctx, config);
  else if (config.people.length > 1) renderTeam(ctx, config);
  else renderPass(ctx, config);

  return canvas;
}

/** Renders into a detached canvas — used for export, so the preview isn't disturbed. */
export function renderToOffscreen(config: Config) {
  const canvas = document.createElement('canvas');
  return renderToCanvas(canvas, config);
}

export async function renderToBlob(config: Config) {
  return canvasToBlob(renderToOffscreen(config), 'image/png');
}

/**
 * Canvas text silently falls back to a system font if the webfont hasn't
 * loaded, which would ship a wrong-looking export. Both faces are `font-display:
 * block` and self-hosted, so this settles in a few ms on a cold load and
 * resolves instantly afterwards.
 */
export async function ensureFonts() {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.all([
      document.fonts.load(`800 100px 'Imbue'`),
      document.fonts.load(`700 100px 'Victor Mono'`),
      document.fonts.load(`500 100px 'Victor Mono'`),
    ]);
    await document.fonts.ready;
  } catch {
    /* Rendering with fallback type beats not rendering at all. */
  }
}
