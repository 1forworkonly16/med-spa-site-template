#!/usr/bin/env node
// Fill the medspa template with one prospect's data and write a deployable site.
//
//   node make-site.mjs --data prospect.json [--out out] [--verify]
//   cat prospect.json | node make-site.mjs
//
// One JSON object is printed on stdout and nothing else, so the caller can pipe
// it straight into whatever comes next. Progress and diagnostics go to stderr.
// Exit 0 = built clean. Exit 1 = rejected, or built with a failure you must not
// send to a prospect.
//
// This wrapper exists to put three things in front of the build:
//   1. the never-fabricate rule, enforced at the front door rather than only at
//      the verify gate, because by the gate the page already exists;
//   2. a warning for fields this niche accepts but does not render, so the
//      scraper stops collecting data that changes nothing;
//   3. a machine-readable result.
import { spawn } from 'node:child_process';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const ROOT = dirname(fileURLToPath(import.meta.url));
const NICHE = 'medspa';
const PAGES = ['index.html', 'services.html', 'about.html', 'contact.html'];

// ---------------------------------------------------------------- the contract

// Fields this template actually renders. Anything absent has a defined
// behaviour — see CLAUDE.md. Types are checked, not coerced: a phone number
// arriving as a number rather than a string is a scraper bug worth surfacing.
const RENDERED = {
  'business.name': 'string',
  'business.tagline': 'string',
  'business.city': 'string',
  'business.region': 'string',
  'business.address_line': 'string',
  'business.phone': 'string',
  'business.email': 'string',
  'business.logo': 'string',
  'business.services': 'array',
  'business.service_area': 'array',
  'business.hours': 'array',
  'meta.lang': 'string',
  'meta.slug': 'string',
  'theme.rotation': 'number',
};

// Accepted so a shared pipeline can send one payload shape to every niche, but
// this template has nowhere to put them. Warned about rather than rejected.
const IGNORED = {
  'business.country': 'the location line is built from city + region only',
  'business.website': 'nothing links out; the sample is the website',
  'business.locations': 'single-site template, no locations band',
  'theme.accent': 'the palette is fixed and calibrated against the design reference',
  'business.emergency_phone': 'veterinary niche only — a number that reaches nobody is the worst error a sample can make, so it is never defaulted anywhere',
  'business.species': 'veterinary niche only',
};

// Claims about how good the business is. The sample is emailed to the studio it
// describes, so the one person guaranteed to read it is the one person who knows
// whether a number is true.
//
// In aesthetics the tempting content is exactly the forbidden content. Invented results, before/after imagery, prices and practitioner credentials all breach aesthetic-advertising rules in most jurisdictions on top of being untrue.
//
// These are not "unsupported yet"; they are never supplied. The testimonial slot
// on the page is a deliberately labelled empty strip, not a gap to fill.
const FORBIDDEN = [
  'review', 'reviews', 'rating', 'ratings', 'stars',
  'star_rating', 'score', 'testimonial', 'testimonials', 'quote',
  'quotes', 'years', 'years_in_business', 'years_experience', 'established',
  'founded', 'since', 'clients', 'client_count', 'clients_served',
  'patients', 'patient_count', 'success_rate', 'awards', 'award',
  'accreditation', 'accreditations', 'certification', 'certifications', 'credentials',
  'memberships', 'badges', 'before_after', 'team_size', 'staff_count',
  'results', 'result', 'before_after_photos', 'prices', 'price',
  'packages', 'pricing', 'downtime', 'fda_approved', 'clinically_proven',
  'practitioner', 'practitioners', 'qualifications',
];

// ---------------------------------------------------------------- arguments

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const value = (name) => {
  const i = argv.indexOf(name);
  return i === -1 ? null : argv[i + 1] ?? null;
};

if (flag('--help') || flag('-h')) {
  process.stderr.write(
    'usage: node make-site.mjs --data <prospect.json> [--out <dir>] [--verify]\n' +
      '       cat prospect.json | node make-site.mjs\n\n' +
      '  --data <file>   prospect data; omit to read JSON from stdin\n' +
      '  --out <dir>     output root (default: ./out)\n' +
      '  --verify        run the 20-check gate on all four pages (needs npm install)\n',
  );
  process.exit(0);
}

const dataPath = value('--data');
const outRoot = resolve(process.cwd(), value('--out') ?? 'out');
const wantVerify = flag('--verify');

// ---------------------------------------------------------------- validation

const CONTAINERS = ['business', 'meta', 'theme'];

const errors = [];
const warnings = [];

const typeOf = (v) => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);
const get = (o, path) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);

// Walk every key in the payload, at any depth, so a forbidden field cannot be
// smuggled in by nesting it somewhere the flat checks do not look.
function* walk(node, trail = []) {
  if (node === null || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const [i, v] of node.entries()) yield* walk(v, [...trail, String(i)]);
    return;
  }
  for (const [k, v] of Object.entries(node)) {
    yield { key: k, path: [...trail, k].join('.'), value: v };
    yield* walk(v, [...trail, k]);
  }
}

function validate(data) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    errors.push('payload must be a JSON object');
    return;
  }

  const name = get(data, 'business.name');
  if (typeof name !== 'string' || !name.trim()) {
    errors.push('business.name is required and must be a non-empty string — it is the only field with no fallback');
  }

  for (const { key, path, value: v } of walk(data)) {
    if (key.startsWith('_')) continue; // _comment and friends are documentation

    if (FORBIDDEN.includes(key.toLowerCase())) {
      errors.push(
        `${path} — this template never renders claims about the business (reviews, ratings, years, counts, results, credentials). ` +
          'Remove the key from the payload; see CLAUDE.md → Never fabricate.',
      );
      continue;
    }

    if (path in IGNORED) {
      if (v !== null && v !== undefined && v !== '') warnings.push(`${path} ignored — ${IGNORED[path]}`);
      continue;
    }

    if (path in RENDERED) {
      // null / '' mean "not supplied, use the niche default" and are always legal.
      if (v === null || v === '') continue;
      const want = RENDERED[path];
      const got = typeOf(v);
      if (got !== want) errors.push(`${path} must be ${want === 'array' ? 'an' : 'a'} ${want}, got ${got}`);
      continue;
    }

    // Only complain one level deep. The three containers are expected, array
    // indices are not keys, and the inside of a service object is checked below.
    const parts = path.split('.');
    const unknown =
      (parts.length === 1 && !CONTAINERS.includes(key)) ||
      (parts.length === 2 && CONTAINERS.includes(parts[0]));
    if (unknown) warnings.push(`${path} is not part of this template's contract and was ignored`);
  }

  const services = get(data, 'business.services');
  if (Array.isArray(services)) {
    services.forEach((s, i) => {
      if (s === null || typeof s !== 'object' || Array.isArray(s)) {
        errors.push(`business.services[${i}] must be an object like { "name": "...", "blurb": null }`);
        return;
      }
      if (typeof s.name !== 'string' || !s.name.trim()) {
        errors.push(`business.services[${i}].name is required and must be a non-empty string`);
      }
      if (s.blurb != null && typeof s.blurb !== 'string') {
        errors.push(`business.services[${i}].blurb must be a string or null`);
      }
    });
    if (services.length > 8) {
      warnings.push(`${services.length} services supplied — the layout is designed for 3-6 and gets long past 8`);
    }
  }

  const area = get(data, 'business.service_area');
  if (Array.isArray(area) && area.some((a) => typeof a !== 'string')) {
    errors.push('business.service_area must be an array of strings');
  }
}

// ---------------------------------------------------------------- helpers

const readStdin = async () => {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
};

const run = (cmd, args, opts = {}) =>
  new Promise((res) => {
    const p = spawn(cmd, args, { ...opts, stdio: ['ignore', 'pipe', 'pipe'], shell: false });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => res({ code, out, err }));
    p.on('error', (e) => res({ code: -1, out, err: String(e) }));
  });

const freePort = () =>
  new Promise((res, rej) => {
    const s = createServer();
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => res(port));
    });
  });

const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-');

const die = (errs, extra = {}) => {
  process.stdout.write(JSON.stringify({ ok: false, errors: errs, warnings, ...extra }, null, 2) + '\n');
  process.exit(1);
};

// ---------------------------------------------------------------- main

let raw;
try {
  raw = dataPath ? await readFile(resolve(process.cwd(), dataPath), 'utf8') : await readStdin();
} catch (e) {
  die([`cannot read prospect data: ${e.message}`]);
}
if (!raw || !raw.trim()) {
  die(['no prospect data — pass --data <file> or pipe JSON on stdin']);
}

let data;
try {
  data = JSON.parse(raw);
} catch (e) {
  die([`prospect data is not valid JSON: ${e.message}`]);
}

validate(data);
if (errors.length) die(errors);

// build.mjs resolves _system/tokens.css relative to the working directory, so it
// is run from the package root regardless of where the caller invoked us.
const tmpData = join(ROOT, '.make-site-input.json');
await writeFile(tmpData, JSON.stringify(data), 'utf8');

const build = await run(process.execPath, [
  join('_system', 'build.mjs'),
  join('niches', '01-medspa'),
  tmpData,
  '--out',
  outRoot,
  '--standalone',
], { cwd: ROOT });

await rm(tmpData, { force: true });
process.stderr.write(build.out + build.err);

if (build.code !== 0) {
  const unresolved = build.err.includes('UNRESOLVED TOKENS');
  die([
    unresolved
      ? 'the build left unresolved {{tokens}} in the output — a template bug, not a data problem. The files were written but must not be sent.'
      : `build.mjs exited ${build.code}`,
    ...build.err.split('\n').filter((l) => l.trim().startsWith('{{') || l.includes('.html:')),
  ]);
}

const slug = get(data, 'meta.slug') || slugify(get(data, 'business.name'));
const dir = join(outRoot, NICHE, slug);
const rotation = Number(/rotation: (\d+)/.exec(build.out)?.[1] ?? 0);

// ---------------------------------------------------------------- verify

let verifyResult = { ran: false };

if (wantVerify) {
  const port = await freePort();
  const server = spawn(process.execPath, [join(ROOT, '_system', 'serve.mjs'), String(port)], {
    cwd: outRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((res) => {
    server.stdout.once('data', res);
    setTimeout(res, 2000);
  });

  let passed = 0;
  let total = 0;
  const failures = [];

  for (const page of PAGES) {
    const url = `http://localhost:${port}/${NICHE}/${slug}/${page}`;
    const v = await run(process.execPath, [join(ROOT, '_system', 'verify.mjs'), url], { cwd: ROOT });

    if (/ERR_MODULE_NOT_FOUND|Cannot find package/.test(v.err)) {
      server.kill();
      die(['--verify needs puppeteer: run `npm install` in the package root first'], {
        slug,
        dir,
      });
    }
    const m = /(\d+)\/(\d+) checks passed/.exec(v.out);
    if (m) {
      passed += Number(m[1]);
      total += Number(m[2]);
    }
    if (v.code !== 0) {
      failures.push(
        ...v.out.split('\n').filter((l) => l.includes('FAIL')).map((l) => `${page}: ${l.trim()}`),
      );
    }
  }

  server.kill();
  verifyResult = { ran: true, passed, total, failures };

  if (failures.length) {
    die(
      [
        'verify failed — do not send this sample.',
        ...failures,
        'If a check fired on the prospect\'s own marketing copy (e.g. "25 years", "500+ clients"), remove the claim from the data. Do not weaken the check.',
      ],
      { slug, dir, verify: verifyResult },
    );
  }
}

process.stdout.write(
  JSON.stringify(
    {
      ok: true,
      slug,
      dir,
      pages: PAGES,
      rotation,
      standalone: true,
      warnings,
      verify: verifyResult,
    },
    null,
    2,
  ) + '\n',
);
