/**
 * Checks that Share to X really writes the PNG to the clipboard.
 *
 * The screenshot harness stubs navigator.clipboard, which proves ordering but
 * not that the write is accepted. This drives a real, focused browser, clicks
 * the real button, and wraps the real `clipboard.write` to see what it returns.
 *
 * Three traps, each of which looks exactly like an application bug:
 *
 *   • Headless Chrome has no clipboard backend — every write fails.
 *   • The page must be focused. Chrome rejects writes from an unfocused
 *     document, and a Puppeteer window sits unfocused unless you bringToFront.
 *   • Granting clipboard permissions over CDP *denies* image writes: an
 *     explicit grant list denies everything omitted, and Puppeteer's
 *     'clipboard-write' maps only to the sanitized variant. Real user
 *     activation from a real click is what authorises this, so grant nothing.
 *
 * What this cannot check: whether the bytes reach the OS clipboard. Chrome
 * launched this way doesn't surface its selection to wl-paste, so that last hop
 * needs a human with a real browser.
 *
 *   node scripts/serve.mjs node scripts/clipboard-check.mjs
 */

import puppeteer from 'puppeteer-core';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const CHROME = process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable';

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: false,
  args: ['--no-sandbox'],
});

try {
  const page = await browser.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.bringToFront();

  const input = await page.$('input[type=file]');
  await input.uploadFile('scripts/fixtures/portrait-tall.jpg');
  await page.waitForFunction(() => !document.body.innerText.includes('Upload a photo'), {
    timeout: 15000,
  });
  await new Promise((r) => setTimeout(r, 1200));

  await page.evaluate(() => {
    // Stub only the tab, so no real X window opens. The clipboard stays real.
    window.open = () => ({ closed: false, opener: null, location: {}, close() {} });

    window.__probe = null;
    const real = navigator.clipboard.write.bind(navigator.clipboard);
    navigator.clipboard.write = async (items) => {
      const probe = {
        activation: navigator.userActivation?.isActive,
        focused: document.hasFocus(),
        types: items?.[0]?.types,
      };
      try {
        await real(items);
        probe.result = 'ok';
        window.__probe = probe;
      } catch (error) {
        probe.result = `${error.name}: ${error.message}`;
        window.__probe = probe;
        throw error;
      }
    };
  });

  const button = await page.evaluateHandle(() =>
    [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Share to X'),
  );
  await button.asElement().click();
  await page.waitForSelector('[role="status"]', { timeout: 20000 });

  const probe = await page.evaluate(() => window.__probe);
  const label = await page.evaluate(
    () => document.querySelector('[role="status"]')?.innerText.split('\n')[0],
  );

  const ok = probe?.result === 'ok' && probe.types?.includes('image/png');
  console.log(`  ${probe?.focused ? '✓' : '✗'} focused    document had focus at write time`);
  console.log(`  ${probe?.activation ? '✓' : '✗'} activation user gesture still active`);
  console.log(`  ${probe?.types?.includes('image/png') ? '✓' : '✗'} type       ${probe?.types}`);
  console.log(`  ${probe?.result === 'ok' ? '✓' : '✗'} write      ${probe?.result}`);
  console.log(`  ${label?.includes('COPIED') ? '✓' : '✗'} panel      ${label}`);
  console.log(ok ? '\n✓ clipboard write accepted' : '\n✗ clipboard write rejected');
  process.exitCode = ok ? 0 : 1;
} finally {
  await browser.close();
}
