/**
 * Visual verification harness.
 *
 * Drives a real Chrome against the running app, uploads the fixture photos and
 * captures both the page and the exported artwork. This is how the frames get
 * checked — canvas output can't be reviewed by reading the code.
 *
 *   node scripts/shoot.mjs [baseUrl]
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const OUT = path.join(process.cwd(), 'scripts', 'shots');
const FIXTURES = path.join(process.cwd(), 'scripts', 'fixtures');

const CHROME =
  process.env.CHROME_PATH ??
  ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(Boolean);

/** Pull the preview canvas out of the page as a real PNG. */
async function grabCanvas(page, name) {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    return canvas ? canvas.toDataURL('image/png') : null;
  });
  if (!dataUrl) throw new Error(`no canvas for ${name}`);
  await writeFile(path.join(OUT, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log('  ✓', name);
}

async function upload(page, ...files) {
  const input = await page.$('input[type=file]');
  await input.uploadFile(...files.map((f) => path.join(FIXTURES, f)));
  await page.waitForFunction(
    () => !document.body.innerText.includes('Upload a photo'),
    { timeout: 15000 },
  );
  // One frame for the render, one for the idle-time export.
  await new Promise((r) => setTimeout(r, 400));
}

/** Click a control by its visible label. */
async function click(page, label) {
  const handle = await page.evaluateHandle((text) => {
    const nodes = [...document.querySelectorAll('button')];
    return nodes.find((n) => n.textContent.trim().toLowerCase() === text.toLowerCase()) ?? null;
  }, label);
  const element = handle.asElement();
  if (!element) throw new Error(`no button labelled "${label}"`);
  await element.click();
  await new Promise((r) => setTimeout(r, 350));
}

async function type(page, labelText, value) {
  const handle = await page.evaluateHandle((text) => {
    const label = [...document.querySelectorAll('label')].find((l) =>
      l.textContent.trim().toLowerCase().startsWith(text.toLowerCase()),
    );
    return label?.querySelector('input') ?? null;
  }, labelText);
  const element = handle.asElement();
  if (!element) throw new Error(`no field labelled "${labelText}"`);
  await element.click();
  await element.evaluate((el) => {
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await element.type(value, { delay: 8 });
  await new Promise((r) => setTimeout(r, 350));
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--font-render-hinting=none', '--force-color-profile=srgb'],
});

await mkdir(OUT, { recursive: true });

try {
  const page = await browser.newPage();
  page.on('console', (m) => m.type() === 'error' && console.log('  [console]', m.text()));
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message));

  /* ---------- desktop ---------- */
  await page.setViewport({ width: 1440, height: 1200, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 600));
  await page.screenshot({ path: path.join(OUT, '00-landing.png'), fullPage: true });
  console.log('  ✓ 00-landing.png');

  console.log('\nBuilder Pass');
  await upload(page, 'landscape-offcentre.jpg');
  await type(page, 'Name', 'Santhosh Kumar');
  await type(page, 'Stack', 'Full-stack');
  await type(page, 'X handle', '@santhoshbuilds');
  await grabCanvas(page, '01-pass-sunrise.png');

  await click(page, 'Fontainhas');
  await grabCanvas(page, '02-pass-fontainhas.png');
  await click(page, 'Midnight');
  await grabCanvas(page, '03-pass-midnight.png');
  await click(page, 'Sunrise');

  console.log('\nPFP frames');
  await click(page, 'PFP Frame');
  await grabCanvas(page, '04-pfp-sunrise.png');
  await click(page, 'Azulejo');
  await grabCanvas(page, '05-pfp-azulejo.png');
  await click(page, 'Stamp');
  await grabCanvas(page, '06-pfp-stamp.png');

  console.log('\nOther aspect ratios (auto-framing)');
  await click(page, 'Sunrise');
  await upload(page, 'portrait-tall.jpg');
  await grabCanvas(page, '07-pfp-tall-source.png');
  await upload(page, 'square-offcentre.jpg');
  await grabCanvas(page, '08-pfp-square-source.png');

  console.log('\nTeam frame');
  await click(page, 'Builder Pass');
  await upload(page, 'landscape-offcentre.jpg');
  await type(page, 'Name', 'Santhosh');
  await click(page, '+ Teammate');
  await upload(page, 'teammate-a.jpg');
  await type(page, 'Name', 'Ravi');
  await click(page, '+ Teammate');
  await upload(page, 'teammate-b.jpg');
  await type(page, 'Name', 'Meera');
  await grabCanvas(page, '09-team.png');
  await page.screenshot({ path: path.join(OUT, '10-desktop-team-ui.png'), fullPage: true });
  console.log('  ✓ 10-desktop-team-ui.png');

  /* ---------- bake the site's own OG image ---------- */
  // Uses the same canvas engine as the frames, so the marketing preview can
  // never drift from the product.
  const brandPage = await browser.newPage();
  await brandPage.setViewport({ width: 1400, height: 900 });
  await brandPage.goto(`${BASE}/brand-og`, { waitUntil: 'networkidle0' });
  await brandPage.waitForSelector('[data-ready="true"] canvas', { timeout: 15000 });
  const brandOg = await brandPage.evaluate(() =>
    document.querySelector('canvas').toDataURL('image/jpeg', 0.92),
  );
  await writeFile(
    path.join(process.cwd(), 'public', 'og.jpg'),
    Buffer.from(brandOg.split(',')[1], 'base64'),
  );
  await writeFile(path.join(OUT, '16-brand-og.jpg'), Buffer.from(brandOg.split(',')[1], 'base64'));
  await brandPage.close();
  console.log('  ✓ public/og.jpg');

  /* ---------- the real share flow ---------- */
  // Exercises renderOgCard -> /api/publish -> /p/[id], and checks the OG tags
  // actually point at the stored graphic. This is the requirement most likely
  // to be quietly broken, so it gets tested rather than eyeballed.
  console.log('\nShare flow');
  await click(page, 'PFP Frame');
  await new Promise((r) => setTimeout(r, 400));

  // window.open would launch a real tab; stub it and capture the intent URL.
  await page.evaluate(() => {
    window.__intent = null;
    window.open = () => ({
      location: {
        set href(value) {
          window.__intent = value;
        },
      },
      close() {},
    });
    // Force the publish path even where the headless browser claims file share.
    navigator.canShare = () => false;
  });

  await click(page, 'Share to X');
  await page.waitForFunction(() => window.__intent !== null, { timeout: 20000 });
  const intent = await page.evaluate(() => window.__intent);
  const shareUrl = new URL(decodeURIComponent(new URL(intent).searchParams.get('url')));
  console.log('  ✓ intent ->', intent.slice(0, 72) + '…');
  console.log('  ✓ share page ->', shareUrl.pathname);

  const sharePage = await browser.newPage();
  await sharePage.goto(shareUrl.href, { waitUntil: 'networkidle0' });
  const og = await sharePage.evaluate(() => ({
    card: document.querySelector('meta[name="twitter:card"]')?.content,
    image:
      document.querySelector('meta[property="og:image"]')?.content ??
      document.querySelector('meta[name="twitter:image"]')?.content,
    title: document.querySelector('meta[property="og:title"]')?.content,
  }));
  console.log('  ✓ og:title  ', og.title);
  console.log('  ✓ card type ', og.card);
  console.log('  ✓ og:image  ', og.image);

  const imageResponse = await sharePage.goto(og.image);
  const bytes = (await imageResponse.buffer()).length;
  console.log(
    `  ${imageResponse.status() === 200 ? '✓' : '✗'} og:image fetch ${imageResponse.status()} ` +
      `${imageResponse.headers()['content-type']} ${(bytes / 1024).toFixed(0)}KB`,
  );
  await writeFile(path.join(OUT, '14-og-card.jpg'), await imageResponse.buffer());
  console.log('  ✓ 14-og-card.jpg');

  await sharePage.goto(shareUrl.href, { waitUntil: 'networkidle0' });
  await sharePage.setViewport({ width: 1100, height: 1000 });
  await sharePage.screenshot({ path: path.join(OUT, '15-share-page.png'), fullPage: true });
  console.log('  ✓ 15-share-page.png');
  await sharePage.close();

  /* ---------- mobile ---------- */
  console.log('\nMobile');
  const mobile = await browser.newPage();
  await mobile.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await mobile.goto(BASE, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 600));
  await mobile.screenshot({ path: path.join(OUT, '11-mobile-top.png') });
  console.log('  ✓ 11-mobile-top.png');

  const input = await mobile.$('input[type=file]');
  await input.uploadFile(path.join(FIXTURES, 'portrait-tall.jpg'));
  await new Promise((r) => setTimeout(r, 1200));
  await mobile.screenshot({ path: path.join(OUT, '12-mobile-filled.png') });
  console.log('  ✓ 12-mobile-filled.png');
  await mobile.screenshot({ path: path.join(OUT, '13-mobile-full.png'), fullPage: true });
  console.log('  ✓ 13-mobile-full.png');
} finally {
  await browser.close();
}

console.log('\nShots in', OUT);
