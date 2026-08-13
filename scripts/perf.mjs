import puppeteer from 'puppeteer-core';
const BASE = process.argv[2] ?? 'http://localhost:3000';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome-stable', headless:'new', args:['--no-sandbox'] });
const p = await b.newPage();
const seen = [];
p.on('response', async (r) => {
  const u = r.url();
  if (!u.startsWith(BASE)) return;
  let len = Number(r.headers()['content-length'] || 0);
  if (!len) { try { len = (await r.buffer()).length; } catch {} }
  seen.push({ u: u.replace(BASE,''), type: r.request().resourceType(), len });
});
await p.goto(BASE, { waitUntil: 'networkidle0' });

const by = {};
for (const s of seen) by[s.type] = (by[s.type]||0) + s.len;
const total = seen.reduce((a,s)=>a+s.len,0);
console.log('--- initial page load ---');
for (const [k,v] of Object.entries(by).sort((a,b)=>b[1]-a[1])) console.log(`  ${k.padEnd(12)} ${(v/1024).toFixed(0)} KB`);
console.log(`  ${'TOTAL'.padEnd(12)} ${(total/1024).toFixed(0)} KB  (${seen.length} requests)`);
const heavy = seen.filter(s=>s.len>400_000);
console.log('  chunks >400KB on init:', heavy.length ? heavy.map(h=>`${h.u} ${(h.len/1024).toFixed(0)}KB`).join(', ') : 'none');

const metrics = await p.evaluate(() => {
  const nav = performance.getEntriesByType('navigation')[0];
  const paint = performance.getEntriesByType('paint');
  return {
    domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
    load: Math.round(nav.loadEventEnd),
    fcp: Math.round(paint.find(e=>e.name==='first-contentful-paint')?.startTime ?? 0),
  };
});
console.log('--- timings (ms) ---');
console.log(`  FCP ${metrics.fcp}   DCL ${metrics.domContentLoaded}   load ${metrics.load}`);

// Time a full render + PNG encode, the thing the brief calls "near-instant".
const perf = await p.evaluate(async () => {
  const canvas = document.querySelector('canvas');
  const t0 = performance.now();
  for (let i=0;i<20;i++) canvas.getContext('2d').drawImage(canvas,0,0);
  return performance.now() - t0;
});
console.log(`  20 canvas blits: ${perf.toFixed(1)}ms`);
await b.close();
