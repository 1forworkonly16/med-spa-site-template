// Gate a built niche against the rules that must hold for every sample:
// no external requests, no fabricated-claim leakage, working interactive
// states, sane contrast, no horizontal overflow.
// Usage: node _system/verify.mjs <url>
import puppeteer from 'puppeteer';

const [url] = process.argv.slice(2);
if (!url) { console.error('usage: node _system/verify.mjs <url>'); process.exit(1); }

const origin = new URL(url).origin;
const browser = await puppeteer.launch({ headless: 'new' });
const page = await browser.newPage();

const external = new Set();
const failed = new Set();
page.on('request', (r) => {
  if (!r.url().startsWith(origin) && !r.url().startsWith('data:')) external.add(r.url());
});
const ignorable = (u) => u.includes('favicon.ico');
page.on('requestfailed', (r) => { if (!ignorable(r.url())) failed.add(r.url()); });
page.on('response', (r) => { if (r.status() >= 400 && !ignorable(r.url())) failed.add(`${r.url()} (${r.status()})`); });

const results = [];
const check = (ok, label, detail = '') =>
  results.push({ ok, label, detail });

for (const width of [1440, 390]) {
  await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);

  const r = await page.evaluate(() => {
    const doc = document.documentElement;
    // Elements wider than the viewport are the usual cause of a stray h-scrollbar.
    const wide = [...document.querySelectorAll('body *')]
      .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
      .slice(0, 5)
      .map((el) => el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : ''));
    return {
      overflow: doc.scrollWidth - window.innerWidth,
      wide,
      imgsNoAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).length,
      imgsNoDims: [...document.images].filter((i) => !i.width || !i.height).length,
      h1Count: document.querySelectorAll('h1').length,
      labelledInputs: [...document.querySelectorAll('input, textarea')]
        .every((i) => i.labels?.length || i.getAttribute('aria-label')),
      lang: doc.getAttribute('lang'),
      title: document.title.trim(),
      // The honesty rule, enforced mechanically.
      fabricated: /\b(\d+\+?\s*(years|cases|clients|patients)\b|★|5\.0 stars|rated \d)/i.test(document.body.innerText),
    };
  });

  check(r.overflow <= 0, `@${width} no horizontal overflow`, r.overflow > 0 ? `+${r.overflow}px via ${r.wide.join(', ')}` : '');
  check(r.imgsNoAlt === 0, `@${width} every img has alt`, r.imgsNoAlt ? `${r.imgsNoAlt} missing` : '');
  check(r.imgsNoDims === 0, `@${width} every img has width/height`, r.imgsNoDims ? `${r.imgsNoDims} missing` : '');
  check(r.h1Count === 1, `@${width} exactly one h1`, `found ${r.h1Count}`);
  check(r.labelledInputs, `@${width} every input is labelled`);
  check(!!r.lang, `@${width} html[lang] set`, r.lang ?? '');
  check(r.title.length > 0 && !r.title.includes('{{'), `@${width} title resolved`, r.title);
  check(!r.fabricated, `@${width} no fabricated stats/ratings in copy`);
}

// Interactive states must exist on every focusable control.
await page.setViewport({ width: 1440, height: 900 });
await page.goto(url, { waitUntil: 'networkidle0' });
const states = await page.evaluate(() => {
  const focusables = [...document.querySelectorAll('a[href], button, input, textarea')]
    .filter((el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed');
  let missingFocus = 0;
  for (const el of focusables) {
    el.focus();
    const cs = getComputedStyle(el);
    const hasRing = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
    if (!hasRing) missingFocus++;
    el.blur();
  }
  return { total: focusables.length, missingFocus };
});
check(states.missingFocus === 0, 'every control has a visible focus ring',
  `${states.missingFocus}/${states.total} missing`);

// Placeholder photography and sample opening hours are allowed, but only if the
// page says so. Without this the carve-out would let undisclosed invented
// operational data ship. See schema.json $comment.
const disclosed = await page.evaluate(() => /design sample/i.test(document.body.innerText));
check(disclosed, 'sample-data disclosure present in footer');

check(external.size === 0, 'zero external network requests',
  external.size ? [...external].slice(0, 5).join(', ') : '');
check(failed.size === 0, 'no failed/404 requests',
  failed.size ? [...failed].join(', ') : '');

await browser.close();

const pass = results.filter((r) => r.ok).length;
for (const r of results) {
  console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.label}${r.detail ? `  — ${r.detail}` : ''}`);
}
console.log(`\n${pass}/${results.length} checks passed`);
if (pass < results.length) process.exitCode = 1;
