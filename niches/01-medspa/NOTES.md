# 01 — Med spas / aesthetics

**Donor:** `e-com/` — **Blå Station**, a Swedish furniture brand. Worth naming
correctly: `CLAUDE.md` calls the donor "SOMA furniture", but SOMA is the
*product* in the captured page, not the company.

**Register:** a small studio that treats skin and says no when no is the right
answer. Not a clinic, not a chain, and not a wellness resort.

## The donor is a furniture catalogue, and most of it had to go

What was taken is the donor's *structure*, which is unusually disciplined for
an e-commerce site:

| Element | Donor | Here |
|---|---|---|
| Section furniture | A hairline rule the full page width, heading hung directly beneath it | Exact. There is not one card, panel or tinted box on this site |
| Radius | None, on anything — images, buttons, inputs | **None, on anything** |
| Shadow | None | None |
| Wordmark | White knocked out of a solid black rectangle | Exact — initials in an ink block beside the name |
| Outer gutter on media | 14px; photography runs almost to the viewport edge | Kept as `--bleed: 14px`, used by the hero |
| Column split | Heading hard left, prose in the right column | Exact, in the treatments and about sections |
| Accent use | One tiny rust label ("7 PRODUCTS") on a whole page | Equally rare — see below |
| Product grid, price captions, carousel dots | — | **Rejected.** A catalogue shape, and a med spa must never show prices |
| Two-up captioned image rows | — | Rejected: rule 6, and it re-creates the caption-drift problem |

Donor colour measured from the capture rather than eyeballed: ground `#ffffff`,
ink `#000000`, hairline `#e7e7e7`, accent ~`#8c2c00`. Every other colour on the
donor's page comes from the photographs.

## Two deliberate departures from the donor

**The ground is blush, not white.** `#f2e7e1` is the plaster wall in the
donor's own hero photograph, lightened. Pure white is the one register an
aesthetics studio must not have — it reads clinical.

**The display face is a didone, not a grotesk.** The donor is 100% Helvetica.
A grotesk set huge in caps is also close to the default look of a generated
page, so the hardness stays in the *layout* — hairlines, zero radius, tight
gutter — and the type brings the warmth instead.

## The typefaces are not the ones the niche table names

`CLAUDE.md` assigns **Inter Tight + Fraunces**. Both were changed:

| | Assigned | Shipped | Why |
|---|---|---|---|
| Body | Inter Tight | **Instrument Sans** | Inter Tight is Inter, and the design rules say *"Never Inter/Roboto/Arial"*. Instrument Sans is neutral without being Inter, and is new to the system |
| Display | Fraunces | **Bodoni Moda** | Fraunces is 06 vet's display. Reuse is now permitted, but the donor gave a better reason to go elsewhere: a high-contrast didone against soft blush photography is the tension this niche wants, and it is nobody's default pick |

Both **OFL**, confirmed from `google/fonts` `METADATA.pb` rather than assumed.
Both bundle and redistribute cleanly, which is the whole reason niche 10 could
not use Fontshare's General Sans and niche 09 will not be able to use Switzer.

Fetched as variable files with weight *ranges*, not discrete weights:
`Bodoni Moda:opsz,wght@96,400..600` and `Instrument Sans:wght@400..600`.
**80K of type for the whole niche** — the lightest in the system (10 was 136K).

`font-optical-sizing` is deliberately left on `auto`. Bodoni Moda ships a live
`opsz` axis, so the h1 at 72px is drawn with genuine display hairlines and the
same family at 22px is drawn with text-weight stems. Nothing had to be pinned.

**Display weight is 500, not 400.** At 400 the optical-size cut made the stems
as thin as the hairlines and the h1 read fragile at 1:1. 500 thickens the stems
and leaves the didone contrast intact. Tracking is `-0.021em`; at the default
the heading looked loosely spaced at display size.

## The accent works in both directions, which is unusual here

Oxblood, taken from the upholstery and the lacquered table in the donor's hero.

| Pairing | Ratio | Use |
|---|---|---|
| Paper on `--c-accent` `#7a3339` | **7.3:1** | Button hover fill |
| `--c-accent-ink` `#6b2f33` on blush | **8.3:1** | Small accent text, the FAQ marker |
| `--c-accent` on charcoal | **1.8:1** | **Unusable** — see below |
| `--c-accent-on-ink` `#e2b0a4` on charcoal | 9.9:1 | Links and focus rings inside the dark band |

Most niches here split the accent because it fails as small text on the light
ground. This one is the opposite case: it is fine on blush in both directions
and fails *only* on the charcoal band. So the band and the CTA card override
`outline-color` explicitly. `verify.mjs` only checks that an outline exists, so
an invisible ring passes it — the same trap niche 10 documented.

The niche direction also asks for a "muted rose". A muted rose cannot carry
text at any usable size, so `--c-rose` is defined as a **surface tint only** and
is never assigned to `color`.

Measured floor across all four pages and both fills: **5.68:1**.

## Section list

Sketched before any markup and checked against the anti-generic rules first.
Five content sections, five different shapes:

| # | Section | Shape |
|---|---|---|
| 1 | Hero | Type left, photograph running to the right viewport edge behind the 14px gutter. The page's only eyebrow. Facts folded into one line beneath, not given a strip |
| 2 | Treatments | Hairline-ruled index — name left in Bodoni, description right. No cards, no tints, no numbers |
| 3 | **Nothing is booked before it has been discussed** | Full-bleed charcoal band: one statement, then what happens across three appointments as prose. The dominant moment |
| 4 | About | Heading left, prose right, then the homepage's single wide photograph folded in beneath |
| 5 | Hours and questions | On the third ground tone — that tone is the only thing stopping this reading as a repeat of section 4. Hours list plus a native `details` accordion |
| — | Reviews | Ruled strip, labelled |
| — | CTA | Charcoal card, copy left, photograph right |

**Rule 3 is satisfied by having no numbered sequence at all.** The three
appointment stages in the band are deliberately *not* numbered 01/02/03 — that
triad is exactly what got 03 and 06 rejected.

Homepage: **5,932px** at 1440.

## Type scale

Donor measured from its 1226px capture and normalised to 1440 (×1.174).

| | Here | Donor | Δ |
|---|---|---|---|
| h1 | 72.0px | ~66px | +9% |
| h2 | 44.0px | ~41px | +7% |
| index name | 34.4px | — | Between h2 and body; the treatments list is the page's second voice |
| body | 19.0px | ~20px | −5% |
| lede | 24.0px | ~26px | −8% |
| label | 13.0px | ~13px | 0% |
| nav link | 15.0px | ~18px | −17%, system norm |

Two rounds. Round 1 set the h1 at 78px in a 550px column and it wrapped to five
ragged lines; widening the text column to `1fr / 0.72fr` and dropping to 72px
gives four even lines.

**`measure.mjs` reports `body p` as 15px on the homepage and it is not a
defect.** Its selector is `main section p:not(.label):not(.hero__sub)`, which in
document order lands on `.hero__meta` — the facts line, which is deliberately
`--fs-small`. Real body copy measures 19px; check `about.html` instead.

## Deliberately absent

The standing rules, plus what this niche in particular must never state.
This is the strictest honesty niche in the set, because the tempting content is
exactly the forbidden content:

- **Before/after imagery of any kind.** Both a fabrication and a breach of
  aesthetic-advertising rules in most jurisdictions.
- Results, outcomes, downtime claims, "results may vary" framing.
- Practitioner names, qualifications or titles (RN, NP, MD, "medical director").
- **Prices, packages, memberships, "free consultation".**
- Ratings, review counts, client counts, years in practice.
- Device or product brand names — Coolsculpting, Morpheus8, HydraFacial and the
  rest — unless the pipeline supplies them in `services`.
- "FDA-approved", "clinically proven", "medical-grade", "doctor-led".

Every prescription-route blurb (anti-wrinkle injections, fillers, skin boosters,
hyperhidrosis) says the treatment follows a face-to-face assessment and cannot
be booked from a page, without claiming a prescriber is on staff. Several blurbs
defer outward explicitly — scalp, post-operative, pigmentation, sun damage and
eczema all name referral as a possible outcome.

## The default copy may not describe premises it has never seen

The first draft of this niche asserted the physical shape of the business in
six places: *"A small studio for facials…"*, *"One room, appointments that run
to time"*, *"the room is not shared"*, *"A small studio, run at a sensible
pace"*, *"One room, one appointment"*, and an FAQ answer explaining that
*"appointments are held in one room"*.

None of that is knowable from the pipeline. `CLAUDE.md` permits exactly two
operational placeholders — opening hours and additional locations — and
requires the footer to disclose them; premises are on neither list, and the
disclosure says nothing about rooms or size. It also fails the rule's own
test: the one person guaranteed to read the sample knows how many rooms they
have.

**Fill B is what exposed it.** A prospect named *The Northbank Skin & Aesthetic
Medicine Clinic **Group*** was being told across five sections that it was a
one-room studio. Nothing in `verify.mjs` catches this — the fabrication regex
looks for counts, ratings and stars, and "one room" is none of those.

The rewrite keeps the niche's editorial voice about **process** — consultation
first, nothing booked before it is discussed, time that is not shortened to fit
someone else in — and drops every assertion about **rooms, size and history**.
That is the line: what the studio *does* is a policy the prospect signs off on;
what the studio *is* is a fact we do not have.

Three uses of "in the room" survive deliberately — *"easier to rule out in the
room"*, *"decided in the room, not at the point of booking"*. They mean "in
person, at the appointment" and assert no count.

The word "studio" itself is still the template's noun for the business, which
reads oddly for a clinic group. That is a register mismatch the prospect edits,
not a claim, and `strings.json` values are not re-interpolated so it cannot be
swapped for `{{business.name}}` without a build.mjs change.

The testimonial slot is a visibly labelled ruled strip, as in every niche.

## Images

**Five slots per rotation.** The contact page deliberately carries no
photograph — it has a form, an address and the hours, and an image there would
be an image chosen to fill space. **2.1MB** for the niche.

r0 reads timber-and-material (dark panelled room, pale-wood reception, a smear
of cream); r1 reads light-and-stone (a warm corner with a window, leaf shadows,
linen and ceramic). Both are warm, so one `object-position` rule per slot holds
for either rotation.

**Three rounds of contact sheets, and looking is what saved it.** Alt text lied
constantly. Rejected after seeing them, not after reading their descriptions:

- Every "treatment room" result was a **hair salon** — sinks, mirrors, styling
  chairs — or a hospital ward.
- The med-spa-specific searches return almost nothing but **injection procedure
  shots**, which are barred anyway: they imply a specific procedure the prospect
  may not offer.
- A "modern bathroom with marble shower" that read, at 4:5, as **a shower**.
- A "modern bathroom vanity" whose shelf held **branded product bottles with
  legible labels** — a brand claim.
- A timber corridor that read as a **holiday cabin**.
- A candle still life with a **legible product label**.
- A very soft-focus face that at 3:2 was an amorphous blur reading as nothing.
- A portrait of **a child**, returned by a "relaxed, eyes closed" search.

**The gold travertine shot had to be moved, not deleted.** As the wide About
band it was the most saturated thing on a blush page and clashed badly; at
1200×900 inside the charcoal CTA card the same image reads as warmth. It swapped
places with the leaf-shadow-and-bench shot, and their two alt strings swapped
with them.

**Judge candidates at the aspect the slot actually uses.** The first sheet was
square thumbnails and passed three images that failed the moment they were cut
to 4:5 and 2.27:1. The second sheet rendered both aspects and caught them.

**Alt text has to describe the delivered crop, not the source file.** The About
band renders 2000×880 sources into a 3.33:1 slot, so it drops about 16% off the
top and bottom. r1's alt read *"Leaf shadows on a plain wall above a low bench"*
and the crop had removed most of the leaf shadows — the bench was all that
survived. Biasing `object-position` upward to save them would have cut the
seating out of r0, and both rotations share one rule, so the alt was rewritten
to what a reader actually sees: *"A long stone bench against a plain wall in
soft daylight."* This is the rotation-caption problem one layer down, and only
looking at the rendered band at 1:1 finds it.

## Data behaviour

| Absent field | Result |
|---|---|
| `logo` | Wordmark: initials in a solid ink block, name in Bodoni Moda |
| `tagline` | Niche default headline from `strings.json` |
| `city` / `region` | Hero eyebrow drops its location suffix |
| `address_line` | Hero meta, footer and contact page fall back to city + region |
| `phone` | Nav button becomes "Book a consultation" and links to the contact page |
| `email` | Mailto rows dropped from the CTA card, footer and contact page |
| `services` | Falls back to `defaultServices` (6 common studio offerings) |
| service `blurb` | Looked up in `serviceBlurbs` by name, else `serviceBlurbFallback` |
| `service_area` | "Areas served" row omitted from the contact page |
| `hours` | **Rendered.** Absent → the niche's sample hours, and the footer disclosure widens to `…placeholder photography and opening hours`. An explicit `[]` drops the hours list, the footer column and the contact block, **narrows the disclosure back**, and **retitles section 5 from "Hours and questions" to "Questions"** |

That last clause is a real bug that fill B caught: a studio which suppresses its
hours was being given a section headed "Hours and questions" with no hours under
it. The heading has to follow the data.

`serviceBlurbs` carries **46 entries**. That is not decoration. Fill B's two
unmapped services land in adjacent rows, and with a long fallback sentence they
rendered identical three-line paragraphs side by side and read like a rendering
bug. Two fixes, both real improvements: the map was widened to cover whole
categories that belong in it on merit (scalp, post-operative, thread veins,
hyperhidrosis, sun damage), and the fallback was cut to a single short clause —
`Offered at the studio; what it involves is covered at consultation.` Repeated,
one short clause reads as two rows sharing a standard note rather than as
duplicated marketing copy.

## Verified

- `sample.json` — Maren & Vale, 6 treatments, full address, service area,
  default hours, rotation 1 by hash.
- `sample-b.json` — a 52-character trading name, 10 treatments including two
  deliberately outside the blurb map **and adjacent to each other**, no tagline,
  no logo, no address, no email, no service area, `hours: []`, rotation pinned
  to 0.

**160/160 verify checks** (4 pages × 2 fills × 20), **32/32 width combinations**
with no horizontal overflow, and every accent-bearing selector at or above
**5.68:1** on both grounds.

`widths.mjs` earned its place here: all four maren-vale pages carried 7px of
horizontal scroll at 640 that `verify.mjs` never saw, because it only tests 1440
and 390. The cause was `studio@marenandvale.example` — a grid item defaults to
`min-width: auto`, so one unbreakable token grew its own footer track to 215px
against a 176px `minmax` and pushed the row past the viewport. Fixed with
`min-width: 0` on the footer columns plus `overflow-wrap: anywhere` on the
lists, the detail list and the CTA contact line, because any email the pipeline
supplies can be longer than that one.
