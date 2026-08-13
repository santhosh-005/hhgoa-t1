/**
 * Format B — the Builder Pass.
 *
 * Composed as an *issued* object rather than a poster: punched lanyard slot,
 * perforated stub notches, a serial, a slot number out of the cohort's 247.
 * The photo sits inside a Goan-colonial arched window, which is the shape that
 * makes the card read as Goa before you've read a single word on it.
 */

import { EVENT, HH, cohortSlot, passId } from '../brand';
import {
  DISPLAY,
  MONO,
  archPath,
  azulejoBand,
  fitFont,
  goaGlyph,
  halftone,
  hills,
  palm,
  roundRectPath,
  studioMark,
  trackedText,
  trackedWidth,
  waveLines,
  zigzagRule,
} from '../art';
import { drawPhotoCover } from '../image';
import { SIZES, THEMES, type Config, type Theme } from './types';

export function renderPass(ctx: CanvasRenderingContext2D, config: Config) {
  const W = SIZES.pass.w;
  const H = SIZES.pass.h;
  const theme = THEMES[config.theme];
  const person = config.people[0];

  ctx.clearRect(0, 0, W, H);

  /* ---- backdrop ---- */
  ctx.fillStyle = theme.backdrop;
  ctx.fillRect(0, 0, W, H);
  halftone(ctx, 0, 0, W, H, { color: HH.cream, spacing: 10, alpha: 0.05 });
  // No scenery out here: the card leaves a ~45px margin, which is too narrow to
  // read as anything but stray marks. The landscape lives inside the card.

  /* ---- card ---- */
  const M = W * 0.038;
  const cardX = M;
  const cardY = M;
  const cardW = W - M * 2;
  const cardH = H - M * 2;
  const radius = W * 0.028;

  ctx.save();
  ctx.shadowColor = 'rgba(4,36,26,0.45)';
  ctx.shadowBlur = W * 0.03;
  ctx.shadowOffsetY = W * 0.012;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.fillStyle = theme.stock;
  ctx.fill();
  ctx.restore();

  // Everything from here is clipped to the card so bands can run edge to edge.
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.clip();
  ctx.translate(cardX, cardY);

  drawCardContents(ctx, cardW, cardH, config, theme, person);

  ctx.restore();

  /* ---- perforated stub notches ---- */
  // Punched through the backdrop as well as the card, so they read as holes.
  const notchY = cardY + cardH * 0.575;
  for (const nx of [cardX, cardX + cardW]) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(nx, notchY, W * 0.026, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Repaint the backdrop inside the notches so the PNG has no transparent bites.
  for (const nx of [cardX, cardX + cardW]) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(nx, notchY, W * 0.026, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = theme.backdrop;
    ctx.fillRect(nx - W * 0.03, notchY - W * 0.03, W * 0.06, W * 0.06);
    ctx.strokeStyle = theme.accent2;
    ctx.lineWidth = W * 0.004;
    ctx.beginPath();
    ctx.arc(nx, notchY, W * 0.026, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Card outline, drawn last so it sits over the bands.
  roundRectPath(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.strokeStyle = theme.key === 'midnight' ? HH.yellow : HH.green;
  ctx.lineWidth = W * 0.005;
  ctx.stroke();

  return ctx.canvas;
}

function drawCardContents(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  config: Config,
  theme: Theme,
  person: Config['people'][number] | undefined,
) {
  const pad = W * 0.062;
  const name = (person?.name || '').trim() || 'YOUR NAME';
  const role = (person?.role || '').trim() || 'YOUR STACK';
  const title = (person?.title || '').trim() || 'UNCLASSIFIED BUILDER';
  const handle = (person?.handle || '').trim();

  /* ---------- top azulejo strip ---------- */
  const stripH = H * 0.031;
  if (config.showTiles) {
    azulejoBand(ctx, 0, 0, W, stripH, stripH * 1.5, {
      ink: theme.band,
      ground: theme.key === 'midnight' ? HH.cream : HH.sand,
      accent: theme.accent2,
    });
  } else {
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 0, W, stripH);
  }

  /* ---------- header band ---------- */
  const headerY = stripH;
  const headerH = H * 0.093;
  ctx.fillStyle = theme.band;
  ctx.fillRect(0, headerY, W, headerH);
  halftone(ctx, 0, headerY, W, headerH, { color: HH.ink, spacing: 8, alpha: 0.07 });

  const headerMid = headerY + headerH * 0.5;

  studioMark(ctx, pad, headerMid + H * 0.014, H * 0.042, theme.onBand);

  trackedText(ctx, 'RESIDENT PASS', W / 2, headerMid + H * 0.009, {
    font: `700 ${H * 0.026}px ${MONO}`,
    fill: theme.bandAccent,
    tracking: W * 0.011,
    align: 'center',
  });

  if (config.showGlyph) {
    goaGlyph(ctx, W - pad - H * 0.048, headerY + headerH * 0.2, H * 0.048, theme.onBand, 0.95);
  }

  // Lanyard slot. Painted, not punched: `destination-out` would erase the card
  // stock too and export a transparent hole.
  const slotW = W * 0.15;
  const slotH = H * 0.012;
  roundRectPath(ctx, (W - slotW) / 2, headerY + headerH - slotH * 2.6, slotW, slotH, slotH / 2);
  ctx.fillStyle = theme.stock;
  ctx.fill();
  ctx.strokeStyle = 'rgba(4,36,26,0.35)';
  ctx.lineWidth = W * 0.002;
  ctx.stroke();

  zigzagRule(ctx, 0, headerY + headerH + H * 0.004, W, {
    size: W * 0.019,
    color: theme.key === 'midnight' ? HH.yellow : HH.green,
    accent: theme.accent2,
  });

  /* ---------- portrait ---------- */
  const photoTop = headerY + headerH + H * 0.036;
  const archW = W * 0.52;
  const archH = H * 0.335;
  const archX = (W - archW) / 2;

  /*
   * The scene behind the arch.
   *
   * A centred sunrise would sit entirely behind the portrait and be invisible,
   * so instead the sun is scaled up and concentric with the arch's head: it
   * becomes a halo the window is cut out of. The sun rises *behind the
   * window*, which is both readable and a better picture than the sun peeking
   * awkwardly past one edge.
   */
  const sceneY = photoTop - H * 0.012;
  const sceneH = archH + H * 0.05;
  const sunX = archX + archW / 2;
  const sunY = photoTop + archW / 2;
  const sunR = archW / 2 + W * 0.052;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, sceneY, W, sceneH);
  ctx.clip();

  const sky = ctx.createLinearGradient(0, sceneY, 0, sceneY + sceneH);
  sky.addColorStop(0, HH.greenDeep);
  sky.addColorStop(1, theme.key === 'midnight' ? HH.ink : HH.green);
  ctx.fillStyle = sky;
  ctx.fillRect(0, sceneY, W, sceneH);

  // Rays first, so the disc covers their inner ends.
  ctx.strokeStyle = theme.accent;
  ctx.lineCap = 'round';
  ctx.lineWidth = W * 0.006;
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const len = i % 2 ? W * 0.05 : W * 0.085;
    ctx.beginPath();
    ctx.moveTo(sunX + Math.cos(a) * (sunR + W * 0.018), sunY + Math.sin(a) * (sunR + W * 0.018));
    ctx.lineTo(sunX + Math.cos(a) * (sunR + W * 0.018 + len), sunY + Math.sin(a) * (sunR + W * 0.018 + len));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Sea below, so the card still has a horizon.
  const horizonY = sceneY + sceneH * 0.8;
  hills(ctx, 0, horizonY, W, sceneH * 0.1, HH.greenMid, 5);
  ctx.fillStyle = theme.key === 'midnight' ? HH.greenDeep : HH.greenMid;
  ctx.fillRect(0, horizonY, W, sceneY + sceneH - horizonY);
  waveLines(ctx, 0, horizonY + sceneH * 0.06, W, 2, {
    gap: sceneH * 0.06,
    amp: sceneH * 0.006,
    lineWidth: W * 0.004,
    color: HH.cream,
    seed: 7,
  });

  // Short enough to stand whole on the shore rather than run off the panel edge.
  palm(ctx, W * 0.075, horizonY + sceneH * 0.1, sceneH * 0.44, { lean: 0.3, seed: 8, fronds: 7 });
  palm(ctx, W * 0.925, horizonY + sceneH * 0.1, sceneH * 0.4, {
    lean: 0.3,
    seed: 27,
    fronds: 7,
    flip: true,
  });

  halftone(ctx, 0, sceneY, W, sceneH, { color: HH.ink, spacing: 8, alpha: 0.06 });
  ctx.restore();

  ctx.strokeStyle = theme.key === 'midnight' ? HH.yellow : HH.green;
  ctx.lineWidth = W * 0.004;
  ctx.beginPath();
  ctx.moveTo(0, sceneY + sceneH);
  ctx.lineTo(W, sceneY + sceneH);
  ctx.stroke();

  // The arch itself: a cream reveal, then the photo, then the frame moulding.
  ctx.save();
  archPath(ctx, archX - W * 0.014, photoTop - W * 0.014, archW + W * 0.028, archH + W * 0.028, W * 0.02);
  ctx.fillStyle = theme.stock;
  ctx.fill();
  ctx.restore();

  ctx.save();
  archPath(ctx, archX, photoTop, archW, archH, W * 0.016);
  ctx.clip();
  if (person?.photo) {
    drawPhotoCover(ctx, person.photo, archX, photoTop, archW, archH, person.transform);
  } else {
    ctx.fillStyle = theme.band;
    ctx.fillRect(archX, photoTop, archW, archH);
    trackedText(ctx, 'ADD PHOTO', archX + archW / 2, photoTop + archH * 0.55, {
      font: `600 ${W * 0.032}px ${MONO}`,
      fill: 'rgba(255,251,232,0.8)',
      tracking: W * 0.006,
      align: 'center',
    });
  }
  ctx.restore();

  ctx.save();
  archPath(ctx, archX, photoTop, archW, archH, W * 0.016);
  ctx.strokeStyle = theme.key === 'midnight' ? HH.yellow : HH.green;
  ctx.lineWidth = W * 0.009;
  ctx.stroke();
  ctx.restore();

  // Shutter slats flanking the arch — the pink-and-yellow window shutters
  // from their agenda illustration.
  drawShutter(ctx, archX - W * 0.075, photoTop + archH * 0.34, W * 0.052, archH * 0.5, theme.accent2, theme);
  drawShutter(ctx, archX + archW + W * 0.023, photoTop + archH * 0.34, W * 0.052, archH * 0.5, theme.accent, theme);

  /* ---------- identity block ---------- */
  let y = sceneY + sceneH + H * 0.058;

  // Builder class chip.
  const chipFont = `700 ${H * 0.0235}px ${MONO}`;
  const chipTrack = W * 0.008;
  const chipTextW = trackedWidth(ctx, title.toUpperCase(), chipFont, chipTrack);
  const chipH = H * 0.045;
  const chipW = Math.min(W - pad * 2, chipTextW + W * 0.07);
  roundRectPath(ctx, pad, y - chipH * 0.72, chipW, chipH, chipH / 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  ctx.strokeStyle = theme.key === 'midnight' ? HH.cream : HH.green;
  ctx.lineWidth = W * 0.0035;
  ctx.stroke();

  trackedText(ctx, title.toUpperCase(), pad + chipW / 2, y + chipH * 0.02, {
    font: chipFont,
    fill: HH.green,
    tracking: chipTrack,
    align: 'center',
  });

  y += H * 0.072;

  // Name — the loudest thing on the card.
  const nameMax = W - pad * 2;
  const nameSize = fitFont(
    ctx,
    name.toUpperCase(),
    nameMax,
    (s) => `800 ${s}px ${DISPLAY}`,
    H * 0.088,
    H * 0.036,
    W * 0.002,
  );
  trackedText(ctx, name.toUpperCase(), pad, y, {
    font: `800 ${nameSize}px ${DISPLAY}`,
    fill: theme.ink,
    tracking: W * 0.002,
  });

  y += H * 0.026;

  if (handle) {
    trackedText(ctx, handle.startsWith('@') ? handle : `@${handle}`, pad, y, {
      font: `500 ${H * 0.024}px ${MONO}`,
      fill: theme.accent2,
      tracking: W * 0.002,
    });
    y += H * 0.03;
  } else {
    y += H * 0.008;
  }

  /* ---------- data strip ---------- */
  y += H * 0.014;
  ctx.strokeStyle = theme.key === 'midnight' ? 'rgba(255,251,232,0.35)' : 'rgba(11,104,57,0.3)';
  ctx.lineWidth = W * 0.0025;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(W - pad, y);
  ctx.stroke();

  y += H * 0.032;
  const cols = [
    { label: 'STACK', value: role.toUpperCase() },
    { label: 'PASS', value: passId(name) },
    { label: 'SLOT', value: `${String(cohortSlot(name)).padStart(3, '0')}/${EVENT.cohort}` },
  ];
  const colW = (W - pad * 2) / 3;
  cols.forEach((col, i) => {
    const cxp = pad + colW * i;
    trackedText(ctx, col.label, cxp, y, {
      font: `500 ${H * 0.0175}px ${MONO}`,
      fill: theme.accent2,
      tracking: W * 0.007,
    });
    const vSize = fitFont(
      ctx,
      col.value,
      colW - W * 0.02,
      (s) => `700 ${s}px ${MONO}`,
      H * 0.027,
      H * 0.015,
      0,
    );
    trackedText(ctx, col.value, cxp, y + H * 0.036, {
      font: `700 ${vSize}px ${MONO}`,
      fill: theme.ink,
    });
  });

  /* ---------- footer ---------- */
  const footStrip = config.showTiles ? stripH : H * 0.012;
  const footH = H * 0.082;
  const footY = H - footH - footStrip;

  waveLines(ctx, 0, footY - H * 0.026, W, 2, {
    gap: H * 0.014,
    amp: H * 0.004,
    lineWidth: W * 0.004,
    color: theme.key === 'midnight' ? 'rgba(255,251,232,0.4)' : 'rgba(11,104,57,0.28)',
    seed: 14,
  });

  ctx.fillStyle = theme.band;
  ctx.fillRect(0, footY, W, footH);
  halftone(ctx, 0, footY, W, footH, { color: HH.ink, spacing: 8, alpha: 0.07 });

  trackedText(ctx, `${EVENT.dates}  ·  ${EVENT.place}`, pad, footY + footH * 0.42, {
    font: `700 ${H * 0.0205}px ${MONO}`,
    fill: theme.onBand,
    tracking: W * 0.004,
  });
  trackedText(ctx, `${EVENT.coords}  ·  ${EVENT.site}`, pad, footY + footH * 0.75, {
    font: `500 ${H * 0.016}px ${MONO}`,
    fill: theme.bandAccent,
    tracking: W * 0.002,
  });

  trackedText(ctx, EVENT.hashtag.toUpperCase(), W - pad, footY + footH * 0.6, {
    font: `700 ${H * 0.024}px ${MONO}`,
    fill: theme.bandAccent,
    tracking: W * 0.003,
    align: 'right',
  });

  if (config.showTiles) {
    azulejoBand(ctx, 0, H - stripH, W, stripH, stripH * 1.5, {
      ink: theme.band,
      ground: theme.key === 'midnight' ? HH.cream : HH.sand,
      accent: theme.accent2,
    });
  } else {
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, H - footStrip, W, footStrip);
  }
}

/** A louvred Goan window shutter. */
function drawShutter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  theme: Theme,
) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, w * 0.12);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = theme.key === 'midnight' ? HH.cream : HH.green;
  ctx.lineWidth = w * 0.07;
  ctx.stroke();

  ctx.beginPath();
  roundRectPath(ctx, x, y, w, h, w * 0.12);
  ctx.clip();
  ctx.strokeStyle = theme.key === 'midnight' ? 'rgba(4,36,26,0.55)' : 'rgba(11,104,57,0.55)';
  ctx.lineWidth = w * 0.05;
  const slats = 7;
  for (let i = 1; i < slats; i++) {
    const yy = y + (h / slats) * i;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.14, yy);
    ctx.lineTo(x + w * 0.86, yy);
    ctx.stroke();
  }
  ctx.restore();
}
