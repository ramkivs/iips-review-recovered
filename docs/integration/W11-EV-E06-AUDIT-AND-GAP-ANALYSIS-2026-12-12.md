# W11-EV — E-06 audit and gap analysis (`38cce9e9`)

**Work item:** W11-EV — hospitality real-issuer observation set
**Branch:** `feat/w11-ev-next-hospitality-issuer` @ `38cce9e9`
**Calibration / engine:** `3.0.0` (pinned, unmodified)
**Gate:** `PA-W11-VER-01` · `E-06` `sector.hospitality`
**Status:** **NOT ENTERED** — `verification-state.json` untouched, no observation entered.
**Date:** 2026-12-12 · **asOf window:** `2026-12-04`, start `2022-04-01`, 48 months

---

## 1. Executive finding

The set is **clean and reproducible but not gate-complete**, and the headline number is
**overstated by two**.

| Claim | Verified |
| :-- | :-- |
| 11 admissible observations | **11 records re-seal and validate**, 0 findings, 0 issues |
| 11 distinct issuer-periods | **9 distinct issuer-periods** — two duplicate pairs exist |
| 7 of 8 band families | **7 of 8 confirmed** — `HM-008` genuinely absent |
| ≥ 2 business models | **met** — but only 2 *scored* models, not 3 |
| Genuine `NOT_APPLICABLE` | **not met** — 0 records |

Every record regenerates **byte-identical** from its source script, so the seals are
reproducible, not merely self-consistent.

---

## 2. Per-record verification

All 11 scripts were re-run from `38cce9e9` and the resulting `observation.json` files
diffed against the committed artifacts: **all 11 identical (0 byte drift)**.

| # | Record | Issuer | Period end (declared) | BM | Cov | Composite | Seal | Val | Audit |
| -: | :-- | :-- | :-- | :-- | :-: | --: | :-: | :-: | :-: |
| 1 | `chalet-fy2024` | Chalet Hotels Ltd | 2026-03-31 ⚠ | owned | 6/8 | 79.7 Buy | 0 | 0 | 100 |
| 2 | `chalet-fy2025` | Chalet Hotels Ltd | 2026-03-31 | owned | 6/8 | 76.7 Buy | 0 | 0 | 100 |
| 3 | `eih-fy2023` | EIH Ltd | 2024-03-31 | owned | 3/8 | 90.0 Strong Buy | 0 | 0 | 100 |
| 4 | `eih-fy2024` | EIH Ltd | 2025-03-31 | owned | 3/8 | 90.0 Strong Buy | 0 | 0 | 100 |
| 5 | `eih-fy2025` | EIH Ltd | 2026-03-31 | owned | 5/8 | 85.3 Strong Buy | 0 | 0 | 100 |
| 6 | `ihcl-fy2025` | Indian Hotels Co Ltd | 2025-03-31 | owned | 7/8 | 80.8 Strong Buy | 0 | 0 | 100 |
| 7 | `lemon-tree-fy2023` | Lemon Tree Hotels Ltd | 2024-03-31 | managed | 7/8 | 66.4 Accumulate | 0 | 0 | 100 |
| 8 | `lemon-tree-fy2024` | Lemon Tree Hotels Ltd | 2025-03-31 | managed | 7/8 | 68.2 Accumulate | 0 | 0 | 100 |
| 9 | `lemon-tree-fy2025` | Lemon Tree Hotels Ltd | 2026-03-31 | managed ⚠ | 7/8 | 72.0 Buy | 0 | 0 | 100 |
| 10 | `royal-orchid-fy2024` | Royal Orchid Hotels Ltd | 2026-03-31 ⚠ | asset-light | 4/8 | 59.6 Hold | 0 | 0 | 100 |
| 11 | `royal-orchid-fy2025` | Royal Orchid Hotels Ltd | 2026-03-31 | asset-light | 4/8 | 58.7 Hold | 0 | 0 | 100 |

"Seal" = seal findings. "Val" = `validateObservation` issues. "Audit" = `auditSeal`
agreement %. All 11 report `digestsReproduce: true`, `engineAgrees: true`,
`rehearsal: false`.

### 2.1 Cross-issuer contamination — CLEAN

Every artifact was scanned for the other four issuers' names, LEIs and CINs.

- **10 of 11 clean.**
- `lemon-tree-fy2025` contains two IHCL tokens (`IHCL`, `33580076CH5SBY5HWA22`). Inspected:
  both sit inside an `admissibility.whatWouldUnblock` note explaining how Lemon Tree's LEI
  should have been verified *the same way IHCL's was*. **A procedural reference, not identity
  contamination.** Not a defect.
- The `royal-orchid` records previously carried Chalet prose (identity, perimeter, publisher,
  `workItem`) from a bad scaffold clone. **That is fixed and verified clean at `38cce9e9`.**

### 2.2 Identity attribution

| Record | `identity.lei` | `filingCin` | Block present |
| :-- | :-- | :-- | :-: |
| chalet ×2 | `335800Q9XDG5J8BS1M67` | `L55101MH1986PLC038538` | ✓ |
| eih ×3 | `3358004YVEN5OJGKKS69` | `L55101WB1949PLC017981` | ✓ |
| ihcl-fy2025 | **absent** | **absent** | ✗ |
| lemon-tree-23/24 | `335800QFBWIUBBCRJN72` | `L74899DL1992PLC049022` | ✓ |
| lemon-tree-25 | `335800QFBWIUBBCRJN72` | `L74899HR1992PLC140546` | ✓ |
| royal-orchid ×2 | `9845007AOB4D99CUB667` | `L55101KA1986PLC007392` | ✓ |

**Findings on attribution:**

1. **`ihcl-fy2025` commits no `identity` block.** The sealed record *does* carry the issuer
   (LEI `33580076CH5SBY5HWA22`, `owned`) — it is hashed into `recordDigest` — but the
   committed summary artifact omits it, so identity is not inspectable without re-running the
   script. **Disclosure defect, not an admissibility defect.**
2. **`lemon-tree-fy2025` still publishes a superseded verdict.** Its `admissibility` block
   reads `verdict: "NOT ADMISSIBLE — LEI_SHAPE_INVALID", admissible: false`, while the same
   file records `identity.lei` valid and `validation.admissible: true`. The block was written
   before the LEI was wired in and was never removed. **Stale, self-contradicting content.**
3. **Lemon Tree CIN changes across years** (`…DL…049022` → `…HR…140546`). Correctly recorded
   as a registered-office move, not a different entity.

---

## 3. E-06 gate status against every requirement

Source: `verification-gate.json` `observationFloors[0]` + `observationRules`, confirmed
against the gate's own `entryStatus` reason string.

| Requirement | Floor | Actual | Status |
| :-- | :-: | :-: | :-: |
| Admissible observations | ≥ 12 | 11 records / **9 distinct issuer-periods** | **FAIL** |
| Band families exercised | 8 | **7** (`HM-008` absent) | **FAIL** |
| Fiscal-year span | ≥ 2 | 3 (`2024-03-31`, `2025-03-31`, `2026-03-31`) | **PASS** |
| Business models | ≥ 2 | 2 scored (`owned`, `managed`*, `asset-light`) | **PASS**† |
| Genuine `NOT_APPLICABLE` | ≥ 1 | **0** | **FAIL** |
| Estimated / synthetic | 0 | 0 (`rehearsal: false` on all 11) | **PASS** |
| Audit sample | ≥ 20 % | 0 % | **FAIL** |
| Audit agreement | 100 % | 100 % on 11/11 (self-audit) | **PASS**‡ |
| Dataset digest / freeze | required | **none — set not frozen** | **FAIL** |
| Freshness `asOf 2026-12-04` | ≤ 200 d / window | all 11 inside window, ages 8–32 mo | **PASS** |
| One observation per issuer-period | 1 | **2 duplicate pairs** | **FAIL** |

\* Lemon Tree's model is **disputed inside its own artifact** (`businessModelDisagreement`:
`managed` → 72.0 vs `owned`/`leased` → 76.2, a material 4.2-point swing). See §5.
† Passes on the declared field, but the set is thinner than "3 models" suggests: only one
issuer supplies each non-owned model, and the only `asset-light` records are the two lowest
coverage records at 4/8.
‡ **Caveat:** the 100 % figure is each script auditing its own record. The gate requires the
**verifier** to re-derive ≥ 20 % independently. That has not been done.

### 3.1 Band-family detail

| Family | Metric | Records | Status |
| :-- | :-- | :-: | :-: |
| `HM-003` | leverage (`debtEbitda`) | 11 | OK |
| `HM-005` | occupancy | 7 | OK |
| `HM-007` | revpar | 7 | OK |
| **`HM-008`** | **gop margin** | **0** | **GAP** |
| `HM-009` | revpar growth | 6 | OK |
| `HM-010` | fee mix | 6 | OK |
| `HM-011` | ebitda margin | 11 | OK |
| `HM-012` | roic | 11 | OK |

---

## 4. `HM-008` (`gopMargin`) — why it is empty, and the paths

### 4.1 The scan result is conclusive

All 14 annual-report PDFs across 6 issuers were scanned for `Gross Operating Profit`,
`GOP`, `GOPPAR`, `GOP margin`. Result:

- IHCL ×4 files: 2 hits each — all inside lease-note contingent-rent boilerplate
  ("contingent on the performance viz. gross operating profits, revenues etc."). **Not a metric.**
- Royal Orchid: "GOP" hits are the auditor's surname **Gopichand Rohra**. **Not a metric.**
- EIH FY2025-26 p21: "a nearly threefold increase in Gross Operating Profit (GOP)" — a
  single-hotel, **relative, unitless** statement with no value. **Not extractable.**
- Chalet, Lemon Tree: none.

No issuer prints a quantitative GOP or GOP margin. GOP is a hotel-level measure Indian
listed groups do not publish; they report consolidated EBITDA margin instead.

### 4.2 How `intake.ts` admits non-annual-report filings

`FIELD_SOURCES` (`src/qualification/observations/intake.ts:732`) is the governing table:

```
gopMargin: ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION']
```

**`gopMargin` accepts `INVESTOR_PRESENTATION`.** It is one of only two fields (with
`revparGrowth`) that cannot be satisfied from an annual report at all — `revparGrowth` takes
`['RESULTS_RELEASE', 'INVESTOR_PRESENTATION']`.

The table is enforced at the **registration** layer (`scripts/w11-ev-register-external.ts`
`INPUT_SOURCES`, pinned to `FIELD_SOURCES` by
`tests/regression/w11-ev-input-sources-contract.test.ts`). It is **not** re-checked by
`sealObservation`/`validateExtraction`, so a hand-written seal script can cite any document
kind — the kind gate lives in intake, and any record built outside intake must assert the
kind itself.

**Exact filing required to close `HM-008`:**

| Requirement | Value |
| :-- | :-- |
| Document kind | `INVESTOR_PRESENTATION` — an **investor/analyst presentation or earnings deck**, not an annual report |
| Must contain | A **quantitative, hotel-level GOP or GOP margin**, with the denominator stated |
| Scope | Consolidated; must not be a single-property anecdote (this is what excludes EIH p21) |
| Period | Same period end as an existing record's issuer-period, or a new one |
| Provenance | Archived with SHA-256, `retrievedAt`, and a locator |
| Identity | Same LEI + CIN binding as the annual-report records |

Candidate issuers most likely to publish one: **Indian Hotels (IHCL)** and **Chalet Hotels**
both run large investor-presentation programmes and are the most likely to disclose GOP or
RevPAR-index/GOP-margin slides for the owned portfolio. IHCL is the better candidate because
it already has a 7/8 record at `2025-03-31`, so a GOP figure for that same period would lift
that record to 8/8 without adding a new issuer-period.

**Governance note.** This is not a waiver — `INVESTOR_PRESENTATION` is already an admitted
kind in the ratified contract. No amendment is required to *use* one. What is required is
that the artifact records `kind: 'INVESTOR_PRESENTATION'` and that the intake registration
path is used (or the kind asserted and disclosed) so the admission is auditable.

---

## 5. Genuine `NOT_APPLICABLE` — where it can legitimately arise

### 5.1 The contract's definition is the binding constraint

From `observationRules`:

> "A genuine `NOT_APPLICABLE` is a decision that **the metric is undefined for that business
> model**, recorded with a reason. Missing evidence is `MISSING` with a reason and never
> becomes `NOT_APPLICABLE`."

From `observationFloors[0].sectorSpecific`:

> "At least one observation must report NA for a legitimately absent model input
> **(e.g. a non-RevPAR model)**."

The example is decisive: the NA must be a **model input** that is **structurally undefined
for a business model** — not a metric a company merely chose not to print.

### 5.2 Every candidate NA in this set is structurally `MISSING`, not NA

| Candidate | Why it is `MISSING`, not NA |
| :-- | :-- |
| Royal Orchid `gopMargin` | Owned/managed hotel operator — GOP is *defined* for it, simply not printed. Already sealed `MISSING/NOT_REPORTED`. |
| Royal Orchid `occupancy`/`revpar` | Hotel operator — defined for the model, undisclosed. |
| EIH `occupancy`/`revpar` | Same; EIH publishes only a Q4-owned quarterly panel. |
| Chalet `feeMix` | Owner — a fee stream is *possible* for an owner (Royal Orchid proves it), so not structurally absent. |
| Any `demandQualityMix` | **Retired** by `PA-W11-VER-02`; absence from coverage is a decision, not an NA. It is also **not a band family**, so it counts for nothing. |

**Conclusion: no record currently in the set can carry a genuine NA.** All 11 are hotel
operating companies for which every one of the 8 required inputs is *defined*. The model
classes that would make an input structurally undefined — pure franchisor, REIT, single-asset
lessor — are not represented, and are outside the current issuer set.

### 5.3 The precise structure required

An NA needs an issuer whose **business model makes a required input undefined**, not merely
undisclosed. The cleanest valid constructions:

1. **`feeMix` NA for a pure owner.** If an issuer has *no fee stream at all* — no management,
   franchise or consultancy revenue line, and none structurally possible — then `feeMix` is
   undefined for its model. **This is the most reachable NA in the current corpus**, and the
   annual-report set already contains pure owners (EIH, Chalet, IHCL). The test is whether the
   consolidated revenue note shows **zero** (or no line for) management/franchise fees *and*
   the model precludes one. Note Chalet and EIH currently record `feeMix` as `MISSING`, which
   is the conservative call; converting one to `NOT_APPLICABLE` would require evidence that the
   model structurally excludes fee income, not just that the line is absent.
2. **`occupancy` / `revpar` / `revparGrowth` NA for a non-RevPAR model.** The gate's own
   example. Requires an issuer whose revenue is not room-night driven — e.g. a pure
   **managed-fee or rental** model where the issuer never books room revenue. Royal Orchid
   comes closest (asset-light, 9.5 % fee income) but still books ₹21,370.98 lakh of room
   bookings, so it is **not** a non-RevPAR model.
3. **`gopMargin` NA** — difficult to sustain: GOP is defined for essentially every hotel model.

### 5.4 Contract clarification is required before this can be closed cleanly

Two ambiguities block a defensible NA today, and **neither should be resolved by assertion in
an artifact**:

1. **"Legitimately absent model input" is undefined.** The gate gives an example but no test:
   does the input have to be *impossible* for the model, or merely *not meaningful*? Royal
   Orchid is the live test case — asset-light with 90.5 % of revenue from owned-property
   operations. Whether its `feeMix` is "defined but low" or "undefined" changes the answer, and
   the contract does not say.
2. **The engine's `notApplicable` list cannot distinguish NA from MISSING.**
   `engineMapping.ts:238-266` pushes a pillar into `notApplicable` purely when a score is
   `null` — an NA input and a MISSING input are rendered identically (`pillar → 0` and the
   pillar name listed). So **writing `NOT_APPLICABLE` would change the `decisions[]` record but
   would not change the computed outputs at all**, and a verifier re-deriving outputs could
   not tell the two apart. The gate's "genuine NA" check therefore has to read
   `decisions[].presence`, not `outputs.notApplicable` — which is worth confirming in the
   methodology instrument, because the two are currently easy to conflate.

**Recommendation:** obtain a written determination on (1) and (2) before the first NA is
sealed. Both are clarification of an existing rule, not a relaxation of the floor, and neither
touches the 12-observation requirement.

---

## 6. What must happen before E-06 can be entered

Ordered by dependency. **None of these has been done** — this is a proposal, not a record of work.

### Blocker A — the two duplicate issuer-periods (must fix first)

`chalet-fy2024` and `royal-orchid-fy2024` consume **FY2024-25** reports (published 2025-05-14
and 2025-05-27; statements headed "AS AT MARCH 31, 2025" / "as at 31 March 2025") but declare
`periodStart 2025-04-01 / periodEnd 2026-03-31`.

Consequence: each declares the **same issuer-period as its FY2025 sibling**, so:

- the gate's "one observation per issuer-period; duplicates counted once" rule collapses the
  set to **9 distinct observations**, not 11;
- `lemon-tree-fy2024` (2025-03-31) and `ihcl-fy2025` (2025-03-31) are the only genuine
  FY2024-25 records.

**The numbers themselves are correct FY2024-25 figures** (Chalet 44.0214/3.066718/3.676383,
Royal Orchid 28.200645/0.446548/12.580741 — all different from their FY2025 siblings), so this
is a **period-labelling error, not a data error**. The fix is to correct `periodStart`/
`periodEnd`/`fiscalYear` in both scripts to `2024-04-01`/`2025-03-31`/`FY2025` and re-seal.
Regenerating changes both digests, which is why it must precede the freeze.

*This also means the honest count today is **9 admissible issuer-periods**, not 11.*

### Blocker B — 3 more distinct issuer-periods

After A: 9 distinct. Floor is 12, so **3 more distinct issuer-periods** are needed. Available
without new issuers: `IHCL` FY2023-24 and FY2025-26 (both held on disk, neither sealed), plus
any single period from a fifth issuer.

### Blocker C — `HM-008` (see §4)

One record with a quantitative GOP/GOP margin from an `INVESTOR_PRESENTATION`.

### Blocker D — genuine NA (see §5)

Needs the §5.4 clarifications first, then an issuer for which an input is structurally undefined.

### Blocker E — independent 20 % re-derivation

The verifier must re-derive ≥ 20 % of inputs (≥ 3 of 11 records) from the archived PDFs and
record agreement. The current 100 % is self-audit only.

### Blocker F — freeze

`datasetDigest` must exist and the set frozen before adjudication. Adding observations after
freeze restarts `V-09`.

### Housekeeping (non-blocking, but should be disclosed in the eventual record)

- `ihcl-fy2025` has no `identity` block in its artifact (§2.2).
- `lemon-tree-fy2025` carries a superseded `NOT ADMISSIBLE` verdict (§2.2).

---

## 7. Boundary

Provenance and analysis only.

- `verification-state.json` **not modified** (`realIssuerObservations` unchanged, 0).
- `E-06` remains **NOT ENTERED**.
- No observation was entered, promoted or claimed admissible by this audit.
- No gate, calibration, engine or frozen artifact was altered.
- No business model was reclassified; the Lemon Tree disagreement is reported unresolved.

---

## 8. Revision — corrections applied (`bdbf5007` → this commit)

The audit above is retained as the finding of record at `38cce9e9`/`bdbf5007`.
Three corrections were then authorised and applied. **No financial value was
altered by any of them.**

### 8.1 Period labels corrected — Blocker A closed

| Record | Before | After |
| :-- | :-- | :-- |
| `chalet-fy2024` | `2025-04-01 .. 2026-03-31` | **`2024-04-01 .. 2025-03-31`** |
| `royal-orchid-fy2024` | `2025-04-01 .. 2026-03-31` | **`2024-04-01 .. 2025-03-31`** |

`fiscalYear` was already `FY2025` in both and needed no change — Indian FY2025 is
the year ended 2025-03-31, consistent with `eih-fy2024` and `lemon-tree-fy2024`.
Both were re-sealed, re-validated (0 issues, 0 seal findings, 100 % agreement,
digests reproduce) and their composites are unchanged at **79.7** and **59.6**.
Extraction values and quotes were not touched; only `period` and the derived
digests moved.

A `period` line was added to both scripts' console output so the corrected period
is visible on every run rather than only inside the sealed record.

### 8.2 Distinct count now 11/11 — §1 and §3 are superseded on this point

| | At `bdbf5007` | Now |
| :-- | :-: | :-: |
| Admissible records | 11 | 11 |
| **Distinct `(issuer, periodEnd)`** | 9 | **11** |
| Duplicate issuer-period pairs | 2 | **0** |

Distribution: CHALET ×2, EIH ×3, LEMON_TREE ×3, ROYAL_ORCHID ×2, IHCL ×1.

The "one observation per issuer-period" criterion now **PASSES**. §3's observation
floor line and §5's Blocker A description are superseded accordingly.

### 8.3 `lemon-tree-fy2025` stale verdict cleared

The `admissibility` block read `NOT ADMISSIBLE — LEI_SHAPE_INVALID` /
`admissible: false` while the same file carried a valid LEI. It now reads
`ADMISSIBLE` / `admissible: true` with LEI `335800QFBWIUBBCRJN72` and CIN
`L74899HR1992PLC140546`, plus:

- the superseded verdict is **retained verbatim as history** in a `superseded`
  field rather than deleted, so the change is legible;
- `identityHistory` records that the GLEIF record was obtained exactly as the old
  note said it would need to be;
- `residualCaveat` restates the Delhi→Gurugram registered-office move.

The p.4 CIN binding was re-verified against the archived PDF: the first CIN
printed on p.4 is `L74899HR1992PLC140546`, and the document hash
(`15de1286…`, 44,084,933 bytes) matches the record.

Extractions are **byte-identical** to before, the composite is unchanged at
**72.0**, and the `recordDigest` is unchanged — the edit touches only narrative
metadata outside the sealed record.

### 8.4 Consolidated E-06 status after the corrections

| Requirement | Floor | Actual | Status |
| :-- | :-: | :-: | :-: |
| Admissible observations | ≥ 12 | 11 records = **11 distinct** | **FAIL — 1 short** |
| Band families | 8 | **7** (`HM-008` absent) | **FAIL** |
| Fiscal years | ≥ 2 | 3 | PASS |
| Business models | ≥ 2 | 3 declared (`owned` 6, `managed` 3, `asset-light` 2) | PASS |
| Genuine `NOT_APPLICABLE` | ≥ 1 | **0** | **FAIL** |
| Estimated / synthetic | 0 | 0 | PASS |
| Audit sample | ≥ 20 % | 0 % independent | **FAIL** |
| Audit agreement | 100 % | 100 % self-audit | PASS (independent sample outstanding) |
| Dataset digest / freeze | required | none | **FAIL** |
| Freshness @ `2026-12-04` | 200 d | 8–32 months | PASS |
| One per issuer-period | 1 | **0 duplicates** | **PASS (corrected)** |

**Remaining blockers, unchanged in substance:**

1. **1 more distinct issuer-period** (floor 12, 11 held). `IHCL` FY2023-24 and
   FY2025-26 are both archived on disk and unsealed — either one closes this.
2. **`HM-008`** — still 0 records across all 11 (see §4 for the
   `INVESTOR_PRESENTATION` path).
3. **Genuine `NOT_APPLICABLE`** — still 0 (see §5; the two contract
   clarifications remain outstanding).
4. **Independent ≥ 20 % re-derivation** by the verifier.
5. **Dataset freeze.**

`verification-state.json` was **not modified** (`realIssuerObservations` 0, three
per-engine specification placeholders untouched) and `E-06` remains
**NOT ENTERED**.

---

## 9. Revision — the 12th observation (`7327c336` → this commit)

`IHCL` FY2025-26 was staged and sealed. The observation floor is now **met**.

### 9.1 `ihcl-fy2026` — sealed, admissible

| | |
| :-- | :-- |
| Document | `evidence/real-issuer/IHCL-FY2026/IHCL-Annual-Report-2025-26.pdf` |
| Bytes / SHA-256 | 29,439,451 · `6c6e745b…d4428d` — **both verified exact** |
| Period | `2025-04-01 .. 2026-03-31`, `MONTH_END`, 12 months, `AS_FILED` |
| Statement basis | "CONSOLIDATED BALANCE SHEET as at March 31, 2026" (p.250); P&L p.251 |
| Identity | IHCL · LEI `33580076CH5SBY5HWA22` · `owned` |

| Metric | Value | Source |
| :-- | --: | :-- |
| occupancy | 78 | p.62 MD&A statistical information |
| revpar | 14,390 | p.62, "₹14,390 (PY: ₹13,368)" |
| revparGrowth | 8 | p.62, as printed |
| ebitdaMargin | 34.868218 | p.251, EBITDA 3,476.86 ÷ total income 9,971.43 |
| feeMix | 7.072499 | p.291 Note 34, 685.27 ÷ 9,689.22 |
| debtEbitda | −0.511930 | p.250, net cash 1,779.91 ÷ EBITDA |
| roic | 12.644912 | p.250/251, NOPAT 2,123.325456 ÷ 1,6791.935 average capital |

**Composite 77.8 · Buy · coverage 7/8** (missing `gopMargin` only).
Seal **0 findings**, validation **0 issues / 0 data-quality issues**, audit
**100 % agreement, digests reproduce, engine agrees**, `rehearsal: false`.

**Independent corroboration.** The EBITDA derivation is not merely arithmetic:
p.67 states *"At the consolidated level, EBITDA was maintained at 35% of turnover
at ₹3,476.86 crores for the year."* PBT 2,925.86 − exceptional 275.51 + finance
costs 221.35 + D&A 605.16 reproduces **3,476.86 exactly (difference 0.00)**, so
the record and the issuer agree to the paisa.

**Cross-record consistency.** Note 34's prior-year column prints
`562.39 / 8,334.54` — precisely the pair the sealed IHCL FY2025 record extracted.
Independent arithmetic also reproduces that record's 35.0238 % / 6.7477 %.

### 9.2 NEW FINDING — IHCL rebased its like-for-like pool

The two IHCL reports disagree on the FY2025 comparative, and this is recorded on
the FY2026 artifact rather than smoothed away:

| FY2025 comparative | FY2025 report (p.58) | FY2026 report (p.62) |
| :-- | --: | --: |
| ARR | 17,216 | **17,315** |
| Occupancy | 78 | **77** |
| RevPAR | **13,448** | **13,368** |

The sealed IHCL FY2025 record carries **13,448**. The FY2026 record's printed 8 %
growth is measured against **13,368**, not 13,448 — `14,390 / 13,448 = 7.00 %`.
**Neither figure is wrong; they are different pools.** The consequence is that the
two IHCL records **must not be chained into a single RevPAR growth series**, and
nothing was adjusted to force agreement. Recorded in
`revparGrowthBasis.likeForLikeRebasing` and `.occupancyRebasing`.

### 9.3 E-06 status after the 12th observation

| Requirement | Floor | Actual | Status |
| :-- | :-: | :-: | :-: |
| Admissible observations | ≥ 12 | **12 records = 12 distinct** | **PASS** |
| Band families | 8 | **7** (`HM-008` absent) | **FAIL** |
| Fiscal years | ≥ 2 | 3 (`2024-03-31`, `2025-03-31`, `2026-03-31`) | PASS |
| Business models | ≥ 2 | 3 (`owned` 7, `managed` 3, `asset-light` 2) | PASS |
| Genuine `NOT_APPLICABLE` | ≥ 1 | **0** | **FAIL** |
| Estimated / synthetic | 0 | 0 | PASS |
| Audit sample | ≥ 20 % | 0 % independent | **FAIL** |
| Audit agreement | 100 % | 100 % self-audit | PASS (independent outstanding) |
| Dataset digest / freeze | required | none | **FAIL** |
| Freshness @ `2026-12-04` | 200 d | 8–32 months | PASS |
| One per issuer-period | 1 | **0 duplicates** | **PASS** |

**Remaining blockers — three, down from five:**

1. **`HM-008` `gopMargin`** — still 0 records, unchanged by this addition (IHCL
   FY2025-26 does not print GOP either). See §4 for the `INVESTOR_PRESENTATION` path.
2. **Genuine `NOT_APPLICABLE`** — still 0. See §5; the two contract clarifications
   remain outstanding and no record in the set qualifies.
3. **Independent ≥ 20 % re-derivation and dataset freeze** — verifier actions, not
   extraction actions.

Distribution now: IHCL ×2, EIH ×3, LEMON_TREE ×3, CHALET ×2, ROYAL_ORCHID ×2.

`verification-state.json` was **not modified** and `E-06` remains **NOT ENTERED**.
All 12 records re-seal with 0 findings and validate with 0 issues; two consecutive
full runs are byte-identical.
