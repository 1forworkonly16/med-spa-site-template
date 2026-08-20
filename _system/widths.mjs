// Horizontal-overflow sweep across the widths verify.mjs does not test.
//
// verify.mjs checks 1440 and 390 — the two extremes — and both are the widths a
// layout is usually designed at. The breakages happen in between: ~1040 is
// where long trading names break a nav, and 834/640 is where a two-column grid
// has collapsed but a bled or fixed-width element has not.
//
// Usage:
//   node _system/widths.mjs <url> [...url]
//   node _system/widths.mjs --niche dental        # all fills, all 4 pages
import puppeteer from 'puppeteer';
import { readdirSync, existsSync } from 'node:fs';

const WIDTHS = [1180, 1040, 834, 640];
const PAGES = ['', 'services.html', 'about.html', 'contact.html'];
const ORIGIN = 'http://localhost:4173';

const args = process.argv.slice(2);
if (!args.length) {
  console.error('usage: node _system/widths.mjs <url> [...url]');
  console.error('       node _system/widths.mjs --niche <name>');
  process.exit(1);
}

let urls = [];
if (args[0] === '--niche') {
  const niche = args[1];
  const dir = `out/${niche}`;
  if (!existsSync(dir)) { console.error(`no such build: ${dir}`); process.exit(1); }
  // Every directory under out/<niche>/ is one business, except the shared assets.
  for (const slug of readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== '_assets')
    .map((d) => d.name)) {
    for (const p of PAGES) urls.push(`${ORIGIN}/out/${niche}/${slug}/${p}`);
  }
} else {
  urls = args;
}

const browser = await puppeteer.launch({ headless: 'new' });
const page = await browser.newPage();

let checked = 0;
let bad = 0;
let missing = 0;

for (const url of urls) {
  for (const width of WIDTHS) {
    await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
    const res = await page.goto(url, { waitUntil: 'networkidle0' });
    // A 404 page has no horizontal overflow, so without this the sweep reports
    // PASS for pages that were never served — which is exactly what happens
    // when --niche lists slugs from a local out/ but ORIGIN points at a server
    // serving somewhere else. A silent pass on a missing page is worse than
    // no check at all.
    const status = res?.status() ?? 0;
    if (status !== 200) {
      missing++;
      checked++;
      console.log(`  MISSING   ${url.replace(ORIGIN, '')} @${width}  HTTP ${status || 'no response'}`);
      continue;
    }
    const r = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      // Name the culprits rather than just the number — a bled hero and a wide
      // table fail identically in the total but are fixed differently.
      wide: [...document.querySelectorAll('body *')]
        .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
        .slice(0, 4)
        .map((el) => el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : '')),
    }));
    checked++;
    if (r.overflow > 0) {
      bad++;
      console.log(`  OVERFLOW  ${url.replace(ORIGIN, '')} @${width}  +${r.overflow}px  via ${r.wide.join(', ')}`);
    }
  }
}

await browser.close();

const problems = bad + missing;
console.log(
  problems === 0
    ? `PASS  ${checked} page/width combinations, no horizontal overflow`
    : `FAIL  ${bad} of ${checked} combinations overflow` +
      (missing ? `, ${missing} never loaded (is the server serving this build?)` : '')
);
process.exit(problems === 0 ? 0 : 1);
