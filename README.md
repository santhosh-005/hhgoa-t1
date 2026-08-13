# Frame in Goa

A photo-to-graphic generator for **Hacker House Goa 2026**. Drop in a photo, get back a branded
PFP frame or Builder Pass, sized for X and ready to post. No login, no signup, one pass start to
finish.

Built for HH Goa 2026 Open Trials, Task #1. `#FrameInGoa`

---

## What it makes

**Format A — PFP frame.** A 1000×1000 avatar ring. X masks avatars to a circle, so the ring is
built from flat colour blocks that still read at 48px in a timeline: the band *is* a horizon,
green sky above, sun below. Three treatments — **Sunrise**, **Azulejo** (Fontainhas tilework) and
**Stamp** (perforated postal edge).

**Format B — Builder Pass.** A 1200×1500 (4:5) event badge. Composed as an *issued* object rather
than a poster: punched lanyard slot, perforated stub notches, a serial, and a slot number out of
the residency's 247. The photo sits in a Goan-colonial arched window with the sun rising behind it.

**Team frame.** hhgoa.com's own Task #1 copy asks for something the PDF brief leaves out — *"use
that same generator to bring your teammates into one combined frame."* Up to four builders across
a 1600×900 canvas, same arches, same class generator.

All three come in three colourways: **Sunrise**, **Fontainhas**, **Midnight**.

## On-brand, by extraction not by eye

Every token was pulled out of hhgoa.com's own markup and artwork rather than approximated:

| Token | Value | Source |
| --- | --- | --- |
| Green | `#0B6839` | `bg-brand-primary` on the site body |
| Yellow | `#FEE101` | the APPLY button |
| Pink | `#FF0080` | the zigzag rule, `/assets/002-group-54-14.svg` |
| Cream | `#FFFBE8` | card stock / type |
| Display | Imbue | `--font-imbue` |
| Mono | Victor Mono | `--font-victor-mono` |

The गोवा logotype is their actual `/assets/goa_hindi.svg`, converted to a `Path2D` so it renders
at any size for free. Both fonts are self-hosted variable `woff2` (67 KB together) so canvas text
never races a third-party request.

## The Goa in it

The brief asks for the event; the event is in Goa, so the design is too — and specifically Goa,
not generic tropical:

- **Azulejo tilework** — the Portuguese ceramic tiles that face Fontainhas, Panaji's Latin
  Quarter. Generated procedurally in the HH palette instead of the traditional cobalt.
- **The arched window** with louvred **pink and yellow shutters**, straight off a Goan-colonial
  house facade.
- **Builder classes** that could only be this event: `SUSSEGAD SHIPPER`, `MANDOVI MERGE LORD`,
  `DUDHSAGAR SCHEMA DRUID`, `CHORAO LATENCY SURFER`. *Sussegad* is the Goan idea of relaxed
  contentment; the rest are rivers, islands and waterfalls.
- **15.4909° N · 73.8278° E** printed on the pass — Panaji.
- Riso-print halftone and heavy flat outlines, matching their illustration style.

## Everything is drawn, nothing is downloaded

`lib/art.ts` is a small procedural art engine — sunrise scenes, palms, azulejo tiles, wave lines,
halftone, the zigzag rule. No PNGs. That means output is sharp at any export size, there is
nothing to fetch before the first render, and the whole art layer costs a few KB of JS instead of
a few MB of assets. Textures are drawn as cached canvas patterns, which is what keeps dragging the
photo at 60fps.

## Handling real photos

The brief is explicit that nobody will crop first.

- **Formats:** JPG, PNG, WebP, GIF, and **HEIC/HEIF** from iPhone. The HEIC decoder is ~2.9 MB of
  wasm, dynamically imported — it is *not* in the initial bundle and only downloads for someone who
  actually hands over a HEIC.
- **Rotation:** EXIF orientation is parsed from the JPEG APP1 segment and applied by hand, with
  decoding pinned to `imageOrientation: 'none'`. Browsers disagree about whether auto-orientation is
  the default and Safari has shipped both behaviours; doing it manually is the only way the export
  matches the preview everywhere.
- **Framing:** a subject detector runs on a 96px thumbnail. Skin tone in YCbCr (illumination
  tolerant, and what actually finds a face in an uncropped holiday photo), falling back to
  edge-energy with a centre bias for photos with no visible skin. For the skin path it takes the
  30th percentile of skin rows rather than the centroid — in a head-and-shoulders shot the centroid
  lands on the neck, and framing a neck looks wrong.
- **Override:** drag to reposition, pinch or scroll to zoom, arrow keys to nudge, `+`/`-` to zoom,
  and an Auto button to reset. Nobody is ever sent to a crop screen.

Verified against deliberately awkward fixtures: a 3000×2000 landscape with the subject a third of
the way in, a 1080×1920 phone portrait, and an off-centre square.

## Share to X

Two paths, picked at runtime:

1. **Mobile — direct image attach.** `navigator.share({ files })` hands the real PNG to the X
   composer. The export is rendered ahead of time and kept warm in a ref, because iOS only honours
   `navigator.share` inside the user gesture — there must be nothing to await first.
2. **Desktop — published link with a working preview.** The graphic is posted to `/api/publish`,
   which stores it and returns a `/p/<id>` URL whose OG tags point at the stored image.

The link preview gets **its own artwork**. X crops OG images to roughly 1.91:1, so a square PFP or
a 4:5 pass dropped straight in loses its top and bottom — a subtler version of exactly the
"blank/default thumbnail" failure the brief warns about. Instead `renderOgCard` composes a 1200×630
card: the finished graphic whole, sun corona behind it, event lockup beside it. The download is
still the real format at full size.

Both paths pre-fill the caption, which is editable before sending, and carry `#FrameInGoa`.

## Storage

Two backends, chosen at runtime, no database:

- **Vercel Blob** when `BLOB_READ_WRITE_TOKEN` is set — the deployed path.
- **Local filesystem** (`.data/shares/`) otherwise, so `npm run dev` works with no accounts and no
  configuration. Serverless filesystems are per-invocation, so set the token in production.

## Performance

Measured on a production build:

```
initial load    624 KB total (502 KB script, 65 KB fonts, 28 KB CSS) · 13 requests
FCP             188 ms
load            272 ms
HEIC chunk      not loaded until a HEIC is opened
```

Rendering is synchronous main-thread canvas work — a full 1200×1500 pass is a few milliseconds, so
there is no worker, no server round-trip and no spinner between moving a slider and seeing the
result. The PNG export is generated during idle time after every change, so Download and Share are
instant.

## Accessibility

Keyboard-reachable file input, full keyboard control of photo framing, `aria-live` status for the
async steps, visible focus rings, a skip link, `prefers-reduced-motion` respected, pinch-zoom never
blocked, and 16px inputs so iOS doesn't zoom the viewport on focus.

---

## Running it

```bash
npm install
npm run dev            # http://localhost:3000
```

```bash
npm run build && npm run start    # production
```

### Deploying

Push to Vercel. It works with zero configuration; add these to make sharing production-grade:

| Variable | Why |
| --- | --- |
| `BLOB_READ_WRITE_TOKEN` | Durable share storage. Create a Blob store in the Vercel dashboard. |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for OG tags. Falls back to `VERCEL_URL`. |

### Verification

Canvas output cannot be reviewed by reading code, so there is a harness that drives a real Chrome
against a production build, uploads the fixtures, captures every format, colourway and ring style,
and exercises the whole share flow end to end — including fetching the published OG image and
asserting it returns a real JPEG.

```bash
npm run verify         # build, serve on a free port, screenshot everything
npm run perf           # bundle weight and load timings
```

Output lands in `scripts/shots/`. `npm run verify` also bakes `public/og.jpg` from the same canvas
engine, so the site's own link preview can never drift from the product.

Requires Chrome; override the binary with `CHROME_PATH` if needed.

## Layout

```
app/
  page.tsx            the whole tool, one page
  p/[id]/page.tsx     share landing — the OG tags that make previews work
  api/publish/        stores a graphic, returns its link
  i/[id]/             serves stored images (filesystem backend)
  brand-og/           renders the site's own OG image for baking
lib/
  brand.ts            palette, event copy, builder-class generator
  art.ts              the procedural Goa art engine
  goaGlyph.ts         गोवा logotype as path data
  image.ts            decode, EXIF, subject detection, placement
  render/             pfp · pass · team · ogcard
  store.ts            Blob or filesystem
components/           Generator, PhotoStage (gestures), ui
scripts/              serve · shoot (visual harness) · perf · fixtures
```

---

Not affiliated with 2:47 pm Studio. Built for [hhgoa.com](https://hhgoa.com) · `#FrameInGoa`
