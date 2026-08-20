// Measure WCAG contrast on the small text that carries a niche accent colour.
//
// verify.mjs says it checks "sane contrast" in its header comment. It does not
// check contrast at all. That gap hid three real defects: a nav phone button
// rendering body-dark text on a dark fill in 02, 04 and 07 (.nav__links a
// out-specifies .btn), and accent-on-light-ground text below AA in 03, 04
// and 06.
//
// AA wants 4.5:1 for normal text and 3:1 for large text. Every selector below
// is small text, so 4.5 is the bar.
//
// Usage: node _system/contrast.mjs <url> [...url]
import puppeteer from 'puppeteer';
const urls = process.argv.slice(2);
const browser = await puppeteer.launch({ headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });

// getComputedStyle returns rgb(0-255) OR color(srgb 0-1 ...) depending on how
// the value was authored. Parse both, or the ratios are nonsense.
const parse = (c) => {
  const n = c.match(/-?[\d.]+/g).map(Number);
  const srgb = c.startsWith('color(');
  return n.slice(0, 3).map((v) => (srgb ? v : v / 255));
};
const lum = (c) => {
  const [r, g, b] = parse(c).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

for (const url of urls) {
  await page.goto(url, { waitUntil: 'networkidle0' });
  const rows = await page.evaluate(() => {
    const out = [];
    for (const sel of ['.nav__links .btn', '.link-arrow', '.reviews-strip__tag', '.label', '.contact-list a']) {
      const el = document.querySelector(sel);
      if (!el) continue;
      // walk up for the nearest non-transparent background
      let bgEl = el, bg = 'rgba(0, 0, 0, 0)';
      while (bgEl && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement; }
      out.push({ sel, fg: getComputedStyle(el).color, bg });
    }
    return out;
  });
  const niche = url.split('/out/')[1].split('/')[0];
  for (const r of rows) {
    const v = ratio(r.fg, r.bg);
    console.log(`${niche.padEnd(9)} ${r.sel.padEnd(22)} ${v.toFixed(2).padStart(6)}:1  ${v < 4.5 ? (v < 3 ? 'FAIL' : 'AA-large only') : 'ok'}`);
  }
}
await browser.close();
