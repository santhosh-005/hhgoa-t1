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
the residency's 247. The photo sits in a portrait 4:5 aperture on an off-register yellow plate — a riso-printing move —
flanked by louvred Goan window shutters.

**Team frame.** hhgoa.com's own Task #1 copy asks for something the PDF brief leaves out — *"use
that same generator to bring your teammates into one combined frame."* Up to four builders across
a 1600×900 canvas, same arched portraits, same class generator.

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
- **Louvred pink and yellow shutters** flanking the portrait, straight off a Goan-colonial house
  facade.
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

Everything happens in the browser. There is no upload, no stored copy and no
server to run.

Tapping **Share to X**:

1. renders the finished PNG (already warm — it's generated during idle time after
   every change),
2. writes it to the **clipboard** as `image/png`,
3. opens `x.com/intent/post` in a new tab, pre-filled with the caption, the
   generator's URL and `#FrameInGoa`,
4. tells you to paste (`⌘V` / `Ctrl+V`) into the composer.

The post therefore carries the **real image as an attachment**, not a link
preview standing in for one — which is the outcome the brief actually asks for.
Clipboard image writes aren't universal, so if the browser refuses, the image is
**downloaded instead** and the instructions change to say so. Either way you end
up holding the graphic.

The panel that appears afterwards spells out the three steps, scrolls itself into
view (on a phone it would otherwise render below the fold), and offers **Copy
image again** — clipboards are easy to clobber between tabs.

Three implementation details that matter, each of which was a bug first:

- **Copy before opening the tab.** Chrome requires the document to be focused
  for `clipboard.write`. Opening the X tab first moves focus to it and the write
  is rejected with "Document is not focused" — silently, because the rejection
  is caught. The copy is awaited *before* anything else happens.
- **No `noopener` on `window.open`.** Per spec, asking for it makes the call
  return `null`. That lost the handle, left an empty tab open, and redirected the
  *current* tab to X — taking the photo and every setting with it. The child's
  `opener` is nulled instead: same isolation, handle kept.
- **The tab opens straight at the intent**, after the await. Transient
  activation is time-based (~5s in Chrome) and the copy resolves in
  milliseconds because the PNG is kept warm, so this isn't treated as a popup.

If the popup is blocked the current tab is **never** redirected — the panel
offers an "Open X here" link instead, so nothing is lost.

The caption is editable before sending. The link in the post previews with
`public/og.jpg`, drawn by the same canvas engine as the frames.

## Performance

Measured on a production build:

```
initial load    622 KB total (498 KB script, 65 KB fonts, 28 KB CSS) · 12 requests
FCP             148 ms
load            200 ms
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

Push to Vercel — or anywhere that serves a Next app. Every route is prerendered,
and there is no database, no blob store and no API route to configure.

| Variable | Optional | Why |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | yes | Canonical origin for the OG tags. Falls back to `VERCEL_URL`, then localhost. |

### Verification

Canvas output cannot be reviewed by reading code, so there is a harness that drives a real Chrome
against a production build, uploads the fixtures, captures every format, colourway and ring style,
and exercises the share flow end to end — asserting a real PNG reaches the clipboard and that the
X intent carries the caption, the site URL and the hashtag.

```bash
npm run verify         # build, serve on a free port, screenshot everything
npm run perf           # bundle weight and load timings
npm run clipboard      # headful: proves Share to X really writes the PNG
```

`npm run clipboard` has to run headful and focused. Headless Chrome has no
clipboard backend, an unfocused window is refused, and granting clipboard
permissions over CDP actually *denies* image writes — all three look exactly
like an application bug. It grants nothing and clicks for real instead.

Output lands in `scripts/shots/`. `npm run verify` also bakes `public/og.jpg` from the same canvas
engine, so the site's own link preview can never drift from the product.

Requires Chrome; override the binary with `CHROME_PATH` if needed.

## Layout

```
app/
  page.tsx            the whole tool, one page
  brand-og/           renders the site's own OG image for baking
lib/
  brand.ts            palette, event copy, builder-class generator
  art.ts              the procedural Goa art engine
  goaGlyph.ts         गोवा logotype as path data
  image.ts            decode, EXIF, subject detection, placement
  render/             pfp · pass · team · ogcard (the static brand preview)
components/           Generator, PhotoStage (gestures), ui
scripts/              serve · shoot (visual harness) · perf · fixtures
```

---

Not affiliated with 2:47 pm Studio. Built for [hhgoa.com](https://hhgoa.com) · `#FrameInGoa`
