# W11-DB — Batch 5 Methodology Implementation (owner-approved 2026-12-04)

**Status: IMPLEMENTED AND TESTED. NOT CERTIFIED, NOT QUALIFIED, NOT RELEASED.**

Implemented at branch `arena/04f25b84-iips-review-recovered`, commit **`627b84f`**, on top of the `W11-DA-B5` decision report (`5d9f17a`). PR **#699** stays **OPEN** and **unmerged**. The owner approved all eight methodology recommendations, `Q1`–`Q9` and the `v3.0.0` implementation grant; this document records what was built, what was deliberately not built, and what that moved.

---

## 1. Result

| Question | Answer |
| :--- | :--- |
| Inputs implemented | **8 of 8** |
| New closed derivations | **3** — `RECEIVABLE_DAYS`, `ROIC_PCT`, `MARGIN_RESILIENCE_INDEX` (one `ROIC_PCT` serves two sectors) |
| New `V6` operating metrics | **2** — `HC_RECURRING_REVENUE_PCT`, `CM_PRICE_CONTRIBUTION_PCT` |
| New `v3.0.0` engines | **3** — healthcare, hospitality, consumer (technology needs none) |
| New `v3.0.0` calibrations | **2** — `hospitality-calibration-3.0.0.json`, `consumer-calibration-3.0.0.json`, both `PENDING_VERIFICATION` |
| `v1.0.0` files touched | **0** |
| Protected-surface additions | **7**, pinned in the A13 guard (0 `indexV3.ts` barrels) |
| Blocked REQUIRED inputs | **29 → 21** (`9 UNMAPPED + 12 CONFLICT`) |
| Inputs qualified or accepted | **0** — `CR-7` still separates implementation from qualification |

The eight rows moved from RED to **AMBER**, not GREEN, and the reconciliation says why on each row: their corrected behaviour is carried by an uncertified `v3.0.0` engine or awaits a real-issuer disclosure. Marking them GREEN would claim a closure the programme has not earned.

---

## 2. Per-input implementation status

| # | Input | PA | Implemented as | Engine / contract | Status |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `HC-007` | 008 | `RECEIVABLE_DAYS = 365 × TRADE_RECEIVABLES ÷ REVENUE_FROM_OPERATIONS`, closing balance, policy-gated; efficiency pillar only; the revenue-quality fallback is gone | `DERIVATIONS.RECEIVABLE_DAYS` · `resolve.ts` · `HealthcareScoreEngineV3` | Implemented · tested |
| 2 | `HC-012` | 009 | `HC_RECURRING_REVENUE_PCT` (`V6`, `[0,100]`, `OPERATOR_ENTERED`) with a closed-rule applicability set: `NOT_APPLICABLE` for hospitals, applicable for pharma/API/CDMO/diagnostics | `operatingMetrics.ts` · `mapping.ts` applicability · `HealthcareScoreEngineV3` | Implemented · tested |
| 3 | hospitality `ebitdaMargin` | 014 | Undoubled margin banded through `HM-011-ebitda-margin` | `HospitalityScoreEngineV3` · `hospitality-calibration-3.0.0.json` | Implemented · tested |
| 4 | hospitality `roic` | 017 | Shared `ROIC_PCT` (NOPAT ÷ closing invested capital) banded through `HM-012-roic`; `× 2` and the RevPAR family removed | `DERIVATIONS.ROIC_PCT` · `HospitalityScoreEngineV3` | Implemented · tested |
| 5 | consumer `priceContribution` | 029 | `CM_PRICE_CONTRIBUTION_PCT` (`V6`, `[−100,100]`, `OPERATOR_ENTERED`) with the `g_rev > 0`, scope-match and disclosure rubric; negative preserved | `operatingMetrics.ts` · `mapping.ts` | Implemented · tested |
| 6 | consumer `marginResilience` | 031 | `MARGIN_RESILIENCE_INDEX = clamp(1 − population deviation ÷ mean, 0, 1)` over ≤5 consecutive periods, 3 minimum, `mean ≤ 0` refused | `DERIVATIONS.MARGIN_RESILIENCE_INDEX` · `resolve.ts` (first multi-period derivation) | Implemented · tested |
| 7 | consumer `roic` | 034 | Same `ROIC_PCT` definition, banded through `CM-005-roic`; the revenue-growth family is gone | `DERIVATIONS.ROIC_PCT` · `ConsumerScoreEngineV3` | Implemented · tested |
| 8 | technology `evRevenue` | 044 | `it-services` resolves `EV_TO_TRAILING_EBITDA_X` (existing derivation, no engine change); the other five subsegments are `NOT_APPLICABLE` until their multiple family is declared | `mapping.ts` applicability · resolver subsegment dispatch | Implemented · tested |

### 2.1 The defects, before and after

The three engine defects were frozen in `v1.0.0` scoring code, so they are corrected in additive `v3.0.0` engines and the v1.0.0 files are byte-identical to `73a5ab42`:

| Defect | v1.0.0 behaviour | v3.0.0 behaviour |
| :--- | :--- | :--- |
| Hospitality EBITDA margin | `ebitdaMargin × 2` into `HM-008-gop`: a 20 % margin scores 40 % → 90, pillar 81 | `HM-011` applied once: 20 % → 60, pillar 69 |
| Hospitality ROIC | `roic × 2` into `HM-009-revpar-growth`: 9 % → 18 % → 90 | `HM-012`: 9 % → 60 |
| Consumer ROIC | `CM-002-revenue-growth` bands 2/5/10: 12 % and 45 % both → 90, pillar 79.5 | `CM-005-roic`: 12 % → 60 (pillar 70.5), 45 % → 90 (pillar 79.5) |
| Healthcare revenue quality | `HC-007` (days) substituted for `HC-012`, read in two opposite directions | `HC-012` only; absent → `NOT_APPLICABLE` + renormalisation |

Every one of those transitions is asserted in `tests/investment/w11-db-batch5-implementation.test.ts`, including the v1.0.0 side, so the comparison cannot silently become vacuous.

---

## 3. Files changed

**Contracts and qualification layer**

- `iips-platform/src/investment/contracts/operatingMetrics.ts` — two `V6` metrics (registry 59 → 61).
- `iips-platform/src/investment/qualification/types.ts` — three `DerivationId` members.
- `iips-platform/src/investment/qualification/mapping.ts` — three derivation definitions; the eight rows rewritten (`CONFLICT`/`UNMAPPED` → `DERIVED`/`MAPPED`) with units, scales, calibration implications and two closed-rule applicability sets.
- `iips-platform/src/investment/qualification/resolve.ts` — the three derivations, every refusal path, and the first multi-period resolution.

**`v3.0.0` engines (additive, pinned)**

- `src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3.ts`
- `src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3.ts` · `hospitality/calibration/HospitalityCalibrationV3.ts` · `hospitality-calibration-3.0.0.json`
- `src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts` · `consumer/calibration/ConsumerCalibrationV3.ts` · `consumer-calibration-3.0.0.json`

**Tests**

- New: `tests/investment/w11-db-batch5-implementation.test.ts` (33 tests).
- Updated for the changed contract, each with a comment stating why: `dataset-schema-v1-v5-identity`, `dataset-schema-v4/v5/v6`, `phase-a-band-free-mappings`, `s4r6-operating-metric-gating`, `w10IssuerEngineMapping`, `w10IssuerEngineQualification`, `w11IssuerEngineExecution`, `tests/regression/np12-n4-screen-producer` (A13 pins).

**Governance and generated artefacts**

- `tests/regression/np12-n4-screen-producer.ts` — `A13_W11_DB_V3_ADDITIONS_PINS`: 7 additive files, blob-pinned, 0 `indexV3.ts` barrels, plus the fixture and the "must not exist at baseline" assertions.
- `docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md` + `artifacts/w10-reconciliation-2026-12-04/field-reconciliation.csv` — eight rows RED → AMBER, aggregates re-published.
- `docs/integration/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md` — regenerated from the registry (`generate-w10-mapping-doc.ts`), 95 authorised / 21 blocked.
- `iips-platform/scripts/w10-reconciliation-check.ts`, `w11-da-b5-check.ts` — follow the artefacts.
- This document and tracker `§16.443`.

---

## 4. Tests executed and results

| Suite | Command | Result |
| :--- | :--- | :--- |
| TypeScript | `npm run typecheck` | **clean** |
| Platform + regression | `npm test` | **684 / 684** |
| Investment suites | `npm run test:iid` | **1850 / 1850** (was 1817; +33 new) |
| A13 protected surface | `npx tsx --test tests/regression/np12-n4-screen-producer.test.ts` | **51 / 51** |
| Reconciliation checker | `npx tsx scripts/w10-reconciliation-check.ts` | **PASS** — 116 rows, G 58 / A 37 / R 21 |
| DA-B5 package checker | `npx tsx scripts/w11-da-b5-check.ts` | **PASS** — 122 checks |
| Roster lint | `npm run lint:rosters` | **PASS** — 19 rosters, 0 modified |
| Whitespace | `git diff --check` | **clean** |

New coverage in `w11-db-batch5-implementation.test.ts`: registry dispositions and the 21-row blocked set; the shared `ROIC_PCT` binding; `RECEIVABLE_DAYS` arithmetic (73 days) and its default refusal at the closing-balance gate; `ROIC_PCT` at 34.0909 %, with zero/negative PBT, out-of-range tax rate and missing-charge refusals; `MARGIN_RESILIENCE_INDEX` at 0.591752, at 1.0 for a flat series, and its two refusals; both `V6` ranges; hospitality, consumer and healthcare v3.0.0 versus v1.0.0; and the technology subsegment routing.

---

## 4a. W11-DC follow-up (2026-12-04)

`W11-DC` (tracker `§16.444`) reviewed this record, reconciled the owner's `Q1`–`Q9` approval against the code, and built acceptance evidence for the three `v3.0.0` engines. Three things it changed about *this* document's claims, all additive:

- **`Q9` wording.** §5 item 5 says `Q9` "is open by design". That is consistent with the approved position — the report recommended deferring the subsegment→multiple table, so approving it supplied no table — but the phrase reads as if a decision were outstanding. `W11-DC-Q1-Q9-DECISION-RECONCILIATION-2026-12-04.md` §3.4 states the exact input the table needs.
- **`Q7` status.** The calibrations say certification "requires … an owner pin". `W11-DC` proved the substance (no new score value in any of the three engines) and records the procedural half as requirement `W-R6`: nobody has named who ratifies scores.
- **No engine byte changed.** All seven files remain identical to `627b84f`; the acceptance suite asserts that by blob, so this record's pins cannot go stale silently.

Acceptance evidence, per-engine readiness and the `PA-W11-A13-V3-MANIFEST` Rev 1 pin proposal are in `W11-DC-ENGINE-CERTIFICATION-READINESS-2026-12-04.md` and `W11-DC-V3-A13-PIN-PROPOSAL-2026-12-04.md`. Nothing in §1–§9 above is withdrawn.

---

## 5. Remaining issues

1. **Nothing is certified.** All three `v3.0.0` engines are outside the 70/70 pin set and the 8/8 `CERTIFIED_ENGINES_V2` set, which stay `PENDING_VERIFICATION` with `liveQualificationAllowed: false`. The eight rows are AMBER for that reason.
2. **Band scores are implemented, not separately ratified.** The report proposed the thresholds (`HM-011` 15/25/35, `HM-012` 6/10/15, `CM-005` 8/14/22) and this tranche applies the sector's existing 40/60/75/90 ladder. `Q7` asked who ratifies scores; the calibration files declare that the ladder is inherited rather than invented, but a certification ruling should confirm it explicitly.
3. **`Q2`/`Q3` remain open empirically.** `ROIC_PCT` refuses `PBT ≤ 0` and refuses an effective rate outside `[0, 1]`; it deducts cash but not `CURRENT_INVESTMENTS`. Both are declared deviations, reversible by one ruling.
4. **`Q4` is settled at three periods minimum**, five preferred. Changing it is a one-line policy change plus a test.
5. **`Q9` is open by design.** Five technology subsegments still refuse valuation: `software-saas`, `digital-platforms`, `internet-consumer-tech`, `semiconductors`, `electronics-hardware`, `cybersecurity`, `data-infrastructure` and `tech-enabled-services` need a declared multiple family.
6. **Two adjacent consumer rows were deliberately not touched**: `fcfYield` (`PA 032`/`A-03`) and `peRatio` (consumer, `A-05`) remain RED; they belong to the `G-3` implementation queue, not to this grant.
7. **No real issuer has produced a resolved value yet.** `operatingMetricRecords: 0`; every new path is exercised on synthetic fixtures.

---

## 6. Commit and push status

- Commit **`8dbe9ea`** on `arena/04f25b84-iips-review-recovered`, pushed to `origin`.
- Predecessor `5d9f17a`; branch is PR **#699**, **OPEN**, **unmerged**.

## 7. Updated W11 reconciliation counts

| Measure | Before `W11-DB` | After |
| :--- | ---: | ---: |
| REQUIRED inputs | 116 | 116 |
| Authorised (MAPPED or DERIVED) | 87 | **95** |
| Blocked | 29 (13 UNMAPPED + 16 CONFLICT) | **21** (9 UNMAPPED + 12 CONFLICT) |
| GREEN | 58 | 58 |
| AMBER | 29 | **37** |
| RED | 29 | **21** |
| Engines with no structural blocker | 2 | **3** (banking, healthcare, industrials) |
| Canonical operating metrics | 59 | **61** |
| Closed derivations | 20 | **23** |

The remaining 21 split as **12** approved-but-unimplemented (`G-3` territory), **3** Batch 4 approved-not-implemented, **6** Batch 6 rejections pending enactment.

## 8. Next recommended work item

**`W11-DC` — certification readiness for the three `v3.0.0` engines.** Concretely: a governed acceptance suite per engine (parallel to the v2.0.0 acceptance work), a pin proposal for the 7 additions, an explicit score-ratification ruling for the three band families (`Q7`), and a decision on `Q9` (the technology subsegment→multiple table). That is the only path that turns the eight AMBER rows into anything greener, and it is the item that unblocks five technology subsegments at once.

A cheaper parallel option exists: the **`G-3` implementation queue** (12 rows already approved) needs no new methodology — only authority — and would move the largest remaining block with policy text that already exists.

---

## 9. What did not change

`PA-PH-A-00..21` and the 62-item decision record are untouched. `v1.0.0` engines and calibrations are byte-identical; `70/70` Stage-2 pins, `8/8` `CERTIFIED_ENGINES_V2` `PENDING_VERIFICATION` with `liveQualificationAllowed: false`, `CURRENT_DATASET_SCHEMA = V5`, `PA-PH-A-13..15` `RESERVED`, `CR-1`–`CR-7`, `PA-B4-QUAL-01: NOT PASSED (Option Q-1)` and the six sealed documents are all as they were. No `G-3` tranche, no Telecom or Materials work, no certification, no live qualification, no release.
