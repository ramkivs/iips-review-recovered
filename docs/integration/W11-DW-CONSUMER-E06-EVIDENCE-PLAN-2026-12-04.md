# `W11-DW` — Consumer `E-06` evidence plan: candidates and the artifact set

**Work item:** `W11-DW`
**Date:** 2026-12-04
**Engine:** `sector.consumer` (IES-013, `v3.0.0`, `consumer-calibration-3.0.0`)
**Status:** **PLAN ONLY — no Consumer evidence has been acquired.** This document specifies the candidates
and the artifact set required to enter `E-06`. It records no observation, seals nothing, and claims nothing.

---

## 1. What Consumer now requires

After `PA-W11-DW-01` decommissioned `CM-007-brand-loyalty`, the Consumer floor is:

| Requirement | Value | Note |
| :--- | ---: | :--- |
| Real issuer observations | **12** | one governed record per `(issuer, periodEnd)` |
| Band families exercised | **7** | was 8; `CM-007-brand-loyalty` is decommissioned |
| Fiscal years | **2** | at least two distinct fiscal years across the set |
| Segments represented | **≥ 4 of 6** | `staples`, `discretionary`, `luxury`, `retailer`, `restaurant`, `dtc` |
| Business models | **≥ 2** | at least two distinct models across the set |
| Genuine `NOT_APPLICABLE` | **≥ 1** | on a real, archived observation, never inferred |
| `MARGIN_RESILIENCE_INDEX` path | **≥ 1** | derived end-to-end from archived statements |
| Audit sample | **≥ 1 record** | at 100 % agreement |

### The seven band families that must be exercised

| Family | Field | Pillar (weight within pillar) | Band ladder |
| :--- | :--- | :--- | :--- |
| `CM-001-ebitda-margin` | `ebitdaMargin` | profitability (0.70) | `<8 → 40`, `8–15 → 60`, `15–25 → 75`, `>25 → 90` |
| `CM-005-roic` | `roic` | profitability (0.30) | `<8 → 40`, `8–14 → 60`, `14–22 → 75`, `>22 → 90` |
| `CM-002-revenue-growth` | `revenueGrowth` | growth (1.0) | `<2 → 40`, `2–5 → 60`, `5–10 → 75`, `>10 → 90` |
| `CM-006-pricing-power` | `priceContribution` | quality (0.4) | `<30 → 40`, `30–50 → 60`, `50–70 → 75`, `>70 → 90` |
| `CM-008-margin-resilience` | `marginResilience` | quality (0.3) | `<0.4 → 40`, `0.4–0.6 → 60`, `0.6–0.8 → 75`, `>0.8 → 90` |
| `CM-003-leverage` | `debtEbitda` | risk (1.0) | `<1.5 → 90`, `1.5–2.5 → 75`, `2.5–3.5 → 55`, `>3.5 → 30` |
| `CM-009-valuation` | `peRatio` | valuation (1.0) | `<12 → 90`, `12–20 → 75`, `20–32 → 60`, `>32 → 40` |

`capitalEfficiency` is `NOT_APPLICABLE` on every assessment (D-3 removed `fcfYield`); it is not a family and
is not counted. `brandLoyalty` is **not** a family and **must not** be supplied on any record.

## 2. Candidates

**No candidate below has been verified as governing-document reachable.** Admission is decided by the
archive, not by this list: a candidate that cannot produce a filed, archived, independently hashable
consolidated financial statement is **not** a candidate.

| # | Issuer | Indicative segment(s) | Why it is on the list | Admission status |
| ---: | :--- | :--- | :--- | :--- |
| 1 | Hindustan Unilever Ltd | `staples` | Diversified FMCG; segment disclosures support staples + premiumisation | not assessed |
| 2 | Nestlé India Ltd | `staples` | Single-segment nutrition; clean consolidated statements | not assessed |
| 3 | Britannia Industries Ltd | `staples` | Biscuits/bakery; revenue and margin history | not assessed |
| 4 | Dabur India Ltd | `staples` | Household + healthcare; multi-brand model | not assessed |
| 5 | Marico Ltd | `staples` | Edible oils + foods; brands and price-led growth | not assessed |
| 6 | Asian Paints Ltd | `discretionary` | Decorative paint; pricing power and dealer model | not assessed |
| 7 | Titan Company Ltd | `luxury` | Jewellery + watches; the only plausible `luxury` anchor | not assessed |
| 8 | Page Industries Ltd | `luxury` | Innerwear; premium branded model | not assessed |
| 9 | Trent Ltd | `retailer` | Retail; store-level economics, high P/E | not assessed |
| 10 | Avenue Supermarts Ltd | `retailer` | DMart; low-margin, high-turnover retailer | not assessed |
| 11 | Jubilant FoodWorks Ltd | `restaurant` | Dominos franchise; restaurant economics | not assessed |
| 12 | Westlife Foodworld Ltd | `restaurant` | McDonald's franchise | not assessed |
| 13 | Zomato / Eternal Ltd | `dtc` | Platform economics; `dtc` segment anchor | not assessed |
| 14 | Nykaa (FSN E-Commerce) | `dtc` | D2C beauty retail | not assessed |
| 15 | Varun Beverages Ltd | `dtc` / `staples` | Bottler with owned distribution | not assessed |

**Segment coverage arithmetic.** The `≥ 4 of 6` rule does not require twelve issuers. Four segments fully
covered by four issuers already satisfies the *segment* rule; the binding constraint is the **12
observations**, which with a two-period window means **≥ 6 distinct issuers** each contributing two fiscal
years (`ceil(12 ÷ 2)`). As recorded in §16.531, six is an arithmetic consequence of the two-period window
and a **planning target, never a floor** — no distinct-issuer count is or may be imposed.

**Segment risk.** `luxury` and `dtc` are the thinnest pools. If `luxury` cannot be evidenced from a filed
consolidated statement, the plan degrades to `≥ 4 of 6` **without** `luxury` — which is still lawful, and
must be recorded as the actual coverage rather than back-filled with a proxy.

## 3. The artifact set — mirroring Hospitality

Hospitality entered `E-06` with **one directory per `(issuer, periodEnd)`** plus one frozen dataset:

```
docs/integration/artifacts/
├── w11-ev-observation-<issuer>-fy<YYYY>-2026-12-12/
│   ├── observation.json      # the sealed record
│   └── pages.json            # the page-level extract the record was built from
├── w11-ev-observation-...    # × 12
└── w11-de-2026-12-04/
    └── e06-frozen-dataset.json   # the frozen set: counts, digest, waiver basis
```

The Consumer set repeats that shape with one addition: because `CM-008-margin-resilience` is a
**derivation** (`MARGIN_RESILIENCE_INDEX`), at least one directory must carry the multi-period statement
extract that feeds it.

### `observation.json` — required keys

Modelled on `w11-ev-observation-ihcl-fy2025-2026-12-12/observation.json`:

| Key | Content |
| :--- | :--- |
| `workItem` | the intake work item that produced it |
| `document` | `docId`, `kind` (`ANNUAL_REPORT`), `title`, `publisher`, `publishedAt`, `retrievedAt`, `archivePath`, **`sha256`**, `bytes`, `locator` |
| `protocol` | the extraction protocol and its version |
| `perimeter` | **which statement each ratio was taken from** — `CONSOLIDATED` only, with the numerator and denominator printed. This is the field that caught a standalone-vs-consolidated `feeMix` divergence in Hospitality and must not be left implicit |
| `extractions[]` | one entry per field: `extractionId`, `field`, `method` (`DIRECT` / `DERIVED`), `value`, `passed`, `findings[]` |
| `businessModel` | the governed model (`branded` / `retailer` / `restaurant` / `dtc` / `multi-brand`) |
| `notApplicableObservations[]` | genuine NA with its recorded basis |
| `missingObservations[]` | fields recorded `MISSING` with source-scan provenance |
| `seal` | `sealed: true`, `findings[]`, and a `sealBlock` carrying `schema`, `recordId`, `sealedAt`, `sealedBy` |
| `outputs` | the engine result for the record |
| `dataQuality`, `validation`, `audit`, `boundary`, `digest` | as Hospitality |

### Candidate-directory intake (before a record exists)

```
docs/integration/artifacts/w11-dw-consumer-intake-<date>/
└── <issuer>/
    ├── identity.json      # LEI or equivalent, CIN, listing, sector/segment classification
    ├── documents/         # the filed PDF(s), archived, not linked
    └── doc-sha256.txt     # hash of every archived file
```

### The fields each record must yield

| Field | Source | Note |
| :--- | :--- | :--- |
| `ebitdaMargin` | consolidated P&L | EBITDA / total income; print both legs in `perimeter` |
| `roic` | derived | `ROIC_PCT` derivation from consolidated capital employed — closing-balance form |
| `revenueGrowth` | consolidated P&L, two periods | year-over-year |
| `priceContribution` | segment/notes disclosure | **the hardest field** — needs a disclosed price-led volume/price split |
| `marginResilience` | derived, multi-period | `MARGIN_RESILIENCE_INDEX`; needs ≥ the declared minimum periods |
| `debtEbitda` | consolidated balance sheet + P&L | borrowings / EBITDA |
| `peRatio` | market + earnings | `PE_RATIO_X`; non-positive earnings must refuse, never invert |
| `segment` | governed classification | one of the six |
| `businessModel` | governed classification | one of the five |

### Hard rules carried over unchanged

1. **Never supply `brandLoyalty`.** It is decommissioned; a record carrying it would be inadmissible.
2. **`CONSOLIDATED` perimeter only.** A standalone figure is refused, never silently accepted.
3. **`AS_FILED` or recorded `RESTATED`.** `IMPUTED` is refused.
4. **Annual only.** `PA-WR4-063`: 48-month evidence window, annual periods, 200-day P&L freshness.
5. **`NOT_APPLICABLE` must be genuine** and carry a recorded basis; a default is not an NA.
6. **`MISSING` is recorded, never estimated.** No proxy, interpolation or filled-forward value.
7. **Every document is archived and hashed** before it is cited; a link is not evidence.
8. **No score is claimed from the set** — admission to `E-06` is a floor check, not a verdict.

## 4. What this plan explicitly does not do

- It does **not** acquire evidence. `0 of 12` observations remain.
- It does **not** certify any issuer as reachable. Every row in §2 is `not assessed`.
- It does **not** create a floor. Six issuers is arithmetic from the two-period window, not a requirement.
- It does **not** pre-commit a segment. If `luxury` or `dtc` cannot be evidenced from a filed consolidated
  statement, the recorded coverage is `≥ 4 of 6` **without** that segment.
- It does **not** touch Healthcare. `sector.healthcare` (`0 of 8`) is an independent, evidence-only gap with
  four satisfiable families and residuals bounded at 5.5 and 6.5.

## 5. Next executable step

1. Intake `w11-dw-consumer-intake-<date>` for candidates 1–6, archiving each filed annual report with its
   `sha256` and `bytes`.
2. Build one sealed `observation.json` end to end for a single `(issuer, periodEnd)` and prove the
   `perimeter` and `extraction` contract before scaling to twelve.
3. Only then extend to twelve, and freeze through the same `buildFrozenDataset` path Hospitality used.

Nothing above begins until a filed document is in hand. **No Consumer evidence has been acquired.**
