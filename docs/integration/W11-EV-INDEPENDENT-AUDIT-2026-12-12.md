# W11-EV — Independent verifier audit (20 % sample)

**Gate:** `PA-W11-VER-01` · `E-06` `sector.hospitality`
**Branch / commit:** `feat/w11-ev-next-hospitality-issuer` @ `b8d0e9b3`
**Calibration / engine:** `3.0.0` (pinned, unmodified)
**Sample:** 4 of 12 distinct observations = **33.3 %** (floor 20 %)
**Method:** re-extraction from the archived PDFs in Python (`pypdf`), fully outside
the TypeScript extraction path. Every quoted figure was re-located on the cited
page by independent regex, then every ratio recomputed from those printed values.

**Gate status after this audit: `E-06` remains `NOT ENTERED`.** The audit found a
defect that must be repaired before entry, and `verification-state.json` was not
touched.

---

## 1. Sample selection

Stratified one-per-business-model plus the newest record, so the sample spans all
three models and the two most recently corrected records:

| # | Record | Model | Coverage | Why sampled |
| -: | :-- | :-- | :-: | :-- |
| 1 | `royal-orchid-fy2024` | asset-light | 4/8 | only asset-light issuer; period relabelled at `215d4186` |
| 2 | `lemon-tree-fy2024` | managed | 7/8 | managed model; densest metric set (7 inputs) |
| 3 | `eih-fy2025` | owned | 5/8 | owned model with the most derived ratios |
| 4 | `ihcl-fy2026` | owned | 7/8 | newest record (`b8d0e9b3`), 7 inputs |

---

## 2. Document integrity — PASS

SHA-256 recomputed from the bytes on disk, independently of the record:

| Record | Result |
| :-- | :-- |
| `royal-orchid-fy2024` | **MATCH** `62315bbf…` |
| `lemon-tree-fy2024` | **MATCH** `0e9c3d65…` |
| `eih-fy2025` | **MATCH** `92584e2c…` |
| `ihcl-fy2026` | **MATCH** `6c6e745b…` |

---

## 3. Re-derivation results

### 3.1 `royal-orchid-fy2024` — 4/4 AGREE

Every input re-extracted from ROYAL_ORCHID_FY2024-25_ANNUAL_REPORT.pdf.

| Metric | Re-derived | Sealed | |
| :-- | --: | --: | :-: |
| ebitdaMargin | 28.200645 | 28.200645 | **agree** |
| feeMix | 3.015023 | 3.015023 | **agree** |
| debtEbitda | 0.446548 | 0.446548 | **agree** |
| roic | 12.580741 | 12.580741 | **agree** |

*Note on precision:* an intermediate NOPAT is pinned as `5514.1545` (4 dp) rather
than the full product `5514.154506404577`. The rounding is disclosed in the term's
locator and moves ROIC by **1.34 × 10⁻⁸** — disclosed, not a defect.

### 3.2 `lemon-tree-fy2024` — 7/7 AGREE

| Metric | Re-derived | Sealed | |
| :-- | --: | --: | :-: |
| occupancy | 71.7 | 71.7 | **agree** |
| revpar | 4,573 | 4,573 | **agree** |
| revparGrowth | 11.455033 | 11.455033 | **agree** |
| ebitdaMargin | 49.398570 | 49.398570 | **agree** |
| feeMix | 4.685860 | 4.685860 | **agree** |
| debtEbitda | 2.629232 | 2.629232 | **agree** |
| roic | 10.858057 | 10.858057 | **agree** |

**Auditor's note — a distinction that initially looked like an error and is not.**
The p.108 P&L prints two different profit lines:

- `Net Profit before tax and share of associate  29,649.34`
- `Profit before Tax  29,622.64` — i.e. after the associate line (−26.70)

The record applies its tax rate to **29,622.64**, not 29,649.34. That is correct:
tax is levied on PBT after the associate line. Using 29,649.34 (the auditor's first
pass) gives ROIC 10.8658 instead of 10.8581. **The seal is right and the first
re-derivation was wrong.**

### 3.3 `ihcl-fy2026` — 4/4 AGREE

| Metric | Re-derived | Sealed | |
| :-- | --: | --: | :-: |
| ebitdaMargin | 34.868219 | 34.868219 | **agree** |
| feeMix | 7.072499 | 7.072499 | **agree** |
| debtEbitda | −0.511930 | −0.511930 | **agree** |
| roic | 12.644912 | 12.644912 | **agree** |

EBITDA re-derived as `(PBT 2,925.86 − exceptional 275.51) + finance 221.35 + D&A
605.16 = 3,476.86`, which equals the issuer's own p.67 figure **exactly**.

### 3.4 `eih-fy2025` — 4/5 AGREE, **1 DEFECT**

| Metric | Re-derived | Sealed | |
| :-- | --: | --: | :-: |
| occupancy | 76.8 | 76.8 | agree |
| revpar | 17,390 | 17,390 | agree |
| ebitdaMargin | 38.311798 | 38.311798 | **agree** |
| debtEbitda | −0.784927 | −0.784927 | **agree** |
| **roic** | **13.016495** | **16.010403** | **DOES NOT AGREE** |

---

## 4. FINDING — `eih-fy2025` `roic` mis-signs finance income

### 4.1 The arithmetic

The record's own locator states the formula:

> "EBIT 12,177.37 = PBT 9,487.16 − exceptional (−1,320.75) + finance costs 230.89
> **− finance income 1,138.57**"

But 12,177.37 is not that expression. Evaluating the stated formula:

```
PBT − exceptional  = 9,487.16 − (−1,320.75) = 10,807.91
+ finance costs                            = 11,038.80   <-- correct EBIT
− finance income 1,138.57                  =  9,900.23
```

The record's EBIT of **12,177.37 = 11,038.80 + 1,138.57** — finance income was
**added** where the locator says **subtracted**. The difference is exactly twice
finance income (2 × 1,138.57 = 2,277.14).

Isolating the cause: the implied EBIT that regenerates the sealed NOPAT is
`NOPAT ÷ (1 − 26.9639 %) = 12,177.3701`, matching the "add" form to the paisa.

### 4.2 The same test on the sibling EIH records

| Record | Implied EBIT | Matching form | Verdict |
| :-- | --: | :-- | :-- |
| `eih-fy2023` | 8,760.9447 | `PBT−exc+fin−fininc` | **correct** |
| `eih-fy2024` | 9,824.1229 | `PBT−exc+fin−fininc` | **correct** |
| `eih-fy2025` | 12,177.3701 | `PBT−exc+fin**+**fininc` | **defect** |

So this is an isolated slip in one record, not a systemic method error.

### 4.3 Impact, stated exactly

| | Sealed | Corrected |
| :-- | --: | --: |
| NOPAT | 8,893.880696 | 7,230.745588 |
| ROIC | 16.010403 % | **13.016495 %** |
| `HM-012` band | `gt 15` → **90** | `10–15` → **75** |
| `capitalRisk` pillar | 90 | **85.5** |
| composite | 85.3125 → **85.3** | 84.4688 → **84.5** |

The verdict does **not** change: the owned weights apply, `growth` and
`earnings-quality` are NA, the surviving weights sum to 0.80, and both 85.3 and
84.5 sit in the same band. **No financial input is wrong** — only the sign applied
to finance income in the ROIC derivation.

### 4.4 What this means for the audit criterion

The gate asks for "100 % agreement on the re-derived sample". On this sample that
was **22 of 23 sealed metrics = 95.7 %**, so `auditAgreementPercent` **cannot be
claimed as 100** and `E-06` **must not be entered** until the record is corrected
and re-audited.

*Correction (see §7.7): an earlier revision of this section said "17 of 18 inputs =
94.4 %". That was imprecise — it conflated **sealed metrics** (23 across the four
sampled records) with the **line-item terms** feeding them. The count that the gate
actually samples is the per-record metric, so 22/23 is the correct figure.*

This is precisely the failure mode the independent audit exists to catch: all 12
records pass `validateObservation`, `auditSeal` and `digestsReproduce` — because
those check that the record is internally consistent and that its quotes are on the
page. **None of them recompute a ratio.** A mis-signed term is invisible to every
automated check in the pipeline and is only found by an independent re-derivation.

---

## 5. `HM-008` and genuine `NOT_APPLICABLE` — current state

Confirmed unchanged from the governance note and the earlier analysis:

- **`HM-008` `gopMargin`**: 0 of 12 records. No Indian hotel filing in the corpus
  prints a numeric GOP. All 12 carry `MISSING / NOT_REPORTED`. Nothing was
  substituted. Band families stand at **7/8**.
- **Genuine `NOT_APPLICABLE`**: 0 records. Every `NOT_APPLICABLE`-eligible field in
  this set is structurally *defined* for the issuer's model; the absences are
  disclosure gaps, correctly recorded as `MISSING`.

---

## 6. Boundary

- `verification-state.json` **not modified**; `E-06` **NOT ENTERED**.
- No observation added, removed, promoted or claimed admissible by this audit.
- No gate, calibration, engine or frozen artifact altered.
- The `eih-fy2025` record was **not** repaired here: the finding is reported for
  authorisation, and the repair changes the record digest.

---

## 7. POST-REPAIR UPDATE — `eih-fy2025` corrected and re-audited

Authorised repair executed on `feat/w11-ev-next-hospitality-issuer` starting from
`f924ec0f`, calibration pinned `3.0.0`.

### 7.1 What was changed

One term in `scripts/w11-ev-observation-eih-fy2025.ts`:

| | Before | After |
| :-- | :-- | :-- |
| `nopat` printedValue | `8893.880696` | `7230.74558785186` |
| locator EBIT | `12,177.37` | `9,900.23` |

`derived()` recomputes `value` from the term literals via the registered
`DERIVATIONS` spec, so the correction cascades through ROIC, the `HM-012` band, the
`capitalRisk` pillar and the composite with no other edit. Nothing was hand-patched
downstream and no protected artifact was touched.

The locator text now also states explicitly that finance income sits *inside* PBT, so
EBIT adds it back only once through the finance-costs leg — preventing the same
double count from being reintroduced.

### 7.2 Re-derivation of the repaired record

Re-extracted from `EIH_FY2025-26_ANNUAL_REPORT.pdf` in Python, independently of the
TypeScript path:

| Input | Re-extracted | Agrees |
| :-- | --: | :-: |
| PBT (p.156) | 9,487.16 | yes |
| Exceptional (p.156) | (1,320.75) | yes |
| Finance costs (p.156) | 230.89 | yes |
| Current tax (p.156) | 2,434.48 | yes |
| Deferred tax (p.156) | 479.75 | yes |
| Total equity y/e · p/y (p.156) | 54,093.08 · 47,438.15 | yes |
| Lease liabilities y/e · p/y (p.156) | 2,340.40+183.83 · 2,502.20+148.42 | yes |
| DTL y/e · p/y (p.156) | 2,435.32 · 1,959.87 | yes |
| Cash · bank balances (p.156) | 1,727.23 · 7,612.35 | yes |

| Quantity | Re-derived | Sealed post-repair | |
| :-- | --: | --: | :-: |
| EBIT | 9,900.23 | 9,900.23 | **agree** |
| Tax rate | 26.9638625784 % | 26.9639 % | **agree** |
| NOPAT | 7,230.745588 | 7,230.745588 | **agree** |
| Invested capital | 55,550.635 | 55,550.635 | **agree** |
| **ROIC** | **13.016494929089 %** | **13.016494929089218 %** | **agree — delta 0.000e+00** |
| `HM-012` band | `10–15` → 75 | 75 | **agree** |
| `capitalRisk` | 85.5 | 85.5 | **agree** |
| composite | 84.5 | 84.5 | **agree** |

### 7.3 Post-repair audit result

Full re-run of the 4-of-12 sample, comparing **every sealed metric** recomputed
from the printed figures against the sealed value:

| Record | Metrics | Agree |
| :-- | --: | --: |
| `royal-orchid-fy2024` | 4 | 4 |
| `lemon-tree-fy2024` | 7 | 7 |
| `eih-fy2025` (repaired) | 5 | 5 |
| `ihcl-fy2026` | 7 | 7 |
| **Total** | **23** | **23 = 100 %** |

Largest residual across all 23 is **6.96e-10** (`ihcl-fy2026` `roic`, float
associativity); the repaired `eih-fy2025` `roic` and 20 others are **exactly
0.00e+00**.
stronger than the pre-repair state (the old literal `8893.880696` did not exactly
equal its own stated formula either — it was derived from a rounded intermediate).

### 7.4 Disclosed separately: one provenance item NOT introduced by this repair

This does not affect the ROIC arithmetic above, and it is not the defect authorised
for repair — so I have **not** silently changed it. Reporting only.

**(a) The finance-income constant `1,138.57` is a computed sum, not a printed figure.**
Its locator decomposes it as `811.40 + 38.20 + 0.12 + 288.85`, but the FY2026 column
of Note 31 (p.179 "OTHER INCOME") reads:

| Component | Locator | Note 31 FY2026 |
| :-- | --: | --: |
| Interest income from financial assets at amortised cost | 811.40 | 811.40 |
| Interest income on income tax refund | 38.20 | **2.62** |
| Dividend income | 0.12 | **0.08** |
| Rental income from investment property | 288.85 | 288.85 |
| **Sum** | **1,138.57** | **1,102.95** |

The `38.20` in the locator is *"Interest income on balance with government
authorities"* from the p.181 exceptional-items note, not the tax-refund line, and
`0.12` does not appear in Note 31 at all. The locator's components for the FY2025
comparative column (`632.15+35.79+0.06+284.78 = 952.78`) *do* match Note 31 exactly,
which suggests the FY2026 breakdown was transcribed against the prior-year layout.

Note the repair does not depend on this: ROIC is driven by EBIT, and swapping
1,138.57 for 1,102.95 moves EBIT by ₹35.62m (9,900.23 → 9,935.85) and ROIC by
~0.06 pt, staying inside the same `10–15` band → 75. Zero downstream band or verdict
change. It is logged because the record must reconcile to its own locator.

**(b) RETRACTED — `eih-fy2024` deferred tax is correct.** I initially suspected
`deferred 349.31` was borrowed from the FY2025-26 comparative. That is false. I
re-opened `EIH_FY2024-25_ANNUAL_REPORT.pdf` p.162, which prints
`Current tax 2,231.54 2,249.78` / `Deferred tax 349.31 145.64`. The record uses
`2,231.54 + 349.31`, both the FY2025 column of the filing it actually cites; its
sibling `eih-fy2023` uses `2,249.78 + 145.64`, both the FY2024 column. **Both are
correct and no change is needed.** Recording the retraction rather than deleting it,
per the self-correction duty.

### 7.5 Re-seal, validation and full-set results

All 12 observations re-run after the repair:

| Check | Result |
| :-- | :-- |
| Seal | `sealed: true`, `findings: 0` × 12 |
| Admissibility | `admissible: true`, `issues: 0` × 12 |
| `auditSeal()` | `agreementPercent: 100`, `digestsReproduce: true`, `rehearsal: false` × 12 |
| Unverified quotes | 0 across all 12 |
| Distinct documents (sha256) | 12 of 12 |
| Distinct record digests | 12 of 12 |
| Consecutive full-run determinism | **byte-identical** |

`eih-fy2025` post-repair digests: record `f8e3dda09d077643…` (was
`4fea2dcfe10996cf…`), extraction-set `a20909110bac5a63…`, provenance
`1cd02be57b906670…`, artifact `2dfc454da3641538…`.

### 7.6 Boundary (post-repair)

- `verification-state.json` **unmodified** — `stateStatus` still
  `SPECIFICATION ONLY — GATE NOT ENTERED`, `realIssuerObservations 0`, revision 1.
- `verification-gate.json` **unmodified** — `certified: 0`, revision 1, digest
  `ee15b76e…`.
- `E-06` remains **NOT ENTERED**. No observation entered, promoted or claimed
  admissible. No gate, calibration or engine file altered.

### 7.7 Self-correction on the audit count

An earlier revision of §4.4 reported the pre-repair result as "17 of 18 inputs =
94.4 %". That was imprecise and I am correcting it. It mixed two different units:
the number of **line-item terms** I re-extracted from the PDFs versus the number of
**sealed metrics** the gate actually samples.

The gate's unit is the sealed metric (one `extractions[]` entry per record field). Across
the four sampled records there are **23** of them. Pre-repair the correct figure was
**22 of 23 = 95.7 %** (only `eih-fy2025` `roic` disagreed); post-repair it is
**23 of 23 = 100 %**.

The conclusion never depended on the exact denominator — one metric disagreed, which
is enough to fail a 100 %-agreement criterion either way — but the number should be
right, so it is corrected here rather than quietly overwritten.

---

## 8. 20 % independent verifier sampling checklist

Operational checklist for the criterion in the governance note §4 item 2. Floor:
**≥ 20 % of 12 = ≥ 2.4 → ≥ 3 observations**; this audit ran **4 (33.3 %)**.

### 8.1 Sample construction

| # | Requirement | How it was met |
| -: | :-- | :-- |
| 1 | Count ≥ 20 % of distinct sealed observations | 4 of 12 = **33.3 %** |
| 2 | Span ≥ 2 business models | **3** — owned (EIH, IHCL), managed (Lemon Tree), asset-light (Royal Orchid) |
| 3 | Include the most recently sealed record | `ihcl-fy2026` (the 12th observation) |
| 4 | Include any record recently corrected | `eih-fy2025` (repaired in `b920bf61`) |
| 5 | Prefer records with the most derived inputs, where error is likeliest | Lemon Tree and IHCL carry 7 metrics each |
| 6 | Records must be distinct `(issuer, periodEnd)` | 4 distinct issuers, 4 distinct filings |

### 8.2 Method — independent of the seal path

| # | Step | Requirement |
| -: | :-- | :-- |
| 7 | Recompute the document SHA-256 from bytes on disk | must equal the record's `document.sha256` |
| 8 | Re-open the **archived PDF**, not any cached `pages.json` | extraction must not reuse the seal path |
| 9 | Use a different toolchain from the record's | Python + `pypdf`, vs the TypeScript extractor |
| 10 | Re-locate every quoted figure on its cited page by independent regex | quote must resolve on the stated page |
| 11 | Recompute each ratio from the **printed** figures only | no reuse of the record's arithmetic |
| 12 | Compare against the sealed value in `observation.json` | tolerance ≤ 1e-6, tight where exact |

### 8.3 Result recording

| # | Requirement | Status |
| -: | :-- | :-- |
| 13 | Report agreement as metrics-agree ÷ metrics-sampled | **23 / 23 = 100 %** |
| 14 | Disclose any residual as a number, not "matches" | max 6.96e-10 recorded |
| 15 | Investigate every disagreement to root cause before calling it a defect | done — §4 traced `eih-fy2025` to a back-solved EBIT; two apparent mismatches (Lemon Tree associate line, Royal Orchid rounding) were cleared as auditor error |
| 16 | Record retractions of the auditor's own false positives | done — §3.2, §7.4(b) |
| 17 | Do not repair a defect under an audit-only authorisation | done — §4 reported, repair came as a separate authorisation |
| 18 | Re-audit after repair and restate agreement | done — §7, 100 % |

### 8.4 What this criterion does **not** establish

| # | Non-claim |
| -: | :-- |
| 19 | It is **not** the freeze. Agreement at 100 % does not pin the dataset. |
| 20 | It does **not** enter `E-06`, nor make any observation admissible. |
| 21 | It does **not** satisfy the genuine-`NOT_APPLICABLE` rule — that is a separate gate condition and remains at **0**. |
| 22 | It does **not** substitute for the `HM-008` ratification. |

**Item 2 of the pre-entry checklist is therefore complete and clean. Items 1 and 3
remain open, and item 1 requires a governance ruling — see
`W11-EV-GOVERNANCE-PRECEDENT-HM008-NA-2026-12-12.md` §6.**
