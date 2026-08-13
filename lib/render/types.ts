import { HH } from '../brand';
import type { LoadedPhoto, Transform } from '../image';

export type FormatKey = 'pfp' | 'pass';

/**
 * Three colourways, all built from the same six brand colours so nothing can
 * drift off-brand. They map to the three moods in HH Goa's own artwork: the
 * sunrise hero, the pink Fontainhas agenda board, and the night shack.
 */
export type ThemeKey = 'sunrise' | 'fontainhas' | 'midnight';

export type Theme = {
  key: ThemeKey;
  label: string;
  /** Outside the card. */
  backdrop: string;
  /** The card stock itself. */
  stock: string;
  /** Type on the card stock. */
  ink: string;
  /** Bar fills, ring bands. */
  band: string;
  /** Type on `band`. */
  onBand: string;
  /** Primary accent — sun, chips, rules. Sits on `stock`, not on `band`. */
  accent: string;
  /**
   * Accent for type *on top of* `band`. Midnight's band is the yellow that is
   * also its accent, so `accent` there would render invisible — this token is
   * the one renderers must use for anything drawn over a band.
   */
  bandAccent: string;
  /** Secondary accent — the pink details. */
  accent2: string;
  /** Tint under the halftone screen. */
  screen: string;
};

export const THEMES: Record<ThemeKey, Theme> = {
  sunrise: {
    key: 'sunrise',
    label: 'Sunrise',
    backdrop: HH.green,
    stock: HH.cream,
    ink: HH.green,
    band: HH.green,
    onBand: HH.cream,
    accent: HH.yellow,
    bandAccent: HH.yellow,
    accent2: HH.pink,
    screen: HH.green,
  },
  fontainhas: {
    key: 'fontainhas',
    label: 'Fontainhas',
    backdrop: HH.pink,
    stock: HH.cream,
    ink: HH.green,
    band: HH.pink,
    onBand: HH.cream,
    accent: HH.yellow,
    bandAccent: HH.yellow,
    accent2: HH.green,
    screen: HH.pink,
  },
  midnight: {
    key: 'midnight',
    label: 'Midnight',
    backdrop: HH.ink,
    stock: HH.greenDeep,
    ink: HH.cream,
    band: HH.yellow,
    onBand: HH.ink,
    accent: HH.yellow,
    // Band is yellow here, so on-band type has to go dark.
    bandAccent: HH.greenDeep,
    accent2: HH.pink,
    screen: HH.ink,
  },
};

/** PFP ring treatments. */
export type PfpStyleKey = 'sunrise' | 'tiles' | 'stamp';

export const PFP_STYLES: { key: PfpStyleKey; label: string; hint: string }[] = [
  { key: 'sunrise', label: 'Sunrise', hint: 'Sun rising behind you' },
  { key: 'tiles', label: 'Azulejo', hint: 'Fontainhas tilework ring' },
  { key: 'stamp', label: 'Stamp', hint: 'Postal-stamp perforated edge' },
];

export type Person = {
  id: string;
  photo: LoadedPhoto | null;
  transform: Transform;
  name: string;
  role: string;
  handle: string;
  title: string;
};

export type Config = {
  format: FormatKey;
  theme: ThemeKey;
  pfpStyle: PfpStyleKey;
  people: Person[];
  /** Toggles so people can strip the card back if they want it quieter. */
  showTiles: boolean;
  showGlyph: boolean;
  showGrain: boolean;
};

export type RenderTarget = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
};

/** Sizes chosen so X shows the image uncropped in-feed. */
export const SIZES = {
  pfp: { w: 1000, h: 1000 },
  /** 4:5 — the tallest aspect X renders without a crop. */
  pass: { w: 1200, h: 1500 },
  /** Team cards go 16:9; a row of faces wants width, not height. */
  team: { w: 1600, h: 900 },
} as const;
