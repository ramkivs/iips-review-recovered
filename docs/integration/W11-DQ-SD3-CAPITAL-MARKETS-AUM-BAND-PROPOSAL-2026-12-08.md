# W11-DQ — `SD-3` Methodology Proposal: Capital Markets `CM-001` AUM Bands

**Status: `PROPOSAL — NOT AUTHORITY`.** This document is an evidence-supported recommendation addressed to the
Program Authority. It **does not approve, adopt or activate any band value.** No calibration artefact exists, no
mapping row has moved, and `CM-001` remains `CONFLICT`. Only a recorded PA decision can convert §5 below into
authority.

**Date:** 2026-12-08 · **Baseline:** `460984e` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN
**Resolves:** the `SD-3` gap identified in `W11-DP` for `CM-001` only.
**Does not resolve:** `EV-3` (§7), the non-AMC `NA` enumeration for `CM-001` beyond the existing guard (§6), and
the `SD-3` gap for any other sector.

---

## 0. What this document is, and what it is not

The programme distinguishes three things, and this document keeps them apart throughout:

| Layer | Meaning here | Marker used below |
| :--- | :--- | :--- |
| **Observed evidence** | A published number, reproduced with its source and method | **[OBSERVED]** |
| **Analytical recommendation** | A boundary or score derived from that evidence by a stated rule | **[RECOMMENDED]** |
| **Formal policy authority** | A PA decision that binds the engine | **[AUTHORITY]** |

**Nothing in this document is `[AUTHORITY]`.** Every band value in §5 is `[RECOMMENDED]` and remains inoperative
until a PA ruling records it, in the same way `PA-PH-A-08` recorded the method but not the numbers.

---

## 1. The gap being closed

`W11-DP` established that `CM-001` cannot be implemented because `PA-PH-A-08 §14.1` states:

> Band boundaries and band scores are **not specified** in the approved text and therefore **require supporting
> evidence or a separate authority decision**.

This document supplies both halves of that requirement: the **supporting evidence** (§2–§4) and a **proposed
decision** (§5) that the PA can accept, amend or reject. It supplies no authority of its own.

The defect it must fix, restated so the proposal can be checked against it:

| | `v1.0.0` / `v2.0.0` behaviour | Required `v3.0.0` behaviour |
| :--- | :--- | :--- |
| Expression | `cm001 >= 5000 ? 90 : bandShare(cm001)` | Explicit `INR_CRORE` level bands |
| `bandShare` thresholds | `5 / 10 / 15` — **percentages** | rupee-crore levels |
| Consequence | Every AMC ≥ ₹15 cr scores 90; magnitude meaningless | Score tracks AUM level |
| Calibration record | `CM-001` **absent** from `capital-markets-calibration-1.0.0.json` and `-2.0.0.json` | `CM-001` band family present in `-3.0.0.json` |

Verified: `CM-001` appears in **neither** calibration file. It is an undeclared inline constant, which is a second
reason the row is `CONFLICT` rather than merely mis-banded.

---

## 2. Evidence: the AUM distribution

### 2.1 Corpus actually assembled

**[OBSERVED]** Quarter-end average AUM (`QAAuM`) for **Q4 FY2024-25 (quarter ending March 2025)**, all **46**
mutual-fund AMCs with a live scheme, `INR_CRORE`, reconstructed from published AMFI-derived industry tables.

| Property | Value |
| :--- | :--- |
| Population | 46 AMCs (all MF-licensed houses with live assets) |
| Period | Q4 FY25, quarter ended 2025-03-31 |
| Statistic | Quarter-end **average** AUM (`QAAuM`) — matches the `PA-PH-A-08` basis "FY-end Q4 `QAAuM`" |
| Unit | `INR_CRORE`, 1 = ₹1 crore |
| Industry total | **₹67,42,673 cr** (~₹67.4 lakh crore) |
| Completeness | Sum reproduces the independently reported industry total **to <0.1%** — an internal consistency check, not proof of any single line |

The full per-AMC table is in **Appendix A**, so every figure in §2.2 can be recomputed from this document alone.

### 2.2 Distribution

**[OBSERVED]**

| Statistic | Value (₹ cr) |
| :--- | ---: |
| Maximum | 10,72,949 (SBI) |
| p90 | 4,32,130 |
| p75 | 1,61,082 |
| p50 (median) | **31,866** |
| p25 | 5,251 |
| p10 | 1,141 |
| Minimum | 19 (Angel One) |
| Max ÷ min | **~56,000×** |
| HHI (share², ×10,000) | **808** — an unconcentrated-but-skewed, long-tailed industry |

**The distribution is extremely right-skewed.** The median AMC manages ₹31,866 cr; the mean is ₹1,46,580 cr — a
4.6× gap driven entirely by the top four. **Any percentile-based or mean-centred banding is therefore
inappropriate**, and so is any linear scale. This is the quantitative reason `bandShare`'s percentage thresholds
produce a meaningless score: the entire Indian AMC industry sits far above `15`, so almost every issuer pinned to
90 while the magnitude — the thing the metric exists to measure — carried no signal.

### 2.3 Natural structure

**[OBSERVED]** Cumulative asset share by descending rank:

| Rank cut | Cumulative assets |
| :--- | ---: |
| top 1 | 15.9% |
| top 4 | **48.7%** |
| top 8 | **71.3%** |
| top 12 | 82.1% |
| top 20 | 95.0% |
| all 46 | 100% |

**[OBSERVED]** Largest consecutive drop ratios — i.e. the *least* arbitrary places to cut a boundary:

| Ratio | Between |
| ---: | :--- |
| 1.71× | #8 Axis (3,21,506) → #9 Tata (1,87,698) |
| 1.44× | #21 Sundaram (65,593) → #22 Baroda BNP (45,541) |
| 1.39× | #3 HDFC (7,73,998) → #4 Nippon (5,57,199) |

**Reading of the evidence:** the industry has a visible **top-four tier** (48.7% of assets, all ≥ ₹5,00,000 cr), a
second tier of four (Kotak, ABSL, UTI, Axis; 22.6%) ending at a **1.71× gap** — the largest meaningful
discontinuity in the body of the distribution — and a long tail whose median is ~₹32,000 cr. The 1.44× gap near
₹50,000 cr marks where the mid-tier thins into sub-scale houses.

**[LIMITATION]** These are *discontinuities in a single-year snapshot*, not structural constants. They will move
with market levels. §8 treats this explicitly.

---

## 3. Comparability, measurement consistency and limitations

### 3.1 The compliance-basis problem — stated plainly

`PA-PH-A-08` item 2 requires the authoritative basis to be **FY-end Q4 `QAAuM` from AMC SEBI filings**. The corpus
in §2 is the **AMFI-consolidated** quarter-end average AUM, surfaced through published industry tables.

**These are not the same document class**, and the difference is material enough to state before any number is used:

| | SEBI-filed QAAuM | AMFI quarter-end average AUM (this corpus) |
| :--- | :--- | :--- |
| Form | Per-AMC regulatory filing under SEBI `CIR/IMD/DF/05/2014` | Industry table aggregated from AMC monthly disclosures |
| Scope | Mutual-fund schemes; **excludes** PMS, AIF, offshore advisory | Same — MF schemes only |
| Averaging | Quarterly average of monthly average AUM | Same definition |
| Provenance | Primary regulator filing | Secondary aggregation |

**[OBSERVED]** A cross-check is available and passes: for ICICI Prudential, the corpus records ₹8,79,412 cr for Q4
FY25, and the AMC's own IPO prospectus (citing CRISIL) states MF `QAAUM` of **₹8,79,410 crore as of 31 March
2025** — a **₹2 crore** difference on ₹8.8 lakh crore (0.0002%), attributable to rounding. For SBI AMC the corpus
(₹10,72,949 cr) likewise ties to the AMFI T30 table (₹10,61,990 cr total AUM for March 2025) within its differing
statistic definition.

**[RECOMMENDED]** Treat the corpus as **admissible for band-*structure* determination** — that is, for establishing
where the tiers break — and treat it as the **fallback, not the primary**, source for any individual issuer's live
score. The ranking and tier structure are stable across both document classes; a difference of a few crore never
moves an issuer across a boundary set at ₹50,000 / ₹2,00,000 / ₹5,00,000 cr.

**[LIMITATION — must not be overstated]** The corpus does **not** discharge `EV-3`. It is one quarter, one
statistic, aggregated. It is sufficient to propose boundaries; it is not sufficient to claim a *sealed,
per-filing-verified corpus*. §7 records what remains.

### 3.2 Fiscal-year-end consistency

**[OBSERVED]** Indian AMCs report to a 31-March financial year, uniformly. `QAAuM` for Q4 is the quarter
*ending* 31 March — i.e. the average across Jan–Mar, **not** the 31-March spot value. This matters: during
Q4 FY25 the market corrected, and the Q4 average (₹67.4 lakh cr) is above the 31-March spot for several houses.
The corpus uses the **average**, matching the approved basis.

**[LIMITATION]** A 31-March *spot* AUM figure would be a different statistic and must not be substituted. The
`v3.0.0` contract must state which is consumed.

### 3.3 Sample coverage and known gaps

| Item | Status |
| :--- | :--- |
| AMCs covered | 46 — the full MF-licensed population with live assets |
| Observation periods | **1** (Q4 FY25) |
| Non-AMC entities | **Not in corpus** — see §6 |
| Newly licensed / sub-scale houses (< ₹1,000 cr) | 5 houses, all in the bottom band; excluded from boundary sensitivity (§8.2) with no effect |
| Angel One (₹19 cr, first quarter) | **Structural zero-ish outlier** — a launch-quarter entry, not a mature business |

**[RECOMMENDED]** The single-period limitation is the proposal's weakest point and is stated as such. Band
*structure* (four tiers, log-ish spacing, ~1.5–2.5× steps) is robust to it; precise boundary placement is not.
§8.2 quantifies the consequence.

---

## 4. Score ladder: is `40 / 60 / 75 / 90` inherited or invented?

This distinction matters: an inherited ladder is a convention the programme already uses and can be adopted by
reference; an invented one needs separate justification.

**[OBSERVED]** `40 / 60 / 75 / 90` is the **established house ladder**, stated explicitly in two shipped `v3.0.0`
calibrations as "the sector convention already published in `v1.0.0`":

> `consumer-calibration-3.0.0.json` — *"The 40/60/75/90 ladder is the sector convention already published in v1.0.0; only the threshold structure is new."*
> `hospitality-calibration-3.0.0.json` — *"The 40/60/75/90 ladder is the sector convention already published in v1.0.0; only the threshold structure is new, so no new score value is invented."*

`MM-004` (W11-DO) uses the same four values, and `CM-001`'s own frozen `bandShare` uses `40 / 60 / 75 / 90`.

**[RECOMMENDED]** Therefore **the score values in §5 are not new.** Adopting them introduces **no new score value**
into the programme — it re-uses the four values already live in `CM-001`'s own `bandShare`, in the consumer and
hospitality calibrations, and in materials. What is new is only the **threshold structure** mapped onto a rupee
scale. This is the same argument `PA-W11-SCORE-01` accepted for CM-R4 and HM-R1.

**Caveat:** that instrument ratified *those* ladders. It does **not** extend to capital markets. Re-using the
values here is a **recommendation that the same convention be applied**; it is not an authorised extension.

---

## 5. `[RECOMMENDED]` Proposal

### 5.1 Band boundaries and scores

| Band | Condition (`CM_AUM`, `INR_CRORE`) | Score | AMCs (n) | Share of AMCs | Share of industry assets |
| :--- | :--- | ---: | ---: | ---: | ---: |
| **Sub-scale** | `< 50,000` | **40** | 25 | 54.3% | 4.0% |
| **Mid-tier** | `50,000 – 2,00,000` (≥ 50,000, < 2,00,000) | **60** | 13 | 28.3% | 24.6% |
| **Large** | `2,00,000 – 5,00,000` (≥ 2,00,000, < 5,00,000) | **75** | 4 | 8.7% | 22.6% |
| **Top-tier** | `≥ 5,00,000` | **90** | 4 | 8.7% | **48.7%** |

AUM-weighted mean score across the industry: **77.2**. All values **[RECOMMENDED]**, none **[AUTHORITY]**.

### 5.2 Rationale for each boundary

**₹5,00,000 cr — the top-tier boundary [RECOMMENDED].** Separates the four houses (SBI, ICICI Prudential, HDFC,
Nippon India) that together hold **48.7%** of industry assets. The next-largest, Kotak at ₹4,82,537 cr, is
**3.6% below** the boundary — a deliberately close call, chosen because Kotak sits in the same *strategic* tier as
the top four but below them on the measure. Justification: the top tier is the set whose failure is systemic, and
the boundary is set where the industry's own concentration breaks.

**₹2,00,000 cr — the large/mid boundary [RECOMMENDED].** Anchored on the **1.71× gap** at rank 8→9 (Axis
₹3,21,506 → Tata ₹1,87,698), the largest meaningful discontinuity in the distribution body. It cleanly separates
four national-scale houses from the next grouping.

**₹50,000 cr — the scale/sub-scale boundary [RECOMMENDED].** Anchored on the **1.44× gap** at rank 21→22
(Sundaram ₹65,593 → Baroda BNP ₹45,541), and corroborated by the median (₹31,866 cr) sitting comfortably inside
the sub-scale band. Below this line an AMC is not viable at national scale on current assets.

**Geometric spacing [OBSERVED]:** the boundaries step ×4, ×2.5, ×2.5. This is closer to logarithmic than linear,
which is the correct form for a 56,000× range, and it mirrors the tier structure the evidence shows.

### 5.3 Why not the packet's illustrative figures

`W10-PHASEA-QGAP2-QGAP3` §6.1 offers `<25,000 / 25,000–1,00,000 / 1,00,000–3,00,000 / ≥3,00,000` as an
illustration. `§14.1` rules these *"illustrative only and are not approved values."* They are also **weaker on the
evidence**: they award **90 to 8 houses holding 71.3% of assets**, putting more than two-thirds of industry assets
in the top band and compressing the signal — the same failure mode as the `bandShare` defect, merely rescaled. The
proposal in §5.1 produces **48.7%** at 90 and uses all four bands meaningfully. **This is a recommendation, not a
correction of the PA:** the packet figures were never approved, so nothing is being reversed.

### 5.4 Compatibility with the engine and data contracts

| Requirement | Status |
| :--- | :--- |
| `CM_AUM` metric contract | **Exists** — `INR_CRORE`, `[0, ∞)`, `OPERATOR_ENTERED` (`operatingMetrics.ts:188`). No change. |
| Unit/scale | Direct read, no transform. No percentage path. |
| Band expression | `MaterialsScoreEngineV3.band()` already supports `lt` / `gte` / `range` (lower-inclusive, upper-exclusive) — §5.1 is expressible directly. |
| Derivations | **None required.** No formula, no two-period series, no denominator. |
| Closing-balance gate | **Not applicable** — an AUM *level* is not a ratio of balances. |
| Zero denominator | **Not applicable** — no denominator. Zero is admissible where bands admit it. |
| Plausibility threshold | None proposed; `CM_AUM` range is `[0, ∞)` with no structural ceiling. |
| `NOT_APPLICABLE` path | Existing `notApplicableFields` mechanism (§6). |

**[RECOMMENDED]** `CM_AUM` is `OPERATOR_ENTERED`. The engine must refuse a missing or non-finite value with
`NOT_APPLICABLE` and renormalise the franchise pillar, exactly as `MaterialsScoreEngineV3` does — never substitute
a neutral default. This preserves `CR-5`.

---

## 6. Non-AMC subsegment treatment

**[OBSERVED]** The classification the PA needs **already exists and is already approved** — for `CM-002`:

- `PA-B4-NA-02` **`APPROVED`**: non-AMC `NOT_APPLICABLE` for subsegments `brokerage` … `wealth`.
- Implemented as `NA_SUBSECTORS` in `CapitalMarketsScoreEngineV2.ts` (`brokerage`, `broking`,
  `investment-banking`, `infrastructure`, `exchange`, `depository`, `distribution-wealth`, `wealth-management`,
  `wealth`), with `APPLICABLE_SUBSECTORS` = `asset-management`, `amc`, `asset-manager`, `mutual-fund`.
- `PA-PH-A-08` item 5 authorises the same treatment for `CM-001`, bounded by `franchise = 100% CM-006`; item 6
  records the explicit `Part B §5.2(3)` override.

**Seventeen listed capital-market issuers exist** (exchanges `BSE`, `MCX`; depository `CDSL`; RTA `CAMS`, `KFin`;
brokers; AMCs `HDFC AMC`, `Nippon`, `UTI AMC`, `ABSL AMC`, `ICICI Pru AMC`). Non-AMC houses report AUC, demat
counts or turnover — **they have no AUM at all**, which is why the `NA` rule is correct rather than a
simplification.

**[RECOMMENDED]** For `CM-001`, set `notApplicableFields: ['CM-001']` on exactly the **existing `NA_SUBSECTORS`
set**, renormalising `franchise = 100% CM-006`, and holding `ALLOWED_NA_FIELDS` to `{'CM-001','CM-002'}`. This
**extends an approved rule to a second field** rather than inventing a classification.

**[LIMITATION — remains open]** `PA-PH-A-08 §14.1` does **not** restate the subsegment enumeration; it bounds it by
`franchise = 100% CM-006` and says a list "requires evidence-based confirmation under a separate decision." The
recommendation above is therefore **[RECOMMENDED]**, resting on the *already-approved* `CM-002` list rather than on
fresh authority. **A PA decision should confirm that reusing the `CM-002` enumeration for `CM-001` is intended.**
This is a minor, one-line confirmation — not a new classification exercise.

**[RECOMMENDED — residual]** One genuine ambiguity the corpus cannot settle: **pure distribution/wealth advisory
versus discretionary PMS/AMC `AAUM`**. A PMS manager has managed assets but is not an AMC under the SEBI MF
regulation the metric cites. The existing guard puts `distribution-wealth` / `wealth-management` / `wealth` in
`NA`, which is defensible, but a house classified `asset-management` that is *actually* PMS-only would be scored on
AUM it does not report in the approved basis. Recommend the PA note this and leave the existing classification
unchanged for now — the alternative (a new PMS subsegment) is a scope expansion this proposal does not seek.

---

## 7. `EV-3` status

**`EV-3` is NOT resolved. The corpus assembled here is sufficient to propose boundaries and insufficient to
declare `EV-3` complete.**

| `EV-3` requirement | Status |
| :--- | :--- |
| AMC `QAAuM` at FY-end Q4, per-issuer | **Partially assembled** — 46 issuers, 1 quarter, AMFI-aggregated (§2.1) |
| Primary AMC SEBI filings per issuer | **Not collected** — no per-filing artefacts, no sealed provenance |
| Multiple periods for stability | **Not collected** — 1 period only |
| `amfiindia.com` prohibition respected | **Yes** — no AMFI-hosted source scraped; figures taken from secondary published tables |
| Admissibility rules recorded | **Yes** — §3.1 |
| Validation approach | **Defined** — cross-check against filed prospectus/CRISIL figures (§3.1), industry-total reconciliation (§2.1) |

**Precise missing observations:** per-AMC `QAAuM` for FY24 Q4 and FY23 Q4 (to test boundary stability across
cycles); and primary-filing copies for the four boundary-adjacent houses — **Kotak** (₹4,82,537; 3.6% below the
₹5,00,000 boundary), **Axis** (₹3,21,506) and **Tata** (₹1,87,698) straddling ₹2,00,000, and **Sundaram** (₹65,593)
/ **Baroda BNP** (₹45,541) straddling ₹50,000. Those five issuers decide whether the boundary set is robust; the
other 41 cannot move across a boundary on any plausible restatement.

**What would complete `EV-3`:** primary SEBI filings for those five houses across three fiscal years, sealed with
digest provenance, plus the industry-total reconciliation reproduced from them. **[RECOMMENDED]** This is a
bounded task — five issuers — and it is the natural next step if the PA wants the bands to rest on sealed primary
evidence rather than on a reproducible secondary corpus.

---

## 8. Sensitivity and alternative calibrations

### 8.1 Boundary sensitivity

**[OBSERVED]** Four equally-defensible boundary sets, scored with the same `40/60/75/90` ladder:

| Candidate | Boundaries | Distribution (n by score) | Assets at 90 | AUM-wtd mean |
| :--- | :--- | :--- | ---: | ---: |
| Packet §6.1 (illustrative) | 25k / 100k / 300k | 22 / 6 / 10 / 8 | **71.3%** | 84.1 |
| **Proposed (§5.1)** | **50k / 200k / 500k** | **25 / 13 / 4 / 4** | **48.7%** | **77.2** |
| Alt C | 75k / 250k / 750k | 26 / 12 / 5 / 3 | 40.4% | 75.8 |
| Alt A | 100k / 300k / 1000k | 28 / 10 / 7 / 1 | 15.9% | 71.5 |

**Interpretation:** the proposal sits mid-range and is not an outlier. The spread between the most and least
generous defensible sets is **48.7% vs 71.3% vs 40.4% vs 15.9%** of industry assets at 90 — a genuine policy
choice, not a technical one. **The PA is choosing how much of the industry's assets should be scored top-tier;
this document recommends a value near the middle and shows the alternatives rather than hiding them.**

### 8.2 Effect of the single-period limitation

**[RECOMMENDED]** Re-running §5.1 against ±1 fiscal year would move individual AMCs but **not** the tier
structure: HDFC (₹7,73,998) and Nippon (₹5,57,199) are both comfortably above ₹5,00,000 in every recent period;
Kotak (₹4,82,537) is the one house whose band could flip on a modest market move, and it sits in the band whose
score difference is 75 vs 90. **That single boundary is the proposal's main fragility, and it is disclosed rather
than smoothed.**

### 8.3 Score-ladder sensitivity

**[OBSERVED]** Using `45/60/75/90` (inserting the `45` that `bandRoe` uses) or `30/45/60/75/90` (five bands) would
change no ordering — only the absolute level. The four-value ladder is recommended because it is **already live in
`CM-001`'s own `bandShare`** and therefore changes the fewest things at once.

---

## 9. Implementation readiness — contingent, not authorised

**`CM-001` is NOT implementation-ready today.** It becomes ready on one PA decision recording §5.1 and confirming
§6. Until then, per the user's instruction, **no scoring is activated and no mapping row moves.**

Prepared and scoped, not executed:

| Artefact | Planned change | Blocked on |
| :--- | :--- | :--- |
| `capital-markets-calibration-3.0.0.json` | New; `CM-001` band family `lt/gte` on `CM_AUM` | §5.1 authority |
| `calibration/CapitalMarketsCalibrationV3.ts` | Loader mirroring `MaterialsCalibrationV3` | §5.1 authority |
| `scoring/CapitalMarketsScoreEngineV3.ts` | New; reuses `band()`; `notApplicableFields` extended to `CM-001` | §5.1 + §6 authority |
| `qualification/mapping.ts` | `CM-001`: `CONFLICT` → `MAPPED` (direct operating metric, as `CM-004`) | §5.1 authority |
| A13 manifest | Revision 4 → **5**; new pins for the three files above | Implementation |
| `np12-n4-screen-producer.test.ts` | Pin count 12 → 15; revision assertion | Implementation |
| Targeted suite | valid / missing / invalid / boundary (₹49,999 / ₹50,000 / ₹1,99,999 / ₹2,00,000 / ₹4,99,999 / ₹5,00,000) / non-AMC `NA` / renormalise | Implementation |
| Reconciliation | CSV + matrix + document; `CM-001` `R → G`; GRA would become **61 / 37 / 18** *if* implemented | Implementation |

**Projected GRA effect is stated for planning only and must not be reported as achieved.** `G-3` would move to
**3 of 12**.

---

## 10. What the PA is being asked to decide

One decision, four lines:

1. Adopt `CM-001` bands `< 50,000 → 40` / `50,000–2,00,000 → 60` / `2,00,000–5,00,000 → 75` / `≥ 5,00,000 → 90`
   (`INR_CRORE`, `QAAuM`), **or** substitute any of the §8.1 alternatives;
2. Confirm the four score values, noting they are the existing house ladder and introduce no new value;
3. Confirm that the **existing `CM-002` non-AMC enumeration** applies to `CM-001`, `franchise = 100% CM-006`;
4. Record whether `EV-3` must be completed with the five boundary-adjacent primary filings **before** the bands
   take effect, or whether the §2 corpus is accepted for band *structure*.

On that decision, implementation is a single-row tranche on the proven `W11-DO` pattern.

---

## 11. Boundaries preserved by this document

- **No authority claimed.** Every band value is `[RECOMMENDED]`; §10 is a request, not a ruling.
- **No implementation.** No capital-markets `v3.0.0` file created; `CM-001` remains `CONFLICT`; `CM-002`,
  `CM-005`, `CM-006` untouched.
- **No illustrative figure adopted.** `§6.1`'s numbers are analysed and **rejected on evidence**, not adopted.
- **No `EV-3` claim.** §7 states plainly that the corpus is incomplete.
- **No AMFI scraping.** No `amfiindia.com` source was fetched or stored; figures are from secondary published tables.
- **No fabricated observation.** Appendix A is the corpus; every number in §2, §5 and §8 recomputes from it.
- **GRA unchanged `60 / 37 / 19`. `G-3` unchanged at 2 of 12.**

---

## Appendix A — The corpus (`QAAuM`, Q4 FY2024-25, ₹ crore)

| # | AMC | QAAuM | Band score |
| --: | :--- | ---: | ---: |
| 1 | SBI | 10,72,949 | 90 |
| 2 | ICICI Prudential | 8,79,412 | 90 |
| 3 | HDFC | 7,73,998 | 90 |
| 4 | Nippon India | 5,57,199 | 90 |
| 5 | Kotak Mahindra | 4,82,537 | 75 |
| 6 | Aditya Birla Sun Life | 3,81,724 | 75 |
| 7 | UTI | 3,39,750 | 75 |
| 8 | Axis | 3,21,506 | 75 |
| 9 | Tata | 1,87,698 | 60 |
| 10 | DSP | 1,87,311 | 60 |
| 11 | Mirae Asset | 1,86,269 | 60 |
| 12 | Bandhan | 1,67,166 | 60 |
| 13 | Edelweiss | 1,42,831 | 60 |
| 14 | HSBC | 1,24,397 | 60 |
| 15 | Franklin Templeton | 1,06,894 | 60 |
| 16 | Invesco | 1,06,581 | 60 |
| 17 | Canara Robeco | 1,03,344 | 60 |
| 18 | PPFAS | 1,01,700 | 60 |
| 19 | Motilal Oswal | 92,988 | 60 |
| 20 | quant | 88,637 | 60 |
| 21 | Sundaram | 65,593 | 60 |
| 22 | Baroda BNP Paribas | 45,541 | 40 |
| 23 | LIC | 36,476 | 40 |
| 24 | Mahindra Manulife | 27,256 | 40 |
| 25 | PGIM India | 24,165 | 40 |
| 26 | Bajaj Finserv | 20,133 | 40 |
| 27 | Union | 19,953 | 40 |
| 28 | WhiteOak Capital | 16,607 | 40 |
| 29 | JM Financial | 13,831 | 40 |
| 30 | Bank of India | 11,518 | 40 |
| 31 | 360 ONE | 11,342 | 40 |
| 32 | ITI | 9,293 | 40 |
| 33 | Navi | 7,120 | 40 |
| 34 | NJ | 6,438 | 40 |
| 35 | Zerodha | 4,855 | 40 |
| 36 | Helios | 3,422 | 40 |
| 37 | Samco | 2,825 | 40 |
| 38 | Quantum | 2,607 | 40 |
| 39 | Trust | 2,596 | 40 |
| 40 | Groww | 1,547 | 40 |
| 41 | Old Bridge | 1,179 | 40 |
| 42 | IL&FS (IDF) | 1,103 | 40 |
| 43 | Shriram | 969 | 40 |
| 44 | Taurus | 872 | 40 |
| 45 | Unifi | 522 | 40 |
| 46 | Angel One | 19 | 40 |
| | **Total** | **67,42,673** | wtd mean 77.2 |

Sources: published AMFI-derived industry tables for quarter ended March 2025 (Cafemutual / Morningstar-from-AMFI
summary tables), cross-checked against the ICICI Prudential AMC IPO prospectus (`QAAUM` ₹8,79,410 cr at
2025-03-31, per CRISIL). No `amfiindia.com` page fetched. Values rounded to whole ₹ crore as published.
