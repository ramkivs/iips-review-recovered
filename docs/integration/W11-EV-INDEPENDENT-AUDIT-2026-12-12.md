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
is **17 of 18 inputs = 94.4 %**, so `auditAgreementPercent` **cannot be claimed as
100** and `E-06` **must not be entered** until the record is corrected and re-audited.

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
