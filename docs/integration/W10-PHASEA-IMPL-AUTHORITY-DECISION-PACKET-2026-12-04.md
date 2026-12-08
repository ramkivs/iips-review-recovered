# W10 Phase A — **PROPOSED** Implementation-Authority Decision Packet
## Conversion of `PA-PH-A-01` … `PA-PH-A-21` Policy Approvals into a Reviewable Implementation Plan & Authority Request

- **Document ID:** `W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET-2026-12-04`
- **Status:** **`PROPOSED — NO AUTHORITY GRANTED`**. This document is a **preparation and documentation artifact only**. It requests permission; it does not confer any. Every work package below is **`NOT AUTHORIZED`** until the Principal / Program Authority signs the grant block in `§ 11`.
- **Prepared:** `2026-12-04` (UTC) · **Prepared on:** branch `arena/04f25b84-iips-review-recovered`, base commit `4bc99741bfa9eee37fc830f27e85a2e1c8bdc72c` of `main`
- **Prepared at repository state:** `0a943b96` — Phase A register **complete** (`19` approved / `0` pending / `3` reserved)
- **Deciding Authority:** **Ramki** — sole owner, sole user, Principal / Program Authority (`PA`)
- **Upstream governance:** [`W10-PHASEA-QGAP2-QGAP3-PA-DECISION-PACKET-2026-12-04.md`](W10-PHASEA-QGAP2-QGAP3-PA-DECISION-PACKET-2026-12-04.md) `§§0–24` (`PA-PH-A-00` … `PA-PH-A-21`) and [`IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md`](../../IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md) `§§16.414–16.435`
- **Additive only:** this packet **changes no approved decision**, **reinterprets no policy**, and **modifies no sealed governance file**. It is the explicitly authorized additive proposal record; the PA register identifier for it (`PA-PH-A-22`) is **requested, not assigned** — `PA-PH-A-13..15` remain the only reserved rows.

---

## § 0. Purpose, Authority Boundary, and What This Packet Is Not

### 0.1 Purpose

`PA-PH-A-01` … `PA-PH-A-21` settled **what** the methodology is. None of them settled **who may write code**, **in what order**, **with what tests**, or **what happens to the `70` Stage-2 pins and the `V1`–`V5` digests while the code is written**. This packet closes that gap:

1. inventories every approved decision and maps it to a concrete, file-level change;
2. groups the changes into **independently reviewable work packages**;
3. states **acceptance criteria, tests, and compatibility invariants** per package;
4. isolates everything the PA approvals **do not** cover;
5. proposes the **smallest coherent grant sequence**, keeping implementation permission strictly separate from verification, certification, live qualification, and release.

### 0.2 Authority boundary of *this* document

| Act | Authorized by this packet? |
| :--- | :--- |
| Write/author proposed plan text (this file + Master Tracker `§16.436`) | **YES** — this is the authorized additive proposal record |
| Any `src/**`, `tests/**`, schema, calibration, `mapping.ts`, `EngineRegistry.ts` edit | **NO** |
| Any modification to the Phase A packet `§§0–24` or tracker `§§1–16.435` | **NO** — preserved byte-for-byte |
| Any change to the `6` sealed governance documents | **NO** |
| Implementation permission (code authoring) | **NO** — requested in `§ 7`, `§ 11` |
| Verification sign-off (`PA-B4-VER-01` promotion) | **NO** — separate act |
| Certification (`CERTIFIED_ENGINES_V2` → `CERTIFIED`) | **NO** — separate act |
| Live qualification (`liveQualificationAllowed: true`) | **NO** — separate act |
| Release / version publication | **NO** — separate act |

### 0.3 Standing baselines this packet must not disturb

| Baseline | Current value |
| :--- | :--- |
| Stage-2 SHA-1 pins | **`70 / 70`** (`65` `v2.0.0` sector artifacts across `13` sectors + `5` integration files) |
| `CERTIFIED_ENGINES_V2` | **`8 / 8`** at `verificationStatus: 'PENDING_VERIFICATION'`, `liveQualificationAllowed: false` |
| Batch 4 quality gate | **`PA-B4-QUAL-01: NOT PASSED (Option Q-1)`** — unchanged by Phase A |
| Batch 4 verification gate | **`PA-B4-VER-01: PASS`** (criteria approved; Stage-2 pins hold) |
| Constraints | `CR-1` … `CR-7` intact (incl. `CR-3` no commercial feed, no `trai.gov.in`, no `amfiindia.com`) |
| `V1`–`V5` schema contracts | byte/digest identical; no backfill; no reinterpretation |
| `v1.0.0` / `v2.0.0` engine artifacts | byte-identical; **never mutated** (`PA-PH-A-00: Option A1`) |
| Test suites | `npm test` `684/684` · `np12-n4` `51/51` · `tests/validation` `34/34` · `typecheck` 0 errors · `lint:rosters` PASS |
| CI | green except the pre-existing `Check changed-file whitespace` failure on `6` sealed files (no fix/waiver authorized) |

### 0.4 What this packet is **not**

- Not an implementation record; nothing below has been built.
- Not a certification case; no engine's `verificationStatus` moves.
- Not a re-opening of any approved policy: where PA text left a value unspecified, this packet **says so** (`§ 6`) and does **not** invent it.
- Not authority to touch `main`, create branches, or open PRs; all work stays inside PR #699 on `arena/04f25b84-iips-review-recovered`.

---

## § 1. Evidence Anchors (Repository Inspection Performed for This Packet)

Every path below was read in the working tree at `0a943b96` while preparing this packet. No file was modified.

### 1.1 Governing contract surfaces

| Surface | Path | Observed state (relevant to the plan) |
| :--- | :--- | :--- |
| Dataset schema union + guards | `iips-platform/src/investment/contracts/lineItems.ts` (`312` lines) | `DatasetSchema` = `V1`…`V5` only; `NIL_BOUND_DATASET_SCHEMA = V3`; `requiresBoundNil()` true for `V3`/`V4`/`V5`; `ITEMS_INTRODUCED_BY_V2/V4/V5`; `itemsPermittedBy()`; `assertSupportedDatasetSchema()` |
| Canonical metric registry | `iips-platform/src/investment/contracts/operatingMetrics.ts` (`360` lines) | `MetricId` closed union (`51` ids) + `OPERATING_METRICS` defs with unit/range/min-source-class. **No** `FCF_YIELD`, `PE_RATIO`, `FFO`, `OM_EFFICIENCY`, `ORDER_GROWTH`, `PROJECT_RISK`, `IM_EXPENSE_RATIO`, `TELECOM_FCF`, `UM_*_EFFICIENCY` ids exist |
| Issuer record + V5 attributes | `iips-platform/src/investment/fundamentals/types.ts` (`195` lines) | `ISSUER_ATTRIBUTES_INTRODUCED_BY_V5`, optional `archetype` (untyped string), `hybridDominant`, `revenueMixPct`, `commodityBasketWeights`; **no** `MaterialsArchetype` type |
| Field mapping registry | `iips-platform/src/investment/qualification/mapping.ts` (`3,086` lines) | `14` closed `DERIVATIONS`; `115` `REQUIRED` declarations; per-engine field profiles incl. the `UNMAPPED` rows this plan must clear |
| Mapping types | `iips-platform/src/investment/qualification/types.ts` | `MappingStatus` = `MAPPED`\|`DERIVED`\|`UNMAPPED`\|`CONFLICT`; `FieldRequirement`; `FieldApplicability` = `ALWAYS` \| `SUBSECTOR` (no `SUBSECTOR_OR_ARCHETYPE` yet → `PA-PH-A-02`); `DerivationId` closed union (`14`) |
| Qualifier / smoking guards | `iips-platform/src/investment/qualification/resolve.ts` | bound-nil enforcement sites (`~1671`, `~1984`, `~2130`); V5 item-smuggling refusal emitting `FIELD_SOURCE_UNSUPPORTED` (`~2090–2100`) |
| Ingest binding | `iips-platform/src/investment/ingestion/builder.ts` (`~339`) | passes `requireBinding: requiresBoundNil(datasetSchema)` |
| Engine registry (pinned) | `iips-platform/src/integration/EngineRegistry.ts` | `CERTIFIED_ENGINES` (v1), `CERTIFIED_ENGINES_V2` (8 entries, all `PENDING_VERIFICATION`), `getEngineEntryByVersion`, `resolveMixedEngineProfile`; blob pinned at `39829c2797de7dd05757ce1238950f38ab4a13db` |

### 1.2 The `UNMAPPED` rows each decision clears (exact current text)

| Engine field | `mapping.ts` line | Current status | Current `source` |
| :--- | ---: | :--- | :--- |
| Industrials `orderGrowth` (`041`) | `1923` | `UNMAPPED`, `REQUIRED` | `none('no canonical order-growth metric')` |
| Industrials `projectRiskExposure` (`042`) | `1954` | `UNMAPPED`, `REQUIRED` | `none('no canonical project-risk metric')` |
| Materials `archetype` | `2281` | `UNMAPPED` | `none('the dataset contract has no archetype field')`; default `1.0` multiplier published as `FIELD_CONDITIONAL_INPUT_DEFAULTED` |
| Materials `MM-007` | `2230` | declared, consumed by `MaterialsScoreEngine*` | removal target (`PA-PH-A-19`) |
| Utilities `ffoDebt` (`UM-008`) | `2832` | `UNMAPPED`, `REQUIRED` | `none('no canonical FFO metric; operating cash flow is not FFO')` |
| Utilities `omEfficiency` (`UM-009`) | `2848` | `UNMAPPED`, `REQUIRED` | `none('no canonical O&M-efficiency metric; denominator not declared')` |
| Auto `AU-007` | `547` | declared, consumed | removal target (`PA-PH-A-18`) |
| Telecom `TL-002` (`050`) | `2643` | `MAPPED` (`TL_SUBSCRIBERS`) | valuation contamination target (`PA-PH-A-12`) |

### 1.3 Engine scoring surfaces named by the decisions

| Surface | Path | Observed behaviour |
| :--- | :--- | :--- |
| Telecom v2 valuation | `src/sector-engines/telecom/scoring/TelecomScoreEngineV2.ts:99` | `valuation = s8 * 0.5 + s2 * 0.5`; header states *"Zero NA rules exist on sector.telecom; all 8 TL-001..TL-008 fields are strictly required"*; `REQUIRED_FIELDS` includes `TL-007` |
| Telecom v1 counterparts | `TelecomScoreEngine.ts:65,69` | growth `0.55/0.45` (`TL-002`,`TL-003`); valuation `0.5/0.5` (`TL-008`,`TL-002`) — **frozen, untouched** |
| Materials v2 guard | `src/sector-engines/materials/scoring/MaterialsScoreEngineV2.ts:55,150–156,253–255` | `ALL_ARCHETYPES = {integrated, producer, processor, hybrid}`; `throw` on unknown archetype; **silent default to `'integrated'` when the selector is absent** — the defect `PA-PH-A-20(a)` closes |
| Materials calibration | `materials-metals-calibration-2.0.0.json` | `archetypeRisk = {integrated: 1, producer: 1.1, processor: 1, hybrid: 1}` |
| Auto scoring | `AutoScoreEngine.ts:61` | profitability `renorm(AU-004 @0.6, AU-007 @0.4)` |
| Materials scoring | `MaterialsScoreEngine.ts:62,64` | quality `renorm(MM-001 @0.6, MM-007 @0.4)`; risk `renorm(MM-005 @0.7, MM-007 @0.3)` |
| Screen producer (cross-sector) | `src/sector-engines/cross-sector/screen/ScreenProducerAdapter.ts:193` | telecom screening inputs pinned to `['TL-002','TL-003']` — **a removal-adjacent surface** for `PA-PH-A-12` |
| Sector metrics interfaces | `src/sector-engines/*/metrics/*Metrics.ts` | e.g. `UtilitiesInput.ffoDebt`/`omEfficiency` are required numbers; `TelecomInput` all-optional `TL-00x` |

### 1.4 Calibration & test surfaces

- **Calibration files present:** `1.0.0` and `2.0.0` per sector only. **No `*-3.0.0.json` exists anywhere in the repository** (`find` → `0` matches). Every `v3.0.0` calibration in this plan is a **new file**, never an edit of a frozen one.
- **Naming convention to follow:** `telecommunications-calibration-2.0.0.json` → `telecommunications-calibration-3.0.0.json`; `materials-metals-calibration-2.0.0.json` → `materials-metals-calibration-3.0.0.json`; `insurance-…`, `capital-markets-…`, `utilities-…`, `industrials-…`, `automobile-…`, `energy-…` likewise.
- **Verification tests available today:** `tests/investment/w10IssuerEngineMapping.test.ts`, `tests/investment/w10IssuerEngineQualification.test.ts` (sealed), `tests/investment/dataset-schema-v4.test.ts`, `dataset-schema-v5.test.ts`, `nil-binding.test.ts`, `tests/integration/batch4-v2-engines-and-na-guard.test.ts`, `tests/regression/registry-immutability.test.ts`, `tests/regression/np12-n4-screen-producer.test.ts`, plus per-sector `tests/regression/<sector>-acceptance.test.ts`, `-framework-integration`, `-reuse-verification`, `-wp4-validation`.
- **Pin ledger:** `docs/integration/W10-BATCH4-PARTC-A13-ADDENDUM-MANIFEST-BRIEF-2026-12-04.md` `§ Section I` — `65` staged `100644` blob pins over `13` sectors × 5 artifacts, plus `5` integration blobs (`EngineRegistry.ts`, `EngineApiAdapter.ts`, `np12-n4-screen-producer.test.ts`, `batch4-v2-replay-baseline.json`, `batch4-v2-engines-and-na-guard.test.ts`).

> **Consequence that shapes every grant below:** the `5` integration pins include `EngineRegistry.ts` and two test files. **Any** edit to those files breaks `70 / 70` until the ledger is additively extended. That is `SD-2` in `§ 6`, and it is the single most consequential unresolved decision in this plan.

---

## § 2. Approved-Decision Inventory → Implementation Change Map

Legend for **Order:** `1` = contract/schema layer only, `2` = mapping/derivation layer, `3` = `v3.0.0` engine/calibration layer. An item appears once, at the earliest order at which it can land.

### 2.1 Contract & derivations (Order 1–2)

| PA | Approved outcome (as recorded) | Required implementation change | Files / modules | Contracts | Tests |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PA-PH-A-00` | Option A1 charter: preserve `v2.0.0` pins; open governed `v3.0.0` + additive `V6` track | New-version directories/artifacts only; **no mutation** of v1.0.0/v2.0.0 bytes | `src/sector-engines/**` (new `*V3*` files + `*-3.0.0.json`), no edits to pinned paths | `FROZEN_CALIBRATION_CHANGE_POLICY.md` | pin re-verification (`70/70`), `registry-immutability.test.ts` |
| `PA-PH-A-03` | `FCF_YIELD_MCAP_PCT = 100 × (OCF − CAPEX) ÷ (R6_Price × SHARES_OUTSTANDING)`; closing shares only; signed negative FCF into lowest band | New `DerivationId` + `DERIVATIONS` entry; new `MetricId`(`FCF_YIELD_MCAP_PCT`); wire `energy::fcfYield`, `industrials::fcfYield`, `consumer::fcfYield`, `technology::fcfYield` mapping rows to `DERIVED` | `contracts/operatingMetrics.ts`, `qualification/types.ts`, `qualification/mapping.ts` | V5 (`SHARES_OUTSTANDING` exists), price via `R6_Price` | new derivation unit test; `w10IssuerEngineMapping.test.ts` |
| `PA-PH-A-04` | Telecom FCF = common FCF **− `V6 LEASE_PRINCIPAL_PAID`**; `TL-006` bands `<0 / 0–3 / 3–6 / ≥6 %` | New V6 line item `LEASE_PRINCIPAL_PAID`; new metric/derivation `TELECOM_FCF_YIELD_MCAP_PCT`; `TL-006` row → `DERIVED`; bands land in telecom `v3.0.0` | `contracts/lineItems.ts`, `contracts/operatingMetrics.ts`, `qualification/*`, `sector-engines/telecom/telecommunications-calibration-3.0.0.json` | V6 item + V6 metric | derivation test + telecom v3 band test |
| `PA-PH-A-05` | `PE_RATIO_X = (R6_Price × SHARES_OUTSTANDING) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS`; refuse `≤ 0` earnings; `UM-PE-RATIO` bands `<12 / 12–18 / 18–25 / >25 x` | New metric/derivation; zero/negative-earnings refusal; utilities `peRatio` row → `DERIVED`; consumer `033` row → `DERIVED` | `contracts/operatingMetrics.ts`, `qualification/*`, `utilities-…3.0.0.json` | V5 | derivation test incl. `≤0` refusal case |
| `PA-PH-A-06` | Bind `energy::evEbitda` (`023`) & `materials::MM-008` (`062`) to **existing** `EV_TO_TRAILING_EBITDA_X`; bind `energy::roce` (`020`) & `materials::MM-004` (`060`) to **existing** `ROCE_CLOSING_PCT`; `MM-004` bands `<8 / 8–14 / 14–20 / ≥20 %`; `allowClosingBalanceRatioDerivations` acknowledged | **No new derivation**; flip 4 mapping rows to `DERIVED`; add calibration bands in `energy-…3.0.0.json` (`EM-ROCE`) and `materials-metals-…3.0.0.json` (`MM-004`) | `qualification/mapping.ts`, `energy-…3.0.0.json`, `materials-metals-…3.0.0.json` | V5 closing-balance policy gate | mapping test + energy/materials v3 band tests |
| `PA-PH-A-07` | Add `IM_EXPENSE_RATIO_PCT` (`V6`, IRDAI `L-22`/`NL-30` Total EoM `(OpEx+Comm)÷GWP`); formalize `IM-007` curve | New V6 metric definition (source class `OPERATOR_ENTERED`); `IM-007` row → `MAPPED`/`DERIVED`; curve in `insurance-…3.0.0.json` | `contracts/operatingMetrics.ts`, `qualification/mapping.ts`, `insurance-calibration-3.0.0.json` | V6 metric | insurance band test (`tests/regression/insurance-acceptance.test.ts` extension) |
| `PA-PH-A-09` | Add `V6 OCF_BEFORE_WORKING_CAPITAL`; `FFO_TO_GROSS_DEBT_PCT = (OCF_BEFORE_WC − INCOME_TAX_PAID − INTEREST_PAID) ÷ GROSS_DEBT × 100`; `GROSS_DEBT ≤ 0` → `FIELD_ZERO_DENOMINATOR` | New V6 **line item** + metric + derivation + guard; utilities `ffoDebt` row → `DERIVED` | `contracts/lineItems.ts`, `contracts/operatingMetrics.ts`, `qualification/*`, `valuation`-independent | V6 item (Ind AS 7 precision) | derivation test incl. zero-denominator refusal; utilities mapping test |
| `PA-PH-A-10` | Add `V6 UM_OM_EFFICIENCY_PCT`, `OPERATOR_ENTERED`, CERC/SERC non-fuel O&M basis, `(Employee + R&M + A&G excl. fuel & impairment) ÷ Revenue × 100`; no Schedule III conflation in `OTHER_EXPENSES` | New V6 metric (no new line item); utilities `omEfficiency` row → `DERIVED`/`MAPPED`; band expression reused from frozen utilities calibration (see `SD-5`) | `contracts/operatingMetrics.ts`, `qualification/mapping.ts` | V6 metric | mapping + utilities acceptance tests |
| `PA-PH-A-11` | Add `V6 IN_ORDER_INTAKE` (`INR_CRORE`, net of cancellations, binding value only, consolidated) + `IN_ORDER_GROWTH_YOY_PCT`; paired `NA` with `backlog` → growth `= 100% revenueGrowth`; preserve `PA-PH-A-02` rules | New V6 line item + derivation + metric; industrials `orderGrowth` row → `DERIVED`; paired-`NA` applicability rule | `contracts/lineItems.ts`, `contracts/operatingMetrics.ts`, `qualification/*` | V6 item; `PA-PH-A-02` applicability | derivation test (incl. prior-period requirement), paired-`NA` test |
| `PA-PH-A-16` | Add `V6 CONTRACT_ASSETS_UNBILLED`; `projectRiskExposure = CONTRACT_ASSETS_UNBILLED ÷ REVENUE × 100`; strictly `eandc`/`epc`; `NOT_APPLICABLE` elsewhere with `risk = 100% IM-003`; **Option B not implemented** | New V6 line item + derivation; industrials `projectRiskExposure` row → `DERIVED` with `SUBSECTOR` applicability `{eandc, epc}`; fallback renormalization in industrials `v3.0.0` | `contracts/lineItems.ts`, `qualification/*`, `industrials-…3.0.0.json` | V6 item; `SUBSECTOR` applicability | derivation test, applicability test, `IM-003` fallback test |
| `PA-PH-A-20(a)` | Add `MaterialsArchetype` = `integrated \| producer \| processor \| hybrid`; `sector.materials::archetype` `REQUIRED` in `v2.0.0`/`v3.0.0` mapping; closes `MaterialsScoreEngineV2` unmapped-archetype failure | New closed union type typing the existing optional `archetype`; materials `archetype` row → issuer-attribute source with closed vocabulary + `REQUIRED` | `fundamentals/types.ts`, `qualification/mapping.ts`, `qualification/types.ts` | V5 issuer attribute; matches engine `ALL_ARCHETYPES` **exactly** | mapping test + materials archetype resolution/contradiction tests |
| `PA-PH-A-20(b)` | Energy `integrated`: `liftingCost` stays `NA`, `reserveReplacement` stays `REQUIRED`; non-upstream → Batch 7. Insurance `multi-line`: `composite-non-life` only, `IM-005` stays `REQUIRED` | **Confirmation-only** — verify current mapping already states exactly this; register any drift as a defect, not a policy change | `qualification/mapping.ts` (energy, insurance profiles) | — | `w10IssuerEngineMapping.test.ts` assertions added (documentation-lock tests) |
| `PA-PH-A-21` | Additive `V6` schema typing **only** `PA-PH-A-01..20` items; `V1`–`V5` untouched; `requiresBoundNil(V6) === true`; anti-smuggling guards preserved; no silent reinterpretation | Extend `DatasetSchema` union, add `ITEMS_INTRODUCED_BY_V6`, extend `itemsPermittedBy()`, extend `requiresBoundNil()`, extend `assertSupportedDatasetSchema()`, extend resolve/builder guard paths | `contracts/lineItems.ts`, `qualification/resolve.ts`, `ingestion/builder.ts` | `V6` = additive over `V5` | new `dataset-schema-v6.test.ts`; existing `nil-binding`/`v4`/`v5` tests must still pass unchanged |

### 2.2 `v3.0.0` engine, calibration, selector & applicability changes (Order 3)

| PA | Approved outcome | Required implementation change | Files / modules | Contracts | Tests |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PA-PH-A-01` | 7-segment utilities `v3.0.0` taxonomy (`electric-distribution`, `electric-transmission`, `regulated-generation`, `gas-distribution`, `water-utilities`, `ipp-merchant`, `multi-utility`) + `V6 hasElectricDistribution` flag on `multi-utility`; bare `regulated-electric` stays `SELECTOR_UNRESOLVED` | New `segments` block in utilities `v3.0.0` (5 → 7), guard/selector handling in `UtilitiesScoreEngineV3`, `hasElectricDistribution` as a V6 issuer attribute/flag | `utilities-calibration-3.0.0.json`, `calibration/UtilitiesCalibrationV3.ts`, `scoring/UtilitiesScoreEngineV3.ts`, `fundamentals/types.ts` (if flag is an issuer attribute) | V6 flag; selector contract | selector resolution + `SELECTOR_UNRESOLVED` tests; utilities acceptance |
| `PA-PH-A-02` | Keep `subsegment` (with `logistics` alias) and `archetype` strictly orthogonal; upgrade `FieldApplicability` to `SUBSECTOR_OR_ARCHETYPE`; pair `backlog` + `orderGrowth` `NA`; restore `aftermarketShare` `NA` in `v3.0.0` | New `FieldApplicability` variant + resolver branch; industrials applicability rewrite; `aftermarketShare` restored with `NA` | `qualification/types.ts`, `qualification/resolve.ts`, `qualification/mapping.ts`, `industrials-…3.0.0.json` | applicability contract | applicability matrix tests; industrials acceptance |
| `PA-PH-A-08` | Keep `CM_AUM` (`INR_CRORE`, FY-end Q4 `QAAuM`, AMC SEBI filings, **no `amfiindia.com`**); replace `bandShare` with `INR_CRORE` AUM bands in `capital-markets-…3.0.0.json`; authorize `NA` on non-AMC subsegments (`franchise = 100% CM-006`) | Calibration band-unit change + `NA` applicability rule on non-AMC subsegments; `§5.2(3)` override recorded at the surface that reads it | `capital-markets-calibration-3.0.0.json`, `calibration/CapitalMarketsCalibrationV3.ts`, `scoring/CapitalMarketsScoreEngineV3.ts`, `qualification/mapping.ts` | `Part B §5.2(3)` override (already approved) | capital-markets band + `NA` tests |
| `PA-PH-A-12` | Retain `TL_SUBSCRIBERS` in `COUNT`; explicit `COUNT`/millions bands in `telecom-…3.0.0.json` from Reg 30 filings (no `trai.gov.in`); **remove `TL-002` from `valuation`** → `valuation = 100% TL-008`; `NA` only for future non-carrier subsegments | Telecom V3 valuation composition `s8` only; band unit change in v3 calibration; no `NA` rules added now | `telecom-…3.0.0.json`, `scoring/TelecomScoreEngineV3.ts`, `calibration/TelecomCalibrationV3.ts` | COUNT unit; no `NA` today | telecom v3 pillar test (valuation == `s8`), band-unit test, acceptance |
| `PA-PH-A-17` | Remove `TL-007` from telecom `v3.0.0`; quality `= 100% TL-001`; no MNO-only rule; reconsider only on TRAI/QoS + 22-LSA formula | Telecom V3 `REQUIRED_FIELDS` drops `TL-007`; quality weight `1.0` on `TL-001` (from `v2` weights — see `SD-6`) | `telecom-…3.0.0.json`, `scoring/TelecomScoreEngineV3.ts` | — | telecom v3 removal test; `np12-n4` screen contract check |
| `PA-PH-A-18` | Remove `AU-007` from auto `v3.0.0`; profitability `= 100% AU-004`; no substitute metric, no new schema requirement | Auto V3 profitability weight `1.0` on `AU-004`; `AU-007` absent from V3 input contract | `automobile-calibration-3.0.0.json`, `scoring/AutoScoreEngineV3.ts`, `metrics/AutoMetricsV3.ts` (if v3 metrics interface added) | — | auto v3 removal test; auto acceptance |
| `PA-PH-A-19` | Remove `MM-007` from materials `v3.0.0`; quality `= 100% MM-001`; risk `= 100% MM-005`; **Option A not implemented**; no line item; no `CR-3` feed; no inverted `1..4` calibration retained | Materials V3 weights `1.0`/`1.0`; `MM-007` absent from V3 contract | `materials-metals-calibration-3.0.0.json`, `scoring/MaterialsScoreEngineV3.ts`, `metrics/MaterialsMetricsV3.ts` (if added) | — | materials v3 removal test; materials acceptance |

### 2.3 Dependency and ordering graph

```
PA-PH-A-21 (V6 contract)  ──┬─→ WP-B (nil-bound + anti-smuggling)
                            ├─→ V6 items: LEASE_PRINCIPAL_PAID (04), OCF_BEFORE_WORKING_CAPITAL (09),
                            │             IN_ORDER_INTAKE (11), CONTRACT_ASSETS_UNBILLED (16)
                            └─→ V6 metrics: FCF_YIELD_MCAP_PCT (03), PE_RATIO_X (05), IM_EXPENSE_RATIO_PCT (07),
                                            UM_OM_EFFICIENCY_PCT (10), FFO_TO_GROSS_DEBT_PCT (09),
                                            IN_ORDER_GROWTH_YOY_PCT (11), PROJECT_RISK_EXPOSURE_PCT (16),
                                            TELECOM_FCF_YIELD_MCAP_PCT (04)
WP-A/WP-B ──→ WP-D (mapping flips + derivations) ──→ WP-E (removals/renorm, v3.0.0) ──→ WP-F (selectors/calibration/NA)
                                                   └──→ WP-C (materials archetype) — independent of WP-D, needs only WP-A's type surface
PA-PH-A-20(b) — documentation-lock only, any order
PA-PH-A-06 — needs no new derivation; can land with WP-D once V6 exists (only its new `v3.0.0` bands are new)
```

Hard blocking edges (cannot be reordered):

| Edge | Why |
| :--- | :--- |
| `PA-PH-A-21` → every V6 item/metric | V6 items may not be stored on `V5` datasets; `ITEMS_INTRODUCED_BY_V6` is the guard that makes storage legal |
| V6 items → `PA-PH-A-04/09/11/16` derivations | the derivation's `requires` list must reference a permitted item |
| `PA-PH-A-02` applicability contract → `PA-PH-A-11`/`16` paired-`NA` and `eandc`/`epc` scoping | both need `SUBSECTOR_OR_ARCHETYPE` |
| `PA-PH-A-20(a)` type → materials `v3.0.0` risk multiplier correctness | without `REQUIRED` + vocabulary, V3 inherits the silent `1.0`/`'integrated'` default |
| `EngineRegistry` decision (`SD-2`) → any `v3.0.0` engine being addressable at all | engines are resolved by registry id |

---

## § 3. Work Packages

Each package is **independently reviewable**: it has its own file scope, its own tests, and its own acceptance gate. No package may be merged with another to save a review.

### WP-A — Additive `V6` Schema Contract *(order 1)*

- **PA references:** `PA-PH-A-21` (primary); items from `PA-PH-A-04`, `-09`, `-11`, `-16`; metrics from `PA-PH-A-03`, `-04`, `-05`, `-07`, `-09`, `-10`, `-11`, `-16`.
- **Exact file-level scope**
  - `iips-platform/src/investment/contracts/lineItems.ts` — add `'IIPS_INVESTMENT_FUNDAMENTALS_V6'` to `DatasetSchema`; add `V6_DATASET_SCHEMA`; add `ITEMS_INTRODUCED_BY_V6` (`LEASE_PRINCIPAL_PAID`, `OCF_BEFORE_WORKING_CAPITAL`, `IN_ORDER_INTAKE`, `CONTRACT_ASSETS_UNBILLED`); extend `itemsPermittedBy()`; extend `LINE_ITEM_IDS` + `LINE_ITEMS` metadata (`BS`/`CF`, `DURATION`/`INSTANT`, sign rule, unit `INR`, `INR_CRORE`).
  - `iips-platform/src/investment/contracts/operatingMetrics.ts` — new `MetricId` entries + `OPERATING_METRICS` definitions (label, sector, unit, range, `minimumSourceClass`, definition text taken **verbatim** from the PA ruling).
  - `iips-platform/src/investment/qualification/types.ts` — new `DerivationId` members.
  - `iips-platform/src/investment/qualification/mapping.ts` — new `DERIVATIONS` entries (formula, `requires`, unit, evidence, `deviation: null`, `policyGate`).
- **Expected behaviour:** a `V6` dataset may carry exactly the four new items; a `V1`–`V5` dataset carrying any of them is refused with `FIELD_SOURCE_UNSUPPORTED`; all new metrics have a single canonical definition and no range/unit ambiguity; `V1`–`V5` behaviour is bit-for-bit unchanged.
- **Acceptance criteria**
  1. `DatasetSchema` includes `V6`; `SUPPORTED_DATASET_SCHEMAS` lists `V1…V6` in order.
  2. `itemsPermittedBy(V5)` returns a set **identical** to today's (proved by a snapshot assertion) — V6 items absent.
  3. Each new `MetricId` has unit + range + `minimumSourceClass` matching its PA text; `OPERATING_METRICS` remains a total map over `MetricId` (exhaustive `Record`).
  4. Each new derivation's `requires` list uses only items permitted at `V6`.
  5. No change to any `v2.0.0` calibration, engine, or test file.
- **Required tests / commands**
  - new `iips-platform/tests/investment/dataset-schema-v6.test.ts` (union, permitted-items snapshot, smuggling refusal from each of `V1`–`V5`);
  - new/extended derivation unit tests for each formula, including the signed-negative FCF case (`PA-PH-A-03`) and the `≤0` earnings refusal (`PA-PH-A-05`);
  - `npm run typecheck` · `./node_modules/.bin/tsx --test tests/investment/dataset-schema-v4.test.ts tests/investment/dataset-schema-v5.test.ts tests/investment/nil-binding.test.ts` · `npm test`.
- **Compatibility requirements:** `V1`–`V5` digests, bytes and semantics unchanged; no backfill; `CURRENT_DATASET_SCHEMA` untouched **unless** `SD-1` is decided; `EngineRegistry.ts` untouched by this package.
- **Dependencies / unresolved:** `SD-1` (default schema), `SD-3` (`R6_Price` / price-source contract already used by `EV_TO_TRAILING_EBITDA_X` — reuse only), `SD-9` (error-code naming for `PE_RATIO_X` refusal).
- **Authority requested:** *implementation permission to author V6 contract code and its tests only.* No calibration, no engine, no registry, no dataset.

### WP-B — `requiresBoundNil(V6)` Enforcement & Anti-Smuggling Guards *(order 1, may run in parallel with WP-A but merges after it)*

- **PA references:** `PA-PH-A-21` items 3 and 4.
- **Exact file-level scope:** `contracts/lineItems.ts` (`requiresBoundNil` returns `true` for `V6`), `qualification/resolve.ts` (extend the item-smuggling refusal to `ITEMS_INTRODUCED_BY_V6` with the same `FIELD_SOURCE_UNSUPPORTED` shape; extend the three bound-nil sites), `ingestion/builder.ts` (`requireBinding` now true for `V6`).
- **Expected behaviour:** a `V6` dataset with any `NIL:` cell lacking a section/class/scope binding is refused exactly as `V3`–`V5` datasets are; a `V5` dataset carrying a V6 item is refused; guard messages name the offending item and the declared schema.
- **Acceptance criteria**
  1. `requiresBoundNil(V6) === true`; `requiresBoundNil(V1|V2) === false`; `V3`–`V5` unchanged.
  2. Smuggling a V6 item into `V1`, `V2`, `V3`, `V4`, `V5` each produces `UNSUPPORTED` + `FIELD_SOURCE_UNSUPPORTED` (one test per schema).
  3. Unbound `NIL:` on `V6` fails; the same payload on `V2` still passes.
  4. Guard code paths show **no new error vocabulary** beyond the existing codes.
- **Required tests / commands:** `dataset-schema-v6.test.ts` (guard cases), `nil-binding.test.ts` extended, `npm run typecheck`, `npm test`.
- **Compatibility requirements:** existing V3–V5 guard behaviour provably unchanged (assert on today's exact codes/messages).
- **Dependencies / unresolved:** blocked by WP-A. `SD-1`.
- **Authority requested:** *implementation permission for guard code + tests only.*

### WP-C — Materials Archetype Typing & Required Mapping *(order 2)*

- **PA references:** `PA-PH-A-20(a)`; interacts with `PA-PH-A-19` (materials V3 risk weights).
- **Exact file-level scope:** `fundamentals/types.ts` (`export type MaterialsArchetype = 'integrated' | 'producer' | 'processor' | 'hybrid'`; type the existing optional `archetype` field — **no new attribute name**), `qualification/mapping.ts` (materials `archetype` row: `status: 'MAPPED'`, `requirement: 'REQUIRED'`, source = issuer-attribute with closed 4-enum vocabulary, removing `source: none(...)` and the `1.0`-default limitation text), `qualification/types.ts` only if a vocabulary type is needed.
- **Expected behaviour:** materials archetype resolves from the V5 issuer record against exactly the engine's `ALL_ARCHETYPES`; an absent/unknown value fails closed (`FIELD_SELECTOR_UNRESOLVED`-class) instead of the engine's silent `'integrated'` default; `archetypeRisk` keys and the type are provably the same 4 values.
- **Acceptance criteria**
  1. `MaterialsArchetype` is a closed union of exactly 4 values; a compile-time assertion ties it to `MaterialsScoreEngineV2.ALL_ARCHETYPES` (test-level equality of sets).
  2. Materials `archetype` row is `MAPPED` + `REQUIRED`; qualification of an issuer without archetype fails closed; with a valid archetype resolves.
  3. `materials-metals-calibration-2.0.0.json` **unchanged** (byte-identical, still pinned).
- **Required tests / commands:** `w10IssuerEngineMapping.test.ts` (new assertions), materials archetype resolution/contradiction tests, `tests/regression/materials-acceptance.test.ts`, `npm run typecheck`, `npm test`.
- **Compatibility requirements:** the materials V2 engine is untouched; only the mapping contract tightens (documented in the change note as an intentional `UNMAPPED → MAPPED` + `REQUIRED` transition).
- **Dependencies / unresolved:** none on V6 semantics (V5 attribute already exists). Overlaps `SD-10` (whether V3 adds a distinct materials metrics interface).
- **Authority requested:** *implementation permission for type + mapping row + tests.*

### WP-D — Approved Metric Additions & Derivations *(order 2)*

- **PA references:** `PA-PH-A-03`, `-04`, `-05`, `-06`, `-07`, `-09`, `-10`, `-11`, `-16`.
- **Exact file-level scope:** `qualification/mapping.ts` rows flipped to `DERIVED`/`MAPPED`: industrials `orderGrowth` (`~1923`), industrials `projectRiskExposure` (`~1954`), utilities `ffoDebt` (`~2832`), utilities `omEfficiency` (`~2848`), energy `evEbitda`/`roce`, materials `MM-008`/`MM-004`, insurance `IM-007`, telecom `TL-006`; plus every `fcfYield`/`peRatio` row covered by `PA-PH-A-03`/`-05` (energy, industrials, consumer, technology, utilities, `033`).
- **Expected behaviour:** every touched row resolves from canonical items/metrics with the approved formula and unit; no row is `MAPPED` unless meaning/unit/direction match the frozen calibration (existing registry rule); `CR-3` commercial feeds remain unused (no `CRU`/`WoodMac`, no `trai.gov.in`, no `amfiindia.com`).
- **Acceptance criteria**
  1. Each previously-`UNMAPPED` row is `DERIVED` with the approved formula string appearing verbatim in `DERIVATIONS`/evidence text and in the row's `calibration`/`source` note.
  2. No `CONFLICT` rows introduced; total `UNMAPPED` count decreases by exactly the number of rows listed above.
  3. Zero-denominator paths (`GROSS_DEBT ≤ 0`; `≤ 0` earnings) produce the approved refusal outcome, not a score.
  4. `PA-PH-A-06` reuses the two existing derivations with **no formula edit** (proved by diff on those `DERIVATIONS` entries).
- **Required tests / commands:** per-PA derivation tests; `tests/investment/w10IssuerEngineMapping.test.ts`; `tests/investment/w10IssuerEngineQualification.test.ts` (must still pass — sealed file, no edits); `np12-n4`; `npm test`.
- **Compatibility requirements:** `v1.0.0`/`v2.0.0` calibrations untouched; no `mapping.ts` engine-id or field-name renames (those are `WP-F`); V1–V5 datasets behave identically (the new sources only activate on `V6`).
- **Dependencies / unresolved:** WP-A/WP-B. `SD-3` (band values are **not** part of this package), `SD-4` (YOY intake prior-period contract), `SD-5` (utilities O&M band expression reuse), `EV-1`/`EV-4`/`EV-5`/`EV-6` corpora.
- **Authority requested:** *implementation permission for `mapping.ts` row/source changes + derivation tests.*

### WP-E — Approved Metric Removals & Quality/Risk Renormalizations *(order 3)*

- **PA references:** `PA-PH-A-12` (items 4–5), `PA-PH-A-17`, `PA-PH-A-18`, `PA-PH-A-19`.
- **Exact file-level scope**
  - Telecom: `scoring/TelecomScoreEngineV3.ts` (valuation = `s8`; quality = `TL-001` only; `TL-007` dropped from required fields), `calibration/TelecomCalibrationV3.ts`, `telecommunications-calibration-3.0.0.json`, `decision/TelecomDecisionV3.ts`, `evidence/TelecomEvidenceV3.ts`, `TelecomEngineV3.ts`.
  - Auto: `scoring/AutoScoreEngineV3.ts` (profitability = `AU-004`), `automobile-calibration-3.0.0.json`, calibration/decision/evidence/engine V3 counterparts.
  - Materials: `scoring/MaterialsScoreEngineV3.ts` (quality `MM-001`, risk `MM-005`), `materials-metals-calibration-3.0.0.json`, V3 counterparts.
  - Golden/expected/fixtures `-3.0.0.json` per touched sector.
- **Expected behaviour:** `v3.0.0` pillar compositions equal the approved weights exactly; removed fields are absent from the V3 input contract; `v2.0.0` artifacts still produce their original outputs bit-for-bit.
- **Acceptance criteria**
  1. Telecom V3: `valuation === s( TL-008 )`; `quality === s( TL-001 )`; `TL-007` absent from `REQUIRED_FIELDS`.
  2. Auto V3: `profitability === s( AU-004 )`; `AU-007` absent.
  3. Materials V3: `quality === s( MM-001 )`; `risk === s( MM-005 ) * archetypeRisk`; `MM-007` absent.
  4. Every `v2.0.0` golden/expected output re-runs to the **same bytes** (V2 replay baseline untouched).
  5. Weights sum to `1.0` within each pillar (frozen weight-validation test extended to V3).
- **Required tests / commands:** new per-sector v3 pillar tests; `tests/integration/batch4-v2-engines-and-na-guard.test.ts` (must pass unchanged); `tests/regression/{telecom,auto,materials}-acceptance.test.ts`; `registry-immutability.test.ts`; `npm test`.
- **Compatibility requirements:** none of the `70` pinned files may change in this package **except** under the `SD-2` decision; if the pin ledger is extended, the extension is additive and the original `65` sector pins still verify.
- **Dependencies / unresolved:** WP-C/WP-D; `SD-2` (registry), `SD-6` (weight re-normalisation of the *other* pillars when a member is removed — **PA text fixes only the named renormalizations; the remaining pillar weights are frozen as-is unless ruled**), `SD-8` (Batch 7 deferral of non-upstream energy).
- **Authority requested:** *implementation permission for `v3.0.0` sector engine/calibration files + tests, per sector.*

### WP-F — Remaining Applicability, Calibration & Mapping Changes *(order 3)*

- **PA references:** `PA-PH-A-01`, `-02`, `-08`, `-12` (items 1–3, 6), `-20(b)`.
- **Exact file-level scope:** `qualification/types.ts` (`FieldApplicability` gains `SUBSECTOR_OR_ARCHETYPE`), `qualification/resolve.ts` (resolution branch, `logistics → transportation` alias), `qualification/mapping.ts` (industrials applicability rows, `aftermarketShare` restore, capital-markets `NA` rules, energy/insurance confirmation assertions), `utilities-calibration-3.0.0.json` (7 segments), `utilities/calibration/UtilitiesCalibrationV3.ts`, `scoring/UtilitiesScoreEngineV3.ts`, `capital-markets-calibration-3.0.0.json` (`INR_CRORE` bands + `franchise = 100% CM-006`), `telecommunications-calibration-3.0.0.json` (`COUNT`/millions band unit), `fundamentals/types.ts` (`hasElectricDistribution` flag — **only if** `SD-7` decides it is an issuer attribute).
- **Expected behaviour:** selectors resolve for the four named utilities issuers and stay `SELECTOR_UNRESOLVED` for bare `regulated-electric`; industrials `subsegment`/`archetype` never collide; capital markets `NA` only on non-AMC subsegments; telecom subscriber bands expressed in absolute counts/millions.
- **Acceptance criteria**
  1. `regulated-electric` still yields `SELECTOR_UNRESOLVED`; the 7 named values resolve; `multi-utility` requires `hasElectricDistribution`.
  2. `SUBSECTOR_OR_ARCHETYPE` evaluated in a matrix test over `{subsegment} × {archetype}` with no `CONFLICT` for the approved pairs.
  3. `aftermarketShare` restored as `NA`-capable in V3 only; absent in V2 output.
  4. Capital-markets `bandShare` removed from V3; unit is `INR_CRORE`.
  5. Telecom `TL-002` band *unit* is counts/millions; **no band boundary values invented** (`SD-3`).
  6. `PA-PH-A-20(b)` assertions pass against current mapping (documentation lock), and any drift is reported as a defect.
- **Required tests / commands:** applicability matrix test; utilities selector tests; capital-markets `NA` test; telecom band-unit test; `tests/regression/{utilities,capital-markets,telecom,industrials}-acceptance.test.ts`; `npm test`.
- **Compatibility requirements:** `SUBSECTOR_OR_ARCHETYPE` is additive to the `FieldApplicability` union (existing `SUBSECTOR` rules keep their semantics); no `v2.0.0` calibration touched.
- **Dependencies / unresolved:** WP-E for shared V3 skeletons; `SD-3` (all band values), `SD-7`, `EV-1`/`EV-2`/`EV-3`/`EV-4`.
- **Authority requested:** *implementation permission for applicability/resolver/calibration/mapping changes + tests, per sector.*

---

## § 4. Cross-Cutting Compatibility Invariants

These hold for **every** package and are gate conditions, not advice.

| # | Invariant | Verification |
| :-- | :--- | :--- |
| C-1 | `V1`–`V5` schema contracts unchanged: digests, bytes, semantics, permitted items | snapshot test on `itemsPermittedBy` per schema; `dataset-schema-v4/v5.test.ts` unmodified and passing |
| C-2 | `v1.0.0` and `v2.0.0` engine/calibration/golden/expected/fixtures artifacts byte-identical | the `65` sector-stage blob pins still match; `git hash-object` equality |
| C-3 | `5` integration pins hold, or their re-baseline is a **separate, explicitly authorized** act (`SD-2`) | pin re-verification script |
| C-4 | `CERTIFIED_ENGINES_V2` stays `8/8` `PENDING_VERIFICATION`, `liveQualificationAllowed: false` | `registry-immutability.test.ts` + direct assertion |
| C-5 | `PA-B4-QUAL-01` stays `NOT PASSED (Option Q-1)`; `PA-B4-VER-01: PASS` unchanged | tracker cross-reference check |
| C-6 | `CR-1`–`CR-7` intact; no `CRU`/`WoodMac`, no `trai.gov.in` scraping, no `amfiindia.com` scraping, no commercial feed introduced | grep-based guard test on the diff + code review |
| C-7 | No sealed governance document byte changes | `sha256sum` on the `6` sealed files |
| C-8 | No new error-code vocabulary; refusals reuse existing codes | diff review of `contracts/*` + guard tests |
| C-9 | `v3.0.0` is additive: no `v2.0.0` file is edited, renamed, or deleted | `git diff --name-status` review per package |
| C-10 | Every new numeric band is traceable to a PA-approved value; otherwise the field cannot ship (`§ 6`) | band-provenance table per calibration |

---

## § 5. Explicitly **Not** Covered by the PA Approvals

| Area | Status | Why it is excluded here |
| :--- | :--- | :--- |
| **`W10` / `W11` wiring** (issuer → engine execution, qualification profiles for `v3.0.0`, mapping registration of new engine ids) | **NOT APPROVED** | Registry/profile integration is a separate governance surface (`SD-2`, `SD-10`); Phase A rulings stopped at methodology |
| **`W05` datasets** (any real issuer dataset at `V6`) | **NOT APPROVED** | No dataset authority exists; `EV-1`–`EV-6` corpora are not yet assembled or admitted |
| **Certification** (`PENDING_VERIFICATION → CERTIFIED`) | **NOT APPROVED** | Requires a `PA-B4-VER-01`-class act per engine |
| **Live qualification** (`liveQualificationAllowed: true`) | **NOT APPROVED** | Requires certification plus a separate live gate |
| **Release / version publication** (`v3.0.0` shipped, notes, semver) | **NOT APPROVED** | Requires certification + release act |
| **`PA-PH-A-13..15` reserved rows** (non-Batch-4 `HOLD` items `008/009`, `014/017`, `029/031/034`, `044`) | **NOT APPROVED** | Reserved; **no ruling pending** |
| **Remaining Batch 6 rows** (`3` of `7` still pending) and Batch 5 (`25 HOLD`) | **NOT APPROVED** | Outside Phase A's completed register |
| **Non-Batch-4 sector propagation** beyond the explicitly named `PA-PH-A-03` (`032`,`045`) and `PA-PH-A-05` (`033`) consumers | **NOT APPROVED** | Only the named fields are in scope |
| **`CR-3` commercial-feed decommissioning** | **NOT APPROVED** | `PA-PH-A-19` removes the *dependency for `MM-007`*; the `CR-3` constraint itself and any feed teardown are separate |
| **Sealed-file CI whitespace failure** (`6` files) | **NOT ADDRESSED** | No fix or waiver authorized |

---

## § 6. Unresolved Decisions and External Dependencies

**Rule enforced throughout:** where a PA ruling fixed *structure* but not *numbers*, no number appears anywhere in this plan.

### 6.1 Open decisions (`SD-*`) — must be closed before or with the named grant

| ID | Decision needed | Why it blocks | Suggested resolution route |
| :--- | :--- | :--- | :--- |
| **SD-1** | Does `CURRENT_DATASET_SCHEMA` advance to `V6`, or is `V6` opt-in while `V5` stays current? | Changing the default changes ingest behaviour for every existing caller | Separate one-line PA decision, scoped to `WP-A` |
| **SD-2** | How are `v3.0.0` engines registered/addressable without breaking the `5` integration pins (`EngineRegistry.ts`, `EngineApiAdapter.ts`, `np12-n4` test, replay baseline, NA-guard test)? | `EngineRegistry.ts` is pinned; any edit breaks `70/70` until the ledger is extended | PA decision on (a) additive pin-ledger extension, or (b) a separate V3 registry module outside the pinned path |
| **SD-3** | **Band values that were never approved** — see table 6.2 | Bands are scoring policy; inventing them violates every Phase A scope limit | Per-field PA decision after evidence (`EV-*`) |
| **SD-4** | `IN_ORDER_GROWTH_YOY_PCT` prior-period contract (which comparative period, restatement handling) | YOY needs a prior figure; the ruling fixed the basis, not the period logic | Evidence note + PA decision |
| **SD-5** | Utilities O&M band expression: reuse the frozen `omEfficiency` bands (`<15 / 15–25 / 25–35 / >35`, descending) under the new V6 metric, or re-derive? | `PA-PH-A-10` approved the *formula* and source basis, not new bands | Confirm reuse (low risk) or open a band decision |
| **SD-6** | Weight re-normalisation of pillars **other** than the named ones when a member is removed (`TL-007`, `AU-007`, `MM-007`) | PA text fixes the named renormalizations; the remaining members' weights must be stated, not inferred | PA decision, one row per sector. **Auto row DECIDED — `PA-W11-SCORE-03` (2026-12-08): `0.22 / 0.18 / 0.20 / 0.20 / 0.10 / 0.10 = 1.00`; `profitability = 100% AU-004`. Telecom and Materials rows remain OPEN.** |
| **SD-7** | Is `hasElectricDistribution` a `V6` issuer attribute (new field) or a calibration-level flag? | `PA-PH-A-01` names the flag but not its carrier | PA decision at `WP-F` |
| **SD-8** | Non-upstream energy `reserveReplacement` | Already deferred to Batch 7 by `PA-PH-A-20(b)` | No action; recorded here to keep it visible |
| **SD-9** | Error code for the `PE_RATIO_X` `≤ 0` earnings refusal (reuse `FIELD_ZERO_DENOMINATOR`?) | `PA-PH-A-09` fixed the code for `GROSS_DEBT ≤ 0`; `PA-PH-A-05` fixed the refusal but not the code | Reuse existing code, confirm in grant text |
| **SD-10** | Do `v3.0.0` sectors get new `*MetricsV3.ts` interfaces, or do they re-declare the V2 interfaces minus removed fields? | Affects file-level scope in `WP-E` and mapping registration | PA decision at `WP-E` |

### 6.2 Band provenance — approved vs. **not** approved

| Field / surface | Band values | Status |
| :--- | :--- | :--- |
| `TL-006` telecom FCF yield | `<0 / 0–3 / 3–6 / ≥6 %` | **APPROVED** (`PA-PH-A-04`) |
| `UM-PE-RATIO` utilities P/E | `<12 / 12–18 / 18–25 / >25 x` | **APPROVED** (`PA-PH-A-05`) |
| `MM-004` materials ROCE | `<8 / 8–14 / 14–20 / ≥20 %` | **APPROVED** (`PA-PH-A-06`) |
| `EM-FCF-YIELD` energy FCF yield | *not enumerated* | **NOT APPROVED** — evidence + PA decision |
| `EM-ROCE` energy ROCE | *not enumerated* | **NOT APPROVED** — evidence + PA decision |
| Materials `MM-008` EV/EBITDA, per subsegment (`steel`/`aluminium`/`cement`/`diversified`) | *not enumerated* | **NOT APPROVED** — evidence + PA decision |
| Telecom `TL-002` subscriber counts/millions | *expression approved; values not* | **NOT APPROVED** — evidence + PA decision |
| Insurance `IM-007` curve | *curve not enumerated* | **NOT APPROVED** — evidence + PA decision |
| Capital-markets `CM-001` AUM in `INR_CRORE` | *unit approved; values not* | **NOT APPROVED** — evidence + PA decision |
| Common `FCF_YIELD_MCAP_PCT` bands for industrials/consumer/technology | *formula + negative handling approved; bands not* | **NOT APPROVED** — evidence + PA decision |
| Industrials `projectRiskExposure` | existing frozen `<15 / 15–30 / 30–50 / ≥50` (descending) | **REUSE CANDIDATE** — PA text is silent; reuse requires confirmation |
| Utilities `omEfficiency` | existing frozen `<15 / 15–25 / 25–35 / >35` (descending) | **REUSE CANDIDATE** — `SD-5` |

### 6.3 Evidence requirements (`EV-*`) — external, not code

| ID | Evidence needed | Source constraint |
| :--- | :--- | :--- |
| **EV-1** | Telecom subscriber counts per issuer/FY (to fix band boundaries and fixtures) | **Issuer Regulation 30 filings only**; `trai.gov.in` prohibited (`PA-PH-A-12`, `CR-3`) |
| **EV-2** | Insurance Total EoM `(OpEx + Comm) ÷ GWP` incl. `L-22`/`NL-30` split | IRDAI public disclosures; issuer filings |
| **EV-3** | AMC quarterly `QAAuM` at FY-end Q4 | AMC SEBI filings; `amfiindia.com` prohibited (`PA-PH-A-08`) |
| **EV-4** | Utilities non-fuel O&M components (employee, R&M, A&G excl. fuel/impairment) per CERC/SERC basis | Regulatory filings; no commercial feed |
| **EV-5** | Industrials binding order intake net of cancellations (consolidated) | Issuer releases/filings; no vendor feed |
| **EV-6** | Contract-asset billed vs unbilled split (Ind AS 115) | Issuer notes to accounts |
| **EV-7** | Lease principal repaid (Ind AS 7 financing) | Issuer cash-flow statements |

---

## § 7. Proposed Authority Grants

**Design principle:** smallest coherent grant. A grant is the smallest unit the PA can approve without also approving something unstated, and without leaving the repository in a half-contract state.

### 7.1 Grant ladder

| Grant | Packages | Scope | What it authorises | What it explicitly does **not** authorise |
| :--- | :--- | :--- | :--- | :--- |
| **G-1 — `PHASEA-IMPL-G1-V6-CONTRACT`** | WP-A + WP-B | `contracts/lineItems.ts`, `contracts/operatingMetrics.ts`, `qualification/types.ts`, `qualification/mapping.ts` (DERIVATIONS only), `qualification/resolve.ts`, `ingestion/builder.ts`, new `dataset-schema-v6.test.ts` | Authoring the additive `V6` contract, the nil-bound/anti-smuggling extension, and their tests | Any mapping row flip, any calibration, any engine, any registry edit, any dataset, `CURRENT_DATASET_SCHEMA` change (SD-1) |
| **G-2a — `PHASEA-IMPL-G2A-MAPPING-DERIVATIONS`** | WP-D | `qualification/mapping.ts` rows/sources only | Flipping approved rows to `DERIVED`/`MAPPED`, per PA text | Any band value, any `v3.0.0` file, any engine |
| **G-2b — `PHASEA-IMPL-G2B-MATERIALS-ARCHETYPE`** | WP-C | `fundamentals/types.ts` (type only), `qualification/mapping.ts` (materials `archetype` row) | `MaterialsArchetype` + `REQUIRED` mapping | Any materials engine/calibration edit; any other sector's archetype |
| **G-3.x — `PHASEA-IMPL-G3-<SECTOR>-V3`** (one per sector: Telecom, Industrials, Materials, Auto, Utilities, Insurance, Capital Markets, Energy) | WP-E/WP-F slices | New `*V3*` engine files + `*-3.0.0.json` for **one** sector | That sector's `v3.0.0` artifacts, its approved removals/renormalizations, its **approved** bands only | Other sectors; registry/pin-ledger changes (SD-2); certification; release |

**Minimum viable first grant:** `G-1`. It is the only grant that unblocks everything else, it touches no pinned file, changes no engine behaviour, and can be fully verified by tests that already exist plus one new test file.

**Second grant:** `G-2a` + `G-2b` (they are independent of each other and can be reviewed together or separately).

**Third and onward:** one `G-3.<sector>` at a time. Recommended sector order is in `§ 9`.

### 7.2 Permission vs. verification vs. certification vs. live qualification vs. release

| Layer | Instrument | Effect | State after any `G-*` grant |
| :--- | :--- | :--- | :--- |
| Implementation permission | `G-1`, `G-2a/b`, `G-3.x` | permits writing the named files + tests | **granted only when signed**; nothing else changes |
| Verification | `PA-B4-VER-01`-class act | adjudicates whether delivered artifacts meet criteria | unchanged: `PASS` for Batch 4 baseline only |
| Quality gate | `PA-B4-QUAL-01` | overall Batch 4 quality | unchanged: **`NOT PASSED (Option Q-1)`** |
| Certification | registry promotion | `verificationStatus: 'CERTIFIED'` for a specific engine id | unchanged: `8/8` `PENDING_VERIFICATION` |
| Live qualification | `liveQualificationAllowed: true` | engine may serve live requests | unchanged: `false` for all `8` |
| Release | release act | publishes `v3.0.0` | unchanged: nothing published |

### 7.3 Grant hygiene

- Each grant is **time-free but scope-bound**; it expires when its package's acceptance criteria are evidenced, and it is void if the baseline hash in `§ 11.1` has moved.
- Each grant requires a **per-package evidence appendix** (diff, test output, pin verification, sealed-file `sha256sum`) before the next grant is considered.
- A grant may be **partially approved** (e.g. `G-1` without `WP-B`) only if the PA states which invariant (`C-8`) is knowingly relaxed. Default recommendation: **do not split `G-1`.**

---

## § 8. Acceptance Criteria & Verification Plan (Global)

### 8.1 Per-grant exit suite (identical for every grant)

| Step | Command | Required result |
| :--- | :--- | :--- |
| 1 | `cd iips-platform && npm run typecheck` | `0` errors |
| 2 | `npm run lint:rosters` | `PASS`, no roster modified |
| 3 | `./node_modules/.bin/tsx --test tests/investment/dataset-schema-v4.test.ts tests/investment/dataset-schema-v5.test.ts tests/investment/nil-binding.test.ts` (+ `dataset-schema-v6.test.ts` once it exists) | all pass |
| 4 | `./node_modules/.bin/tsx --test tests/investment/w10IssuerEngineMapping.test.ts tests/investment/w10IssuerEngineQualification.test.ts` | all pass (qualification file **never edited**) |
| 5 | `./node_modules/.bin/tsx --test tests/regression/np12-n4-screen-producer.test.ts` | `51/51` |
| 6 | `npm test` | `684/684` at `G-1`; count grows **only** by newly added tests |
| 7 | `./node_modules/.bin/tsx --test tests/integration/batch4-v2-engines-and-na-guard.test.ts` | pass, unchanged file |
| 8 | `./node_modules/.bin/tsx --test tests/regression/registry-immutability.test.ts` | pass |
| 9 | Stage-2 pin verification (`git hash-object` over the `70` pinned paths) | `70/70` unless `SD-2` authorises an additive extension |
| 10 | Sealed-file integrity: `sha256sum` over the `6` sealed documents | unchanged |
| 11 | `python3 -m unittest discover -s tests/validation` (repo root) | `34/34` |
| 12 | `python3 docs/integration/cap03-p1-f9/validate_windows10_host_profile.py` | `PASS` (allow ≥ 90 s) |
| 13 | `git status --short -uall` | clean at commit |
| 14 | `git diff --check` | exit `0` |

### 8.2 Review gates specific to this plan

| Gate | Question the reviewer must answer |
| :--- | :--- |
| R-1 Scope | Does the diff touch **only** the files named for the granted package? |
| R-2 Provenance | Is every new numeric constant traceable to a PA ruling (`§ 6.2`)? If not, the diff is **rejected**. |
| R-3 Additivity | Is every `v1.0.0`/`v2.0.0`/`V1`–`V5` artifact byte-identical? |
| R-4 Vocabulary | Are all refusals expressed in existing error codes (`C-8`)? |
| R-5 Sealing | Are the `6` sealed files and the two Phase A/Phase A-tracker governance records untouched? |
| R-6 Honesty | Does every `UNMAPPED → MAPPED` transition carry a meaning/unit/direction match, not a rename? |

---

## § 9. Recommended Approval Sequence

| Step | Grant | Enter when | Exit when | Blast radius if wrong |
| :--- | :--- | :--- | :--- | :--- |
| **1** | `G-1` (`WP-A`+`WP-B`) | this packet signed | `V6` contract + guards green; `V1`–`V5` untouched; `70/70` pins hold; `684` tests pass | low — no engine, no calibration, no pinned file |
| **2** | `G-2b` (`WP-C`) | step 1 closed | materials archetype `MAPPED`+`REQUIRED`; engine vocabulary equality test green | low — one mapping row + one type |
| **3** | `G-2a` (`WP-D`) | step 1 closed (parallel to step 2) | all listed rows `DERIVED`; zero-denominator refusals verified; qualification suite green | medium — changes issuer→engine resolution |
| **4** | `G-3.Telecom` | steps 1–3 closed **and** `SD-3` telecom bands decided (`EV-1`) | `valuation = s(TL-008)`; `quality = s(TL-001)`; `TL-007` gone; `TL-006` bands in place | medium — must not disturb telecom V2 replay |
| **5** | `G-3.Auto` | step 1 closed; `SD-6` auto row **decided** (`PA-W11-SCORE-03`); **`AU-002` still `CONFLICT`** | profitability `= s(AU-004)`; six pillar weights stated (`0.22/0.18/0.20/0.20/0.10/0.10 = 1.00`); `AU-007` removal still **unimplemented** (no `G-3.Auto` grant) | ~~low — engine has zero remaining blockers~~ **CORRECTED 2026-12-08: two blockers were present, not zero. `AU-007` (`UNMAPPED`) is now method-settled but still unimplemented; `AU-002` (`CONFLICT`) is untouched and still blocks. `sector.auto` is NOT policy-clean.** |
| **6** | `G-3.Materials` | steps 2 + 3 closed; `SD-6` materials row decided | quality `= s(MM-001)`, risk `= s(MM-005)×archetypeRisk`; `MM-007` gone; no `CR-3` feed | medium — archetype multiplier interacts with removal |
| **7** | `G-3.Industrials` | `SD-3` industrials bands + `SD-4` decided | `orderGrowth`/`projectRiskExposure` `DERIVED`; paired-`NA`; `eandc`/`epc` scoping; `aftermarketShare` restored | **high** — largest applicability surface (WP-F shared) |
| **8** | `G-3.Utilities` | `SD-3`/`SD-5`/`SD-7` decided | 7-segment taxonomy; `ffoDebt`/`omEfficiency` derived; zero-denominator guard | **high** — selector change affects 4 issuers |
| **9** | `G-3.Insurance` | `SD-3` insurance curve decided (`EV-2`) | `IM_EXPENSE_RATIO_PCT` mapped; `IM-007` curve in V3 | medium |
| **10** | `G-3.CapitalMarkets` | `SD-3` AUM bands decided (`EV-3`) | `INR_CRORE` bands; non-AMC `NA`; `franchise = 100% CM-006` | medium |
| **11** | `G-3.Energy` | `SD-3` `EM-FCF-YIELD`/`EM-ROCE` decided | energy V3 bands + derivations bound | low–medium |
| **12** | *(not requested here)* `W10`/`W11` wiring, `W05` datasets, certification, live qualification, release | after step 11 | separate packets | — |

**Rationale for the order:** contract → mapping → removal-only sectors (Auto, which is single-blocker and lowest risk) → sectors with calibration-value gaps (Telecom, Materials) → sectors with applicability-engine changes (Industrials, Utilities) → the two sectors whose remaining work is purely calibration-value dependent (Insurance, Capital Markets) → Energy.

---

## § 10. Risks and Rollback

| Risk | Likelihood | Impact | Mitigation |
| :--- | :--- | :--- | :--- |
| `SD-2` mishandled → `70/70` pins broken mid-tranche | medium | **high** (invalidates Stage-2 evidence) | keep `G-1`/`G-2*` off pinned paths; decide `SD-2` **before** the first `G-3` |
| Band values invented under time pressure | medium | **high** (silent policy change) | `§ 6.2` provenance gate R-2; diff reject rule |
| `v3.0.0` engine edits leak into `v2.0.0` files | low | **high** (pins, replay) | `C-2`/`C-9`; per-package `git diff --name-status` review |
| Smuggling guard gap lets a `V6` item into a `V5` dataset | low | medium | `WP-B` test matrix over all five prior schemas |
| Utilities selector change breaks the four named issuers | medium | medium | matrix tests + `SELECTOR_UNRESOLVED` negative test |
| `V6` default flip (`SD-1`) surprises existing callers | low | medium | keep `SD-1` out of `G-1` by default |

**Rollback:** each package is file-scoped and additive; reverting a single commit restores the prior state with no data migration (no dataset ever exists at `V6` under these grants). Pin verification is the rollback proof.

---

## § 11. Approval Block (Pending)

### 11.1 Grant is valid only against this baseline

| Anchor | Value |
| :--- | :--- |
| Branch | `arena/04f25b84-iips-review-recovered` |
| Commit at preparation | `0a943b96` (Phase A register complete) |
| Phase A packet | `f791dd2d9643a1312f10064912b5a377130919100cf8982b7fedd95e8701b7b3` (`1,012` lines, `149,463` bytes) |
| Master Tracker (pre-`§16.436`) | `656fa65185d45e7f9ad10fc19454a8708ceef1994b7fff3e4a3d5b3692d37cd2` (`27,207` lines, `4,862,472` bytes) |
| PA register | `19` approved / `0` pending / `3` reserved (`PA-PH-A-00..21`) |
| Stage-2 pins | `70 / 70` |
| `CERTIFIED_ENGINES_V2` | `8 / 8` `PENDING_VERIFICATION`, `liveQualificationAllowed: false` |

### 11.2 Requested decisions

| # | Decision | Options |
| :--- | :--- | :--- |
| D-1 | Approve this packet as the governing implementation plan | `APPROVE` / `REVISE` |
| D-2 | Grant `G-1` (`V6` contract + guards) | `GRANT` / `DENY` / `DEFER` |
| D-3 | Grant `G-2b` (materials archetype) | `GRANT` / `DENY` / `DEFER` |
| D-4 | Grant `G-2a` (mapping/derivations) | `GRANT` / `DENY` / `DEFER` |
| D-5 | Name the first `G-3.<sector>` tranche | `Telecom` \| `Auto` \| `Materials` \| `Industrials` \| `Utilities` \| `Insurance` \| `CapitalMarkets` \| `Energy` \| `NONE YET` |
| D-6 | Resolve `SD-1` (`V6` default) | `opt-in (V5 stays current)` \| `advance to V6` |
| D-7 | Resolve `SD-2` (registry/pin handling for `v3.0.0`) | `additive pin-ledger extension` \| `separate V3 registry module` \| `defer` |
| D-8 | Decide `SD-6` pillar re-normalisation rows (3 sectors) | per-sector rows |
| D-9 | Decide `SD-3` band values still outstanding (`§ 6.2`) | per-field, evidence-first |

- **Signed (PA):** ______________________  **Date (UTC):** ____________
- **Recorded in Master Tracker:** `§16.436` (this packet's preparation record) → ruling records to follow at `§16.437+`
- **PR:** #699 (title `… & PA-PH-A-00..12,16..21`) — remains **OPEN** and **unmerged**

---

*Prepared as a documentation-only artifact on `arena/04f25b84-iips-review-recovered` at `0a943b96`. No source, schema, test, calibration, registry or sealed-governance file was modified. Implementation authority: `ZERO`.*

---

## § 12. Ruling Record (`D-1` .. `D-9`) and Execution Under the Grants

Recorded on `arena/04f25b84-iips-review-recovered` after the PA signed § 11. This section is additive: § 0 .. § 11
are unchanged, and no historical preparation hash is rewritten. Where the PA's ruling differs from a request, the
ruling is recorded as given and the deviation is named.

### 12.1 Rulings as received

| # | Request (§ 11.2) | Ruling recorded | Consequence |
| :--- | :--- | :--- | :--- |
| `D-1` | Approve this packet as the governing implementation plan | **APPROVED** | This packet governs the named grants only; every other package in § 7 stays `DENY` |
| `D-2` | Grant `G-1` (`V6` contract + guards) | **GRANTED** | `V6` typing, four closed line items, eight gated metrics, guards; `V5` stays current |
| `D-3` | Grant `G-2b` (materials archetype) | **GRANTED** | `sector.materials::archetype` becomes `REQUIRED`/`MAPPED`; the silent `integrated` default was initially withdrawn and then **restored** (see `§ 12.7`), because the engine edit was outside `G-2b` and broke `C-2`/`C-9` |
| `D-4` | Grant `G-2a` (mapping + derivations) | **GRANTED** | Closed derivations may be wired to declared engine inputs; no band value is asserted |
| `D-5` | Name the first `G-3.<sector>` tranche | **Telecom selected; no `G-3` authority granted** | Telecom is the first tranche *in principle*; no `G-3` work is authorised by this record |
| `D-6` | Resolve `SD-1` (`V6` default) | **`opt-in` - `V5` remains `CURRENT_DATASET_SCHEMA`** | No existing dataset changes meaning; `V6` is reachable only by explicit declaration |
| `D-7` | Resolve `SD-2` (registry/pin handling) | **separate `V3` registry module**, conditional on proof that all `70` Stage-2 pins stay preserved | Design direction only; the module is not created while `G-3` is ungranted |
| `D-8` | Decide `SD-6` pillar re-normalisation rows (3 sectors) | **principle APPROVED** - re-normalise the remaining valid constituents to 100% preserving relative proportions | The three sector rows may **not** be finalised until their exact contents are inspected and reconciled with `PA-PH-A-17`, `PA-PH-A-18`, `PA-PH-A-19`. **Auto row discharged 2026-12-08** — inspected and reconciled (`W11-DU` §§1–2), then decided (`PA-W11-SCORE-03`). Telecom and Materials remain open. |
| `D-9` | Decide `SD-3` outstanding band values | **evidence-first, field by field; no band may be invented or implemented** | Unapproved band sets stay `null` / `UNMAPPED`; only formulas and mappings move |

**Tally after the rulings:** `PA-PH-A-00..21` = `19` approved / `0` pending / `3` reserved, unchanged. The grants
`G-1`, `G-2a`, `G-2b` are implementation authority for the work recorded in § 12.4 and for nothing else.
Certification, `live` qualification, `v3.0.0` registration, scoring-band values and release activity remain at
`ZERO`. `D-1` approval of the plan is not approval of any ungranted package in § 7.

### 12.2 `SD-9` resolution (`PE_RATIO_X` and every ratio with a non-positive base)

`FIELD_ZERO_DENOMINATOR` is a **derivation-level** code: `computeDerivation` emits it as
`DERIVATION_BLOCKED` + `FIELD_ZERO_DENOMINATOR` only after a presence / `NIL_BY_DISCLOSURE` check and before a
negative-base check. Its documented meaning is "the denominator is exactly zero, so the ratio is undefined".

- **Zero earnings** (`NET_PROFIT_ATTRIBUTABLE_TO_OWNERS = 0`): the existing semantics cover the refusal exactly. `FIELD_ZERO_DENOMINATOR` is reused. No new code.
- **Negative earnings**: a zero-denominator code would misdescribe the refusal, because the denominator is not zero. The refusal is a negative base, and the derivation chain already carries `FIELD_NEGATIVE_BASE` for precisely that meaning, used by every other ratio derivation. `PE_RATIO_X` therefore refuses negative earnings with `FIELD_NEGATIVE_BASE` and never inverts the ratio into a cheap multiple.
- **Open item `SD-9(b)`:** because `D-9` named only `FIELD_ZERO_DENOMINATOR` for the non-positive case, the reuse of `FIELD_NEGATIVE_BASE` for the negative branch is recorded here as an **evidence-backed choice pending PA confirmation**, not as settled authority. Reverting it requires one line in `resolve.ts` plus the `d9-*` test expectation; nothing else depends on it.
- No new refusal code was introduced anywhere. `no band, threshold or score was asserted` by this resolution.

### 12.3 `SD-2` / `D-7` - separate `V3` registry module (design only)

The approved architecture is a **separate `V3` registry module**: `v3.0.0` engines register in their own module and
ledger, leaving `CERTIFIED_ENGINES_V2` and the Stage-2 pin set byte-identical. The condition attached to `D-7` is
proven rather than asserted: because `G-3` is ungranted, **no registry file was touched in this record**, so the pin
set is preserved trivially and exactly - `70 / 70` (65 sector + 5 integration) with `8 / 8`
`PENDING_VERIFICATION` and `liveQualificationAllowed: false`. When `G-3` is granted, the proof obligation is to show
that the separate module adds `v3.0.0` ids without rewriting any `v2.0.0` pin entry, and to stop and present the
evidence if it cannot.

### 12.4 Executed work (grants `G-1`, `G-2b`, `G-2a` only)

| Package | Change | Evidence |
| :--- | :--- | :--- |
| `G-1` | `V6` added to `DatasetSchema` / `SUPPORTED_DATASET_SCHEMAS`; `V5` keeps `CURRENT_DATASET_SCHEMA`; four closed line items (`IN_ORDER_INTAKE`, `CONTRACT_ASSETS_UNBILLED`, `OCF_BEFORE_WORKING_CAPITAL`, `LEASE_PRINCIPAL_PAID`) with step, duration, unit and nil-binding class; `requiresBoundNil(V6) === true`; `ITEMS_INTRODUCED_BY_V6` and `smuggleProbeV6`; `itemsPermittedBy` cascade; eight `V6`-gated metrics with `null` ranges | `tests/investment/dataset-schema-v6.test.ts` |
| `G-1` | Ingestion escalation is version-aware: a `V6` item or metric on `V1`..`V5` raises `LINE_ITEM_REQUIRES_DATASET_SCHEMA_V6` / `METRIC_REQUIRES_DATASET_SCHEMA_V6` and is not retained | same test file, ingestion block |
| `G-1` | Derivation-level anti-smuggling: the market-cap, FFO, order-growth and project-risk derivations call `smuggleProbeV6` and refuse `FIELD_SOURCE_UNSUPPORTED` when a `V6` item appears in a pre-`V6` dataset | same test file, smuggled-`V5` case |
| `G-2b` | `materials archetype` promoted from `CONDITIONAL`/`UNMAPPED` to `REQUIRED`/`MAPPED` on `ISSUER_ARCHETYPE` over `integrated` \| `producer` \| `processor` \| `hybrid`; the silent `?? 'integrated'` default in `MaterialsScoreEngineV2` is withdrawn and absence now fails closed | mapping totals move from `115`/`80` to `116`/`84` |
| `G-2a` | `FFO_TO_GROSS_DEBT_PCT`, `IN_ORDER_GROWTH_YOY_PCT` and `PROJECT_RISK_EXPOSURE_PCT` implemented as closed derivations and wired to the utilities `ffoDebt`, industrials `orderGrowth` and industrials `projectRiskExposure` rows; `PROJECT_RISK_EXPOSURE_PCT` is `SUBSECTOR`-limited to `eandc`/`epc` per `PA-PH-A-16` | `DERIVATIONS` 14 -> 20; resolved values asserted in the new test file |
| `G-2a` | Disclosure honesty kept for the unapproved rows: `fcfYield` stays `UNMAPPED`/`CONFLICT` (its band set is not approved), `peRatio` stays `CONFLICT`, `omEfficiency` and `IM`-expense rows stay `UNMAPPED` because no band or curve is authorised | `D-9` boundary |

### 12.5 Invariants re-verified after the execution

| Invariant | Result |
| :--- | :--- |
| `CURRENT_DATASET_SCHEMA` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` (unchanged) |
| `V1`..`V5` permitted sets | `52 / 53 / 53 / 54 / 57` closed items and `33 / 33 / 33 / 40 / 51` metrics (unchanged) |
| `requiresBoundNil` | `false / false / true / true / true / true` for `V1`..`V6` |
| Stage-2 pins | **`70 / 70` by value**, verified after the `§ 12.7` correction: `65/65` sector blobs, `2/2` integration pins, adapter blob and both release-note blobs match their original preparation-baseline values |
| `CERTIFIED_ENGINES_V2` | `8 / 8` `PENDING_VERIFICATION`, `liveQualificationAllowed: false` |
| Scoring bands | no band added, no `null` range filled, no score changed |
| Suites | `npm test` `684 / 684`; `npm run test:iid` `1790 / 1790`; `np12-n4` `51 / 51`; `tests/validation` `34 / 34`; `tsc --noEmit` clean; `lint:rosters` `PASS` |

~~One protected-surface anchor moved and only one: `A13` pins the blob of `MaterialsScoreEngineV2.ts`, which `G-2b`
must edit. The manifest was advanced from `4c3a649cbb8657dd4042ddffe5d2e9bc646ffdbd` to
`036ba951bc5280f2c002d7e60a738a3b19071670` with the reason stated in place.~~ **Superseded by `§ 12.7`.** That
paragraph was wrong on both counts: `G-2b` did **not** authorise an engine edit (`§ 7.1` excludes "any materials
engine/calibration edit"), and the advance was not a permitted re-baseline. The edit has been reverted, so **no
protected-surface anchor is moved** and **no Stage-2 pin value differs from its preparation baseline**. No other pin,
registry entry, golden fixture or sealed governance document was modified at any point.

### 12.6 Baseline advancement (recorded, not rewritten)

| Anchor | Value |
| :--- | :--- |
| Packet at § 11 preparation | `13a37f02029798f3385f988e18a429a026c04c0f70ac23f48e68b27f0393c38f` (`517` lines, `60,634` bytes) - historical |
| Packet including this § 12 | see the re-anchor line published with the PR head |
| Phase A packet | `f791dd2d...` (unchanged) |
| Master Tracker at preparation | `1ec411c03d3095f011e2319222fa78c95c0668dd611ce44ed7dc1c62ef496654` (`27,226` lines, `4,867,272` bytes) - historical |
| Master Tracker after `§16.438` | recorded in `§16.438` |

Historical preparation hashes above are the bytes as they stood when each section was prepared. They are retained
so that the seal chain stays auditable; the current bytes are published in the tracker entry and in the PR report.

---

## § 12.7 Post-Audit Correction (Read-Only Audit of `24b41547`) — 2026-12-04

An independent read-only audit of `24b41547` found that `§ 12.4`/`§ 12.5` had recorded an unauthorised change as if
it were in scope. This section records the finding, the revert and the re-verified result. `§§ 0–12.6` above are left
in place, with the superseded paragraphs struck through and annotated rather than deleted.

### 12.7.1 What the audit found

| # | Finding | Invariant breached |
| :--- | :--- | :--- |
| 1 | `MaterialsScoreEngineV2.ts` was edited (7 lines: the `?? 'integrated'` fallback replaced by a throwing absence branch), taking its blob from `4c3a649cbb8657dd4042ddffe5d2e9bc646ffdbd` to `036ba951bc5280f2c002d7e60a738a3b19071670` | `C-2` (v2.0.0 artifacts byte-identical), `C-9` (no `v2.0.0` file edited) |
| 2 | The `A13_B4_V2_ADDITIONS_PINS` entry for that file was advanced to the new blob, i.e. one of the original **65 sector Stage-2 SHA-1 pins** was re-baselined | `§ 6` WP-C ("the original `65` sector pins still verify"); `D-7`'s pin-preservation condition |
| 3 | `§ 12.5` reported "`70 / 70` preserved (no registry file touched)", which was true only as an entry count and false as value preservation | record accuracy |
| 4 | The engine edit delivered no governed behavioural change: with the materials `archetype` row `MAPPED`, the resolver refuses `FIELD_SOURCE_UNSUPPORTED` before the engine is reached, so the scorer fallback was already unreachable on the qualification path | n/a - shows the edit was gratuitous |

Authority analysis: `§ 7.1` defines `G-2b` scope as `fundamentals/types.ts` (type only) plus the materials `archetype`
row in `qualification/mapping.ts`, and lists "any materials engine/calibration edit" under what it explicitly does
**not** authorise. `C-2` admits no exception for a sector pin; `C-3`'s "separate, explicitly authorised act" covers the
`5` integration pins only; `D-7` resolved `SD-2` as an additive separate `V3` registry module. **No grant authorised
the edit or the pin advance**, so both were reverted rather than ratified.

### 12.7.2 The correction applied

- `iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV2.ts` restored to its frozen bytes.
- The `A13_B4_V2_ADDITIONS_PINS` entry restored to `4c3a649cbb8657dd4042ddffe5d2e9bc646ffdbd`; the manifest region is
  again byte-identical to the baseline.
- The materials `archetype` row keeps `REQUIRED`/`MAPPED` (as `PA-PH-A-20` requires) but its calibration text now
  states the truth: the frozen v2.0.0 scorer retains its fallback, the resolver has no `sector.materials` branch, the
  row therefore refuses with `FIELD_SOURCE_UNSUPPORTED`, and making it operational needs a separately authorised
  resolver branch.

### 12.7.3 Verified result

| Check | Result |
| :--- | :--- |
| Restored blob (`git hash-object`) | `4c3a649cbb8657dd4042ddffe5d2e9bc646ffdbd` — equal to baseline and to the pin |
| `v1.0.0` / `v2.0.0` sector-engine artifacts vs baseline | no diff at all (`git diff 4be80074 -- iips-platform/src/sector-engines/` empty) |
| Sector Stage-2 pins (`A13_B4_V2_ADDITIONS_PINS`) | `65/65` file blobs match; `0` value differences vs baseline |
| Integration pins (`A13_B4_INTEGRATION_UPDATES`) | `2/2` match; `0` value differences vs baseline |
| Adapter pin `A13_ADAPTER_APPROVED_BLOB` | `2bb7864f930699b16789bbd0ac971a5a342fad67` — matches |
| Release-notes reference / approved blobs | `5446ff70ca44f323c41208afae0c2fbcf12e20df` (holds at `A13_BASELINE`) and `23594e0545b9eea3b2daa51a0920382dcf42fda8` (current) — both match |
| **Stage-2 pin values** | **`70 / 70` original** (65 sector + 2 integration + adapter + 2 release-note blobs), count and values |
| Materials archetype on the governed path | field `archetype` = `UNSUPPORTED` / `FIELD_SOURCE_UNSUPPORTED` for both a declared and an absent archetype; engine `state: NOT_QUALIFIED`, `ENGINE_REQUIRED_INPUT_UNRESOLVED`, `3/10` required inputs resolved — **fail-closed, never defaulted** |
| `np12-n4` | `51 / 51` |
| `npm test` / `npm run test:iid` / `tests/validation` / `tsc` / `lint:rosters` | `684/684` / `1790/1790` / `34/34` / clean / `PASS` |

### 12.7.4 Open item carried forward

The materials `archetype` row is `MAPPED` on `ISSUER_ARCHETYPE` but **cannot resolve** through the current resolver,
which implements only `sector.industrials` and `sector.technology`. The row is therefore declared and refuses; it
becomes operational only with a `sector.materials` branch in `resolveArchetype`, which is **outside `G-2b` as granted**
and requires a separate authority decision. Adding it was explicitly not done. Withdrawing the frozen scorer's
fallback would additionally require an explicit `C-2`/`C-9` waiver plus a pin re-baseline decision; neither exists, and
neither is requested here.

`G-3.<sector>` (including the named Telecom tranche), all scoring bands, certification, live qualification and release
activity remain **NOT AUTHORIZED** and untouched.

---

## § 12.8 Band-Free Mapping Completion (`G-2a`, `PA-PH-A-03` / `PA-PH-A-10`) — 2026-12-04

The read-only audit in `§ 12.7` identified three mapping rows that were implementable under `G-2a` with **no band
change** and had not been wired. They are now wired. Nothing else in the package moved.

### 12.8.1 Rows completed

| Row | Before | After | Authority |
| :--- | :--- | :--- | :--- |
| `sector.industrials::fcfYield` | `UNMAPPED` ("no canonical FCF-yield metric") | **`DERIVED`** on `FCF_YIELD_MCAP_PCT` = `100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (R-6 price × closing SHARES_OUTSTANDING)` | `PA-PH-A-03` |
| `sector.technology::fcfYield` | `UNMAPPED` (same reason) | **`DERIVED`** on the same `FCF_YIELD_MCAP_PCT` derivation | `PA-PH-A-03` |
| `sector.utilities::omEfficiency` | `UNMAPPED` ("denominator not declared") | **`MAPPED`** on the canonical `UM_OM_EFFICIENCY_PCT` (`PERCENT`, floor `OPERATOR_ENTERED`), non-fuel O&M = (Employee + R&M + A&G, excluding fuel and impairment) ÷ Revenue × 100 | `PA-PH-A-10` |

Frozen band families are **unchanged** (`<3 / 3–6 / 6–10 / ≥10`, `<2 / 2–4 / 4–7 / ≥7`, `<15 / 15–25 / 25–35 / >35`);
no calibration JSON, no `v3.0.0` file and no engine source was touched. A **signed negative** free cash flow is carried
through to the engine as negative (`100 × (60 − 100) ÷ 2,500 = −1.6`) rather than floored or refused, as `PA-PH-A-03`
requires. `energy`/`consumer::fcfYield` and `utilities`/`consumer::peRatio` remain `CONFLICT` because their frozen
bands belong to another metric family; fixing those is a `v3.0.0` calibration act (`G-3`, ungranted).

### 12.8.2 Effect on the published totals

`REQUIRED` inputs stay `116`; `REQUIRED` inputs with a mapped-or-derived source rise `84 → 87`; structurally blocked
`REQUIRED` inputs fall `32 → 29`; engines with no structural blocker rise `1 → 2` (**Banking** and **Industrials**).
The published W10 input matrix was regenerated from the registry, so the document and the mapping cannot drift.

### 12.8.3 Verification

| Check | Result |
| :--- | :--- |
| Focused wiring suite (`tests/investment/phase-a-band-free-mappings.test.ts`) | `9 / 9` — contract, exact formula, negative-FCF preservation, metric consumption, absence refusal, anti-smuggling guard, band-text and no-`v3.0.0` assertions |
| `npm test` | `684 / 684` |
| `npm run test:iid` | `1799 / 1799` |
| `np12-n4` (A13 surface + 70 pins) | `51 / 51` |
| `tests/validation` | `34 / 34` |
| `tsc --noEmit` / `lint:rosters` | clean / `PASS` |
| Stage-2 pins | `70 / 70` original values (no pinned path touched) |
| `MaterialsScoreEngineV2.ts` | `4c3a649cbb8657dd4042ddffe5d2e9bc646ffdbd` — untouched, pin unchanged |

Two test expectations were updated because the wiring changed the *mechanism* of an existing refusal, not its effect:
`w11` now expects `technology::fcfYield` to be `DERIVATION_BLOCKED` (`FIELD_DERIVATION_INPUT_MISSING`) on the real V1
Infosys dataset instead of `UNSUPPORTED`, and the published totals moved as recorded above. No assertion was weakened;
the sealed `w10IssuerEngineQualification.test.ts` was not touched and still passes.

### 12.8.4 Unchanged boundaries

`G-3.<sector>` (including the named Telecom tranche), every scoring band, certification, live qualification and release
activity remain **NOT AUTHORIZED** and untouched. The materials `archetype` row is still declared `MAPPED` but still
cannot resolve — the `sector.materials` resolver branch remains outside `G-2b` and unwritten (`§ 12.7.4`).

---

## § 12.9 Authority Decisions Recorded (`C-8`, `C-1`, `SD-9(b)`, `G-2c`) — 2026-12-04

The owner's four decisions on the residual-authority report are recorded here, and `G-2c` is **executed**. This
section is additive: nothing above it is rewritten, and no earlier hash is recomputed.

### 12.9.1 `C-8` acknowledgment — error-code vocabulary

**Acknowledged.** `C-8` governs the **closed `QualificationCode` union** in `qualification/types.ts`. **The closed
qualification vocabulary is unchanged:** the union, the per-code `QUALIFICATION_CODE_SEVERITY` table and every guard
test are byte-identical to `3d0131e2`; no code was added, renamed or re-levelled. The ingestion escalation codes
`*_REQUIRES_DATASET_SCHEMA_V2` / `_V4` / `_V5` / `_V6` are an **extensible string family**, not union members:
`IngestionIssue.code` is typed `string` (`fundamentals/types.ts`) and the `issue()` helper takes `code: string`, so the
`V6` suffix follows the pre-existing pattern (`LINE_ITEM_REQUIRES_DATASET_SCHEMA_V2/V4/V5`,
`METRIC_REQUIRES_DATASET_SCHEMA_V4/V5`, `ISSUER_ATTRIBUTE_REQUIRES_DATASET_SCHEMA_V5`) rather than extending a closed
set. `C-8` therefore stands satisfied in substance; the "no new error-code vocabulary" clause is read against the
closed union, not against open ingestion strings.

### 12.9.2 `C-1` disposition — `V1`..`V5` semantic identity

**Accepted.** `C-1` is satisfied by **semantic identity** of the `V1`..`V5` permitted item and metric sets, not by
byte-identity of the four pre-existing schema test files. Those files' cardinality literals moved with the registry's
cardinality (`57 → 61` items, `51 → 59` metrics) because `V6` became representable; no `itemsPermittedBy(V1..V5)` or
`metricsPermittedBy(V1..V5)` assertion was relaxed anywhere.

The disposition is proven going forward by a **new, independent** suite —
`tests/investment/dataset-schema-v1-v5-identity.test.ts` — which asserts:

- the historical permit counts `52 / 53 / 53 / 54 / 57` items and `33 / 33 / 33 / 40 / 51` metrics;
- closed-set membership and uniqueness of every permit;
- the **absence** of every `V6`-only identifier from all five `V1`..`V5` permits, and its presence at `V6`;
- the unchanged `V2` / `V4` / `V5` introduction cascades;
- `CURRENT_DATASET_SCHEMA === IIPS_INVESTMENT_FUNDAMENTALS_V5` with `V6` representable but not current;
- the approved `requiresBoundNil` outcomes `false / false / true / true / true / true`;
- that the registry surplus over the `V5` permits is **exactly** the `V6` set.

**Provenance is prospective.** The suite does **not** reconstruct historical digests, and it makes no claim that the
original test files were unmodified. No historical evidence was rewritten, and the four pre-existing schema suites stay
as executed. A future schema addition that moves one of these numbers now fails an untouched proof surface.

### 12.9.3 `SD-9(b)` confirmation — negative-earnings refusal

**Confirmed, unchanged.** Exactly-zero earnings in `PE_RATIO_X` refuse `DERIVATION_BLOCKED` +
`FIELD_ZERO_DENOMINATOR`; negative earnings refuse `DERIVATION_BLOCKED` + `FIELD_NEGATIVE_BASE`; both are `BLOCKING`
in the closed severity table, and the ratio is never inverted into a "cheap" multiple. Verification found **no
discrepancy**, so **no code changed**. `FIELD_NEGATIVE_BASE` keeps its established meaning — a negative *denominator*
makes the ratio undefined — which is why the `fcfYield` derivations, whose sign risk is in the *numerator*, still
resolve a signed negative yield rather than refusing.

### 12.9.4 `G-2c` grant scope (as authorised)

`G-2c` is a single-purpose implementation grant. It authorises exactly: a `sector.materials` branch in
`resolveArchetype`; the materials archetype mapping-row correction (including the two generated description strings
that described the row as a Technology 9-enum with a `revenueMixPct` cross-check); regeneration of the W10
issuer-to-engine mapping document; one focused new Materials archetype test file; and directly necessary execution
assertions. It does **not** authorise any engine or calibration edit, any pin change, any `revenueMixPct` inference for
materials, or any widening of the materials blocker set.

### 12.9.5 `G-2c` execution record

| File | Change |
| :--- | :--- |
| `iips-platform/src/investment/qualification/resolve.ts` | one `sector.materials` branch in `resolveArchetype`; imports `V5_DATASET_SCHEMA` / `V6_DATASET_SCHEMA` |
| `iips-platform/src/investment/qualification/mapping.ts` | materials archetype row: DEVIATION paragraph replaced by the implemented resolution contract; evidence-source and transformation strings corrected for the 4-value materials vocabulary **only** (industrials/technology output unchanged, verified) |
| `docs/integration/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md` | regenerated — diff confined to the materials `archetype` row |
| `iips-platform/tests/investment/phase-a-materials-archetype.test.ts` | **new**, 10 tests |
| `iips-platform/tests/investment/dataset-schema-v1-v5-identity.test.ts` | **new**, 8 tests (`C-1` evidence) |

Resolver semantics as implemented:

| Condition | Outcome | Code |
| :--- | :--- | :--- |
| Schema `V5` or opt-in `V6`, archetype in `{integrated, producer, processor, hybrid}` | `RESOLVED`, `unit: ENUM`, evidence `roster.archetype` | — |
| Case/separator variant (`Producer`, `PROCESSOR`, padded) | normalised via `normaliseClassification`, then `RESOLVED` | — |
| Schema `V1`..`V4` (attribute not representable) | `UNSUPPORTED` | `FIELD_SOURCE_UNSUPPORTED` |
| Attribute absent (including with `revenueMixPct` present) | `SELECTOR_UNRESOLVED` | `FIELD_SELECTOR_UNRESOLVED` |
| Attribute present but unlisted (`refiner`, `diversified`, `upstream`, empty) | `SELECTOR_UNRESOLVED` | `FIELD_SELECTOR_UNRESOLVED` |

`revenueMixPct` is never consulted for materials, and no cross-field violation rule was invented for it. The frozen
scorer's `?? integrated` fallback is untouched and remains unreachable on the governed path, because the row must
resolve before execution.

**No qualification total moved:** the row was already `REQUIRED` / `MAPPED`, so the published matrix keeps
`192` fields / `116` required / `87` mapped-or-derived / `29` blocked. The four remaining materials blockers are
unchanged — `MM-002: CONFLICT`, `MM-004: UNMAPPED`, `MM-007: CONFLICT`, `MM-008: UNMAPPED` — and the Materials engine
therefore stays `NOT_QUALIFIED`. **Archetype resolution is not Materials engine qualification.**

### 12.9.6 Verification after execution

| Check | Result |
| :--- | :--- |
| Focused Materials archetype suite | `10 / 10` — four values, normalisation, invalid, absent, `V4` refusal, `V5`+`V6` acceptance, no mix substitution, engine still `NOT_QUALIFIED`, row-text guard |
| `C-1` identity suite | `8 / 8` |
| `npm test` | `684 / 684` |
| `npm run test:iid` | `1817 / 1817` |
| `np12-n4` (A13 surface + 70 pins) | `51 / 51` |
| `tests/validation` | `34 / 34` |
| `tsc --noEmit` / `lint:rosters` | clean / `PASS` |
| Stage-2 pins | `70 / 70` approved values; no pinned path touched |
| Engine surface | `src/sector-engines` diff vs `3d0131e2`: **0 lines**; `MaterialsScoreEngineV2.ts` = `4c3a649cbb8657dd4042ddffe5d2e9bc646ffdbd` |
| Document regeneration | idempotent; diff confined to the materials `archetype` row |

### 12.9.7 Boundaries after `G-2c`

`G-2c` is fully consumed. No `G-3.<sector>` (including the named Telecom tranche), no scoring band, no certification,
live qualification or release work was performed or is authorised. `C-1` and `C-8` are closed as recorded above;
`SD-9(b)` is closed by confirmation. The materials blocker rows remain outside this grant, and PR #699 stays **OPEN**
and **unmerged**.
