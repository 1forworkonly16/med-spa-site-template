// Fill a niche template with one business's data.
// Usage: node _system/build.mjs <nicheDir> <businessJson> [--out <dir>] [--standalone]
//
// Output layout (hostable as-is):
//   out/<niche>/_assets/…              fonts + images, shared by every business in the niche
//   out/<niche>/<slug>/index.html      the personalised one-pager
//   out/<niche>/<slug>/{services,about,contact}.html
import { readFile, writeFile, mkdir, cp, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, basename } from 'node:path';

// ---------------------------------------------------------------- template engine

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);

const get = (ctx, path) =>
  path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), ctx);

// Empty string, null, undefined, empty array and false all read as "absent" so
// templates can use {{#if x}} for every graceful-degradation rule.
const truthy = (v) =>
  v != null && v !== '' && v !== false && !(Array.isArray(v) && v.length === 0);

// Find the span of a {{#name path}} … {{/name}} block, honouring nesting.
function matchBlock(tpl, from) {
  const open = /\{\{#(if|unless|each)\s+([\w.@]+)\}\}/g;
  open.lastIndex = from;
  const start = open.exec(tpl);
  if (!start) return null;

  const [, kind, path] = start;
  const bodyStart = open.lastIndex;
  const scan = /\{\{#(?:if|unless|each)\s+[\w.@]+\}\}|\{\{\/(?:if|unless|each)\}\}/g;
  scan.lastIndex = bodyStart;

  let depth = 1;
  let m;
  while ((m = scan.exec(tpl))) {
    depth += m[0].startsWith('{{#') ? 1 : -1;
    if (depth === 0) {
      return {
        kind,
        path,
        outerStart: start.index,
        body: tpl.slice(bodyStart, m.index),
        outerEnd: scan.lastIndex,
      };
    }
  }
  throw new Error(`unclosed {{#${kind} ${path}}}`);
}

// Expand {{> name}} includes before parsing blocks, so nav/footer markup lives
// in one file per niche instead of being copied across four pages.
function expandPartials(tpl, partials, depth = 0) {
  if (depth > 8) throw new Error('partial include nested too deep (cycle?)');
  return tpl.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (whole, name) => {
    if (!(name in partials)) throw new Error(`unknown partial {{> ${name}}}`);
    return expandPartials(partials[name], partials, depth + 1);
  });
}

function render(tpl, ctx) {
  let out = '';
  let cursor = 0;

  for (;;) {
    const block = matchBlock(tpl, cursor);
    if (!block) break;

    out += interpolate(tpl.slice(cursor, block.outerStart), ctx);
    const value = get(ctx, block.path);

    if (block.kind === 'each') {
      const items = Array.isArray(value) ? value : [];
      out += items
        .map((item, i) =>
          render(block.body, {
            ...ctx,
            ...(item && typeof item === 'object' ? item : { this: item }),
            '@index': i,
            // Zero-padded ordinal — several donors number their sections 01, 02, 03.
            '@number': String(i + 1).padStart(2, '0'),
            '@first': i === 0,
            '@last': i === items.length - 1,
          }),
        )
        .join('');
    } else if ((block.kind === 'if') === truthy(value)) {
      out += render(block.body, ctx);
    }

    cursor = block.outerEnd;
  }

  return out + interpolate(tpl.slice(cursor), ctx);
}

function interpolate(str, ctx) {
  return str.replace(/\{\{(!)?\s*([\w.@]+)\s*\}\}/g, (whole, raw, path) => {
    const v = get(ctx, path);
    if (v == null) return '';
    return raw ? String(v) : esc(v);
  });
}

// ---------------------------------------------------------------- data assembly

// Deep-merge business data over niche defaults; null/'' in the business file means
// "not supplied", so the default survives.
function merge(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over ?? {})) {
    if (v === null || v === undefined || v === '') continue;
    out[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge(base?.[k] ?? {}, v) : v;
  }
  return out;
}

const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-');

// Stable hash so a given business always gets the same image rotation and accent.
// FNV-1a alone is not usable here: its lowest bit is just the parity of the input
// characters, so `hash % 2` lands ~80/20 across real business names. The murmur3
// fmix32 finaliser avalanches those bits before we take a modulo.
const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return h >>> 0;
};

// ---------------------------------------------------------------- main

const args = process.argv.slice(2);
const outFlag = args.indexOf('--out');
const outRoot = outFlag === -1 ? 'out' : args[outFlag + 1];
// Self-contained output: fonts and images are copied into the business folder
// instead of being shared across the niche, so one prospect directory deploys
// to any static host on its own. Costs ~2MB per prospect; buys a handoff that
// cannot arrive unstyled because someone forgot to upload _assets.
const standalone = args.includes('--standalone');
const [nicheDir, businessFile] = args.filter(
  (a, i) => a !== '--standalone' && (outFlag === -1 || (i !== outFlag && i !== outFlag + 1)),
);

if (!nicheDir || !businessFile) {
  console.error('usage: node _system/build.mjs <nicheDir> <businessJson> [--out <dir>] [--standalone]');
  process.exit(1);
}

const readJson = async (p, fallback = {}) =>
  existsSync(p) ? JSON.parse(await readFile(p, 'utf8')) : fallback;

const strings = await readJson(join(nicheDir, 'strings.json'));
const input = await readJson(businessFile);
const manifest = await readJson(join(nicheDir, 'assets', 'manifest.json'), { rotations: [{}] });

const nicheName = basename(nicheDir).replace(/^\d+-/, '');
const data = merge(strings, input);
const business = data.business ?? {};
const name = business.name ?? 'Your Business';

const slug = data.meta?.slug ?? slugify(name);
const seed = hash(name);
const rotations = manifest.rotations?.length ? manifest.rotations : [{}];
const rotation = data.theme?.rotation ?? seed % rotations.length;

// Services degrade in two stages: no list at all falls back to the niche's
// generic set, and a service with no blurb gets one keyed by its own name
// (case- and punctuation-insensitive) before falling back to a generic line.
const blurbKey = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
const blurbBook = Object.fromEntries(
  Object.entries(strings.serviceBlurbs ?? {}).map(([k, v]) => [blurbKey(k), v]),
);

const services = (business.services?.length ? business.services : strings.defaultServices ?? []).map(
  (s) => ({
    ...s,
    blurb: s.blurb || blurbBook[blurbKey(s.name)] || strings.serviceBlurbFallback || null,
  }),
);
business.services = services;

// Manifest paths stay layout-agnostic ("img/r0-hero.webp"); the shared-asset
// prefix is applied here so the templates never hard-code the output layout.
const ASSET_BASE = '../_assets/';
const img = Object.fromEntries(
  Object.entries(rotations[rotation] ?? {}).map(([k, v]) => [
    k,
    typeof v === 'string' && !/^(https?:|data:|\/|\.\.)/.test(v) ? ASSET_BASE + v : v,
  ]),
);

const ctx = {
  ...data,
  business,
  img,
  meta: { lang: 'en', ...data.meta, slug, year: new Date().getFullYear() },
  theme: { ...data.theme, accent: data.theme?.accent ?? strings.theme?.accent ?? null },
  // Derived conveniences the templates lean on.
  derived: {
    // Only real words — '&', '+' and 'and' must not become initials.
    initials: name.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w) && !/^(and|the|of|for)$/i.test(w))
      .slice(0, 2).map((w) => w[0].toUpperCase()).join(''),
    tel: business.phone ? String(business.phone).replace(/[^\d+]/g, '') : null,
    emergencyTel: business.emergency_phone ? String(business.emergency_phone).replace(/[^\d+]/g, '') : null,
    location: [business.city, business.region].filter(Boolean).join(', ') || null,
  },
};

// Gallery captions describe specific photographs, so they have to follow the
// rotation — otherwise a caption reading "Treatment room" ends up over a shot
// of the waiting area. Copy still lives in strings.json (so a niche is still
// translated by editing one file); it is just keyed by rotation. Niches whose
// captions work for every rotation can omit galleryCaps entirely.
const caps = strings.galleryCaps?.[rotation];
if (Array.isArray(caps)) {
  ctx.copy = { ...ctx.copy };
  caps.forEach((c, i) => { ctx.copy[`galleryCap${i + 1}`] = c; });
}

// Styles are inlined so each page is one self-contained file. Fonts and images
// stay external and shared, so every business in a niche hits the same cached
// asset URLs. Relative url() references are rewritten to that shared path.
const cssParts = [];
for (const f of [
  join('_system', 'tokens.css'),
  join(nicheDir, 'assets', 'fonts.css'),
  join(nicheDir, 'theme.css'),
]) {
  if (existsSync(f)) cssParts.push(await readFile(f, 'utf8'));
}
ctx.styles = cssParts
  .join('\n')
  .replace(/url\((['"]?)(?!data:|https?:|\/|\.\.)/g, `url($1${ASSET_BASE}`);

const outDir = join(outRoot, nicheName, slug);
const assetsSrc = join(nicheDir, 'assets');
const assetsOut = standalone ? join(outDir, 'assets') : join(outRoot, nicheName, '_assets');

await mkdir(outDir, { recursive: true });
if (existsSync(assetsSrc)) await cp(assetsSrc, assetsOut, { recursive: true });

// Files prefixed with _ are partials (_nav.html -> {{> nav}}), not pages.
const htmlFiles = (await readdir(nicheDir)).filter((f) => f.endsWith('.html'));
const partials = Object.fromEntries(
  await Promise.all(
    htmlFiles
      .filter((f) => f.startsWith('_'))
      .map(async (f) => [f.slice(1, -5), await readFile(join(nicheDir, f), 'utf8')]),
  ),
);

const pages = htmlFiles.filter((f) => !f.startsWith('_'));
if (!pages.length) {
  console.error(`no .html templates found in ${nicheDir}`);
  process.exit(1);
}

for (const page of pages) {
  const tpl = await readFile(join(nicheDir, page), 'utf8');
  let html = render(expandPartials(tpl, partials), ctx);
  // ASSET_BASE is not the only producer of this prefix — every page head also
  // carries a hardcoded favicon <link>. Rewriting the rendered string catches
  // both, and keeps one code path instead of two asset-base regimes.
  if (standalone) html = html.split(ASSET_BASE).join('assets/');
  await writeFile(join(outDir, page), html, 'utf8');
}

// Any token left unresolved is a template bug — surface it rather than shipping "{{".
const leftovers = new Set();
for (const page of pages) {
  const html = await readFile(join(outDir, page), 'utf8');
  for (const m of html.matchAll(/\{\{[^}]*\}\}/g)) leftovers.add(`${page}: ${m[0]}`);
}

console.log(`built ${pages.length} page(s) → ${outDir}`);
console.log(`  business: ${name}   rotation: ${rotation}/${rotations.length}   assets: ${standalone ? 'self-contained' : 'shared'}`);
if (leftovers.size) {
  console.error('\nUNRESOLVED TOKENS:\n  ' + [...leftovers].join('\n  '));
  process.exitCode = 1;
}
