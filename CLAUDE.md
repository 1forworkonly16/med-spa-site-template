# Med spa sample-site template

Prospect data in, a four-page personalised website out. Built for cold outreach:
each prospect receives a sample site made for their own studio, which is why the
honesty rules below are hard rules and not preferences.

The design is finished and signed off by the client. It went through a
rejection-and-redesign cycle to get there. **Your job is to supply data and run
the build — not to improve the template.**

```bash
node make-site.mjs --data prospect.json --verify
```

## Frozen paths

Do not edit:

- `niches/01-medspa/**` — the template: pages, partials, `theme.css`, `strings.json`, assets
- `_system/**` — the build engine and the check scripts

These were calibrated against a design reference and reviewed by the client. The
restraint in them *is* the product: an earlier version of a sibling template was
rejected for looking AI-generated, and the fix was removing things, not adding
them. If a page looks sparse, that is deliberate.

If you believe the template genuinely needs changing, say so and stop. Do not
change it and continue.

The files you write are **prospect data JSON**. That is the whole surface.

## Never fabricate

Nothing about the prospect may be invented. Never supply, and never add markup
for:

reviews · ratings · star counts · testimonials · years in business · client
counts · awards · accreditations · credentials · results or outcomes · downtime claims · before/after imagery · prices, packages or "free consultation" · practitioner names, titles or qualifications (RN, NP, MD, "medical director") · device and product brand names (Coolsculpting, Morpheus8, HydraFacial…) unless the pipeline supplies them in services · "FDA-approved" · "clinically proven" · "medical-grade"

Aesthetics advertising is regulated in most jurisdictions. Before/after imagery and outcome claims are not merely untrue here — they breach the rules outright.

This is enforced twice. `make-site.mjs` rejects any payload containing such a
key at any depth, and `verify.mjs` independently fails any page whose rendered
text matches a claim pattern. Both are load-bearing. Do not weaken either.

**The empty testimonial strip is intentional.** The page carries a single ruled,
visibly labelled line explaining that it was left empty rather than filled with
invented quotes. It is a selling point addressed to the prospect. It is not a
gap to fill.

**Do not describe the premises either.** Size, room counts, equipment lists and
founding dates are facts about the business that the pipeline does not have, and
they are not covered by any carve-out. The only operational placeholder this
family allows is opening hours, and it must be disclosed in the footer.

Stock photography is never captioned as the studio's own premises — alt text
included, since a screen reader treats alt text as a caption. Every page footer
carries `Design sample — placeholder photography`.

## `null` vs `[]` — the one contract subtlety

| You send | Meaning | Result |
|---|---|---|
| key omitted, `null`, or `""` | not supplied | the niche default renders |
| `[]` | supplied, and empty | the component is **omitted entirely** |

The merge step skips `null` so defaults survive, but an empty array is a real
value and reads as falsy in the template. So `"service_area": null` gives you
the default behaviour, and `"service_area": []` guarantees the block disappears.
Use `[]` when you know the field does not apply.

## What this template renders

| Field | Absent → |
|---|---|
| `business.name` | **required** — the only field with no fallback |
| `business.tagline` | the niche default headline renders |
| `business.city` / `region` | the location line and its fact drop out |
| `business.address_line` | contact block and footer fall back to city + region |
| `business.phone` | nav button becomes "Book a consultation" and links to the contact page |
| `business.email` | mailto entries dropped from CTA, footer and contact page |
| `business.logo` | wordmark: initials in a solid block + the name in the display face |
| `business.services[]` | 6 common treatments from the niche defaults |
| `services[].blurb` | looked up by name in `strings.json → serviceBlurbs` (46 entries), then a generic line |
| `business.service_area[]` | the "Areas served" block is omitted entirely |
| `business.hours[]` | the niche sample hours render and the footer discloses them; `[]` removes them and narrows the disclosure back |
| `meta.slug` | slugified business name |
| `theme.rotation` | one of two photo sets, chosen from a hash of the name |

Leaving `blurb` as `null` is the normal case and produces better copy than a
scraped sentence. Full field descriptions are in `data.schema.json`.

**Accepted but not rendered here** — `country`, `website`, `locations`, `theme.accent`, `emergency_phone`, `species`. They exist so one
pipeline can send the same payload shape to every niche in the family. This
template has nowhere to put them; `make-site.mjs` warns when they arrive
populated.

## Notes specific to this niche

- Opening hours **are** rendered, unlike some siblings. Absent hours fall back to the niche sample and the footer disclosure widens to `Design sample — placeholder photography and opening hours`. An explicit `[]` drops the hours list, the footer column and the contact block, narrows the disclosure back, **and retitles the homepage section from "Hours and questions" to "Questions"**.
- The default copy asserts nothing about premises. There is no "small studio", no room count, no founding date. That is a rule, not an accident — see *Never fabricate*. Keep it that way if you add copy.

## Commands

```bash
node make-site.mjs --data prospect.json          # build
cat prospect.json | node make-site.mjs           # same, from stdin
node make-site.mjs --data p.json --verify        # build + the 20-check gate
node make-site.mjs --data p.json --out /tmp/x    # elsewhere (default: ./out)
```

One JSON object on stdout, diagnostics on stderr:

```json
{ "ok": true, "slug": "maren-vale", "dir": "out/medspa/maren-vale",
  "pages": ["index.html","services.html","about.html","contact.html"],
  "rotation": 0, "standalone": true, "warnings": [],
  "verify": { "ran": true, "passed": 80, "total": 80, "failures": [] } }
```

**Exit 0 = safe to send. Exit 1 = do not send**, even if files exist — a build
that leaves unresolved tokens still writes its output.

`--verify` needs `npm install` (puppeteer). Building does not: the fill path has
zero dependencies.

Output is **self-contained**: each prospect folder carries its own copy of the
fonts and images and deploys to any static host by itself. Upload the whole
folder, not just the HTML.

Direct script use, when you need it:

```bash
node _system/serve.mjs 4173                       # localhost:4173/out/medspa/<slug>/
node _system/verify.mjs <url>                     # 20 checks, must be 20/20
node _system/widths.mjs <url>                     # overflow sweep, 1180/1040/834/640
node _system/contrast.mjs <url>                   # WCAG on the accent-bearing text
node _system/screenshot.mjs <url> <label> --preview-out preview.png
```

`screenshot.mjs` writes desktop, mobile and a 1200×750 preview crop — the
preview is the image that goes in the outreach email body.

## Failure modes you will actually hit

**A check fires on the prospect's own marketing copy.** `verify.mjs` rejects
`"25 years"`, `"500+ clients"`, star characters, `"rated 5"` — wherever they came
from, including a tagline scraped off their existing site. This is correct
behaviour, not a false positive: we cannot verify the claim and must not
republish it. **Remove the claim from the data.** Do not edit the check.

**`UNRESOLVED TOKENS`.** A `{{token}}` reached the output. That is a template
bug, not a data problem, and the pages were still written — discard them.

**Site loads unstyled after upload.** The `assets/` folder inside the prospect
directory did not get uploaded. Deploy the whole folder.

**`--verify` fails with a module error.** Run `npm install` in the package root.
If it then reports that Chrome cannot be found, npm blocked puppeteer's install
script — run `npx puppeteer browsers install chrome` once.

**Long trading names break the nav around 1000–1100px.** `verify.mjs` only tests
1440 and 390, so run `widths.mjs` when a name is long.

## Safe extension points

- **A treatment with no blurb** — add it to `strings.json → serviceBlurbs`,
  keyed by the exact name. This is the one edit inside `niches/` that is
  expected. Write it the way the existing entries are written: plain language,
  what the studio actually does, no claims. Keep it short — two adjacent
  entries falling back to the same generic line reads as a rendering bug.
- **Another language** — copy `strings.json`, translate the values, set
  `meta.lang`. Every rendered word lives in that one file.

Nothing else. New sections, new components and layout changes are out of scope
for this package.

## Notes

- Every interpolated value is HTML-escaped, so scraped strings are injection-safe.
  The single raw slot is the inlined stylesheet.
- Pages carry `noindex, nofollow` — these are samples, not live sites.
- `niches/01-medspa/NOTES.md` records what the design took from its reference, the
  type-scale calibration, and why the testimonial slot is empty. Read it before
  proposing any change to the template.
