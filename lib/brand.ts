/**
 * HH GOA 2026 brand tokens.
 *
 * Every colour here was sampled from hhgoa.com's own markup and artwork
 * (`bg-brand-primary` = #0B6839, the APPLY button = #FEE101, the zigzag rule in
 * /assets/002-group-54-14.svg = #FF0080). Keeping them in one place means the
 * site chrome and the rendered graphics can never drift apart.
 */

export const HH = {
  /** Deep Arabian-Sea green. The site background. */
  green: '#0B6839',
  /** The darker green used inside their illustrations (Sun rise.png). */
  greenDeep: '#036735',
  /** Mid green for palm fronds and horizon hills. */
  greenMid: '#0E8046',
  /** Bright leaf green used for foliage highlights. */
  greenLeaf: '#12A055',
  /** The APPLY-button yellow. Sun, rays, accents. */
  yellow: '#FEE101',
  /** Slightly deeper yellow used in the illustrations' shading. */
  yellowDeep: '#EDD723',
  /** Fontainhas pink — the zigzag rule and window shutters. */
  pink: '#FF0080',
  /** Warm off-white. Sand, card stock, paper. */
  cream: '#FFFBE8',
  /** Sand tone one step warmer than cream. */
  sand: '#F5EDD0',
  white: '#FFFFFF',
  ink: '#04241A',
} as const;

export const EVENT = {
  name: 'HACKER HOUSE GOA',
  short: 'HH GOA',
  year: '2026',
  yy: "'26",
  dates: '28 – 31 OCT 2026',
  datesShort: 'OCT 28–31',
  place: 'GOA, INDIA',
  tagline: 'LESS NOISE. MORE SIGNAL.',
  /** Panaji, Goa. Printed on the card as a location strip. */
  coords: '15.4909° N  ·  73.8278° E',
  site: 'hhgoa.com',
  hashtag: '#FrameInGoa',
  /** The residency takes exactly 247 builders — and the studio is 2:47 pm. */
  cohort: 247,
} as const;

/* ------------------------------------------------------------------ *
 * Builder class generator
 *
 * The brief asks for "a generated builder title". Rather than a generic
 * noun-pair, every option here is either a Goa reference (Sussegad, Mandovi,
 * Feni, Fontainhas, Dudhsagar, Chorao) or a terminal-dweller reference, so the
 * output reads as this event and no other.
 * ------------------------------------------------------------------ */

const PREFIX = [
  'SUSSEGAD',
  'MIDNIGHT',
  'LOW-LATENCY',
  'MONSOON',
  'SALTWATER',
  'FERAL',
  'DEEP-WORK',
  'BAREFOOT',
  'CAFFEINE-RUN',
  'HIGH-TIDE',
  'OFFLINE-FIRST',
  'SUNRISE',
  'DUDHSAGAR',
  'MANDOVI',
  'FONTAINHAS',
  'CHORAO',
  'TERMINAL',
  'GOLDEN-HOUR',
] as const;

const NOUN = [
  'SHIPPER',
  'ARCHITECT',
  'DEBUGGER',
  'DEMOLOGIST',
  'MERGE LORD',
  'REFACTOR MONK',
  'PIXEL SMITH',
  'LATENCY SURFER',
  'PROMPT WRANGLER',
  'EDGE RUNNER',
  'SCHEMA DRUID',
  'REGEX PIRATE',
  'PACKET FISHER',
  'CACHE ALCHEMIST',
  'STACK SHERPA',
  'NULL HANDLER',
  'RACE-CONDITION TAMER',
  'SHACK ENGINEER',
] as const;

/** Non-cryptographic, stable across reloads — the same name must always map to the same title. */
function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic so a builder's title doesn't reshuffle every keystroke.
 * `nudge` lets the UI offer a "reroll" without abandoning determinism.
 */
export function builderClass(name: string, nudge = 0): string {
  const seed = hashString(name.trim().toLowerCase() || 'hh goa builder') + nudge * 2654435761;
  const a = PREFIX[seed % PREFIX.length];
  const b = NOUN[Math.floor(seed / PREFIX.length) % NOUN.length];
  return `${a} ${b}`;
}

/** Short alphanumeric pass ID, e.g. "HHG-4K2P". Stable per name, like the class. */
export function passId(name: string, nudge = 0): string {
  const alphabet = '23456789ACDEFGHJKLMNPQRTUVWXYZ';
  const seed = hashString(`pass:${name.trim().toLowerCase()}`) + nudge * 40503;
  let out = '';
  let n = seed;
  for (let i = 0; i < 4; i++) {
    out += alphabet[n % alphabet.length];
    n = Math.floor(n / alphabet.length) + 7;
  }
  return `HHG-${out}`;
}

/**
 * Each builder gets a slot number in the 247-strong cohort. It's decorative —
 * but it's the kind of detail that makes the card feel issued rather than made.
 */
export function cohortSlot(name: string): number {
  return (hashString(`slot:${name.trim().toLowerCase()}`) % EVENT.cohort) + 1;
}

export const ROLE_SUGGESTIONS = [
  'Full-stack',
  'Frontend',
  'Backend',
  'AI / ML',
  'Design',
  'iOS',
  'Android',
  'DevOps',
  'Data',
  'Product',
  'Solidity',
  'Rust',
  'Go',
  'Systems',
  'Security',
  'Growth',
] as const;
