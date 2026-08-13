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

/**
 * Photo aperture geometry, exported because `apertureWidth()` has to convert
 * drag distances through exactly the same numbers the renderer draws with.
 */
export const PASS_PHOTO = {
  /** Fraction of the card's height. */
  heightRatio: 0.34,
  /** width / height — 0.8 is a 4:5 portrait. */
  aspect: 0.8,
  /** The card's inset from the canvas edge, as a fraction of canvas width. */
  cardMargin: 0.038,
} as const;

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
  const M = W * PASS_PHOTO.cardMargin;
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

  /*
   * Footer geometry is resolved up front because the block above it is
   * bottom-anchored. Flowing the data strip downwards from the name meant a
   * taller photo silently pushed it into the tagline.
   */
  const footStrip = config.showTiles ? stripH : H * 0.012;
  const footH = H * 0.082;
  const footY = H - footH - footStrip;

  /* ---------- portrait ---------- */
  // A plain rounded rectangle in portrait 4:5 — the shape a profile photo
  // actually comes in, and the orientation a face fits.
  // Height drives the aperture and width follows it, so the portrait ratio
  // can't drift as the layout is tuned.
  const photoH = H * PASS_PHOTO.heightRatio;
  const photoW = photoH * PASS_PHOTO.aspect;
  const photoX = (W - photoW) / 2;
  const photoR = W * 0.022;
  // How far the yellow plate stands proud of the photo on every side.
  const glow = W * 0.038;

  /*
   * The scene behind the photo.
   *
   * A centred sunrise would sit entirely behind the portrait and be invisible,
   * so the sun becomes a glow the photo is mounted on instead of a disc the
   * photo hides.
   */
  /*
   * The scene band is sized around the plate, not the photo. Deriving the
   * photo's position from the band instead of the other way round is what
   * stops the glow being sliced off against the zigzag above it.
   */
  // Clears the zigzag rule drawn on the header's lower edge — starting the
  // band at the header bottom sliced the rule's teeth in half.
  const sceneY = headerY + headerH + H * 0.024;
  const photoTop = sceneY + glow;
  const sceneH = photoH + glow * 2 + H * 0.008;
  const sunX = photoX + photoW / 2;
  const sunY = photoTop + photoH / 2;
  // A circular sun behind a rectangle only ever shows as two lobes at the
  // sides. Instead the glow takes the frame's own shape — an off-register
  // yellow plate behind the photo, which is a riso-printing move and reads as
  // deliberate where the crescents read as an accident.

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, sceneY, W, sceneH);
  ctx.clip();

  const sky = ctx.createLinearGradient(0, sceneY, 0, sceneY + sceneH);
  sky.addColorStop(0, HH.greenDeep);
  sky.addColorStop(1, theme.key === 'midnight' ? HH.ink : HH.green);
  ctx.fillStyle = sky;
  ctx.fillRect(0, sceneY, W, sceneH);

  // Rays fan out from behind the plate.
  const rayStart = Math.hypot(photoW, photoH) / 2 + W * 0.02;
  ctx.strokeStyle = theme.accent;
  ctx.lineCap = 'round';
  ctx.lineWidth = W * 0.006;
  ctx.globalAlpha = 0.9;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const len = i % 2 ? W * 0.045 : W * 0.075;
    ctx.beginPath();
    ctx.moveTo(sunX + Math.cos(a) * rayStart, sunY + Math.sin(a) * rayStart);
    ctx.lineTo(sunX + Math.cos(a) * (rayStart + len), sunY + Math.sin(a) * (rayStart + len));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.accent;
  roundRectPath(
    ctx,
    photoX - glow,
    photoTop - glow,
    photoW + glow * 2,
    photoH + glow * 2,
    photoR + glow,
  );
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

  // Small, and hard against the card edges: the enlarged photo plus its
  // shutters leave only a narrow strip of sky either side.
  palm(ctx, W * 0.05, horizonY + sceneH * 0.08, sceneH * 0.34, { lean: 0.28, seed: 8, fronds: 6 });
  palm(ctx, W * 0.95, horizonY + sceneH * 0.08, sceneH * 0.3, {
    lean: 0.28,
    seed: 27,
    fronds: 6,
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

  // Cream mount, then the photo, then the moulding.
  ctx.save();
  roundRectPath(
    ctx,
    photoX - W * 0.014,
    photoTop - W * 0.014,
    photoW + W * 0.028,
    photoH + W * 0.028,
    photoR + W * 0.008,
  );
  ctx.fillStyle = theme.stock;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, photoX, photoTop, photoW, photoH, photoR);
  ctx.clip();
  if (person?.photo) {
    drawPhotoCover(ctx, person.photo, photoX, photoTop, photoW, photoH, person.transform);
  } else {
    ctx.fillStyle = theme.band;
    ctx.fillRect(photoX, photoTop, photoW, photoH);
    trackedText(ctx, 'ADD PHOTO', photoX + photoW / 2, photoTop + photoH * 0.55, {
      font: `600 ${W * 0.032}px ${MONO}`,
      fill: 'rgba(255,251,232,0.8)',
      tracking: W * 0.006,
      align: 'center',
    });
  }
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, photoX, photoTop, photoW, photoH, photoR);
  ctx.strokeStyle = theme.key === 'midnight' ? HH.yellow : HH.green;
  ctx.lineWidth = W * 0.009;
  ctx.stroke();
  ctx.restore();

  // Louvred shutters either side — the pink-and-yellow Goan window shutters
  // from their agenda illustration, and the last of the window motif now that
  // the aperture itself is square.
  const shutterH = photoH * 0.62;
  const shutterY = photoTop + (photoH - shutterH) / 2;
  drawShutter(ctx, photoX - W * 0.082, shutterY, W * 0.056, shutterH, theme.accent2, theme);
  drawShutter(ctx, photoX + photoW + W * 0.026, shutterY, W * 0.056, shutterH, theme.accent, theme);

  /* ---------- identity block ---------- */
  let y = sceneY + sceneH + H * 0.04;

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

  const chipBottom = y + chipH * 0.28;

  // Name — the loudest thing on the card.
  const nameMax = W - pad * 2;
  const nameText = name.toUpperCase();
  const nameSize = fitFont(
    ctx,
    nameText,
    nameMax,
    (s) => `800 ${s}px ${DISPLAY}`,
    H * 0.082,
    H * 0.036,
    W * 0.002,
  );
  const nameFont = `800 ${nameSize}px ${DISPLAY}`;

  /*
   * Position the name off its measured ascent, not off a guessed offset.
   * Imbue is a tall condensed display face and a fixed step put its capitals
   * straight through the bottom of the chip above.
   */
  ctx.save();
  ctx.font = nameFont;
  const nameMetrics = ctx.measureText(nameText);
  const nameAscent = nameMetrics.actualBoundingBoxAscent || nameSize * 0.72;
  const nameDescent = nameMetrics.actualBoundingBoxDescent || nameSize * 0.05;
  ctx.restore();

  y = chipBottom + H * 0.022 + nameAscent;
  trackedText(ctx, nameText, pad, y, {
    font: nameFont,
    fill: theme.ink,
    tracking: W * 0.002,
  });

  y += nameDescent + H * 0.024;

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

  /* ---------- tagline + data strip, anchored to the footer ---------- */
  // Laid out bottom-up so the photo above can grow or shrink without ever
  // pushing these into each other.
  const taglineY = footY - H * 0.026;
  const valuesY = taglineY - H * 0.058;
  const labelsY = valuesY - H * 0.036;
  const ruleY = labelsY - H * 0.03;

  ctx.strokeStyle = theme.key === 'midnight' ? 'rgba(255,251,232,0.35)' : 'rgba(11,104,57,0.3)';
  ctx.lineWidth = W * 0.0025;
  ctx.beginPath();
  ctx.moveTo(pad, ruleY);
  ctx.lineTo(W - pad, ruleY);
  ctx.stroke();

  const cols = [
    { label: 'STACK', value: role.toUpperCase() },
    { label: 'PASS', value: passId(name) },
    { label: 'SLOT', value: `${String(cohortSlot(name)).padStart(3, '0')}/${EVENT.cohort}` },
  ];
  const colW = (W - pad * 2) / 3;
  cols.forEach((col, i) => {
    const cxp = pad + colW * i;
    trackedText(ctx, col.label, cxp, labelsY, {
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
    trackedText(ctx, col.value, cxp, valuesY, {
      font: `700 ${vSize}px ${MONO}`,
      fill: theme.ink,
    });
  });

  // The event's line. Centred on the card stock, directly above the footer.
  const taglineSize = fitFont(
    ctx,
    EVENT.tagline,
    W - pad * 2,
    (s) => `700 ${s}px ${MONO}`,
    H * 0.026,
    H * 0.016,
    W * 0.008,
  );
  trackedText(ctx, EVENT.tagline, W / 2, taglineY, {
    font: `700 ${taglineSize}px ${MONO}`,
    fill: theme.accent2,
    tracking: W * 0.008,
    align: 'center',
  });

  /* ---------- footer ---------- */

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
