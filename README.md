# Med spa sample-site template

Give it a prospect's details, get back a four-page website built for that
studio — home, treatments, about, contact. Designed for cold outreach, where every
prospect receives a sample made for their own business.

Requires Node 20 or newer. Nothing else, unless you want the checks.

## Sixty-second start

```bash
node make-site.mjs --data examples/maren-vale.json
```

That writes `out/medspa/maren-vale/`. Open `index.html` in a browser, or serve
the folder:

```bash
node _system/serve.mjs 4173
# http://localhost:4173/out/medspa/maren-vale/
```

Then try the other two fixtures. `examples/minimal.json` carries nothing but a
name and still produces a complete site — that shows you how much your scraper
is allowed to miss. `examples/awkward.json` is the stress case: a long trading
name, more treatments than the layout expects, and most optional fields absent.

## Your own data

Copy an example and edit it. The full contract is in `data.schema.json`; the
short version is that **only `business.name` is required** and everything else
falls back to a sensible default.

Leave `blurb` as `null` and the template supplies well-written copy for common
treatments. That is usually better than anything scraped.

## Checking before you send

```bash
npm install                                       # one time, for the checks
node make-site.mjs --data prospect.json --verify
```

On npm 11 the install prints a warning that puppeteer's install script was
blocked, which is what downloads Chrome. If the checks then fail saying Chrome
cannot be found, run `npx puppeteer browsers install chrome` once.

`--verify` runs twenty checks on all four pages — accessibility, no broken
assets, no horizontal scroll, and no fabricated claims in the copy. Exit code 0
means safe to send. **Exit 1 means do not send**, even though the files were
written.

For the outreach email itself:

```bash
node _system/screenshot.mjs http://localhost:4173/out/medspa/<slug>/ <label> \
  --preview-out preview.png
```

## Hosting

Each prospect folder is self-contained — it carries its own fonts and images.
Upload the **whole folder** to any static host (Netlify drop, Vercel, S3, a
subfolder on your own server). No build step, no dependencies, nothing external
is fetched at runtime.

Uploading only the HTML files gives an unstyled page. That is the one mistake
worth remembering.

## Automation

`make-site.mjs` reads JSON from `--data` or from stdin and prints one JSON
object on stdout, so it drops into a pipeline directly:

```bash
cat prospect.json | node make-site.mjs --verify
```

Diagnostics go to stderr, so stdout stays parseable. On rejection you get
`{"ok": false, "errors": [...]}` and exit 1.

## The one rule

Nothing about the prospect gets invented — no reviews, ratings, years in
business, client counts, credentials, or claims about the premises. The build
rejects payloads containing them and the verify step fails pages containing
them.

The empty testimonial strip on the page is deliberate, and says so in its own
copy: left empty rather than filled with invented quotes, and it displays their
real reviews once the site is live. It reads as honesty to the prospect, which
is worth more in a cold email than a fake five-star row.

If a check fires on a claim from the prospect's *own* website, remove it from
the data rather than disabling the check. We cannot verify it, so we do not
republish it.

## What is here

```
make-site.mjs        build one site from one JSON payload
data.schema.json     the full data contract, field by field
CLAUDE.md            working rules — read by Claude Code automatically
examples/            three fixtures: minimal, complete, awkward
niches/01-medspa/     the template: pages, styles, copy, fonts, images
_system/             build engine and check scripts
```

`niches/01-medspa/strings.json` holds every word the template renders. Adding a
blurb for a new treatment, or translating the site, is done there and nowhere else.
