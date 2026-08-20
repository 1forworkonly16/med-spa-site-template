// Capture a page for design review + the email preview image.
// Usage: node _system/screenshot.mjs <url> [label] [--preview-out <path>]
//
// Emits into ./temporary screenshots/ (auto-incremented, never overwritten):
//   screenshot-N-<label>-desktop.png   full page @1440
//   screenshot-N-<label>-mobile.png    full page @390
//   screenshot-N-<label>-preview.png   1200x750 crop of the top, for the email body
import puppeteer from 'puppeteer';
import { readdir, mkdir, copyFile } from 'node:fs/promises';
import { join } from 'node:path';

const SHOT_DIR = 'temporary screenshots';
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };
const PREVIEW = { width: 1200, height: 750 };

const args = process.argv.slice(2);
const previewFlag = args.indexOf('--preview-out');
const previewOut = previewFlag === -1 ? null : args[previewFlag + 1];
const positional = args.filter((a, i) => previewFlag === -1 || (i !== previewFlag && i !== previewFlag + 1));
const [url, label] = positional;

if (!url) {
  console.error('usage: node _system/screenshot.mjs <url> [label] [--preview-out <path>]');
  process.exit(1);
}

// Find the next free index so earlier passes stay available for comparison.
async function nextIndex() {
  await mkdir(SHOT_DIR, { recursive: true });
  const files = await readdir(SHOT_DIR);
  const used = files
    .map((f) => /^screenshot-(\d+)/.exec(f))
    .filter(Boolean)
    .map((m) => Number(m[1]));
  return used.length ? Math.max(...used) + 1 : 1;
}

// Fonts and lazy images must be settled or the capture lies about the design.
async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      img.loading = 'eager';
    });
    await Promise.all(
      [...document.images]
        .filter((img) => !img.complete)
        .map((img) => new Promise((r) => { img.onload = img.onerror = r; })),
    );
    window.scrollTo(0, 0);
  });
  await new Promise((r) => setTimeout(r, 250));
}

const browser = await puppeteer.launch({ headless: 'new' });
const page = await browser.newPage();

// Freeze animation so repeated passes are byte-comparable.
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);

// Surface anything the page fails to load — a 404 font or image is invisible in a PNG.
const failures = new Set();
page.on('requestfailed', (r) => failures.add(`${r.url()} (${r.failure()?.errorText})`));
page.on('response', (r) => { if (r.status() >= 400) failures.add(`${r.url()} (HTTP ${r.status()})`); });

const n = await nextIndex();
const stem = label ? `screenshot-${n}-${label}` : `screenshot-${n}`;
const written = [];

for (const [name, vp, fullPage] of [
  ['desktop', DESKTOP, true],
  ['mobile', MOBILE, true],
  ['preview', PREVIEW, false],
]) {
  await page.setViewport({ ...vp, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });
  await settle(page);

  const path = join(SHOT_DIR, `${stem}-${name}.png`);
  await page.screenshot({ path, fullPage });
  written.push(path);

  if (name === 'preview' && previewOut) {
    await copyFile(path, previewOut);
    written.push(previewOut);
  }
}

await browser.close();
console.log(written.join('\n'));
if (failures.size) {
  console.error('\nFAILED REQUESTS:\n' + [...failures].join('\n'));
  process.exitCode = 1;
}
