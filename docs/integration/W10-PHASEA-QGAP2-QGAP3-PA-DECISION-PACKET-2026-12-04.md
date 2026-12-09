# W10 / W11 Phase A Principal Authority (PA) Decision Packet — Closing `Q-GAP-2` & `Q-GAP-3` (`2026-12-04`)

- **Packet ID:** `IRR-W10-PHASEA-QGAP2-QGAP3-PA-PACKET-2026-12-04`
- **Date (UTC):** `2026-12-04`
- **Status:** **`DECISION PREPARATION ONLY — AWAITING PA RULINGS`** *(0 changes to `src/**`, `tests/**`, schemas, calibrations, `EngineRegistry.ts`, Stage-2 SHA-1 pins, or Option Q-1 governance records)*
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Prerequisite Recorded Anchors:**
  - `PA-B4-VER-01`: **`PASS`** (`2026-12-04` UTC — Part C `§J`, Parent Docket `§10`, Master Tracker `§16.520`)
  - `PA-B4-QUAL-01`: **`Option Q-1 — NOT PASSED (QUALIFICATION LOCK RETAINED / BOUNDARY CRITERIA ENFORCED)`** (`2026-12-04` UTC — Decision Packet `§6`, Part C `§K`, Parent Docket `§11`, Master Tracker `§16.521`)
  - `W10 62-Input PA Decision Record`: `docs/integration/W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md` (`CR-1`–`CR-7`)
  - `Part B Ratified Brief`: `docs/integration/W10-BATCH4-PARTB-NOT-APPLICABLE-DECISION-BRIEF-2026-12-04.md` (`§5`, incl. binding `§5.2` constraints)

---

## 0. Authority Boundary & Count Reconciliation

### 0.1 Already-Authorized Policy vs. Items Requiring Fresh PA Authority

| Authority Layer | Status Today (`2026-12-04` / `2026-12-05` UTC) | Governing Sources |
|---|---|---|
| **Already Authorized (Preserved Intact — No Re-Vote Needed)** | - Common Rules **`CR-1`–`CR-7`** (personal local rights, no redistribution, no unauthorized commercial feeds [`STR`/`NielsenIQ`/`CRU`/`WoodMac`/`Opensignal`], missing stays `MISSING`, explicit `NOT_APPLICABLE`, versioned calibration changes, approval `!=` qualification).<br>- **`80 / 115`** `REQUIRED` inputs across Batches 1–3 (`IIPS_INVESTMENT_FUNDAMENTALS_V1`–`V5`).<br>- **Batch 4 (`v2.0.0`)**: `PA-B4-A13-01` (Option A), `Part A` (`051 TL-005`, `055 AU-002`, `059 MM-002` `59-Scale-A + 59-Div-1 + 59-Pillar-1`), `Part B` (`PA-B4-NA-GUARD`, `PA-B4-NA-01..08`, `PA-B4-NA-10`, `PA-B4-NA-09` unused), `Part C` Rev 3, `PA-B4-VER-01: PASS`, `PA-B4-QUAL-01: Option Q-1 NOT PASSED`.<br>- **`Part B §5.2` Standing Boundaries**: No silent expansion of Utilities/Industrials closed enums; Utilities/Industrials selector conflicts held unresolved; no bypass of `ALWAYS` fields (`CM-001`, `reserveReplacement`, `IM-005`); `CR-7` strictly enforced (`8/8` `CERTIFIED_ENGINES_V2` at `PENDING_VERIFICATION` / `liveQualificationAllowed: false`). | `W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md`; `W10-BATCH4-PARTB-NOT-APPLICABLE-DECISION-BRIEF-2026-12-04.md` (`§5`); `W10-BATCH4-PA-QUAL-01-DECISION-PACKET-2026-12-04.md` (`§6`); `EngineRegistry.ts` (`39829c27...`) |
| **Requires Fresh PA Authority in Phase A (Unresolved Today)** | - **Versioning Charter (`PA-PH-A-00`)**: Whether Phase A targets a new versioned track (**`v3.0.0` engines/calibrations + additive `IIPS_INVESTMENT_FUNDAMENTALS_V6`**) while preserving `v1.0.0` AND frozen Stage-2 `v2.0.0` intact, OR amends `v2.0.0`.<br>- **`Q-GAP-2` (`14` Batch 5 `HOLD` + `4` Batch 6 across the `8` Batch 4 engines, plus optional cross-sector unification with `11` non-B4 `HOLD` items)**: Methodology rulings, calibration band additions/recalibrations, removals vs replacements, and explicit overrides of `Part B §5.2(3)` where `ALWAYS` fields (`CM-001`) require non-AMC `NOT_APPLICABLE`.<br>- **`Q-GAP-3` (`Part B §5.2(2)`)**: Separate Utilities and Industrials subsegment/archetype selector decisions.<br>- **Secondary `v2.0.0` Audit Findings**: `sector.materials::archetype` (`CONDITIONAL`/`UNMAPPED` in `v1.0.0` `mapping.ts` vs **mandatory** in `MaterialsScoreEngineV2.ts`), `Energy::integrated` & `reserveReplacement` (`always`), and `Insurance::multi-line` & `IM-005` (`always`). | This Phase A Decision Packet (`§§1–6`) |

### 0.2 Reconciliation of `"15 Batch 5 HOLD"` vs. Exact `mapping.ts` Inventory (`14` Batch 5 `HOLD` + `4` Batch 6 = `18` Non-Batch-4 Blockers)

Audit of `iips-platform/src/investment/qualification/mapping.ts` (`TRACKED_ENGINE_PROFILES`), `W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md §1.1`, and `W10-BATCH4-PA-QUAL-01-DECISION-PACKET-2026-12-04.md §2.2` establishes the exact integer accounting across the `8` Batch 4 engines (`68` `REQUIRED` fields total = `47` ready + `21` blocked in `v1.0.0` `mapping.ts`):

- **`3` Batch 4 `v2.0.0` Fixes (Already PA-Approved, Awaiting `Q-GAP-1` `W10`/`W11` Wiring):** `051` (`sector.telecom::TL-005`), `055` (`sector.auto::AU-002`), `059` (`sector.materials::MM-002`).
- **`14` Batch 5 `HOLD` Inputs Across `7` Batch 4 Engines (`Q-GAP-2`):**
  1. `sector.insurance` (`1`): `003` (`IM-007`)
  2. `sector.capital-markets` (`1`): `004` (`CM-001`)
  3. `sector.energy` (`3`): `020` (`roce`), `022` (`fcfYield`), `023` (`evEbitda`)
  4. `sector.utilities` (`3`): `025` (`ffoDebt`), `026` (`omEfficiency`), `028` (`peRatio`)
  5. `sector.industrials` (`2`): `040` (`fcfYield`), `041` (`orderGrowth`)
  6. `sector.telecom` (`2`): `050` (`TL-002`), `052` (`TL-006`)
  7. `sector.auto` (`0`): *none*
  8. `sector.materials` (`2`): `060` (`MM-004`), `062` (`MM-008`)
  - **Arithmetic Check:** `1 + 1 + 3 + 3 + 2 + 2 + 0 + 2 = 14`. *(Prior summary prose in `W10-BATCH4-PA-QUAL-01-DECISION-PACKET-2026-12-04.md §2.2` wrote `"15"` alongside the exact 14-item parenthesized enumeration — a 1-count narrative summation slip; `W10-62-INPUT-PA-DECISION-RECORD §1.1` confirms `14` in the `8` Batch 4 engines plus `11` in the `4` non-Batch-4 blocked engines = `25` total Batch 5 `HOLD`.)*
- **`4` Batch 6 Inputs Across `4` Batch 4 Engines (`Q-GAP-2`):**
  - `042` (`sector.industrials::projectRiskExposure`, `REJECT CURRENT METRIC`)
  - `053` (`sector.telecom::TL-007`, `REJECT AS UNIVERSAL REQUIREMENT`)
  - `057` (`sector.auto::AU-007`, `REJECT CURRENT METRIC`)
  - `061` (`sector.materials::MM-007`, `REJECT CURRENT METRIC`)
  - **Arithmetic Check:** `3 + 14 + 4 = 21` blocked in `mapping.ts` across the `8` Batch 4 engines (`100%` reconciled). Remaining `11` non-B4 `HOLD` + `3` non-B4 Batch 6 (`016, 030, 049`) = `14` blocked in `healthcare`, `hospitality`, `consumer`, `technology` (`21 + 14 = 35` total blocked in `mapping.ts`).

---

## 1. Complete Input-by-Input Disposition Table (`14` Batch 5 `HOLD` + `4` Batch 6 Inputs Across the `8` Batch 4 Engines)

### 1.1 All `14` Verified Batch 5 `HOLD` Inputs Across the `8` Batch 4 Engines

| PA # (`Docket`) | Engine (`IES`) :: Field | `v1.0.0` `mapping.ts` Status (`Gap`) | Current `v2.0.0` Engine Wiring, Bands & Composite Weight | Verbatim Prior PA Decision (`2026-12-05`) | Source Authority & Rights Class (`Dossiers` / `CR-1..3`) | Exact Technical / Policy Blocker Requiring Phase A Ruling |
|---:|---|---|---|---|---|---|
| **`003`** (`W11-P1-003`) | `sector.insurance` (`IES-007`) :: `IM-007` (*Expense ratio*) | `UNMAPPED` (`S+M`) | `InsuranceScoreEngineV2.ts:L122`: `100 - Math.min(100, im007 * 2)` (`0.40` of `underwriting` = **`12.0%`** composite; **`15.0%`** when `nonLife` omits `growth`); omitted from `insurance-calibration-2.0.0.json`. | **`HOLD`:** *"Resolve operating expenses versus total expenses of management and validate the formula."* | **Tier 1:** IRDAI `L-22`/`NL-30` statutory forms (`PUBLIC_REGULATORY_REPRODUCIBLE` / `W05` local-only). | (1) OpEx ex-commission (`~9–11%` Life) vs Total EoM `(OpEx+Comm)÷GWP` (`28–35%` Non-Life); (2) undeclared hardcoded `100 - min(100, 2*v)` curve outside calibration JSON; (3) no `IM_EXPENSE_RATIO_PCT` in `operatingMetrics.ts`. |
| **`004`** (`W11-P1-004`) | `sector.capital-markets` (`IES-008`) :: `CM-001` (*Assets under management*) | `CONFLICT` (`M`) | `CapitalMarketsScoreEngineV2.ts:L98`: `cm001 >= 5000 ? 90 : bandShare(cm001)` (`<5/5-10/10-15/>=15`) = `0.50` of `franchise` (**`10.0%`** composite); omitted from `capital-markets-calibration-2.0.0.json`. | **`HOLD`:** *"AUM scoring bands are defective. Require corrected, versioned calibration."* | **Tier 2:** AMC SEBI `CIR/IMD/DF/05/2014` & LODR filings (`W05` local-only). **`amfiindia.com` BLOCKED** (ToU bans electronic storage/derivatives). | (1) Defective `%`-band threshold (`₹15 Cr` = `₹4,999 Cr` = `₹8L Cr` -> `90`); (2) QAAuM vs closing FY-end AUM; (3) **non-AMC structural absence**: exchanges/depositories/brokers lack AUM (`Part B §5.2(3)` bars bypassing `ALWAYS` without fresh PA rule). |
| **`020`** (`W11-P1-020`) | `sector.energy` (`IES-011`) :: `roce` (*Return on capital employed*) | `CONFLICT` (`S+M`) | `EnergyScoreEngineV2.ts:L110,115`: routes `roce` into `EM-006-production-growth` (`<0/0-5/5-10/>10%`) = `0.30` of `profitability` (**`4.5%–7.5%`** composite). | **`HOLD`:** *"ROCE scoring is incorrectly wired. Require a corrected engine version."* | **Tier 1:** Internal `LINE_ITEMS` + `W07` gross debt (`AUTHORIZED_INTERNAL_DERIVATION`). | (1) Cross-wired to production-growth bands; (2) requires dedicated `EM-ROCE` calibration; (3) closing-balance capital employed policy (`ROCE_CLOSING_PCT` exists in `mapping.ts` from Batch 1B with `CLOSING_BALANCE_DENOMINATOR` gate). |
| **`022`** (`W11-P1-022`) | `sector.energy` (`IES-011`) :: `fcfYield` (*Free-cash-flow yield*) | `CONFLICT` (`S+M`) | `EnergyScoreEngineV2.ts:L111,116`: routes `fcfYield` into `EM-006-production-growth` (`<0/0-5/5-10/>10%`) = `0.50` of `capitalEfficiency` (**`5.0%–10.0%`** composite). | **`HOLD`:** *"Resolve common FCF formula, market-cap denominator, share-count source and negative-FCF treatment."* | **Tier 1:** Internal `LINE_ITEMS` + `PriceRecord[]` (`AUTHORIZED_INTERNAL_DERIVATION`). | (1) Cross-wired to production-growth bands; (2) no closed `FCF_YIELD_MCAP_PCT` derivation (`resolve.ts` lacks FCF/MCap; must use `SHARES_OUTSTANDING`, never `DILUTED_SHARES`; preserve signed negative FCF). |
| **`023`** (`W11-P1-023`) | `sector.energy` (`IES-011`) :: `evEbitda` (*EV / EBITDA*) | `CONFLICT` (`S+M`) | `EnergyScoreEngineV2.ts:L112,117`: routes `evEbitda` into `EM-003-leverage` (`<1.5/1.5-2.5/2.5-3.5/>3.5x`) = **`100%` of `valuation`** (**`10.0%–15.0%`** composite). | **`HOLD`:** *"Correct valuation bands and enforce strict W07 capital-structure checks."* | **Tier 1:** Internal `LINE_ITEMS` + `PriceRecord[]` + `W07` (`AUTHORIZED_INTERNAL_DERIVATION`). | (1) Cross-wired to leverage bands; (2) needs dedicated `EM-EV-EBITDA` bands in versioned Energy calibration; (3) `mapping.ts` must bind `EV_TO_TRAILING_EBITDA_X` (`resolve.ts` V5 already implements W07 EV!). |
| **`025`** (`W11-P1-025`) | `sector.utilities` (`IES-012`) :: `ffoDebt` (*FFO / debt*) | `UNMAPPED` (`S`) | `UtilitiesScoreEngineV2.ts:L116,122,126,127`: valid `UM-008-ffo-debt` (`<10/10-15/15-20/>20%`), driving `0.30` `quality` + `0.40` `profitability` + `1.00` `capEff` (**`23.5%–31.0%`** composite; **`32.5%`** when `ipp-merchant` omits `growth`!). | **`HOLD`:** *"Define FFO/debt accounting and schema support. Zero debt must be handled by refusal, not an artificial high score."* | **Tier 1:** Ind AS 7 Cash Flow + `W07` gross debt (`AUTHORIZED_INTERNAL_DERIVATION`). | (1) `LINE_ITEMS` has `OPERATING_CASH_FLOW`, `INTEREST_PAID`, `INCOME_TAX_PAID` — lacks `OCF_BEFORE_WORKING_CAPITAL` (vs `PAT+D&A`); (2) must refuse `GROSS_DEBT <= 0` (`FIELD_ZERO_DENOMINATOR`), never award `90` score. |
| **`026`** (`W11-P1-026`) | `sector.utilities` (`IES-012`) :: `omEfficiency` (*O&M efficiency*) | `UNMAPPED` (`S+M`) | `UtilitiesScoreEngineV2.ts:L117,122`: valid `UM-009-om-efficiency` descending (`<15/15-25/25-35/>35%`), `0.40` of `quality` (**`8.0%–12.0%`** composite; **`~17%`** when `saidi` is `NA`). | **`HOLD`:** *"Define eligible O&M expenses and the revenue denominator."* | **Tier 1/3:** CERC/SERC tariff orders & Ind AS Schedule III notes (`W05` local-only / internal derivation if `ELIGIBLE_OM_EXPENSES` added). | Schedule III `OTHER_EXPENSES` mixes R&M/A&G with provisions/FX loss, while `COST_OF_MATERIALS_CONSUMED` holds fuel/power purchase; must ratify eligible non-fuel O&M (employee + R&M + A&G ex-fuel/impairment) ÷ `REVENUE_FROM_OPERATIONS`. |
| **`028`** (`W11-P1-028`) | `sector.utilities` (`IES-012`) :: `peRatio` (*Price / earnings*) | `CONFLICT` (`S+M`) | `UtilitiesScoreEngineV2.ts:L119,128`: routes `peRatio` into `UM-003-leverage` (`<3/3-4.5/4.5-6/>6x`) = **`100%` of `valuation`** (**`5.0%–10.0%`** composite; **`6.7%–13.3%`** on `ipp-merchant`). | **`HOLD`:** *"Current P/E engine wiring is defective. Require corrected scoring."* | **Tier 1:** `PriceRecord[]` + `LINE_ITEMS` (`AUTHORIZED_INTERNAL_DERIVATION`). | (1) Cross-wired to leverage bands; (2) needs dedicated `UM-PE-RATIO` bands; (3) needs closed `PE_RATIO_X` derivation refusing `earnings <= 0`. |
| **`040`** (`W11-P1-040`) | `sector.industrials` (`IES-014`) :: `fcfYield` (*Free-cash-flow yield*) | `UNMAPPED` (`S`) | `IndustrialsScoreEngineV2.ts:L111,121`: valid `IM-009` (`<3/3-6/6-10/>=10%`), `0.50` of `capitalEfficiency` (**`5.0%`** composite). | **`HOLD`:** *"Apply common FCF policy. No unverified share-count proxy and no conversion of negative FCF into positive."* | **Tier 1:** Internal `LINE_ITEMS` + `PriceRecord[]` (`AUTHORIZED_INTERNAL_DERIVATION`). | Engine/calibration valid; blocked strictly on unified `FCF_YIELD_MCAP_PCT` (`SHARES_OUTSTANDING` required, `CAPITAL_EXPENDITURE >= 0` subtracted, signed negative FCF preserved). |
| **`041`** (`W11-P1-041`) | `sector.industrials` (`IES-014`) :: `orderGrowth` (*Order growth*) | `UNMAPPED` (`S`) | `IndustrialsScoreEngineV2.ts:L112,118`: valid `IM-010` (`<0/0-5/5-10/>=10%`), `0.35` of `growth` (**`5.25%–8.75%`** composite; **`14.58%`** when `backlog` is `NA` on `transportation`!). | **`HOLD`:** *"Define order intake, cancellations, multi-year orders and JV treatment."* | **Tier 2:** Company Annual Reports / Reg 30 order-intake filings (`W05` local-only). | (1) No `IN_ORDER_INTAKE` metric (`IN_ORDER_BOOK` only); (2) lacks accounting rules for cancellations, multi-year framework orders, and JVs; (3) **critical overlap**: `transportation` has `backlog` `NA` yet still evaluates `orderGrowth`! |
| **`050`** (`W11-P1-050`) | `sector.telecom` (`IES-016`) :: `TL-002` (*Subscribers*) | `CONFLICT` (`M`) | `TelecomScoreEngineV2.ts:L74,84,88`: `TL-002` (`<1,000/1,000-3,000/3,000-6,000/>=6,000`), `0.55` `growth` + **`0.50` `valuation`** (**`13.25%–16.0%`** composite). | **`HOLD`:** *"Subscriber scale/scoring placement is defective. Require corrected calibration."* | **Tier 2:** Issuer Reg 30 KPIs / Annual Reports (`W05` local-only). **`trai.gov.in` requires written permission** if automated. | (1) Undefined scale (`1,000/3,000/6,000` vs `operatingMetrics.ts` `COUNT`, e.g. `355,000,000`); (2) VLR vs total HLR & consolidated vs India-only; (3) subscriber count inside `valuation` pillar; (4) inapplicable to tower/equipment telecoms. |
| **`052`** (`W11-P1-052`) | `sector.telecom` (`IES-016`) :: `TL-006` (*Free-cash-flow yield*) | `UNMAPPED` (`S`) | `TelecomScoreEngineV2.ts:L78,86,87`: `TL-006` (`<2/2-4/4-15/>=15%`), `0.50` `profitability` + `1.00` `capEff` (**`20.0%–25.0%`** composite). | **`HOLD`:** *"Apply common FCF policy, explicitly addressing spectrum payments and lease principal."* | **Tier 1:** Internal `LINE_ITEMS` + `PriceRecord[]` (`AUTHORIZED_INTERNAL_DERIVATION`). | Common FCF policy + Ind AS 116 tower-lease principal repayments (classified under Financing CF, not OCF) + deferred spectrum-auction payment capex scope; `>=15%` top band unrealistic for Indian telecom. |
| **`060`** (`W11-P1-060`) | `sector.materials` (`IES-020`) :: `MM-004` (*ROCE*) | `UNMAPPED` (`S+M`) | `MaterialsScoreEngineV2.ts:L129,138`: `MM-004` (`<25/25-35/35-45/>=45%`), `0.50` of `profitability` (**`10.0%–12.5%`** composite). | **`HOLD`:** *"ROCE thresholds are unsuitable for Indian materials businesses. Require recalibration."* | **Tier 1:** Internal `LINE_ITEMS` + `W07` gross debt (`AUTHORIZED_INTERNAL_DERIVATION`). | `<25 / 25-35 / 35-45 / >=45%` thresholds collapse normal `12%–24%` Indian steel/cement/aluminium ROCE to the `40` floor; requires recalibrated bands + `ROCE_CLOSING_PCT` policy binding. |
| **`062`** (`W11-P1-062`) | `sector.materials` (`IES-020`) :: `MM-008` (*Valuation*) | `UNMAPPED` (`S`) | `MaterialsScoreEngineV2.ts:L133,141`: `Option 59-Pillar-1` sets `valuation = 1.00 * MM-008` (`<10/10-25/25-30/>=30` descending = **`10.0%`** composite). | **`HOLD`:** *"Decide P/E versus EV/EBITDA and cyclical treatment before enabling the metric."* | **Tier 1:** Internal `LINE_ITEMS` + `PriceRecord[]` + `W07` (`AUTHORIZED_INTERNAL_DERIVATION`). | Multiple (`P/E` vs `EV/EBITDA`) undeclared; single numeric table (`10/25/30`) conflicts across low-multiple metals (`4–8x EV/EBITDA`) vs cement (`10–18x EV/EBITDA` / `25–45x P/E`); cyclical trough `PAT <= 0` handling undefined. |

### 1.2 All `4` Batch 6 Inputs Across the `8` Batch 4 Engines (`Q-GAP-2`)

| PA # (`Docket`) | Engine (`IES`) :: Field | `v1.0.0` `mapping.ts` Status (`Gap`) | Current `v2.0.0` Engine Wiring, Bands & Composite Weight | Verbatim PA Decision (`2026-12-05`) | Source / Rights Reality | Exact Defect / Redesign Required |
|---:|---|---|---|---|---|---|
| **`042`** (`W11-P1-042`) | `sector.industrials` (`IES-014`) :: `projectRiskExposure` (`IM-012`) | `UNMAPPED` (`S`) | `IndustrialsScoreEngineV2.ts:L114,120`: `IM-012` (`<15:90, 15-30:75, 30-50:60, >=50:40`), `0.30` of `risk` (`4.5%–11.7%` effective weight w/ `archetypeRisk`). | **`REJECT CURRENT METRIC`** (`2026-12-05`): *"Keep blocked. EPC-specific replacement or removal decision required."* | **Tier 5:** No uniform statutory disclosure of "% fixed-price contract exposure"; Ind AS 115 over-time revenue conflates safe O&M with risky EPC. | Non-EPC subsegments (`capital-goods`, `transportation`, `electrical-equipment`, `aero-defense`) have no fixed-price EPC risk; even `eandc` lacks standardized reporting unless replaced by Ind AS 115 contract assets / unbilled revenue or removed. |
| **`053`** (`W11-P1-053`) | `sector.telecom` (`IES-016`) :: `TL-007` (*Network quality*) | `UNMAPPED` (`S+M`) | `TelecomScoreEngineV2.ts:L79,83,128`: `TL-007` (`<15/15-25/25-35/>=35`), `0.40` of `quality` (**`8.0%–10.0%`** composite); `v2.0.0` explicitly rejects `notApplicableFields: ['TL-007']` with `422`. | **`REJECT AS UNIVERSAL REQUIREMENT`** (`2026-12-05`): *"Network quality is conditional or removable for tower, infrastructure and equipment businesses where inapplicable."* | **Tier 5 (`Opensignal`/`Ookla` barred by `CR-3`; `trai.gov.in` barred without permission):** Zero formula/index scale (`15/25/35`) in `ies-016-telecom/`. | Structurally non-existent for tower/infra (`Indus Towers`) and telecom equipment (`Tejas`) issuers; lacks defined scale/LSA aggregation formula even for mobile operators unless explicitly specified or removed. |
| **`057`** (`W11-P1-057`) | `sector.auto` (`IES-017`) :: `AU-007` (*Dealer network*) | `UNMAPPED` (`S`) | `AutoScoreEngineV2.ts:L103,108`: `AU-007` (`<8:40, 8-12:60, 12-20:71.6, >=20:90`), `0.40` of **`profitability`** (**`8.0%`** composite). | **`REJECT CURRENT METRIC`** (`2026-12-05`): *"Keep blocked. Replacement/removal decision required."* | **Tier 5 / Conceptually Invalid:** Count of retail dealers sits inside `profitability` pillar with undefined scale (hundreds vs raw count) and does not exist for component `supplier` issuers. | **Sole** remaining non-Batch-4 blocker on `sector.auto`! Contaminates `profitability` with distribution footprint count and blocks `supplier` subsegments unconditionally. |
| **`061`** (`W11-P1-061`) | `sector.materials` (`IES-020`) :: `MM-007` (*Cost position*) | `CONFLICT` (`M`) | `MaterialsScoreEngineV2.ts:L131,136,137`: `MM-007` (`<3:40, 3-5:60, 5-8:74.9, >=8:90` ascending!), `0.40` `quality` + `0.30` `risk` (**`14.0%–18.25%`** composite). | **`REJECT CURRENT METRIC`** (`2026-12-05`): *"Do not use unsupported commercial cost-curve data. Require an observable alternative or removal decision."* | **Tier 5 (`CRU` / `Wood Mackenzie` barred by `CR-3`) + Inverted Calibration:** `MM_COST_POSITION` (`1..4`, `1` = best) scores `40` floor on quartiles `1` & `2` (`<3`) and `90` unreachable at `>=8`! | Dual defect: prohibited commercial feed (`CR-3`, plus `VENDOR` < `OPERATOR_ENTERED` floor) AND inverted calibration bands vs `1..4` quartile index. |

### 1.3 Cross-Reference Summary of Remaining `11` Non-Batch-4 `HOLD` + `3` Non-Batch-4 Batch 6 Inputs (Scope Context Only)

To maintain full visibility across the `35` blocked inputs in `mapping.ts` (`21` Batch-4-sector + `14` non-Batch-4-sector), Phase A cross-sector derivations (`FCF_YIELD_MCAP_PCT`, `PE_RATIO_X`, `ROCE_CLOSING_PCT`) intentionally share reusable definitions with the non-Batch-4 `HOLD` items:
- **`11` Non-Batch-4 `HOLD` Inputs:**
  - `sector.healthcare` (`2`): `008` (`HC-007`, dual opposing direction defect), `009` (`HC-012`, recurring clinical/diagnostic share).
  - `sector.hospitality` (`2`): `014` (`ebitdaMargin` `× 2` bug), `017` (`roic` `× 2` bug into RevPAR growth).
  - `sector.consumer` (`5`): `029` (`priceContribution`), `031` (`marginResilience`), **`032` (`fcfYield` — shares `FCF_YIELD_MCAP_PCT`!)**, **`033` (`peRatio` — shares `PE_RATIO_X`!)**, `034` (`roic`).
  - `sector.technology` (`2`): `044` (`evRevenue` + W07/EquiCore), **`045` (`fcfYield` — shares `FCF_YIELD_MCAP_PCT`!)**.
- **`3` Non-Batch-4 Batch 6 Inputs:** `016` (`sector.hospitality::demandQualityMix`, `REJECT CURRENT METRIC`), `030` (`sector.consumer::brandLoyalty`, `REJECT CURRENT METRIC`), `049` (`sector.technology::usageGrowth`, `REJECT AS UNIVERSAL REQUIREMENT`).
- *(Plus secondary `v2.0.0` audit finding inside the `8` Batch 4 engines: **`sector.materials::archetype`** is `CONDITIONAL` / `UNMAPPED` in `v1.0.0` `mapping.ts` yet **mandatory** in `MaterialsScoreEngineV2.ts` / `EngineApiAdapter.ts`! Addressed cleanly in §4 & §6.)*

---

## 2. Recommended Per-Input Treatment (`Retain` / `Replace` / `Remove` / `Conditionally Scope` / `Explicit NA Rule`)

| PA # | Sector :: Field | Treatment Category | Exact Recommended Design for Phase A / Next Versioned Release (`v3.0.0`) |
|---:|---|---|---|
| **`003`** | `insurance::IM-007` | **Retain + Define Metric + Formalize Curve** | Retain `IM-007` as `IM_EXPENSE_RATIO_PCT` (`PERCENT`, `[0, 100]`, `OPERATOR_ENTERED`), defined strictly per IRDAI `L-22`/`NL-30` **Total Expenses of Management `(OpEx + Commission) ÷ Gross Written Premium × 100`** (matching golden fixtures `14.5%` / `28%` / `34%` and IRDAI 2024 30%/35% EoM ceilings); reject OpEx-ex-commission substitution. Formalize explicit `IM-007` calibration thresholds (or document `100 - min(100, 2*v)`) inside `insurance-calibration-3.0.0.json` *(and separately audit hardcoded `bandRoe(9)` at `L124`)*. |
| **`004`** | `capital-markets::CM-001` | **Replace Calibration + Explicit `NA` Rule** *(Overrides `Part B §5.2(3)`)* | Retain `CM_AUM` (`INR_CRORE`), defined as **FY-end Q4 Quarterly Average AUM (`QAAuM`)** from AMC SEBI `CIR/IMD/DF/05/2014` / Annual Report disclosures (**ban `amfiindia.com` scraping per ToU**). Replace broken `>= 5000 ? 90 : bandShare` with explicit `INR_CRORE` bands (e.g., `<25,000:40, 25,000-1,00,000:60, 1,00,000-3,00,000:75, >=3,00,000:90`). Grant explicit PA authority overriding `Part B §5.2(3)` so **`CM-001` resolves `NOT_APPLICABLE` for the exact same non-AMC subsegments as `CM-002`** (`brokerage ... wealth`), renormalizing `franchise = 1.00 * CM-006`. |
| **`020`** | `energy::roce` | **Retain + Replace Broken Bands + Scope Deviation** | Retain `roce`, fix `EnergyScoreEngine` cross-wiring by introducing dedicated `EM-ROCE` bands (`<8:40, 8-12:60, 12-18:75, >18:90`) in `energy-calibration-3.0.0.json`, and bind to `ROCE_CLOSING_PCT` (`EBIT ÷ (TOTAL_EQUITY + W07 GROSS_DEBT)` with `capitalEmployed <= 0` refusal and closing-balance disclosure). |
| **`022`** | `energy::fcfYield` | **Retain + Replace Broken Bands + Bind Common FCF** | Retain `fcfYield`, replace `EM-006` wiring with dedicated `EM-FCF-YIELD` bands (`<0:40, 0-3:60, 3-6:75, >6:90`), and bind to unified closed derivation **`FCF_YIELD_MCAP_PCT`**: `100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (R6_Price × SHARES_OUTSTANDING)` — **closing `SHARES_OUTSTANDING` only (no `DILUTED_SHARES`), `CAPITAL_EXPENDITURE >= 0` subtracted, signed negative FCF preserved into `<0` band, R-6 INR price + corporate-action boundary guard**. |
| **`023`** | `energy::evEbitda` | **Retain + Replace Broken Bands + Bind Existing `EV_TO_TRAILING_EBITDA_X`** | Retain `evEbitda`, replace `EM-003` wiring with dedicated `EM-EV-EBITDA` descending bands (`<5:90, 5-8:75, 8-12:55, >12:30`), and bind directly to already-implemented **`EV_TO_TRAILING_EBITDA_X`** (`resolve.ts`, W07 net-debt + NCI + preference − `L-036` associates/JV ÷ trailing `EBITDA > 0`). |
| **`025`** | `utilities::ffoDebt` | **Retain + Schema Extension (`OCF_BEFORE_WORKING_CAPITAL`) + Zero-Debt Refusal** | Retain `ffoDebt` and valid `UM-008-ffo-debt` bands (`<10/10-15/15-20/>20%`). Add `OCF_BEFORE_WORKING_CAPITAL` (`CF`, `DURATION`, `INR`, `SIGNED`) to `V6` `LINE_ITEMS` and derive **`FFO_TO_GROSS_DEBT_PCT`** = `100 × (OCF_BEFORE_WORKING_CAPITAL − INCOME_TAX_PAID − INTEREST_PAID) ÷ W07 GROSS_DEBT` (where `INCOME_TAX_PAID` and `INTEREST_PAID` already exist in `lineItems.ts`!). **Enforce `GROSS_DEBT <= 0` refusal (`FIELD_ZERO_DENOMINATOR`)**, never awarding score `90` on zero debt. *(Fallback Option B if PA declines `V6` line item: `PAT + D&A`.)* |
| **`026`** | `utilities::omEfficiency` | **Retain + Define Accounting Scope + `V6` Metric (`UM_OM_EFFICIENCY_PCT`)** | Retain `omEfficiency` and valid `UM-009-om-efficiency` descending bands (`<15/15-25/25-35/>35%`). Define eligible non-fuel O&M per `IES-012 UF-004` / CERC norms (**Employee Benefits + R&M + Admin/General O&M expenses, strictly excluding fuel/coal/power-purchase cost and one-off impairments/provisions**) ÷ `REVENUE_FROM_OPERATIONS × 100`. Add canonical `UM_OM_EFFICIENCY_PCT` (`PERCENT`, `[0, 100]`, `OPERATOR_ENTERED`) in `operatingMetrics.ts` (avoiding conflating `OTHER_EXPENSES` provisions with normative O&M; or optionally add `ELIGIBLE_OM_EXPENSES` in `V6` `lineItems.ts` if Schedule III tagged). |
| **`028`** | `utilities::peRatio` | **Retain + Replace Broken Bands + Bind Common `PE_RATIO_X`** | Retain `peRatio`, replace `UM-003-leverage` wiring with dedicated `UM-PE-RATIO` descending bands (`<12:90, 12-18:75, 18-25:55, >25:30`), and bind to new closed derivation **`PE_RATIO_X`**: `(R6_Price × SHARES_OUTSTANDING) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS` (matching consolidated equity holders; **`<= 0` earnings refused cleanly via `FIELD_ZERO_DENOMINATOR`/`FIELD_NEGATIVE_BASE`**). |
| **`040`** | `industrials::fcfYield` | **Retain + Bind Common `FCF_YIELD_MCAP_PCT`** | Retain `fcfYield` and valid `IM-009` bands (`<3/3-6/6-10/>=10%`); bind directly to unified **`FCF_YIELD_MCAP_PCT`** (`022`/`040` identical contract). |
| **`041`** | `industrials::orderGrowth` | **Retain + Accounting Spec + Paired `NA` Rule** | Add **`IN_ORDER_INTAKE`** (`INR_CRORE`, `[0, null]`, `OPERATOR_ENTERED`) defined as **annual consolidated gross new orders net of disclosed cancellations in-period**, admitting multi-year contracts strictly at binding/funded value and matching Ind AS 111 consolidated scope (JVs excluded unless proportionately disclosed in consolidated order KPI). Add two-period **`IN_ORDER_GROWTH_YOY_PCT`** derivation (`intake_t-1 > 0`). **Define paired `NOT_APPLICABLE` rule** mirroring `backlog` (`PA-B4-NA-04` + §3.2 `Q-GAP-3`): when both `backlog` & `orderGrowth` are `NA`, renormalize `growth = 1.00 * IM-002 (revenueGrowth)`. |
| **`050`** | `telecom::TL-002` | **Replace Scale + Remove from `valuation` + Conditional `NA`** | Keep `TL_SUBSCRIBERS` (`COUNT`) in `operatingMetrics.ts`; define scale explicitly in **`telecommunications-calibration-3.0.0.json` using raw `COUNT` (or explicit `÷ 1e6` Millions conversion)**: e.g., `<50M / 50M–150M / 150M–350M / >=350M` consolidated reported mobile/wireline subscribers (issuer Reg 30 KPIs; no `trai.gov.in` scraping without permission). **Remove `TL-002` from `valuation`** (`valuation = 1.00 * TL-008`). Authorize `NOT_APPLICABLE` if Telecom supports non-carrier subsegments (`tower-infra | equipment`, `growth = 1.00 * TL-003`). |
| **`052`** | `telecom::TL-006` | **Retain + Telecom FCF Adjustments + Recalibrate** | Bind `TL-006` to **`TELECOM_FCF_YIELD_MCAP_PCT`**: `100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE − LEASE_PRINCIPAL_PAID) ÷ (R6_Price × SHARES_OUTSTANDING)`, where `CAPITAL_EXPENDITURE` covers PPE + deferred spectrum-auction/license cash outflows and `LEASE_PRINCIPAL_PAID` (`V6` `LINE_ITEMS`) captures Ind AS 116 tower-lease principal outflows from Financing CF (with bound `NIL_BY_DISCLOSURE` support if zero leases). Recalibrate `<2/2-4/4-15/>=15%` -> `<0:40, 0-3:60, 3-6:75, >=6:90` in `v3.0.0`. |
| **`060`** | `materials::MM-004` | **Retain + Recalibrate Cyclical ROCE + Bind `ROCE_CLOSING_PCT`** | Retain `MM-004`, recalibrate `materials-metals-calibration-3.0.0.json` (`<25/25-35/35-45/>=45%` -> `<8:40, 8-14:60, 14-20:75, >=20:90`), and bind to `ROCE_CLOSING_PCT` (with `CLOSING_BALANCE_DENOMINATOR` gate/policy). |
| **`062`** | `materials::MM-008` | **Replace Undeclared Multiple -> `EV_TO_TRAILING_EBITDA_X` + Subsegment Bands** | Designate `MM-008` explicitly as **`EV_TO_TRAILING_EBITDA_X`** (`resolve.ts`, W07/EquiCore guarded; handles cyclical `PAT <= 0` better than P/E while still failing closed on `EBITDA <= 0`) and replace single `10/25/30` bands with **subsegment `EV/EBITDA` bands** (`steel` & `aluminium`: `<5:90, 5-7.5:75, 7.5-10:55, >=10:35`; `cement`: `<8:90, 8-12:75, 12-16:55, >=16:35`; `diversified`: `<5:90, 5-8:75, 8-11:55, >=11:35`). |
| **`042`** *(Batch 6)* | `industrials::projectRiskExposure` | **Conditionally Scope + Replace (`eandc`/`epc`) & `NA` Elsewhere *(Option A)* OR Remove *(Option B)*** | **Option A *(Recommended)*:** Replace `IM-012` on `eandc` subsegment / `epc` archetype ONLY with **`CONTRACT_ASSETS_UNBILLED ÷ REVENUE_FROM_OPERATIONS × 100`** (`V6` `LINE_ITEMS` + Ind AS 115 notes, calibrated descending `<15/15-30/30-50/>=50%`), and declare **`NOT_APPLICABLE`** on `capital-goods | aero-defense | transportation | electrical-equipment | logistics` (renormalizing `risk = 1.00 * IM-003`). **Option B *(Minimal Schema)*:** Remove `IM-012` globally in `v3.0.0` (`risk = 1.00 * IM-003`). |
| **`053`** *(Batch 6)* | `telecom::TL-007` | **Remove Globally *(Option A — Recommended)* OR Conditionally Scope (`NA` Non-MNOs) *(Option B)*** | **Option A *(Recommended)*:** Remove `TL-007` from `TelecomScoreEngineV3` (`quality = 1.00 * TL-001`) because `CR-3` bars `Opensignal`/`Ookla`, `trai.gov.in` lacks automated ingestion rights, and `ies-016` defines zero scale. **Option B:** Keep `TL-007` ONLY for retail MNOs (`wireless | integrated`) after publishing a closed 22-LSA TRAI KPI spec + rights grant, and make `NOT_APPLICABLE` for `wireline`/`tower-infra`/`equipment`. |
| **`057`** *(Batch 6)* | `auto::AU-007` | **Remove Globally in `Auto v3.0.0`** | **Remove `AU-007` (`Dealer network`) cleanly**, renormalizing **`profitability = 1.00 * AU-004 (ebitdaMargin)`** *(or `0.60*AU-004 + 0.40*ROCE_CLOSING_PCT`)*. Unblocks **both** OEMs and component `supplier` issuers cleanly with zero schema expansion — immediately clearing all `sector.auto` blockers! |
| **`061`** *(Batch 6)* | `materials::MM-007` | **Replace with Schedule III Cost Intensity *(Option A)* OR Remove Globally *(Option B)*** | Never use `CRU`/`WoodMac` (`CR-3`) and never keep inverted `1..4` bands. **Option A *(Observable Replacement)*:** Replace `MM-007` with **`100 × (COST_OF_MATERIALS_CONSUMED + POWER_AND_FUEL_EXPENSE) ÷ REVENUE_FROM_OPERATIONS`** (derived from `V6` `LINE_ITEMS`, descending bands per subsegment), OR **Option B *(Simplest `v3.0.0`)*:** Remove `MM-007` (`quality = 1.00 * MM-001`, `risk = 1.00 * MM-005`). |

---

## 3. Separate Utilities and Industrials Selector Decisions (`Q-GAP-3` — Part B `§5.2(2)`)

Per ratified `Part B §5.2(1)–(2)`, Utilities and Industrials taxonomies were locked against silent expansion in `v2.0.0`. Closing `Q-GAP-3` requires two independent PA rulings because their defect mechanics differ completely.

### 3.1 Decision 1 — Utilities Selector Resolution (`sector.utilities` · `IES-012`)

#### Verified Multi-Layer Conflict Today
1. `UTILITIES_FIELDS::segment` (`mapping.ts`), `utilities-calibration-{1.0.0,2.0.0}.json`, and `EngineApiAdapter.ts` (`PA_B4_NA_GUARD_RULES['sector.utilities']`) accept **strictly 5 tokens**:
   `regulated-electric | gas-distribution | water-utilities | ipp-merchant | multi-utility`.
2. `rateBaseGrowth` (`PA 024` / `PA-B4-NA-07`) adds uncalibrated tokens `regulated-transmission`, `regulated-distribution` (applicable) and `merchant`, `unregulated`, `merchant-generation`, `ipp` (`NA`).
3. `saidi` (`PA 027` / `PA-B4-NA-08`) in `mapping.ts` restricts `applicableSubsectors` to **`discom | electric-distribution | electricity-distribution`** and `notApplicableSubsectors` to `gas-distribution | water-utilities | ipp-merchant | multi-utility | generation | power-generation | transmission | power-transmission` — **leaving `regulated-electric` in NEITHER list**!
4. **Live Result Today:**
   - Any issuer classified `regulated-electric` passes `segment` & `rateBaseGrowth` and **fails `saidi` with `FIELD_SELECTOR_UNRESOLVED`** in `resolve.ts` (even though `EngineApiAdapter.ts` treats `regulated-electric` as requiring `saidi`!).
   - Conversely, any issuer classified `discom`, `generation`, or `power-transmission` passes `saidi` **and fails `segment` (`FIELD_SELECTOR_UNRESOLVED`)**!
   - Furthermore, real Indian regulated electric utilities split cleanly into three mutually exclusive operational profiles:
     - **Electric DISCOMs (`CESC`, `Torrent Power`):** `UM_RAB` applicable + `UM_SAIDI` applicable.
     - **Regulated Transmission (`Power Grid`):** `UM_RAB` applicable + `UM_SAIDI` **structurally inapplicable** (`NA`).
     - **Regulated Cost-Plus Generation (`NTPC`, `NHPC`):** `UM_RAB` applicable + `UM_SAIDI` **structurally inapplicable** (`NA`).
     - **Multi-Utility Conglomerates (`Tata Power`):** owns DISCOMs + generation + renewables — silent placement of `multi-utility` in `saidi.notApplicableSubsectors` risks exempting Tata Power's distribution grid from SAIDI!

#### Exact Affected Metrics & Classifications
- **Affected Metrics:** `segment` (`ISSUER_SUBSECTOR`), `rateBaseGrowth` (`RAB_GROWTH_YOY_PCT`), `saidi` (`UM_SAIDI`), and downstream composite weights on `quality` (`0.20–0.30`), `growth` (`0.10–0.25`, `null` on `ipp-merchant`).
- **Affected Classifications:** `regulated-electric`, `discom`, `electric-distribution`, `electricity-distribution`, `regulated-distribution`, `transmission`, `power-transmission`, `regulated-transmission`, `generation`, `power-generation`, `regulated-generation`, `ipp-merchant`, `merchant`, `unregulated`, `merchant-generation`, `ipp`, `gas-distribution`, `water-utilities`, `multi-utility`.

#### Proposed Utilities Selector Ruling (`PA-PH-A-01`)
- **Option U-A *(Recommended — Canonical `7`-Segment Utilities Vocabulary in `v3.0.0`)*:**
  1. Replace coarse `regulated-electric` in `utilities-calibration-3.0.0.json`, `mapping.ts` (`V3`/`v3.0.0`), and `PA_B4_NA_GUARD_RULES['sector.utilities']` with **`3` explicit regulated-electric subsegments** (initially inheriting `regulated-electric` weights `[0.30, 0.20, 0.15, 0.20, 0.10, 0.05]`, `leverageAlert: 6.0` cleanly per `FROZEN_CALIBRATION_CHANGE_POLICY.md`):
     - `electric-distribution` *(aliases normalized: `discom`, `electricity-distribution`, `regulated-distribution`)* -> `rateBaseGrowth`: **APPLICABLE**, `saidi`: **APPLICABLE**.
     - `electric-transmission` *(aliases: `transmission`, `power-transmission`, `regulated-transmission`)* -> `rateBaseGrowth`: **APPLICABLE**, `saidi`: **NOT_APPLICABLE** (`quality = (0.4*sOm + 0.3*sFfo)/0.7`).
     - `regulated-generation` *(aliases: `generation`, `power-generation`)* -> `rateBaseGrowth`: **APPLICABLE**, `saidi`: **NOT_APPLICABLE** (`quality = (0.4*sOm + 0.3*sFfo)/0.7`).
  2. Keep the remaining 4 closed segments (`gas-distribution`, `water-utilities`, `ipp-merchant` [aliases `merchant | unregulated | merchant-generation | ipp`], `multi-utility`), **keeping ambiguous bare `regulated-electric` as `SELECTOR_UNRESOLVED` in `v3.0.0`** so no transco/genco is forced into SAIDI and no DISCOM hides from SAIDI.
  3. **`multi-utility` DISCOM Sub-Rule (`PA-PH-A-01b`):** Require optional `V6` attribute `IssuerRecord.hasElectricDistribution?: boolean` for `multi-utility` issuers (`true` -> `saidi` **APPLICABLE**; `false` -> `saidi` **NOT_APPLICABLE**; `undefined` on `multi-utility` -> **`FIELD_SELECTOR_UNRESOLVED`** fail-closed!).
- **Option U-B *(Alternative — Freeze `5`-Key Calibration, Gate on Separate `IssuerRecord.utilityGridRole`)*:** Keep exact 5 calibration keys (`regulated-electric | gas-distribution | water-utilities | ipp-merchant | multi-utility`) unchanged and add a separate `V6` `IssuerRecord.utilityGridRole?: 'distribution' | 'transmission' | 'regulated-generation' | 'merchant' | 'gas' | 'water' | 'multi-utility-no-discom' | 'multi-utility-with-discom'` strictly for `saidi` & `rateBaseGrowth` applicability. *(Zero calibration key churn, slightly more complex two-field validation.)*

---

### 3.2 Decision 2 — Industrials Selector Resolution (`sector.industrials` · `IES-014`)

#### Verified Multi-Layer Conflict Today
1. `INDUSTRIALS_FIELDS::subsegment` (`mapping.ts`, `industrials-calibration-{1.0.0,2.0.0}.json`, `PA_B4_NA_GUARD_RULES['sector.industrials']`) accepts **strictly 6 tokens**:
   `capital-goods | aero-defense | transportation | eandc | electrical-equipment | diversified`.
2. `INDUSTRIALS_FIELDS::archetype` accepts **strictly 5 tokens**:
   `oem | aftermarket | epc | distributor | diversified` (`archetypeRisk`: `oem 1.2, aftermarket 0.9, epc 1.3, distributor 0.85, diversified 1.1`).
3. **Live Structural Collisions Today:**
   - `mapping.ts::backlog` (`PA 038`) lists `notApplicableSubsectors: ['transportation', 'distributor', 'logistics', 'trading']` — **three of those four (`distributor`, `logistics`, `trading`) are invalid `subsegment` tokens (`FIELD_SELECTOR_UNRESOLVED`)**, and `distributor` belongs to `archetype`, not `subsegment`!
   - `mapping.ts::aftermarketShare` (`PA 039`) mixes `subsegment` tokens (`eandc`, `transportation`) WITH `archetype` tokens (`distributor`, `oem`, `aftermarket`, `epc`) and unmapped token `logistics` in a single `SubsectorApplicabilityRule`, while `resolveSubsectorApplicability()` (`resolve.ts:L198`) reads **only `issuer.subSegment`**! Also `v2.0.0` explicitly excluded `aftermarketShare` from `PA_B4_NA_GUARD_RULES['sector.industrials']` (`['backlog']` only) pending `Q-GAP-3`.
   - `orderGrowth` (`PA 041`) and `projectRiskExposure` (`PA 042`) share exact subsegment/archetype dependencies (`transportation`/`distributor` lack order intake; non-`eandc`/non-`epc` lack EPC risk).

#### Exact Affected Metrics & Classifications
- **Affected Selectors:** `subsegment` (`IssuerRecord.subSegment`) and `archetype` (`IssuerRecord.archetype` + `revenueMixPct`).
- **Affected Metrics:** `backlog` (`IM-006` / `BACKLOG_TO_REVENUE_X`), `aftermarketShare` (`IM-008` / `IN_AFTERMARKET_SHARE_PCT`), `orderGrowth` (`IM-010` / `IN_ORDER_GROWTH_YOY_PCT`), `projectRiskExposure` (`IM-012` / conditional Ind AS 115 replacement if retained).
- **Affected Classifications:** `capital-goods`, `aero-defense`, `transportation`, `eandc`, `electrical-equipment`, `diversified`, `logistics`, `trading`, `oem`, `aftermarket`, `epc`, `distributor`.

#### Proposed Industrials Selector Ruling (`PA-PH-A-02`)
- **Option I-A *(Recommended — Clean Orthogonal `subsegment` + `archetype` Rules with `logistics` & `trading` Classification)*:**
  1. **Keep `archetype` strictly isolated from `subsegment`** (preserving `Part B` anti-cross-contamination guarantee). Never put `oem`, `aftermarket`, `epc`, or `distributor` inside `notApplicableSubsectors`!
  2. **Expand `subsegment` `6 -> 7` (or alias `logistics -> transportation`) in `v3.0.0`:**
     - Normalize `logistics` as an alias/member of `transportation` (identical `[0.25, 0.15, 0.25, 0.20, 0.10, 0.05]`, `leverageAlert: 3.5`), **AND** add `industrial-distribution` (aliases `distributor-vertical`, `trading`, `industrial-trading`) OR keep `6` verticals and explicitly mandate that industrial distributors/traders register under their product vertical (`capital-goods` / `electrical-equipment` / `diversified`) paired with `archetype: 'distributor'`. *(Recommend normalizing `logistics -> transportation` AND keeping `trading`/`distributor` governed via `archetype = 'distributor'` or dedicated `industrial-trading` segment if pure multi-line traders exist without an equipment vertical!)*
  3. **Upgrade `FieldApplicability` in `qualification/types.ts` + `resolve.ts` (and `PA_B4_NA_GUARD_RULES['sector.industrials']`) to `SUBSECTOR_OR_ARCHETYPE`:**
     - **`backlog` & `orderGrowth`:** `NOT_APPLICABLE` iff `subsegment ∈ {transportation}` **OR** `archetype === 'distributor'` (and if both are `NA`, `growth` renormalizes to `1.00 * IM-002 (revenueGrowth)`).
     - **`aftermarketShare` (`PA 039` restored cleanly for `v3.0.0`):** `NOT_APPLICABLE` iff `subsegment ∈ {eandc, transportation}` **OR** `archetype === 'epc'` (renormalizing `quality` over `IM-011` + `execution`); required when `subsegment ∈ {capital-goods, aero-defense, electrical-equipment, diversified}` AND `archetype ∈ {oem, aftermarket, distributor, diversified}` (`v2.0.0` keeps `['backlog']` only untouched!).
     - **`projectRiskExposure` (if PA selects Option A conditional replacement in `042`):** `APPLICABLE` iff `subsegment === 'eandc'` **OR** `archetype === 'epc'`; `NOT_APPLICABLE` elsewhere (`risk = 1.00 * IM-003`).
- **Option I-B *(Minimal `6`-Enum Freeze)*:** Keep `subsegment` at the exact `6` keys, drop `logistics`/`trading` tokens completely from `mapping.ts` (`logistics` issuers must declare `subSegment: 'transportation'`), and apply dual-selector `SUBSECTOR_OR_ARCHETYPE` ONLY with existing `5` `archetype` values (`distributor` / `epc`).

---

## 4. Exact Proposed Contract & Type Changes (`operatingMetrics.ts`, `lineItems.ts`, `fundamentals/types.ts`)

*(Zero edits made in this pass. Additive `IIPS_INVESTMENT_FUNDAMENTALS_V6` design preserving `V1`–`V5` byte-for-byte.)*

### 4.1 `iips-platform/src/investment/contracts/operatingMetrics.ts`

```ts
// 1. Add to `export type MetricId` (all additive under V6):
export type MetricId =
  | /* ... existing 51 MetricId literals V1–V5 preserved verbatim ... */
  | 'IM_EXPENSE_RATIO_PCT'          // PA 003 (Insurance Total EoM %: (OpEx + Commission) / GWP * 100)
  | 'UM_OM_EFFICIENCY_PCT'          // PA 026 (Utilities Non-fuel O&M %: CERC/SERC / UF-004)
  | 'IN_ORDER_INTAKE'               // PA 041 (Industrials net annual consolidated order intake, INR_CRORE)
  // Conditional ONLY if PA elects Option A replacement on Batch 6 (omit if Batch 6 removes globally):
  | 'IN_CONTRACT_ASSET_RISK_PCT'    // PA 042 Opt A (optional alt to BS LineItem CONTRACT_ASSETS_UNBILLED)
  | 'MM_CONVERSION_COST_RATIO_PCT'  // PA 061 Opt A (optional alt to PNL LineItem POWER_AND_FUEL_EXPENSE)
  | 'TL_NETWORK_QUALITY_INDEX';     // PA 053 Opt B (only if TL-007 retained conditionally for MNOs)

// 2. Add corresponding entries in `OPERATING_METRICS`:
// IM_EXPENSE_RATIO_PCT: def('IM_EXPENSE_RATIO_PCT', 'Insurance expense ratio (Total EoM)', 'Insurance', 'PERCENT', 0, 100, 'OPERATOR_ENTERED',
//   'IRDAI Form L-22 / NL-30 Total Expenses of Management (Operating Expenses + Commission) / Gross Written Premium * 100 (V6)'),
// UM_OM_EFFICIENCY_PCT: def('UM_OM_EFFICIENCY_PCT', 'Utilities non-fuel O&M efficiency ratio', 'Utilities', 'PERCENT', 0, 100, 'OPERATOR_ENTERED',
//   'Eligible non-fuel O&M (Employee Benefits + R&M + A&G excluding fuel/power purchase and one-off impairments) / Operating Revenue * 100 (V6)'),
// IN_ORDER_INTAKE: def('IN_ORDER_INTAKE', 'Annual net new order intake', 'Industrials', 'INR_CRORE', 0, null, 'OPERATOR_ENTERED',
//   'Consolidated annual new orders received net of in-period cancellations; excludes unfunded framework agreements and non-consolidated JVs (V6)'),

// 3. Export additive V6 guard and update `metricsPermittedBy(schema)`:
export const METRICS_INTRODUCED_BY_V6: readonly MetricId[] = Object.freeze([
  'IM_EXPENSE_RATIO_PCT',
  'UM_OM_EFFICIENCY_PCT',
  'IN_ORDER_INTAKE',
  // + only whichever conditional Batch 6 replacements PA authorizes above
]);

export function metricsPermittedBy(schema: DatasetSchema): readonly MetricId[] {
  if (schema === 'IIPS_INVESTMENT_FUNDAMENTALS_V6') return METRIC_IDS;
  if (schema === 'IIPS_INVESTMENT_FUNDAMENTALS_V5') {
    return METRIC_IDS.filter((id) => !METRICS_INTRODUCED_BY_V6.includes(id));
  }
  if (schema === 'IIPS_INVESTMENT_FUNDAMENTALS_V4') {
    return METRIC_IDS.filter((id) => !METRICS_INTRODUCED_BY_V5.includes(id) && !METRICS_INTRODUCED_BY_V6.includes(id));
  }
  return METRIC_IDS.filter(
    (id) => !METRICS_INTRODUCED_BY_V4.includes(id) && !METRICS_INTRODUCED_BY_V5.includes(id) && !METRICS_INTRODUCED_BY_V6.includes(id),
  );
}
```
*(Note: `TL_SUBSCRIBERS` remains `COUNT` in `operatingMetrics.ts`; scale alignment happens cleanly in `telecommunications-calibration-3.0.0.json` + qualification/adapter transform. `CM_AUM` (`INR_CRORE`), `MM_COST_POSITION` (`INDEX`), and `MetricUnit` require **zero** `MetricUnit` additions.)*

### 4.2 `iips-platform/src/investment/contracts/lineItems.ts` *(+ paired `nilBinding.ts`)*

```ts
// 1. Add to `export type LineItemId` (strictly additive under V6):
export type LineItemId =
  | /* ... existing 57 LineItemId literals V1–V5 preserved verbatim ... */
  /** Schema V6 only. Ind AS 7 operating cash flow before working-capital changes (Utilities PA 025 FFO). */
  | 'OCF_BEFORE_WORKING_CAPITAL'
  /** Schema V6 only. Ind AS 116 principal repayment of lease liabilities in Financing CF (Telecom PA 052 FCF). */
  | 'LEASE_PRINCIPAL_PAID'
  // Conditional ONLY on Batch 6 PA replacement vs removal rulings:
  /** Schema V6 only (if PA 042 Option A). Ind AS 115 unbilled revenue / contract assets (BS, INSTANT). */
  | 'CONTRACT_ASSETS_UNBILLED'
  /** Schema V6 only (if PA 061 Option A). Schedule III power, fuel, and electricity cost (PNL, DURATION). */
  | 'POWER_AND_FUEL_EXPENSE';

// 2. Entries in `LINE_ITEMS`:
// OCF_BEFORE_WORKING_CAPITAL: item('OCF_BEFORE_WORKING_CAPITAL', CF, DURATION, 'INR', SIGNED),
// LEASE_PRINCIPAL_PAID:       item('LEASE_PRINCIPAL_PAID', CF, DURATION, 'INR', POSITIVE),
// CONTRACT_ASSETS_UNBILLED:   item('CONTRACT_ASSETS_UNBILLED', BS, INSTANT, 'INR', POSITIVE),   // conditional PA 042 Opt A
// POWER_AND_FUEL_EXPENSE:     item('POWER_AND_FUEL_EXPENSE', PNL, DURATION, 'INR', POSITIVE),   // conditional PA 061 Opt A

// 3. Extend `DatasetSchema` & `SUPPORTED_DATASET_SCHEMAS` additively:
export type DatasetSchema =
  | 'IIPS_INVESTMENT_FUNDAMENTALS_V1'
  | 'IIPS_INVESTMENT_FUNDAMENTALS_V2'
  | 'IIPS_INVESTMENT_FUNDAMENTALS_V3'
  | 'IIPS_INVESTMENT_FUNDAMENTALS_V4'
  | 'IIPS_INVESTMENT_FUNDAMENTALS_V5'
  | 'IIPS_INVESTMENT_FUNDAMENTALS_V6';

export const V6_DATASET_SCHEMA: DatasetSchema = 'IIPS_INVESTMENT_FUNDAMENTALS_V6';
// Note: bump CURRENT_DATASET_SCHEMA to V6_DATASET_SCHEMA only during Phase B implementation,
// keeping V1..V5 intact in SUPPORTED_DATASET_SCHEMAS and requiresBoundNil() returning true for V3|V4|V5|V6.
export const ITEMS_INTRODUCED_BY_V6: readonly LineItemId[] = Object.freeze([
  'OCF_BEFORE_WORKING_CAPITAL',
  'LEASE_PRINCIPAL_PAID',
  // + CONTRACT_ASSETS_UNBILLED / POWER_AND_FUEL_EXPENSE only if Option A replacements selected
]);
```
**Mandatory Coupled Contract Check (`contracts/nilBinding.ts`):** Every new `LineItemId` added to `lineItems.ts` **must** also be mapped in `NIL_BINDING_CLASS_OF` (`OCF_BEFORE_WORKING_CAPITAL: 'CASH_FLOW'`, `LEASE_PRINCIPAL_PAID: 'CASH_FLOW'`, `CONTRACT_ASSETS_UNBILLED: 'OPERATING_ASSETS'`, `POWER_AND_FUEL_EXPENSE: 'EXPENSES'`) to preserve `nil-binding.test.ts` totality!

### 4.3 `iips-platform/src/investment/fundamentals/types.ts`

```ts
// 1. Add missing closed Materials archetype union (closes existing v2.0.0 MaterialsScoreEngineV2 vs types.ts mismatch):
export type MaterialsArchetype = 'integrated' | 'producer' | 'processor' | 'hybrid';

// 2. Extend `IssuerRecord` cleanly (all V6 additions optional; undefined on V1–V5):
export interface IssuerRecord {
  /* ... existing V1–V5 fields preserved verbatim ... */
  readonly archetype?: TechnologyArchetype | IndustrialsArchetype | MaterialsArchetype | string | null;
  /** Dataset schema V6+ only (PA-PH-A-01b): explicitly declares whether a multi-utility owns an electricity DISCOM. */
  readonly hasElectricDistribution?: boolean | null;
  // Alternative (if PA picks Option U-B over U-A):
  // readonly utilityGridRole?: 'distribution' | 'transmission' | 'regulated-generation' | 'merchant' | 'gas' | 'water' | 'multi-utility-no-discom' | 'multi-utility-with-discom' | null;
}

export const ISSUER_ATTRIBUTES_INTRODUCED_BY_V6 = Object.freeze([
  'hasElectricDistribution',
  // or 'utilityGridRole' under Option U-B
] as const);

export type V6IssuerAttributeName = (typeof ISSUER_ATTRIBUTES_INTRODUCED_BY_V6)[number];

export function v6IssuerAttributeNames(issuer: IssuerRecord): readonly V6IssuerAttributeName[] {
  return ISSUER_ATTRIBUTES_INTRODUCED_BY_V6.filter((key) => issuer[key] !== undefined);
}
```
*(Coupled enforcement required in Phase B: `assertDatasetItemsSupported()` in `assessment/engine.ts` must reject `V1..V5` datasets carrying `V6` line items, `V6` metrics, `Materials` V6/governed attributes if gated, or `ISSUER_ATTRIBUTES_INTRODUCED_BY_V6`, plus reject `V1..V4` datasets carrying `MaterialsArchetype`.)*

---

## 5. Required Regression & Compatibility Tests (Including `v1.0.0` & `v2.0.0` Preservation)

1. **`v1.0.0` / `Program v1.1` / `A13` Preservation Suite (Zero Regressions Allowed):**
   - `tests/regression/np12-n4-screen-producer.test.ts` (`51/51`): `216` protected baseline files vs `5ca181c7` byte-identical, `CERTIFIED_ENGINES` (`13` frozen `v1.0.0` engines), `PROGRAM_v1.1_REPLAY_BASELINE.json`, and Stage-2 `v2.0.0` SHA-1 pins (unless intentionally moved to `v3.0.0` alongside untouched `v2.0.0`).
   - `tests/regression/program-v1.1-track{1,2,3,6,8}-*.test.ts` & `tests/integration/engine-api-integration.test.ts`: `apiVersion: '1.0'` execution results unchanged (`e.g.,` `sector.auto` `AU-002` legacy fixture, `sector.telecom` `TL-005` legacy fixture, `v1.0.0` unsafe-omission throws).
   - `tests/investment/w10IssuerEngineMapping.test.ts` & `w11IssuerEngineExecution.test.ts`: `v1.0.0` profile assertions (`totals.engines === 13`, `totals.required === 115`, `CONFLICT`/`UNMAPPED` blocks on `v1.0.0` profiles, refusal of `apiVersion: '1.0'` `UNSAFE_THROWS_OR_NEUTRAL_DEFAULT` fields) remain strictly green; `v3.0.0` / `v2.0.0` readiness lives in version-scoped profile test suites.
2. **Stage-2 `v2.0.0` Compatibility Preservation (When Adopting `v3.0.0` per `PA-PH-A-00` Option A1):**
   - `tests/integration/batch4-v2-engines-and-na-guard.test.ts` (`8/8` + `47` golden + `batch4-v2-replay-baseline.json`): untouched and passing (`apiVersion: '2.0'` remains deterministic and keeps `PA-B4-NA-GUARD` + `LIVE_QUALIFICATION` `422` fence intact).
3. **Additive `V6` Schema & Ingestion Guard Suite (`tests/investment/dataset-schema-v6.test.ts`, modeled on `dataset-schema-v5.test.ts`):**
   - Backward-compatibility: valid `V1`–`V5` datasets assess identically with zero backfill.
   - Anti-smuggling fail-closed: `V1`–`V5` datasets carrying `V6` line items (`OCF_BEFORE_WORKING_CAPITAL`, `LEASE_PRINCIPAL_PAID`), `V6` metrics (`IM_EXPENSE_RATIO_PCT`, `UM_OM_EFFICIENCY_PCT`, `IN_ORDER_INTAKE`), or `V6` issuer attributes (`hasElectricDistribution`) throw explicit schema refusal in `assertDatasetItemsSupported`, `parsePeriodCsv`, `parseOperatingMetricsCsv`, and `extractPeriodValues`.
   - `V6` retains `V3+` bound-nil enforcement (`requiresBoundNil(V6) === true`) and `nil-binding.test.ts` verifies `NIL_BINDING_CLASS_OF` totality over `LINE_ITEM_IDS`.
4. **Methodology & Derivation Guard Tests (Closing `Q-GAP-2`):**
   - **Common FCF (`022, 040, 052` + `032, 045`):** negative FCF (`OCF < CAPEX`) stays negative and scores floor band (never clamped/inverted); missing `SHARES_OUTSTANDING` refuses (never falls back to `DILUTED_SHARES`); unadjusted corporate action between `[periodEnd, priceAsOf]` refuses; Telecom `LEASE_PRINCIPAL_PAID` reduces FCF properly (`bound NIL_BY_DISCLOSURE` contributes `0` only if `section=CF, class=CASH_FLOW`).
   - **Common `PE_RATIO_X` (`028, 033`) & `EV_TO_TRAILING_EBITDA_X` (`023, 062`):** `NET_PROFIT_ATTRIBUTABLE_TO_OWNERS <= 0` / `EBITDA <= 0` refuses (`FIELD_ZERO_DENOMINATOR`/`FIELD_NEGATIVE_BASE`); W07 missing `CURRENT_INVESTMENTS` (`L-039`) or `PREFERENCE_CAPITAL` (`L-038`) refuses; Utilities/Energy/Materials score via their own dedicated valuation band tables (zero leverage-band leakage).
   - **Utilities `FFO_TO_GROSS_DEBT_PCT` (`025`):** `GROSS_DEBT <= 0` refuses (`FIELD_ZERO_DENOMINATOR`, never returns `>20% -> 90`); missing `OCF_BEFORE_WORKING_CAPITAL` / `INCOME_TAX_PAID` / `INTEREST_PAID` refuses.
   - **Capital Markets `CM-001` (`004`):** AMC `CM_AUM` distinguishes `₹1,000 Cr` vs `₹50,000 Cr` vs `₹5,00,000 Cr`; non-AMC `CM-001` `NOT_APPLICABLE` renormalizes `franchise = 100% CM-006` and rejects non-AMC `CM-001` when omitted from `notApplicableFields` or supplied simultaneously.
   - **Insurance `IM-007` (`003`), Industrials `IN_ORDER_INTAKE` (`041`), Telecom `TL-002` (`050`), Materials `MM-004` (`060`) & `archetype` (`G2`):** boundary values, `CR-3` vendor-source refusal (`CRU`/`WoodMac`/`AMFI`/`Opensignal`), and `Materials::archetype` fail-closed refusal when absent/invalid.
   - **Batch 6 (`042, 053, 057, 061`):** golden/replay parity on removed vs conditionally scoped metrics; rejection of omitted required fields vs unauthorized `notApplicableFields` on removed/scoped rules.
5. **Utilities & Industrials Selector Regression Suites (`Q-GAP-3`):**
   - **Utilities:** all `7` canonical segments pass `segment` + `rateBaseGrowth` + `saidi` consistently (`electric-distribution` requires `saidi`; `electric-transmission`, `regulated-generation`, `gas-distribution`, `water-utilities` resolve `saidi` `NOT_APPLICABLE` + `rateBaseGrowth` `REQUIRED`; `ipp-merchant` resolves both `NA`); bare ambiguous `regulated-electric` fails closed (`SELECTOR_UNRESOLVED`); `multi-utility` requires `hasElectricDistribution` (`undefined` fails closed; `true` requires `saidi`; `false` resolves `saidi` `NA`).
   - **Industrials:** `subsegment` and `archetype` stay 100% orthogonal (non-`subsegment` tokens rejected as `subsegment`); `transportation`/`logistics` & `archetype === 'distributor'` resolve **both** `backlog` AND `orderGrowth` to `NOT_APPLICABLE` (`growth = 1.00 * revenueGrowth`); `eandc` / `epc` resolves `aftermarketShare` `NOT_APPLICABLE` while requiring `backlog` & `orderGrowth`; `electrical-equipment + distributor` resolves `backlog` & `orderGrowth` `NA` while still requiring `aftermarketShare`.

---

## 6. Consolidated PA Decision Table, Consequences & First Required PA Decision

### 6.1 Consolidated PA Decision Register (`PA-PH-A-00` – `PA-PH-A-21`)

| Decision ID | Scope / Item(s) | Recommended PA Ruling | Direct Technical & Governance Consequences | Requires Fresh PA Authority? |
|---|---|---|---|---|
| **`PA-PH-A-00`** | **Phase A Release & Versioning Charter *(FIRST DECISION)*** | **Option A1:** Preserve all `68` Stage-2 `v2.0.0` SHA-1 pins and `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION`) intact; open a governed **`v3.0.0` engine/calibration + additive `IIPS_INVESTMENT_FUNDAMENTALS_V6`** implementation track (`v1.0.0` & `v2.0.0` remain byte-identical). | Zero churn to verified `PA-B4-VER-01` / `A13` Stage-2 pins; clean separation between Batch 4 `v2.0.0` baseline and Phase A/B `v3.0.0` remediations per `FROZEN_CALIBRATION_CHANGE_POLICY.md`. *(Rejected Alt A2: mutating Stage-2 `v2.0.0` in-place invalidates `70/70` SHA-1 pins and forces Part C re-certification.)* | **YES — FIRST GATE** |
| **`PA-PH-A-01`** | **Utilities Selectors (`Q-GAP-3` / `Part B §5.2(2)`)** | **Option U-A:** Adopt 7-segment `v3.0.0` taxonomy (`electric-distribution`, `electric-transmission`, `regulated-generation`, `gas-distribution`, `water-utilities`, `ipp-merchant`, `multi-utility`) + `V6` `hasElectricDistribution` flag on `multi-utility`; keep bare `regulated-electric` `SELECTOR_UNRESOLVED`. | Unblocks Power Grid (`transmission`), NTPC (`regulated-generation`), CESC/Torrent (`electric-distribution`), and Tata Power (`multi-utility`) cleanly without weakening DISCOM SAIDI or forcing non-DISCOMs into SAIDI; bumps Utilities calibration (`v3.0.0`). | **YES** |
| **`PA-PH-A-02`** | **Industrials Selectors (`Q-GAP-3` / `Part B §5.2(2)`)** | **Option I-A:** Keep `subsegment` (`transportation` w/ `logistics` alias) & `archetype` (`oem \| aftermarket \| epc \| distributor \| diversified`) strictly orthogonal; upgrade `FieldApplicability` to `SUBSECTOR_OR_ARCHETYPE`; pair `backlog` + `orderGrowth` `NA`; restore `aftermarketShare` `NA` in `v3.0.0`. | Eliminates `distributor`/`logistics`/`trading` vs `subsegment` collisions in `mapping.ts`, restores `aftermarketShare` (`PA 039`, held out of `v2.0.0`), and unblocks `transportation` from `orderGrowth` deadlocks. | **YES** |
| **`PA-PH-A-03`** | **Common `FCF_YIELD_MCAP_PCT` (`022, 040` + non-B4 `032, 045`)** | **Approve:** `100 × (OCF − CAPEX) ÷ (R6_Price × SHARES_OUTSTANDING)`; closing `SHARES_OUTSTANDING` only; signed negative FCF preserved into lowest band; dedicated `EM-FCF-YIELD` bands in Energy `v3.0.0`. | Unblocks `sector.energy::fcfYield`, `sector.industrials::fcfYield` (and `consumer::fcfYield`, `technology::fcfYield`) simultaneously with zero `DILUTED_SHARES` proxy risk; preserves `W12`/corporate-action guards. | **YES** |
| **`PA-PH-A-04`** | **Telecom `TELECOM_FCF_YIELD_MCAP_PCT` (`052 TL-006`)** | **Approve:** Common FCF formula **minus `V6` `LEASE_PRINCIPAL_PAID`** (with spectrum/license capex inside `CAPEX`) + recalibrate `TL-006` bands (`<0 / 0-3 / 3-6 / >=6%`) in `v3.0.0`. | Correctly accounts for Ind AS 116 tower-lease financing outflows and spectrum auctions (`20–25%` of `sector.telecom`); triggers `V6` `LEASE_PRINCIPAL_PAID` + `v3.0.0` calibration bump. | **YES** |
| **`PA-PH-A-05`** | **Common `PE_RATIO_X` (`028 utilities::peRatio` + non-B4 `033`)** | **Approve:** `(R6_Price × SHARES_OUTSTANDING) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS`; refuse `<= 0` earnings; add dedicated `UM-PE-RATIO` bands (`<12 / 12-18 / 18-25 / >25x`) in Utilities `v3.0.0`. | Eliminates `UM-003-leverage` cross-wiring on Utilities (`5–13.3%` composite) and cleanly resolves `consumer::peRatio` (`033`). | **YES** |
| **`PA-PH-A-06`** | **Common `EV_TO_TRAILING_EBITDA_X` & `ROCE_CLOSING_PCT` (`020, 023, 060, 062`)** | **Approve:** Bind `energy::evEbitda` (`023`) & `materials::MM-008` (`062`) to existing `EV_TO_TRAILING_EBITDA_X` with dedicated/subsegment `v3.0.0` bands (`steel/aluminium` vs `cement` vs `diversified`); bind `energy::roce` (`020`) & `materials::MM-004` (`060`) to existing `ROCE_CLOSING_PCT` with `EM-ROCE` & cyclical `<8 / 8-14 / 14-20 / >=20%` `MM-004` bands. | Closes 4 major Batch 5 `HOLD` items across `Energy` and `Materials` (critical for `Materials` because `MM-008` = `100%` of `valuation` under `Option 59-Pillar-1`!) using already-built `V5`/`Batch 1B` derivations; requires `allowClosingBalanceRatioDerivations` policy acknowledgment. | **YES** |
| **`PA-PH-A-07`** | **Insurance `IM-007` (`003`)** | **Approve:** Add `IM_EXPENSE_RATIO_PCT` (`V6`, IRDAI `L-22`/`NL-30` Total EoM `(OpEx+Comm)÷GWP`) and formalize `IM-007` scoring curve in `insurance-calibration-3.0.0.json`. | Unblocks **100%** of `sector.insurance` (`IM-007` is its sole remaining Batch 5/6 blocker!). | **YES** |
| **`PA-PH-A-08`** | **Capital Markets `CM-001` (`004`)** | **Approve (`Part B §5.2(3)` Override):** Keep `CM_AUM` (`INR_CRORE`, FY-end Q4 `QAAuM` from AMC SEBI filings, **no `amfiindia.com` scraping**); replace `bandShare` with `INR_CRORE` AUM bands in `capital-markets-calibration-3.0.0.json`; authorize **`NA` on non-AMC subsegments** (`franchise = 100% CM-006`). | Unblocks **100%** of `sector.capital-markets` (`CM-001` is its sole remaining Batch 5/6 blocker!). Requires explicit PA override of `Part B §5.2(3)`. | **YES** |
| **`PA-PH-A-09`** | **Utilities `ffoDebt` (`025`)** | **Approve:** Add `V6` `OCF_BEFORE_WORKING_CAPITAL`, derive `FFO_TO_GROSS_DEBT_PCT` (`(OCF_BEFORE_WC - INCOME_TAX_PAID - INTEREST_PAID) ÷ GROSS_DEBT`), and **refuse `GROSS_DEBT <= 0`** (`FIELD_ZERO_DENOMINATOR`). | Preserves Ind AS 7 cash-flow precision across `23.5%–32.5%` of `sector.utilities` while blocking debt-free false `90` scores; triggers `V6` line item. | **YES** |
| **`PA-PH-A-10`** | **Utilities `omEfficiency` (`026`)** | **Approve:** Add `V6` `UM_OM_EFFICIENCY_PCT` (`OPERATOR_ENTERED`, CERC/SERC non-fuel O&M `= Employee + R&M + A&G ex-fuel/impairment ÷ Revenue × 100`). | Unblocks remaining `sector.utilities` input (`8%–17%` composite) without conflating Schedule III provisions in `OTHER_EXPENSES`. | **YES** |
| **`PA-PH-A-11`** | **Industrials `orderGrowth` (`041`)** | **Approve:** Add `V6` `IN_ORDER_INTAKE` (`INR_CRORE`, net of cancellations, binding value only, consolidated scope) + `IN_ORDER_GROWTH_YOY_PCT` + paired `NA` with `backlog` (`PA-PH-A-02`). | Unblocks `sector.industrials::orderGrowth` while keeping `transportation` / `distributor` coherent (`growth = 100% revenueGrowth` when both `NA`). | **YES** |
| **`PA-PH-A-12`** | **Telecom `TL-002` (`050`)** | **Approve:** Keep `TL_SUBSCRIBERS` (`COUNT`); adopt explicit `COUNT`/Millions bands in `telecommunications-calibration-3.0.0.json` (issuer Reg 30 filings; no `trai.gov.in` scraping); **remove `TL-002` from `valuation`** (`valuation = 100% TL-008`); scope `NA` only if non-carrier subsegments are added. | Fixes scale & valuation contamination across `13.25%–16.0%` of `sector.telecom`. | **YES** |
| **`PA-PH-A-16`** | **Industrials `projectRiskExposure` (`042` Batch 6)** | **Option A *(Recommended)*:** Replace with `CONTRACT_ASSETS_UNBILLED ÷ REVENUE × 100` (`V6` BS item) strictly for `eandc` / `epc`, `NA` elsewhere (`risk = 100% IM-003`) — **OR Option B:** Remove globally in `v3.0.0`. | Option A retains Ind AS 115 project-execution signal solely where meaningful while clearing all non-EPC industrials (`capital-goods`, `transportation`, etc.); Option B avoids `V6` line item. | **YES** |
| **`PA-PH-A-17`** | **Telecom `TL-007` (`053` Batch 6)** | **Option A *(Recommended)*:** Remove `TL-007` cleanly in `Telecom v3.0.0` (`quality = 100% TL-001`) until TRAI/QoS rights & 22-LSA formula exist — **OR Option B:** Retain for retail MNOs only, `NA` for non-MNOs. | Option A immediately resolves `TL-007` with zero commercial-feed (`CR-3`) or scraping liability, leaving `sector.telecom` clean alongside `TL-002`/`TL-006`. | **YES** |
| **`PA-PH-A-18`** | **Auto `AU-007` (`057` Batch 6)** | **Approve Removal:** Remove `AU-007` cleanly in `Auto v3.0.0` (`profitability = 100% AU-004`). | **Zero-schema-cost win:** eliminates the sole non-Batch-4 blocker on `sector.auto`, making `sector.auto` the **first Batch 4 engine with `0` blocked inputs** (subject to `W10`/`W11` wiring + `W05` datasets)!<br>**CORRECTION (2026-12-08, `W11-DT`/`W11-DU`, verified against the live registry): this forward-looking claim was already incomplete.** `AU-007` is the sole **non-Batch-4** blocker, but `AU-002` is a **Batch 4 `CONFLICT`** (`PA 055`, `APPROVE CORRECTION IN A VERSIONED RELEASE`) and survives any `AU-007` removal. Clearing `AU-007` leaves **one** blocked input, not zero. **The ruling itself stands and is unaffected; only the "0 blocked inputs" consequence is corrected.** | **YES** |
| **`PA-PH-A-19`** | **Materials `MM-007` (`061` Batch 6)** | **Option B *(Clean Removal)* vs. Option A *(Schedule III Conversion-Cost Replacement)*:** Remove `MM-007` in `Materials v3.0.0` (`quality = 100% MM-001`, `risk = 100% MM-005`) **OR** replace with `V6` `POWER_AND_FUEL_EXPENSE + COST_OF_MATERIALS_CONSUMED ÷ REVENUE`. | Eliminates `CR-3` `CRU`/`WoodMac` dependency and inverted `1..4` calibration; Option B needs zero new line items, Option A retains filing-observable cost competitiveness. | **YES** |
| **`PA-PH-A-20`** | **Secondary `v2.0.0` Audit & `Part B §5.2` Footnotes** | **(a)** Add `MaterialsArchetype` (`integrated\|producer\|processor\|hybrid`) to `fundamentals/types.ts` and mark `sector.materials::archetype` `REQUIRED` in `v2.0.0`/`v3.0.0` `mapping.ts`; **(b)** Confirm `Energy::integrated` (`liftingCost` stays `NA`, `reserveReplacement` stays `REQUIRED` for upstream/integrated; flag non-upstream `reserveReplacement` for Batch 7) & `Insurance::multi-line` (`composite-non-life` only; `IM-005` stays `REQUIRED`). | Prevents `MaterialsScoreEngineV2` runtime failure when `archetype` is unmapped in `mapping.ts`; explicitly records Part B `§5.2(2)` secondary dispositions without sneaking unapproved changes into `v2.0.0`. | **YES** |
| **`PA-PH-A-21`** | **`IIPS_INVESTMENT_FUNDAMENTALS_V6` Schema Extension** | **Approve Additive `V6` Schema** containing finalized items from `PA-PH-A-01..19` (`V1`–`V5` untouched, `requiresBoundNil(V6) === true`, anti-smuggling guards). | Preserves `V1`–`V5` digest/byte immutability while cleanly typing all new Phase A/B operating metrics, line items, and `IssuerRecord` flags. | **YES** |

*(Note: `PA-PH-A-13..15` reserved for any non-Batch-4 `HOLD` items `008/009`, `014/017`, `029/031/034`, `044` if PA elects to pull them into the same `v3.0.0` / `V6` pass.)*

---

### 6.2 First PA Decision Required to Begin Phase A (`PA-PH-A-00`)

Before any contract change (`operatingMetrics.ts`, `lineItems.ts`, `fundamentals/types.ts`), `v3.0.0` calibration draft, or Phase B `W10`/`W11` implementation can legally start, **the single first PA decision required to begin Phase A is `PA-PH-A-00` (Phase A Versioning & Pin-Preservation Charter)**:

```markdown
- [PA-PH-A-00] FIRST GATE DECISION TO BEGIN PHASE A (2026-12-04 UTC):
  - Deciding Authority: Ramki (Principal / Program Authority)
  - Decision Required: How must Phase A version-manage Q-GAP-2 & Q-GAP-3 resolutions relative to the verified PA-B4-VER-01 (70/70 Stage-2 SHA-1) v2.0.0 baseline?
  - Choose ONE:
    - [ ] OPTION A1 (RECOMMENDED): Preserve v1.0.0 (A13) AND all 68 Stage-2 v2.0.0 SHA-1 pins (CERTIFIED_ENGINES_V2 @ PENDING_VERIFICATION) untouched. Authorize drafting an additive `IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0` specification track for Q-GAP-2 & Q-GAP-3 (beginning immediately with `PA-PH-A-18` [Auto AU-007 removal], `PA-PH-A-01` [Utilities selectors], and `PA-PH-A-02` [Industrials selectors]).
    - [ ] OPTION A2: Amend Batch 4 `v2.0.0` in place (requires formal Part C A13 manifest revision and full re-execution of PA-B4-VER-01 across modified Stage-2 paths).
```

**Why `PA-PH-A-00` Must Come First:** Every single contract decision (`V6` vs editing `V5`), engine decision (`*EngineV3.ts` + `*-calibration-3.0.0.json` vs mutating pinned `*EngineV2.ts`), and test decision (`batch4-v2-engines-and-na-guard.test.ts` preservation vs modification) forks directly from `PA-PH-A-00`. Immediately upon approving **`PA-PH-A-00` (`Option A1`)**, the first three domain rulings to execute cleanly are **`PA-PH-A-18`** (`sector.auto::AU-007` removal — immediately creating the first zero-blocker next-gen Batch 4 sector), **`PA-PH-A-01`** (`Q-GAP-3` Utilities selectors), and **`PA-PH-A-02`** (`Q-GAP-3` Industrials selectors).

---

## 7. Additive Pre-Finalization Reconciliations & Recorded PA Ruling — `PA-PH-A-00: APPROVED — OPTION A1` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA00-CHARTER-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§7` Decision Packet Anchor Preserved Verbatim:** `§§0–6` above remain unmodified byte-for-byte (pre-`§7` SHA-256 **`2dba4e5607f6e1db910a752351d94750e2055a816fccb180cf3caa546a056c83`**, `372` lines, `67,413` bytes).

### 7.1 Additive Pre-Finalization Reconciliations (Preserving `§§0–6` Text Intact)

1. **`68` Manifest Paths vs. `2` Integration/Replay Artifacts (`70 / 70` Total Stage-2 SHA-1 Pins):**
   - References to *"all `68` Stage-2 `v2.0.0` SHA-1 pins"* in `§6.1` (`PA-PH-A-00`) and `§6.2` denote specifically the **`68` Part C Revision 3 `A13` addendum manifest paths** (`65` Class 1 `A`-only `v2.0.0` core sector-engine files [`9` Telecom + `8` each for Auto, Materials, Capital Markets, Energy, Industrials, Insurance, Utilities; `0` `indexV2.ts` barrels] `+ 2` Class 3A `M`-only integration files [`EngineRegistry.ts` `39829c2797de7dd05757ce1238950f38ab4a13db`, `EngineApiAdapter.ts` `d1a5f2b2599669a0e0b8bd1aa720a1272204506a`] `+ 1` Class 3B `M`-only governance test [`np12-n4-screen-producer.test.ts` `9467df27baae12c1e9f723c4628c7a0b458c0365`]).
   - Together with the **`2` additive `tests/integration/` verification artifacts** outside `A13_PROTECTED_PATHSPECS` (`tests/integration/fixtures/batch4-v2-replay-baseline.json` `12f60a3287ebc11ebc1d78bd3037ea9fb62b71aa` and `tests/integration/batch4-v2-engines-and-na-guard.test.ts` `51b43ecac95593f19f216a40127e75294e890abe`), the complete Stage-2 verified pin set is **`68 + 2 = 70` paths (`70 / 70` SHA-1 parity)** — **all `70 / 70`** are preserved unmodified under **`PA-PH-A-00: APPROVED — OPTION A1`**.
2. **`§6.1` Decision Register Count Reconciliation (`19` Active Rows + `3` Reserved Slots = `22` Identifiers vs. `"21-row"` Summary Reference):**
   - The sequential identifier span `PA-PH-A-00` through `PA-PH-A-21` comprises **`22` identifiers** (`00`..`21` inclusive: `21 - 0 + 1 = 22`).
   - Within that `22`-identifier range, `§6.1` contains **`19` active table rows** (`PA-PH-A-00` through `PA-PH-A-12` [`13` rows] plus `PA-PH-A-16` through `PA-PH-A-21` [`6` rows]) and explicitly reserves **`3` unassigned identifiers** (`PA-PH-A-13`, `PA-PH-A-14`, `PA-PH-A-15`) for optional non-Batch-4 `HOLD` items (`19 + 3 = 22` total identifiers). Any summary narrative referring to `"21 rows"` conflated the upper suffix `21` (and the `21` Batch-4-engine blocked `mapping.ts` count `3 + 14 + 4`) with the actual `§6.1` ledger count (`19` active rows + `3` reserved IDs = `22` identifiers).
   - Post-charter ledger tally across the `22` identifiers: **`1` Approved (`PA-PH-A-00: APPROVED — OPTION A1`)**, **`18` Active Rows Pending PA Ruling (`PA-PH-A-01..12`, `PA-PH-A-16..21`)**, **`3` Reserved / Unassigned (`PA-PH-A-13..15`)**.

### 7.2 Formally Recorded PA Charter Ruling (`PA-PH-A-00: APPROVED — OPTION A1`)

- **Recorded Ruling:** **`PA-PH-A-00: APPROVED — OPTION A1`**
- **Charter Scope Established:** Establishes an additive **`IIPS_INVESTMENT_FUNDAMENTALS_V6`** schema track and a governed **`v3.0.0`** engine/calibration remediation track for closing **`Q-GAP-2`** (`14` verified Batch 5 `HOLD` + `4` Batch 6 across the `8` Batch 4 engines) and **`Q-GAP-3`** (`Part B §5.2(2)` Utilities and Industrials selector conflicts).
- **Strict Scope Limitation (Charter Only):**
  1. This approval applies **strictly to the `PA-PH-A-00` Option A1 versioning and pin-preservation charter**.
  2. It **does NOT approve** any individual **`PA-PH-A-01..21`** ruling (`18` active rows remain **`PENDING PA RULING`**; `3` IDs `PA-PH-A-13..15` remain **`RESERVED`**).
  3. It grants **ZERO implementation authority** (`0` edits permitted to `src/**`, `tests/**`, schemas, calibrations, `EngineRegistry.ts`, or `mapping.ts`).

### 7.3 Preserved Baseline Invariants (`100%` Enforced)

- **`v1.0.0` / `Program v1.1` / `A13`:** `13` `CERTIFIED_ENGINES`, `216` protected baseline files vs `5ca181c7` (`164` zero-delta under `sector-engines/** + integration/index.ts` vs `4bc99741`), `PROGRAM_v1.1_REPLAY_BASELINE.json`, `IIPS_INVESTMENT_FUNDAMENTALS_V1`–`V5`, and `apiVersion: '1.0'` remain byte-identical.
- **`Stage-2 v2.0.0` (`PA-B4-VER-01: PASS`):** All **`70 / 70` Stage-2 SHA-1 pins** (`68` A13 addendum manifest paths `+ 2` additive `tests/integration/` artifacts) remain **100% unmodified**.
- **`EngineRegistry.ts` & `PA-B4-QUAL-01` Posture:** All `8 / 8` `CERTIFIED_ENGINES_V2` entries (`39829c2797de7dd05757ce1238950f38ab4a13db`) remain strictly at **`verificationStatus: 'PENDING_VERIFICATION'`** with **`liveQualificationAllowed: false`**, and **`PA-B4-QUAL-01: NOT PASSED (Option Q-1)`** (`Q-GAP-1`–`Q-GAP-6`, `CR-7`, `W05`, `Part B §5.2`) remains strictly enforced.

### 7.4 First Pending PA Decision Following `PA-PH-A-00` Approval

- **First Pending PA Decision in Register Order (`§6.1`):** **`PA-PH-A-01` — Utilities Selectors (`Q-GAP-3` / `Part B §5.2(2)`)** (`Option U-A` 7-segment `v3.0.0` taxonomy + `V6` `hasElectricDistribution` on `multi-utility` vs `Option U-B` 5-key calibration + `utilityGridRole`), which resolves the live `regulated-electric` / `saidi` / `rateBaseGrowth` `FIELD_SELECTOR_UNRESOLVED` contradiction before `PA-PH-A-02` (Industrials selectors) and `PA-PH-A-03..21`.
- *(Execution-order companion note per `§6.2`: **`PA-PH-A-18`** [`057` `sector.auto::AU-007` removal] remains the zero-schema-addition quick win that can accompany `PA-PH-A-01`/`PA-PH-A-02` to immediately clear `sector.auto` to `0` blockers under `v3.0.0`.)*
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.522`).

---

## 8. Recorded PA Selector Rulings — `PA-PH-A-01: APPROVED — OPTION U-A` & `PA-PH-A-02: APPROVED — OPTION I-A` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-QGAP3-SELECTORS-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§8` Decision Packet Anchor Preserved Verbatim:** `§§0–7` above remain unmodified byte-for-byte (pre-`§8` SHA-256 **`0104cab7a1988c364252110958b338ea2980d818de633c275563623880eef79e`**, `413` lines, `73,368` bytes).

### 8.1 `PA-PH-A-01: APPROVED — OPTION U-A` (Utilities Selectors — `sector.utilities` · `IES-012`)

1. **Approved Canonical Utilities Classifications (`7`-Segment `v3.0.0` Taxonomy):**
   - Replaces coarse `regulated-electric` in the governed `v3.0.0` calibration/qualification track (`utilities-calibration-3.0.0.json`, `mapping.ts`, and `v3.0.0` guard rules; `v1.0.0` and Stage-2 `v2.0.0` `5`-segment enums untouched) with **`7` unambiguous segments** (the 3 regulated-electric subsegments initially inherit `regulated-electric` pillar weights `[0.30, 0.20, 0.15, 0.20, 0.10, 0.05]`, `leverageAlert: 6.0` per `FROZEN_CALIBRATION_CHANGE_POLICY.md`):
     1. `electric-distribution` *(normalized aliases: `discom`, `electricity-distribution`, `regulated-distribution`)*
     2. `electric-transmission` *(normalized aliases: `transmission`, `power-transmission`, `regulated-transmission`)*
     3. `regulated-generation` *(normalized aliases: `generation`, `power-generation`)*
     4. `gas-distribution`
     5. `water-utilities`
     6. `ipp-merchant` *(normalized aliases: `merchant`, `unregulated`, `merchant-generation`, `ipp`)*
     7. `multi-utility`
2. **`SAIDI` & `rateBaseGrowth` Applicability Matrix (`v3.0.0`):**
   - `electric-distribution`: `rateBaseGrowth` **APPLICABLE (`REQUIRED`)**; `saidi` **APPLICABLE (`REQUIRED`)**.
   - `electric-transmission`, `regulated-generation`, `gas-distribution`, `water-utilities`: `rateBaseGrowth` **APPLICABLE (`REQUIRED`)**; `saidi` **NOT_APPLICABLE** (`quality = r1h2e((0.40 * sOm + 0.30 * sFfo) / 0.70)`).
   - `ipp-merchant`: `rateBaseGrowth` **NOT_APPLICABLE** (`Candidate 24-B`: omit `growth` pillar, `÷ 0.75`); `saidi` **NOT_APPLICABLE** (`quality = r1h2e((0.40 * sOm + 0.30 * sFfo) / 0.70)`).
   - `multi-utility`: `rateBaseGrowth` **APPLICABLE (`REQUIRED`)**; `saidi` governed strictly by V6 `hasElectricDistribution` below.
3. **Unresolved Legacy Selector Treatment:**
   - Bare ambiguous **`regulated-electric`** remains **`FIELD_SELECTOR_UNRESOLVED` (`SELECTOR_UNRESOLVED`)** under `v3.0.0` unless disambiguated into `electric-distribution`, `electric-transmission`, or `regulated-generation` (preventing transcos/gencos from being forced into SAIDI and preventing DISCOMs from bypassing SAIDI).
   - Preserved `v1.0.0` and Stage-2 `v2.0.0` (`5`-segment closed vocabulary `regulated-electric | gas-distribution | water-utilities | ipp-merchant | multi-utility` and `70 / 70` SHA-1 pins) remain **100% untouched**.
4. **V6 `hasElectricDistribution` Rule (`multi-utility` Disambiguation):**
   - Additive V6 `IssuerRecord` attribute **`hasElectricDistribution?: boolean | null`** (registered in `ISSUER_ATTRIBUTES_INTRODUCED_BY_V6` in `fundamentals/types.ts` and rejected on `V1`–`V5` datasets via `assertDatasetItemsSupported()`):
     - `segment === 'multi-utility'` with `hasElectricDistribution === true` -> `saidi` **APPLICABLE (`REQUIRED`)**.
     - `segment === 'multi-utility'` with `hasElectricDistribution === false` -> `saidi` **NOT_APPLICABLE** (`quality = (0.40 * sOm + 0.30 * sFfo) / 0.70`, explicit `PA-B4-NA-GUARD` declaration required).
     - `segment === 'multi-utility'` with `hasElectricDistribution === undefined | null` -> fails closed as **`FIELD_SELECTOR_UNRESOLVED`** (no silent exemption).

### 8.2 `PA-PH-A-02: APPROVED — OPTION I-A` (Industrials Selectors — `sector.industrials` · `IES-014`)

1. **Strict Orthogonality Between `subsegment` and `archetype`:**
   - Industry vertical **`subsegment`** (`capital-goods | aero-defense | transportation | eandc | electrical-equipment | diversified`, plus optional `industrial-distribution` if standalone multi-line traders require a separate vertical) and business-model **`archetype`** (`oem | aftermarket | epc | distributor | diversified`) remain **strictly orthogonal**.
   - Cross-contaminating `archetype` literals (`oem`, `aftermarket`, `epc`, `distributor`) are barred from `notApplicableSubsectors`; invalid `subsegment` tokens fail closed (`FIELD_SELECTOR_UNRESOLVED`).
2. **`logistics` Normalization:**
   - **`logistics`** is normalized as a canonical alias/member of **`transportation`** (`[0.25, 0.15, 0.25, 0.20, 0.10, 0.05]`, `leverageAlert: 3.5`) in `v3.0.0`, resolving orphan `logistics` `FIELD_SELECTOR_UNRESOLVED` failures cleanly.
3. **`distributor` Archetype Handling (and `trading` Scope):**
   - **`distributor`** is governed **strictly on `archetype`** (`archetype === 'distributor'`), never as a `subsegment` literal. Industrial equipment distributors/traders register under their industry vertical `subsegment` (or `industrial-distribution` if standalone trading vertical is added in `v3.0.0`) paired with **`archetype: 'distributor'`**.
4. **`SUBSECTOR_OR_ARCHETYPE` Applicability Rules (`v3.0.0`; `v1.0.0` & Stage-2 `v2.0.0` `['backlog']`-Only Guard Preserved):**
   - `FieldApplicability` (`qualification/types.ts` + `resolve.ts` + `v3.0.0` guard rules) upgrades to **`SUBSECTOR_OR_ARCHETYPE`**, evaluating `issuer.subSegment` and `issuer.archetype` independently:
     - **`backlog` (`IM-006`) & `orderGrowth` (`IM-010`, paired):** **`NOT_APPLICABLE`** iff `subsegment ∈ {transportation}` *(incl. normalized `logistics`)* **OR** `archetype === 'distributor'` *(incl. `trading`/`industrial-distribution` if added)*; **APPLICABLE (`REQUIRED`)** otherwise. When both `backlog` and `orderGrowth` resolve `NOT_APPLICABLE`, `growth` renormalizes to **`1.00 * IM-002 (revenueGrowth)`**.
     - **`aftermarketShare` (`IM-008`, restored for `v3.0.0` while kept excluded from frozen `v2.0.0`):** **`NOT_APPLICABLE`** iff `subsegment ∈ {eandc, transportation}` *(incl. `logistics`)* **OR** `archetype === 'epc'` (renormalizing `quality` over `IM-011` + `execution`); **APPLICABLE (`REQUIRED`)** when `subsegment ∈ {capital-goods, aero-defense, electrical-equipment, diversified}` AND `archetype ∈ {oem, aftermarket, distributor, diversified}`.
   - *(Cross-reference boundary: pending `PA-PH-A-16` [`042` `projectRiskExposure`] stays **`PENDING PA RULING`**; if Option A conditional replacement is later selected, it adopts the same orthogonal `SUBSECTOR_OR_ARCHETYPE` selector pattern `subsegment === 'eandc' || archetype === 'epc'`.)*

### 8.3 Strict Policy-Only Boundaries, Preserved Baselines & Next Pending PA Decision

- **Policy-Only Boundary (`0` Implementation Authority):** `PA-PH-A-01: APPROVED — OPTION U-A` and `PA-PH-A-02: APPROVED — OPTION I-A` close `Q-GAP-3` policy definitions under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + `v3.0.0`) charter only. They grant **ZERO implementation authority** (`0` edits to `src/**`, `tests/**`, schemas, calibrations, `EngineRegistry.ts`, or `mapping.ts`).
- **Updated Phase A Matrix Posture (`22` Identifiers):** **`3` Approved** (`PA-PH-A-00: Option A1`, `PA-PH-A-01: Option U-A`, `PA-PH-A-02: Option I-A`), **`16` Active Rows Pending PA Ruling** (`PA-PH-A-03..12`, `PA-PH-A-16..21`), **`3` Reserved** (`PA-PH-A-13..15`).
- **Preserved Baselines (`100%` Unmodified):** `v1.0.0` / `A13`, **`70 / 70` Stage-2 SHA-1 pins**, all `8 / 8` `CERTIFIED_ENGINES_V2` entries (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, and `Part B §5.2` remain strictly intact.
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-03` — Common `FCF_YIELD_MCAP_PCT` (`022 energy::fcfYield`, `040 industrials::fcfYield`, plus shared non-B4 `032 consumer::fcfYield` & `045 technology::fcfYield`)** — **Recommended Ruling: `APPROVE`** (`100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (R6_Price × SHARES_OUTSTANDING)`, closing `SHARES_OUTSTANDING` only [no `DILUTED_SHARES` proxy], `CAPITAL_EXPENDITURE >= 0` subtracted, signed negative FCF preserved into lowest `<0` band, R-6 `'INR'` & corporate-action guards, plus dedicated `EM-FCF-YIELD` bands `[<0:40, 0-3:60, 3-6:75, >6:90]` in `energy-calibration-3.0.0.json`; note `PA-PH-A-18` [`057` `AU-007` removal] remains available in parallel per `§6.2`).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.523`).

---

## 9. Recorded PA Methodology Ruling — `PA-PH-A-03: APPROVED — Common FCF Yield Derivation (FCF_YIELD_MCAP_PCT)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA03-FCF-YIELD-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§9` Decision Packet Anchor Preserved Verbatim:** `§§0–8` above remain unmodified byte-for-byte (pre-`§9` SHA-256 **`b1b20622c47d6a03b09e8ab181f745785cab8093e8c80e4fde6300797b19caa2`**, `471` lines, `82,127` bytes).

### 9.1 Approved Policy (`PA-PH-A-03: APPROVED — Common FCF Yield Derivation (FCF_YIELD_MCAP_PCT)`)

Applies across `022` `sector.energy::fcfYield`, `040` `sector.industrials::fcfYield`, and shared non-Batch-4 `032` `sector.consumer::fcfYield` & `045` `sector.technology::fcfYield` under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter (`052` `sector.telecom::TL-006` remains governed separately under pending `PA-PH-A-04`):

1. **Formula:**
   `100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (R6_Price × SHARES_OUTSTANDING)`
2. **Release / Schema Scope:** Apply the derivation under **`IIPS_INVESTMENT_FUNDAMENTALS_V6`** and governed **`v3.0.0`**.
3. **Share-Count Requirement:** Require **`SHARES_OUTSTANDING`**; do **not** use `DILUTED_SHARES` as a fallback.
4. **Capital Expenditure Sign Discipline:** Subtract non-negative **`CAPITAL_EXPENDITURE`**.
5. **Negative Free Cash Flow Handling:** Preserve signed negative free cash flow and assign it to the lowest **`<0`** scoring band.
6. **Price & Alignment Guardrails:** Enforce **R-6 `INR`** currency qualification and **corporate-action share/price alignment guards**.
7. **Energy Calibration Bands (`energy-calibration-3.0.0.json`):** Add dedicated **`EM-FCF-YIELD`** calibration bands in **`energy-calibration-3.0.0.json`**:
   - **`<0`:** `40`
   - **`0–3`:** `60`
   - **`3–6`:** `75`
   - **`>6`:** `90`

### 9.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-03` is a **policy approval only** under the `PA-PH-A-00: Option A1` charter. **Implementation authority remains ZERO unless separately granted** (`0` edits to `src/**`, `tests/**`, schemas, calibrations, `EngineRegistry.ts`, or `mapping.ts`).
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00: Option A1`, `PA-PH-A-01: Option U-A`, `PA-PH-A-02: Option I-A`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, and `Part B §5.2` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`4` Approved:** `PA-PH-A-00: Option A1` (`Charter`), `PA-PH-A-01: Option U-A` (`Utilities Selectors`), `PA-PH-A-02: Option I-A` (`Industrials Selectors`), **`PA-PH-A-03: Common FCF Yield Derivation (FCF_YIELD_MCAP_PCT)`**
  - **`15` Active Rows Pending PA Ruling:** `PA-PH-A-04..12`, `PA-PH-A-16..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-04` — Telecom `TELECOM_FCF_YIELD_MCAP_PCT` (`052` `sector.telecom::TL-006`)** — **Recommended Ruling: `APPROVE`** (extend the common FCF formula by subtracting `V6` `LEASE_PRINCIPAL_PAID` [`100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE − LEASE_PRINCIPAL_PAID) ÷ (R6_Price × SHARES_OUTSTANDING)` with spectrum/license capex in `CAPITAL_EXPENDITURE`, `SHARES_OUTSTANDING` only, `bound NIL_BY_DISCLOSURE` `CF/CASH_FLOW` support] and recalibrate `TL-006` bands to `<0: 40, 0-3: 60, 3-6: 75, >=6: 90` in `telecommunications-calibration-3.0.0.json`; `PA-PH-A-18` [`057` `sector.auto::AU-007` removal] remains available in parallel per `§6.2`).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.524`).

---

## 10. Recorded PA Methodology Ruling — `PA-PH-A-04: APPROVED — Telecom FCF Yield (TELECOM_FCF_YIELD_MCAP_PCT)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA04-TELECOM-FCF-YIELD-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§10` Decision Packet Anchor Preserved Verbatim:** `§§0–9` above remain unmodified byte-for-byte (pre-`§10` SHA-256 **`392001b1f23dbfa9a53037ea1481eab680bf99b41110025ec844f510a4febd87`**, `506` lines, `86,211` bytes).

### 10.1 Approved Policy (`PA-PH-A-04: APPROVED — Telecom FCF Yield (TELECOM_FCF_YIELD_MCAP_PCT)`)

Scope: **`052` `sector.telecom::TL-006`**, under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter, extending — not replacing — the common derivation approved in `PA-PH-A-03`:

1. **Scope / Release:** Apply the derivation under **`IIPS_INVESTMENT_FUNDAMENTALS_V6`** and governed **`v3.0.0`** for **`sector.telecom::TL-006`** (input `052`).
2. **Approved Derivation (exact):**
   `100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE − LEASE_PRINCIPAL_PAID) ÷ (R6_Price × SHARES_OUTSTANDING)`
   Free cash flow is struck **after both** capital expenditure **and** `LEASE_PRINCIPAL_PAID`; **spectrum / licence outflows are accounted for inside `CAPITAL_EXPENDITURE`** (they are not a separate deduction term and must not be double-counted).
3. **Share-Count Requirement:** Require **`SHARES_OUTSTANDING`**; do **not** use `DILUTED_SHARES` as a fallback.
4. **NIL-Binding Semantics (`NIL_BY_DISCLOSURE`):** Require **`V6` `LEASE_PRINCIPAL_PAID`** support. Where the disclosure is **absent**, bind **NIL** as **`NIL_BY_DISCLOSURE`** with **`CF/CASH_FLOW`** support (cash-flow-statement basis). A missing disclosure must **never** be silently treated as zero: no implicit zero-fill, no substitution of another line item, and no silent omission of the term.
5. **Negative Free Cash Flow:** Preserve **signed negative** free cash flow and assign it to the lowest **`<0`** scoring band. (R-6 `INR` currency qualification and corporate-action share/price alignment guards apply as under `PA-PH-A-03`.)
6. **Telecom Calibration Policy (`telecommunications-calibration-3.0.0.json`):** Add dedicated telecom FCF-yield bands — **`<0`**, **`0–3`**, **`3–6`**, **`≥6`**. This ruling fixes the **band structure and boundaries only**; it does not itself fix numeric band scores, which remain subject to the calibration conventions of the governed `v3.0.0` release and any separately granted calibration authority.

### 10.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-04` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `telecommunications-calibration-3.0.0.json` band scores, **no** `TL-006` derivation code, **no** `V6` schema or `NIL_BY_DISCLOSURE` binding change — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00: Option A1`, `PA-PH-A-01: Option U-A`, `PA-PH-A-02: Option I-A`, `PA-PH-A-03: Common FCF Yield Derivation`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, and `Part B §5.2` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`5` Approved:** `PA-PH-A-00: Option A1` (`Charter`), `PA-PH-A-01: Option U-A` (`Utilities Selectors`), `PA-PH-A-02: Option I-A` (`Industrials Selectors`), `PA-PH-A-03: Common FCF Yield Derivation`, **`PA-PH-A-04: Telecom FCF Yield (TELECOM_FCF_YIELD_MCAP_PCT)`**
  - **`14` Active Rows Pending PA Ruling:** `PA-PH-A-05..12`, `PA-PH-A-16..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-05` — Common `PE_RATIO_X` (`028` `sector.utilities::peRatio` + non-Batch-4 `033`)** — **Recommended Ruling: `APPROVE`** (`(R6_Price × SHARES_OUTSTANDING) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS`, refuse `<= 0` earnings, dedicated `UM-PE-RATIO` bands `<12 / 12-18 / 18-25 / >25x` in Utilities `v3.0.0`; `PA-PH-A-18` [`057` `sector.auto::AU-007` removal] remains available in parallel per `§6.2`).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.419`).

---

## 11. Recorded PA Methodology Ruling — `PA-PH-A-05: APPROVED — Common PE Ratio (PE_RATIO_X)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA05-PE-RATIO-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§11` Decision Packet Anchor Preserved Verbatim:** `§§0–10` above remain unmodified byte-for-byte (pre-`§11` SHA-256 **`91e43cf34dfabfbf347b14449e9e6e4b6352165f060619e5d72e8c2ecd65df3c`**, `539` lines, `90,863` bytes).

### 11.1 Approved Policy (`PA-PH-A-05: APPROVED — Common PE Ratio (PE_RATIO_X)`)

Scope: **`IIPS_INVESTMENT_FUNDAMENTALS_V6`** and governed **`v3.0.0`**, covering Utilities input **`028`** (`sector.utilities::peRatio`) and the shared non-Batch-4 input **`033`**, under the `PA-PH-A-00: Option A1` charter:

1. **Scope:** Apply under **`IIPS_INVESTMENT_FUNDAMENTALS_V6`** and governed **`v3.0.0`**, covering Utilities input **`028`** (`sector.utilities::peRatio`) and the shared non-Batch-4 input **`033`**.
2. **Formula (exact):**
   `(R6_Price × SHARES_OUTSTANDING) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS`
3. **Share-Count Requirement:** Require **`SHARES_OUTSTANDING`**; do **not** introduce a diluted-shares (`DILUTED_SHARES`) fallback.
4. **Refusal Behavior:** Refuse the calculation when **`NET_PROFIT_ATTRIBUTABLE_TO_OWNERS <= 0`** — the ratio must not be produced, and **no positive PE score may be derived from zero or negative earnings** (no sign-flip, no absolute-value, no floor substitution, no `N/A`-to-neutral scoring).
5. **Utilities Calibration Policy (`UM-PE-RATIO`):** Add dedicated Utilities **`UM-PE-RATIO`** calibration bands in the `v3.0.0` calibration — **`<12x`**, **`12–18x`**, **`18–25x`**, **`>25x`**. **No numeric band scores are inferred or added by this ruling**; any band scores require separate authorization.

### 11.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-05` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `UM-PE-RATIO` band scores, **no** `PE_RATIO_X` derivation code, and **no** `V6` schema change — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00: Option A1`, `PA-PH-A-01: Option U-A`, `PA-PH-A-02: Option I-A`, `PA-PH-A-03: Common FCF Yield Derivation`, `PA-PH-A-04: Telecom FCF Yield`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, and `Part B §5.2` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`6` Approved:** `PA-PH-A-00: Option A1` (`Charter`), `PA-PH-A-01: Option U-A` (`Utilities Selectors`), `PA-PH-A-02: Option I-A` (`Industrials Selectors`), `PA-PH-A-03: Common FCF Yield Derivation`, `PA-PH-A-04: Telecom FCF Yield`, **`PA-PH-A-05: Common PE Ratio (PE_RATIO_X)`**
  - **`13` Active Rows Pending PA Ruling:** `PA-PH-A-06..12`, `PA-PH-A-16..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-06` — Common `EV_TO_TRAILING_EBITDA_X` & `ROCE_CLOSING_PCT` (`020`, `023`, `060`, `062`)** — **Recommended Ruling: `APPROVE`** (bind `energy::evEbitda` `023` & `materials::MM-008` `062` to the existing `EV_TO_TRAILING_EBITDA_X` with dedicated/subsegment `v3.0.0` bands [`steel/aluminium` vs `cement` vs `diversified`]; bind `energy::roce` `020` & `materials::MM-004` `060` to the existing `ROCE_CLOSING_PCT` with `EM-ROCE` and cyclical `MM-004` `<8 / 8-14 / 14-20 / >=20%` bands; closes `4` Batch 5 `HOLD` items and needs an `allowClosingBalanceRatioDerivations` policy acknowledgment; `PA-PH-A-18` [`057` `sector.auto::AU-007` removal] remains available in parallel per `§6.2`).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.421`).

---

## 12. Recorded PA Methodology Ruling — `PA-PH-A-06: APPROVED — Common EV/EBITDA and ROCE Metric Bindings` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA06-EV-EBITDA-ROCE-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§12` Decision Packet Anchor Preserved Verbatim:** `§§0–11` above remain unmodified byte-for-byte (pre-`§12` SHA-256 **`c1a653c7555d6d93200886738692716f075c5cb2e51514ded230d366c9aa5b63`**, `570` lines, `95,065` bytes).

### 12.1 Approved Policy (`PA-PH-A-06: APPROVED — Common EV/EBITDA and ROCE Metric Bindings`)

Under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter:

1. **EV / Trailing EBITDA**
   - Bind Energy **`evEbitda`** (input `023`) and Materials **`MM-008`** (input `062`) to the **existing** `EV_TO_TRAILING_EBITDA_X` metric.
   - Define dedicated **`v3.0.0` calibration bands appropriate to the `steel/aluminium`, `cement`, and `diversified` materials subsegments**.
   - **Preserve sector/subsegment applicability and the existing metric semantics.**
2. **ROCE**
   - Bind Energy **`roce`** (input `020`) and Materials **`MM-004`** (input `060`) to the **existing** `ROCE_CLOSING_PCT` metric.
   - Use the **`EM-ROCE`** calibration for Energy.
   - Define Materials **`MM-004` cyclical calibration bands: `<8%`, `8–14%`, `14–20%`, `≥20%`**.
3. **Closing-Balance Derivations**
   - Record the **policy acknowledgment for `allowClosingBalanceRatioDerivations`** where required by these approved metric bindings.
   - **Preserve the existing closing-balance denominator semantics; do not substitute average balances.**
4. **Batch 5 Scope Addressed:** this ruling addresses the **four Batch 5 `HOLD` inputs — `020`, `023`, `060`, `062`**.
5. **Numeric Scope Limit:** **no numeric calibration scores are inferred beyond those already explicitly specified in this approved policy**; any other band scores require separate authorization.

### 12.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-06` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `EV_TO_TRAILING_EBITDA_X` / `ROCE_CLOSING_PCT` binding code, **no** `v3.0.0` band scores, **no** `allowClosingBalanceRatioDerivations` flag change, and **no** `V6` schema change — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00: Option A1`, `PA-PH-A-01: Option U-A`, `PA-PH-A-02: Option I-A`, `PA-PH-A-03: Common FCF Yield Derivation`, `PA-PH-A-04: Telecom FCF Yield`, `PA-PH-A-05: Common PE Ratio`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, and `Part B §5.2` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`7` Approved:** `PA-PH-A-00: Option A1` (`Charter`), `PA-PH-A-01: Option U-A` (`Utilities Selectors`), `PA-PH-A-02: Option I-A` (`Industrials Selectors`), `PA-PH-A-03: Common FCF Yield Derivation`, `PA-PH-A-04: Telecom FCF Yield`, `PA-PH-A-05: Common PE Ratio`, **`PA-PH-A-06: Common EV/EBITDA and ROCE Metric Bindings`**
  - **`12` Active Rows Pending PA Ruling:** `PA-PH-A-07..12`, `PA-PH-A-16..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-07` — Insurance `IM-007` (`003`)** — **Recommended Ruling: `APPROVE`** (add `IM_EXPENSE_RATIO_PCT` in `V6` on the IRDAI `L-22`/`NL-30` Total EoM basis `(OpEx + Comm) ÷ GWP`, and formalize the `IM-007` scoring curve in `insurance-calibration-3.0.0.json`; unblocks `100%` of `sector.insurance`; `PA-PH-A-18` [`057` `sector.auto::AU-007` removal] remains available in parallel per `§6.2`).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.423`).

---

## 13. Recorded PA Methodology Ruling — `PA-PH-A-07: APPROVED — Insurance Expense Ratio (IM_EXPENSE_RATIO_PCT)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA07-INSURANCE-EXPENSE-RATIO-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§13` Decision Packet Anchor Preserved Verbatim:** `§§0–12` above remain unmodified byte-for-byte (pre-`§13` SHA-256 **`383342e80c4eae2543ccf9fcfa7861830d0e6988aa390ee6c4b6512c0b96f12e`**, `608` lines, `99,283` bytes).

### 13.1 Approved Policy (`PA-PH-A-07: APPROVED — Insurance Expense Ratio (IM_EXPENSE_RATIO_PCT)`)

Under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter, governing Insurance input **`003`** (`sector.insurance::IM-007`):

1. **Schema Addition:** Add **`IM_EXPENSE_RATIO_PCT`** to **`IIPS_INVESTMENT_FUNDAMENTALS_V6`**.
2. **Reporting Basis:** Use the **IRDAI `L-22` / `NL-30` Total EoM basis**.
3. **Metric Definition (exact):**
   `(Operating Expenses + Commission) ÷ Gross Written Premium × 100`
4. **Scoring Curve:** Formalize the **`IM-007`** scoring curve in **`insurance-calibration-3.0.0.json`**.
5. **Blocker Closure:** This ruling **resolves the Insurance `IM-007` policy blocker** (the sole remaining Batch 5/6 blocker for `sector.insurance`).

**Numeric Scope Limit:** no calibration thresholds or numeric scores beyond those explicitly contained in the approved proposal are created by this ruling. Any curve detail not specified in the approved text — including band boundaries and band scores — **remains unspecified and requires supporting evidence or a separate authority decision**; nothing may be inferred, defaulted, or back-filled.

### 13.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-07` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `IM_EXPENSE_RATIO_PCT` schema addition, **no** `IM-007` curve entries or scores in `insurance-calibration-3.0.0.json`, and **no** binding code — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00: Option A1`, `PA-PH-A-01: Option U-A`, `PA-PH-A-02: Option I-A`, `PA-PH-A-03: Common FCF Yield Derivation`, `PA-PH-A-04: Telecom FCF Yield`, `PA-PH-A-05: Common PE Ratio`, `PA-PH-A-06: Common EV/EBITDA and ROCE Metric Bindings`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, and `Part B §5.2` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`8` Approved:** `PA-PH-A-00: Option A1` (`Charter`), `PA-PH-A-01: Option U-A` (`Utilities Selectors`), `PA-PH-A-02: Option I-A` (`Industrials Selectors`), `PA-PH-A-03: Common FCF Yield Derivation`, `PA-PH-A-04: Telecom FCF Yield`, `PA-PH-A-05: Common PE Ratio`, `PA-PH-A-06: Common EV/EBITDA and ROCE Metric Bindings`, **`PA-PH-A-07: Insurance Expense Ratio (IM_EXPENSE_RATIO_PCT)`**
  - **`11` Active Rows Pending PA Ruling:** `PA-PH-A-08..12`, `PA-PH-A-16..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-08` — Capital Markets `CM-001` (`004`)** — **Recommended Ruling: `APPROVE` under the `Part B §5.2(3)` override** (keep `CM_AUM` in `INR_CRORE` on FY-end Q4 `QAAuM` from AMC SEBI filings with **no** `amfiindia.com` scraping; replace `bandShare` with `INR_CRORE` AUM bands in `capital-markets-calibration-3.0.0.json`; authorize `NA` on non-AMC subsegments where `franchise = 100% CM-006`), which unblocks `100%` of `sector.capital-markets` and **requires an explicit PA override of `Part B §5.2(3)`**; `PA-PH-A-18` [`057` `sector.auto::AU-007` removal] remains available in parallel per `§6.2`.
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.424`).

---

## 14. Recorded PA Methodology Ruling — `PA-PH-A-08: APPROVED — Capital Markets AUM (CM-001, input 004), including explicit override of Part B §5.2(3)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA08-CAPITAL-MARKETS-AUM-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§14` Decision Packet Anchor Preserved Verbatim:** `§§0–13` above remain unmodified byte-for-byte (pre-`§14` SHA-256 **`46f6c2cae361d7d8dad142800c1794f871f7e0a53a5fa042b089cdc60b14b8af`**, `641` lines, `103,529` bytes).

### 14.1 Approved Policy (`PA-PH-A-08: APPROVED — Capital Markets AUM (CM-001)`)

Under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter, governing Capital Markets input **`004`** (`sector.capital-markets::CM-001`):

1. **Metric Retention:** Retain **`CM_AUM`** in **`INR_CRORE`**.
2. **Authoritative AUM Basis:** Use **FY-end Q4 `QAAuM`** (Quarterly Average AUM) from **AMC SEBI filings** as the authoritative AUM basis.
3. **Source Prohibition:** Do **not** scrape **`amfiindia.com`**.
4. **Calibration Replacement:** Replace **`bandShare`** with **INR-crore AUM bands** in **`capital-markets-calibration-3.0.0.yaml` / `.json`**.
5. **`NOT_APPLICABLE` Authorization:** Authorize **`NA`** for **non-AMC subsegments only where `franchise = 100% CM-006`**.
6. **Explicit `Part B §5.2(3)` Override:** Record the **explicit override of `Part B §5.2(3)`**, as approved — i.e. the `§5.2(3)` constraint that `NOT_APPLICABLE` rules must never bypass `ALWAYS`-governed `REQUIRED` fields (which named `sector.capital-markets::CM-001`) is overridden for `CM-001` to exactly the extent of item 5 above, and for no other field, sector, or purpose.

**Numeric Scope Limit:** no AUM band boundaries or band scores are invented by this ruling. Band boundaries and band scores are **not specified** in the approved text and therefore **require supporting evidence or a separate authority decision**; the illustrative figures discussed earlier in this packet (`§4`, `§6.1`) are **illustrative only** and are not approved values. Likewise, the exact non-AMC subsegment enumeration is **not restated** by this approval: it is bounded strictly by the approved condition `franchise = 100% CM-006` and any subsegment list requires evidence-based confirmation under a separate decision.

### 14.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-08` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `bandShare` replacement or INR-crore band values in `capital-markets-calibration-3.0.0.yaml`/`.json`, **no** `CM-001` `NOT_APPLICABLE` mapping/`renorm` implementation, and **no** `V6`/schema change — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00: Option A1`, `PA-PH-A-01: Option U-A`, `PA-PH-A-02: Option I-A`, `PA-PH-A-03`, `PA-PH-A-04`, `PA-PH-A-05`, `PA-PH-A-06`, `PA-PH-A-07`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, `Part B §5.2(1)`, `§5.2(2)`, `§5.2(4)` (only `§5.2(3)` is overridden, and only for `CM-001`), and `Part B §5.3` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`9` Approved:** `PA-PH-A-00: Option A1`, `PA-PH-A-01: Option U-A`, `PA-PH-A-02: Option I-A`, `PA-PH-A-03: Common FCF Yield Derivation`, `PA-PH-A-04: Telecom FCF Yield`, `PA-PH-A-05: Common PE Ratio`, `PA-PH-A-06: Common EV/EBITDA and ROCE Metric Bindings`, `PA-PH-A-07: Insurance Expense Ratio`, **`PA-PH-A-08: Capital Markets AUM (CM-001) with explicit Part B §5.2(3) override`**
  - **`10` Active Rows Pending PA Ruling:** `PA-PH-A-09..12`, `PA-PH-A-16..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-09` — Utilities `ffoDebt` (`025`)** — **Recommended Ruling: `APPROVE`** (add `V6` `OCF_BEFORE_WORKING_CAPITAL`, derive `FFO_TO_GROSS_DEBT_PCT` as `(OCF_BEFORE_WC − INCOME_TAX_PAID − INTEREST_PAID) ÷ GROSS_DEBT`, and **refuse `GROSS_DEBT <= 0`** as `FIELD_ZERO_DENOMINATOR`; preserves Ind AS 7 cash-flow precision across `23.5%–32.5%` of `sector.utilities` while blocking debt-free false `90` scores; triggers a `V6` line item; `PA-PH-A-18` [`057` `sector.auto::AU-007` removal] remains available in parallel per `§6.2`).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.425`).

---

## 15. Recorded PA Methodology Ruling — `PA-PH-A-09: APPROVED — Utilities FFO / Gross Debt (ffoDebt, input 025)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA09-UTILITIES-FFO-DEBT-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§15` Decision Packet Anchor Preserved Verbatim:** `§§0–14` above remain unmodified byte-for-byte (pre-`§15` SHA-256 **`b6947a4ab37e7772ffec362d70c8307f66e0f03c211a9015c4d4ae2bc1404bf3`**, `674` lines, `108,415` bytes).

### 15.1 Approved Policy (`PA-PH-A-09: APPROVED — Utilities FFO / Gross Debt (ffoDebt)`)

Under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter, governing Utilities input **`025`** (`sector.utilities::ffoDebt`):

1. **Schema Addition:** Add **`OCF_BEFORE_WORKING_CAPITAL`** to **`IIPS_INVESTMENT_FUNDAMENTALS_V6`**.
2. **Metric Definition (exact):**
   `FFO_TO_GROSS_DEBT_PCT` = `(OCF_BEFORE_WORKING_CAPITAL − INCOME_TAX_PAID − INTEREST_PAID) ÷ GROSS_DEBT × 100`
3. **Cash-Flow Precision:** Preserve **Ind AS 7 cash-flow precision** and the **approved treatment of income tax and interest paid** (both deducted exactly as specified above).
4. **Zero-Denominator Refusal:** If **`GROSS_DEBT <= 0`**, refuse the calculation with **`FIELD_ZERO_DENOMINATOR`**.
5. **Blocker Closure:** This ruling **resolves the Utilities `ffoDebt` policy blocker**.

**Numeric / Adjustment Scope Limit:** no additional adjustments, fallbacks, scoring bands or numeric scores are inferred beyond the approved proposal. Any detail not specified in the approved text — including band boundaries, band scores, and any treatment of zero or negative FFO — **remains unspecified and requires supporting evidence or a separate authority decision**; nothing may be defaulted or back-filled.

### 15.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-09` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `OCF_BEFORE_WORKING_CAPITAL` schema addition, **no** `FFO_TO_GROSS_DEBT_PCT` derivation or `FIELD_ZERO_DENOMINATOR` guard, and **no** Utilities `v3.0.0` calibration entries — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00` … `PA-PH-A-08`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, `Part B §5.2(1)`, `§5.2(2)`, `§5.2(4)` (only `§5.2(3)` was overridden, and only for `CM-001`), and `Part B §5.3` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`10` Approved:** `PA-PH-A-00: Option A1`, `PA-PH-A-01: Option U-A`, `PA-PH-A-02: Option I-A`, `PA-PH-A-03`, `PA-PH-A-04`, `PA-PH-A-05`, `PA-PH-A-06`, `PA-PH-A-07`, `PA-PH-A-08`, **`PA-PH-A-09: Utilities FFO / Gross Debt (ffoDebt)`**
  - **`9` Active Rows Pending PA Ruling:** `PA-PH-A-10..12`, `PA-PH-A-16..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-10` — Utilities `omEfficiency` (`026`)** — **Recommended Ruling: `APPROVE`** (add `V6` `UM_OM_EFFICIENCY_PCT`, `OPERATOR_ENTERED`, CERC/SERC non-fuel O&M `= (Employee + R&M + A&G ex-fuel/impairment) ÷ Revenue × 100`, unblocking the remaining `sector.utilities` input [`8%–17%` composite] without conflating Schedule III provisions in `OTHER_EXPENSES`; `PA-PH-A-18` [`057` `sector.auto::AU-007` removal] remains available in parallel per `§6.2`).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.426`).

---

## 16. Recorded PA Methodology Ruling — `PA-PH-A-10: APPROVED — Utilities O&M Efficiency (omEfficiency, input 026)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA10-UTILITIES-OM-EFFICIENCY-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§16` Decision Packet Anchor Preserved Verbatim:** `§§0–15` above remain unmodified byte-for-byte (pre-`§16` SHA-256 **`6ebb1733eeac998a1c7b1a1a7989e6a739673ebceaaa9e66e670ac8e79572c03`**, `707` lines, `112,394` bytes).

### 16.1 Approved Policy (`PA-PH-A-10: APPROVED — Utilities O&M Efficiency (omEfficiency)`)

Under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter, governing Utilities input **`026`** (`sector.utilities::omEfficiency`):

1. **Schema Addition:** Add the `V6` metric **`UM_OM_EFFICIENCY_PCT`**.
2. **Source Classification:** Set its source classification to **`OPERATOR_ENTERED`**.
3. **Reporting Basis:** Apply the **CERC/SERC non-fuel O&M basis**.
4. **Metric Definition (exact):**
   `(Employee Expenses + Repairs & Maintenance + Administration & General Expenses excluding fuel and impairment) ÷ Revenue × 100`
5. **Exclusion Discipline:** Do **not** conflate **Schedule III provisions** with eligible O&M expenses in **`OTHER_EXPENSES`**.
6. **Blocker Closure:** This ruling **resolves the remaining Utilities `omEfficiency` policy blocker**.

**Numeric / Category Scope Limit:** no additional expense categories, fallbacks, scoring bands or numeric scores are inferred beyond the approved proposal. Any detail not specified in the approved text — including band boundaries, band scores, and any further category treatment — **remains unspecified and requires supporting evidence or a separate authority decision**.

### 16.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-10` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `UM_OM_EFFICIENCY_PCT` schema entry, **no** `OPERATOR_ENTERED` classification wiring, and **no** Utilities `v3.0.0` calibration entries — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00` … `PA-PH-A-09`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, `Part B §5.2(1)`, `§5.2(2)`, `§5.2(4)` (only `§5.2(3)` was overridden, and only for `CM-001`), and `Part B §5.3` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`11` Approved:** `PA-PH-A-00`, `PA-PH-A-01`, `PA-PH-A-02`, `PA-PH-A-03`, `PA-PH-A-04`, `PA-PH-A-05`, `PA-PH-A-06`, `PA-PH-A-07`, `PA-PH-A-08`, `PA-PH-A-09`, **`PA-PH-A-10: Utilities O&M Efficiency (omEfficiency)`**
  - **`8` Active Rows Pending PA Ruling:** `PA-PH-A-11..12`, `PA-PH-A-16..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-11` — Industrials `orderGrowth` (`041`)** — **Recommended Ruling: `APPROVE`** (add `V6` `IN_ORDER_INTAKE` in `INR_CRORE` — net of cancellations, binding value only, consolidated scope — plus `IN_ORDER_GROWTH_YOY_PCT`, and the paired `NA` treatment with `backlog` approved in `PA-PH-A-02`, so that `growth = 100% revenueGrowth` when both are `NA`; unblocks `sector.industrials::orderGrowth` while keeping `transportation` / `distributor` coherent; `PA-PH-A-18` [`057` `sector.auto::AU-007` removal] remains available in parallel per `§6.2`).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.427`).

---

## 17. Recorded PA Methodology Ruling — `PA-PH-A-11: APPROVED — Industrials Order Growth (orderGrowth, input 041)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA11-INDUSTRIALS-ORDER-GROWTH-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§17` Decision Packet Anchor Preserved Verbatim:** `§§0–16` above remain unmodified byte-for-byte (pre-`§17` SHA-256 **`e5255c472aef6f8ca8f6fc08798af47a18413b9c830067bddb71d471bc44c234`**, `741` lines, `116,374` bytes).

### 17.1 Approved Policy (`PA-PH-A-11: APPROVED — Industrials Order Growth (orderGrowth)`)

Under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter, governing Industrials input **`041`** (`sector.industrials::orderGrowth`):

1. **Schema Addition — `V6` field `IN_ORDER_INTAKE`:**
   - **Unit:** `INR_CRORE`
   - **Net of cancellations**
   - **Binding order value only**
   - **Consolidated scope**
2. **Schema/Metric Addition — `V6` metric `IN_ORDER_GROWTH_YOY_PCT`,** computed on the **approved order-intake basis** (i.e. the `IN_ORDER_INTAKE` basis defined in item 1).
3. **Paired `NA` Treatment (as already approved under `PA-PH-A-02`):**
   - Where **both** `orderGrowth` and `backlog` are `NA` for the **approved `transportation` / `distributor` cases**, growth uses **`100% revenueGrowth`**.
   - **Preserve the existing `PA-PH-A-02` applicability rules and the subsegment/archetype distinctions** (`logistics` → `transportation`; `distributor` governed strictly on `archetype === 'distributor'`; `SUBSECTOR_OR_ARCHETYPE` evaluation unchanged).
4. **Blocker Closure:** This ruling **resolves the Industrials `orderGrowth` policy blocker**.

**Numeric / Category Scope Limit:** no additional order categories, cancellation rules, fallback sources, scoring bands or numeric scores are inferred beyond the approved proposal. Any detail not specified in the approved text — including band boundaries, band scores, additional order categories, or refined cancellation treatment — **remains unspecified and requires supporting evidence or a separate authority decision**.

### 17.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-11` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `IN_ORDER_INTAKE` / `IN_ORDER_GROWTH_YOY_PCT` schema entries, **no** `NA`/`renorm` implementation, and **no** Industrials `v3.0.0` calibration entries — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00` … `PA-PH-A-10`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, `Part B §5.2(1)`, `§5.2(2)`, `§5.2(4)` (only `§5.2(3)` was overridden, and only for `CM-001`), and `Part B §5.3` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`12` Approved:** `PA-PH-A-00`, `PA-PH-A-01`, `PA-PH-A-02`, `PA-PH-A-03`, `PA-PH-A-04`, `PA-PH-A-05`, `PA-PH-A-06`, `PA-PH-A-07`, `PA-PH-A-08`, `PA-PH-A-09`, `PA-PH-A-10`, **`PA-PH-A-11: Industrials Order Growth (orderGrowth)`**
  - **`7` Active Rows Pending PA Ruling:** `PA-PH-A-12`, `PA-PH-A-16..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-12` — Telecom `TL-002` (`050`)** — **Recommended Ruling: `APPROVE`** (keep `TL_SUBSCRIBERS` in `COUNT`; adopt explicit `COUNT`/millions bands in `telecommunications-calibration-3.0.0.json` from issuer Reg 30 filings with **no** `trai.gov.in` scraping; **remove `TL-002` from `valuation`** so `valuation = 100% TL-008`; scope `NA` only if non-carrier subsegments are added; fixes scale and valuation contamination across `13.25%–16.0%` of `sector.telecom`; `PA-PH-A-18` [`057` `sector.auto::AU-007` removal] remains available in parallel per `§6.2`).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.428`).

---

## 18. Recorded PA Methodology Ruling — `PA-PH-A-12: APPROVED — Telecom Subscribers (TL-002, input 050)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA12-TELECOM-SUBSCRIBERS-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§18` Decision Packet Anchor Preserved Verbatim:** `§§0–17` above remain unmodified byte-for-byte (pre-`§18` SHA-256 **`c72809142126c5cf9d4387370970fdd962a61d4e5dc00832510336e8ea6ea9c5`**, `778` lines, `120,741` bytes).

### 18.1 Approved Policy (`PA-PH-A-12: APPROVED — Telecom Subscribers (TL-002)`)

Under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter, governing Telecom input **`050`** (`sector.telecom::TL-002`):

1. **Metric Retention:** Retain **`TL_SUBSCRIBERS`** in **`COUNT`**.
2. **Calibration:** Adopt explicit **subscriber-count bands**, expressed in **absolute counts / millions**, in **`telecommunications-calibration-3.0.0.json`**.
3. **Authoritative Source:** Use **issuer Regulation 30 filings** as the authoritative source. Do **not** scrape **`trai.gov.in`**.
4. **Valuation Scope:** **Remove `TL-002` from the `valuation` component.**
5. **Valuation Composition:** Set **`valuation = 100% TL-008`**.
6. **`NA` Scope:** Scope **`NA` treatment only if non-carrier subsegments are introduced** (none are introduced by this ruling).
7. **Blocker Closure:** This ruling **resolves the Telecom `TL-002` policy blocker**.

**Numeric Scope Limit:** no subscriber band boundaries or numeric band scores are invented by this ruling. Boundaries and scores are **unspecified** and **require supporting evidence or a separate authority decision**; the band *expression* (absolute counts / millions) is approved, the band *values* are not.

### 18.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-12` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** subscriber band values in `telecommunications-calibration-3.0.0.json`, **no** `TL-002` removal from the `valuation` pillar, **no** `valuation = 100% TL-008` renormalization code, and **no** `NA` mapping change — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00` … `PA-PH-A-11`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, `Part B §5.2(1)`, `§5.2(2)`, `§5.2(4)` (only `§5.2(3)` was overridden, and only for `CM-001`), and `Part B §5.3` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`13` Approved:** `PA-PH-A-00`, `PA-PH-A-01`, `PA-PH-A-02`, `PA-PH-A-03`, `PA-PH-A-04`, `PA-PH-A-05`, `PA-PH-A-06`, `PA-PH-A-07`, `PA-PH-A-08`, `PA-PH-A-09`, `PA-PH-A-10`, `PA-PH-A-11`, **`PA-PH-A-12: Telecom Subscribers (TL-002)`**
  - **`6` Active Rows Pending PA Ruling:** `PA-PH-A-16..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-16` — Industrials `projectRiskExposure` (`042`, Batch 6)** — **Recommended Ruling: `Option A`** (replace with `CONTRACT_ASSETS_UNBILLED ÷ REVENUE × 100` on a `V6` balance-sheet item, strictly for `eandc` / `epc` and `NA` elsewhere with `risk = 100% IM-003`; the alternative **Option B** is global removal in `v3.0.0`; `PA-PH-A-18` [`057` `sector.auto::AU-007` removal] remains available in parallel per `§6.2`).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.429`).

---

## 19. Recorded PA Methodology Ruling — `PA-PH-A-16: APPROVED — OPTION A — Replace Industrials Project Risk Exposure (projectRiskExposure, input 042)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA16-INDUSTRIALS-PROJECT-RISK-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§19` Decision Packet Anchor Preserved Verbatim:** `§§0–18` above remain unmodified byte-for-byte (pre-`§19` SHA-256 **`8209b07fc4beabc89cc71aa4beb72c61df53e48fa486f862df179c8f75d2017e`**, `812` lines, `124,651` bytes).

### 19.1 Approved Policy (`PA-PH-A-16: APPROVED — OPTION A`)

Under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter, governing Industrials input **`042`** (`sector.industrials::projectRiskExposure`):

1. **New `V6` Balance-Sheet Item:** Add **`CONTRACT_ASSETS_UNBILLED`**.
2. **Metric Definition:** `projectRiskExposure` = **`CONTRACT_ASSETS_UNBILLED ÷ REVENUE × 100`**.
3. **Scoped Applicability (Positive):** Apply the metric **strictly to Industrials `eandc` / `epc` businesses**.
4. **Scoped Applicability (Negative):** Mark the metric **`NOT_APPLICABLE` for all other Industrials subsegments**.
5. **`NA` Fallback Definition:** For those `NOT_APPLICABLE` cases, **`risk = 100% IM-003`**.
6. **Retention:** **Retain the metric in `v3.0.0`** with this scoped applicability. **`Option B` (global removal) is explicitly NOT implemented.**
7. **Numeric / Category Scope Limit:** No additional balance-sheet fields, fallback sources, applicability categories, scoring bands or numeric scores are inferred beyond the approved proposal. Any unspecified detail — including band boundaries, band scores, additional `V6` balance-sheet items, or refined `eandc` / `epc` subsegment boundaries — **requires supporting evidence or a separate authority decision**.

### 19.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-16` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `CONTRACT_ASSETS_UNBILLED` schema item, **no** `projectRiskExposure` recomputation, **no** `NOT_APPLICABLE` / subsegment gating code, and **no** `risk = 100% IM-003` renormalization — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00` … `PA-PH-A-12`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, `Part B §5.2(1)`, `§5.2(2)`, `§5.2(4)` (only `§5.2(3)` was overridden, and only for `CM-001`), and `Part B §5.3` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`14` Approved:** `PA-PH-A-00`, `PA-PH-A-01`, `PA-PH-A-02`, `PA-PH-A-03`, `PA-PH-A-04`, `PA-PH-A-05`, `PA-PH-A-06`, `PA-PH-A-07`, `PA-PH-A-08`, `PA-PH-A-09`, `PA-PH-A-10`, `PA-PH-A-11`, `PA-PH-A-12`, **`PA-PH-A-16: Industrials projectRiskExposure (Option A)`**
  - **`5` Active Rows Pending PA Ruling:** `PA-PH-A-17..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-17` — Telecom `TL-007` (`053`, Batch 6)** — **Recommended Ruling: `Option A`** (remove `TL-007` cleanly in `Telecom v3.0.0` with `quality = 100% TL-001` until a TRAI/QoS rights and 22-LSA formula exist; the alternative **Option B** is to retain for retail MNOs only and mark `NA` for non-MNOs; `PA-PH-A-18` [`057` `sector.auto::AU-007` removal] remains available in parallel per `§6.2`).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.430`).

---

## 20. Recorded PA Methodology Ruling — `PA-PH-A-17: APPROVED — OPTION A — Remove Telecom TL-007 (input 053)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA17-TELECOM-TL007-REMOVAL-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§20` Decision Packet Anchor Preserved Verbatim:** `§§0–19` above remain unmodified byte-for-byte (pre-`§20` SHA-256 **`8f5fb2e321143ae96be995745c70fce2201a83f24785c2a2ed7b0620932eefcb`**, `844` lines, `128,620` bytes).

### 20.1 Approved Policy (`PA-PH-A-17: APPROVED — OPTION A`)

Under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter, governing Telecom input **`053`** (`sector.telecom::TL-007`, Batch 6 row):

1. **Removal:** Remove **`TL-007`** from **Telecom `v3.0.0`**.
2. **Renormalization:** Set **Telecom quality = `100% TL-001`**.
3. **No Retention / No MNO-Only Rule:** Do **not** retain `TL-007` for retail MNOs and do **not** introduce an MNO-only applicability rule.
4. **Reconsideration Condition:** Reconsider `TL-007` **only when the required TRAI/QoS rights and a supported 22-LSA formula are available**.
5. **Numeric / Category Scope Limit:** No substitute metrics, formulas, data sources, applicability categories, scoring bands or numeric scores are invented by this ruling. Any such element — including any replacement metric, any TRAI/QoS rights basis, any 22-LSA formula, and any band boundary or band score — **requires supporting evidence or a separate authority decision**.

### 20.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-17` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `TL-007` removal from the `v3.0.0` Telecom definition, **no** `quality = 100% TL-001` renormalization code, **no** MNO-gating logic, and **no** `trai.gov.in` integration — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00` … `PA-PH-A-12`, `PA-PH-A-16`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, `Part B §5.2(1)`, `§5.2(2)`, `§5.2(4)` (only `§5.2(3)` was overridden, and only for `CM-001`), and `Part B §5.3` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`15` Approved:** `PA-PH-A-00`, `PA-PH-A-01`, `PA-PH-A-02`, `PA-PH-A-03`, `PA-PH-A-04`, `PA-PH-A-05`, `PA-PH-A-06`, `PA-PH-A-07`, `PA-PH-A-08`, `PA-PH-A-09`, `PA-PH-A-10`, `PA-PH-A-11`, `PA-PH-A-12`, `PA-PH-A-16`, **`PA-PH-A-17: Telecom TL-007 removal (Option A)`**
  - **`4` Active Rows Pending PA Ruling:** `PA-PH-A-18..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **DELIVERED — `PA-PH-A-18` recorded 2026-12-04 (`bfe3bfea`); `SD-6` Auto row since decided by `PA-W11-SCORE-03` (2026-12-08, `W11-DV`).**
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-18` — Auto `AU-007` (`057`, Batch 6)** — **Recommended Ruling: `APPROVE REMOVAL`** (remove `AU-007` cleanly in `Auto v3.0.0` with `profitability = 100% AU-004`; a zero-schema-cost win that would make `sector.auto` the first Batch 4 engine with `0` blocked inputs, subject to `W10`/`W11` wiring and `W05` datasets).
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.431`).

---

## 21. Recorded PA Methodology Ruling — `PA-PH-A-18: APPROVED — REMOVE AUTO AU-007 (input 057)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA18-AUTO-AU007-REMOVAL-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§21` Decision Packet Anchor Preserved Verbatim:** `§§0–20` above remain unmodified byte-for-byte (pre-`§21` SHA-256 **`6d12d69ae5c5a79ca8ecc9ecbe21f48cd39e8eb7a22928c173813ae2d7d056e6`**, `874` lines, `132,204` bytes).

### 21.1 Approved Policy (`PA-PH-A-18: APPROVED — REMOVE AUTO AU-007`)

Under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter, governing Auto input **`057`** (`sector.auto::AU-007`, Batch 6 row):

1. **Removal:** Remove **`AU-007`** from **Auto `v3.0.0`**.
2. **Renormalization:** Set **Auto profitability = `100% AU-004`**.
3. **No Retention / No Substitute:** Do **not** retain `AU-007`, do **not** introduce an additional schema requirement, and do **not** introduce a substitute metric.
4. **Numeric / Category Scope Limit:** No additional formulas, data sources, applicability categories, scoring bands or numeric scores are inferred beyond this ruling. Any unspecified detail **requires supporting evidence or a separate authority decision**.

### 21.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-18` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `AU-007` removal from the `v3.0.0` Auto definition, **no** `profitability = 100% AU-004` renormalization code, **no** new schema requirement, and **no** substitute metric — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00` … `PA-PH-A-12`, `PA-PH-A-16`, `PA-PH-A-17`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, `Part B §5.2(1)`, `§5.2(2)`, `§5.2(4)` (only `§5.2(3)` was overridden, and only for `CM-001`), and `Part B §5.3` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`16` Approved:** `PA-PH-A-00`, `PA-PH-A-01`, `PA-PH-A-02`, `PA-PH-A-03`, `PA-PH-A-04`, `PA-PH-A-05`, `PA-PH-A-06`, `PA-PH-A-07`, `PA-PH-A-08`, `PA-PH-A-09`, `PA-PH-A-10`, `PA-PH-A-11`, `PA-PH-A-12`, `PA-PH-A-16`, `PA-PH-A-17`, **`PA-PH-A-18: Auto AU-007 removal`**
  - **`3` Active Rows Pending PA Ruling:** `PA-PH-A-19..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Register Milestone:** With `PA-PH-A-18`, **`sector.auto` becomes the first Batch 4 engine whose policy blockers are all resolved at policy level** — the sole non-Batch-4 blocker on `sector.auto` is cleared with **zero schema cost** (no new `V6` item, no calibration entry). Actual engine clearance still requires `W10`/`W11` wiring and `W05` datasets, and this ruling grants **no** implementation authority.
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-19` — Materials `MM-007` (`061`, Batch 6)** — **Recommended Ruling: `Option B` (Clean Removal)** — remove `MM-007` in `Materials v3.0.0` (`quality = 100% MM-001`, `risk = 100% MM-005`); the alternative **`Option A`** is a Schedule III conversion-cost replacement (`POWER_AND_FUEL_EXPENSE + COST_OF_MATERIALS_CONSUMED ÷ REVENUE`). `Option B` needs zero new line items and eliminates the `CR-3` `CRU`/`WoodMac` dependency and the inverted `1..4` calibration.
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.432`).

---

## 22. Recorded PA Methodology Ruling — `PA-PH-A-19: APPROVED — OPTION B — CLEAN REMOVAL OF MATERIALS MM-007 (input 061)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA19-MATERIALS-MM007-REMOVAL-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§22` Decision Packet Anchor Preserved Verbatim:** `§§0–21` above remain unmodified byte-for-byte (pre-`§22` SHA-256 **`68261909993a6b0c86c6e6a39d55bd51551c8916be1b028d5cf0e3e33ce1db8f`**, `904` lines, `136,106` bytes).

### 22.1 Approved Policy (`PA-PH-A-19: APPROVED — OPTION B — CLEAN REMOVAL`)

Under the `PA-PH-A-00: Option A1` (`IIPS_INVESTMENT_FUNDAMENTALS_V6` + governed `v3.0.0`) charter, governing Materials input **`061`** (`sector.materials::MM-007`, Batch 6 row):

1. **Removal:** Remove **`MM-007`** from **Materials `v3.0.0`**.
2. **Quality Renormalization:** Set **Materials quality = `100% MM-001`**.
3. **Risk Renormalization:** Set **Materials risk = `100% MM-005`**.
4. **`Option A` Rejected:** Do **not** implement **`Option A`** (the Schedule III conversion-cost replacement).
5. **No New Line Items / No Retained Dependency:** Do **not** introduce additional line items; do **not** retain the **`CR-3` `CRU` / `WoodMac` dependency**; do **not** retain the **inverted `1..4` calibration** for this metric.
6. **Numeric / Category Scope Limit:** No additional formulas, data sources, applicability categories, scoring bands or numeric scores are inferred beyond this ruling. Any unspecified detail **requires supporting evidence or a separate authority decision**.

### 22.2 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-19` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `MM-007` removal from the `v3.0.0` Materials definition, **no** `quality = 100% MM-001` / `risk = 100% MM-005` renormalization code, **no** new line item, and **no** `CR-3` `CRU`/`WoodMac` feed wiring — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00` … `PA-PH-A-12`, `PA-PH-A-16` … `PA-PH-A-18`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7` (including `CR-3` itself as a standing constraint), `Part B §5.2(1)`, `§5.2(2)`, `§5.2(4)` (only `§5.2(3)` was overridden, and only for `CM-001`), and `Part B §5.3` remain strictly preserved.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`17` Approved:** `PA-PH-A-00`, `PA-PH-A-01`, `PA-PH-A-02`, `PA-PH-A-03`, `PA-PH-A-04`, `PA-PH-A-05`, `PA-PH-A-06`, `PA-PH-A-07`, `PA-PH-A-08`, `PA-PH-A-09`, `PA-PH-A-10`, `PA-PH-A-11`, `PA-PH-A-12`, `PA-PH-A-16`, `PA-PH-A-17`, `PA-PH-A-18`, **`PA-PH-A-19: Materials MM-007 clean removal (Option B)`**
  - **`2` Active Rows Pending PA Ruling:** `PA-PH-A-20..21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Register Milestone:** With `PA-PH-A-19`, the **`CR-3` commercial-feed dependency on `sector.materials` quality is resolved at policy level** with **zero new line items** (no `V6` item added), and the inverted `1..4` calibration on `MM-007` is retired at policy level.
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-20` — Secondary `v2.0.0` Audit & `Part B §5.2` Footnotes** — **Recommended Ruling: `APPROVE` both parts** — **(a)** add `MaterialsArchetype` (`integrated | producer | processor | hybrid`) to `fundamentals/types.ts` and mark `sector.materials::archetype` `REQUIRED` in `v2.0.0`/`v3.0.0` `mapping.ts`; **(b)** confirm `Energy::integrated` (`liftingCost` stays `NA`; `reserveReplacement` stays `REQUIRED` for upstream/integrated, with non-upstream `reserveReplacement` flagged for Batch 7) and `Insurance::multi-line` (`composite-non-life` only; `IM-005` stays `REQUIRED`). This prevents `MaterialsScoreEngineV2` runtime failure when `archetype` is unmapped and records `Part B §5.2(2)` secondary dispositions without unapproved changes.
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.433`).

---

## 23. Recorded PA Methodology Ruling — `PA-PH-A-20: APPROVED — BOTH PARTS (a) AND (b)` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA20-SECONDARY-V2-AUDIT-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§23` Decision Packet Anchor Preserved Verbatim:** `§§0–22` above remain unmodified byte-for-byte (pre-`§23` SHA-256 **`e1fa7dd8e34869dc6e7e52ed603754e68061652803fe8afa248dca660763900c`**, `936` lines, `140,572` bytes).

### 23.1 Part (a) — Approved `Materials` Archetype Mapping

1. **Type Addition:** Add **`MaterialsArchetype`** to **`fundamentals/types.ts`** with the approved values **`integrated | producer | processor | hybrid`**.
2. **Required Mapping:** Mark **`sector.materials::archetype`** as **`REQUIRED`** in **`v2.0.0` / `v3.0.0` `mapping.ts`**.
3. **Defect Closure:** This resolves the **unmapped archetype contract** responsible for the **`MaterialsScoreEngineV2` runtime failure**.
4. **No Additional Archetypes:** No archetype values beyond `integrated | producer | processor | hybrid` are approved, and no additional applicability rules are inferred.

### 23.2 Part (b) — Approved `Part B §5.2(2)` Dispositions

1. **Energy `integrated`:**
   - **`liftingCost`** remains **`NOT_APPLICABLE`**.
   - **`reserveReplacement`** remains **`REQUIRED`** for **upstream / integrated**.
   - **Non-upstream treatment** remains **flagged for Batch 7** (unchanged; not resolved by this ruling).
2. **Insurance `multi-line`:**
   - Scope is **`composite-non-life` only**.
   - **`IM-005`** remains **`REQUIRED`**.
3. **Disposition Record:** These are the **approved `Part B §5.2(2)` dispositions**, recorded as such.
4. **No Unapproved `v2.0.0` Changes:** No unapproved `v2.0.0` changes are made or authorized by this ruling.

**Scope Limit (both parts):** no additional archetypes, applicability rules, metric definitions, formulas, data sources, scoring bands or numeric scores are inferred. Any unspecified detail requires supporting evidence or a separate authority decision.

### 23.3 Policy-Only Boundary, Updated Register Tally & Next Pending PA Decision

- **Policy-Only Approval (`0` Implementation Authority):** `PA-PH-A-20` is a **policy approval only**. **Implementation authority remains ZERO.** No source, test, schema, or calibration change — in particular **no** `MaterialsArchetype` type addition, **no** `mapping.ts` `REQUIRED` marking, **no** `v2.0.0` archetype wiring, and **no** Energy/Insurance mapping edit — is authorized by this ruling alone.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00` … `PA-PH-A-12`, `PA-PH-A-16` … `PA-PH-A-19`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2` (`PENDING_VERIFICATION` / `liveQualificationAllowed: false`), `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, `Part B §5.2(1)`, `§5.2(4)` (only `§5.2(3)` was overridden, and only for `CM-001`), and `Part B §5.3` remain strictly preserved; `§5.2(2)` is now **dispositioned at policy level** by `§23.2` above.
- **Updated Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`18` Approved:** `PA-PH-A-00`, `PA-PH-A-01`, `PA-PH-A-02`, `PA-PH-A-03`, `PA-PH-A-04`, `PA-PH-A-05`, `PA-PH-A-06`, `PA-PH-A-07`, `PA-PH-A-08`, `PA-PH-A-09`, `PA-PH-A-10`, `PA-PH-A-11`, `PA-PH-A-12`, `PA-PH-A-16`, `PA-PH-A-17`, `PA-PH-A-18`, `PA-PH-A-19`, **`PA-PH-A-20: Secondary v2.0.0 Audit & Part B §5.2(2) (both parts)`**
  - **`1` Active Row Pending PA Ruling:** `PA-PH-A-21`
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15`
- **Next Pending PA Decision (`§6.1` Register Order):** **`PA-PH-A-21` — `IIPS_INVESTMENT_FUNDAMENTALS_V6` Schema Extension** — **Recommended Ruling: `APPROVE`** the additive `V6` schema containing the finalized items from `PA-PH-A-01..20` (`V1`–`V5` untouched, `requiresBoundNil(V6) === true`, anti-smuggling guards preserved), which types all new Phase A operating metrics, line items, and `IssuerRecord` flags while keeping `V1`–`V5` digest/byte immutability.
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.434`).

---

## 24. Recorded PA Methodology Ruling — `PA-PH-A-21: APPROVED — ADDITIVE IIPS_INVESTMENT_FUNDAMENTALS_V6 SCHEMA EXTENSION` (`2026-12-04` UTC)

- **Authority Action ID:** `IRR-W10-PHASEA-PA21-V6-SCHEMA-EXTENSION-2026-12-04`
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`)
- **Timestamp (UTC):** `2026-12-04`
- **Pre-`§24` Decision Packet Anchor Preserved Verbatim:** `§§0–23` above remain unmodified byte-for-byte (pre-`§24` SHA-256 **`50a334df8850ca992c862bc60476c7b70c26f7e5399293c97318935cd12af23d`**, `977` lines, `144,868` bytes).

### 24.1 Approved Policy / Schema Design (`PA-PH-A-21`)

Under the `PA-PH-A-00: Option A1` charter, approving the **additive `IIPS_INVESTMENT_FUNDAMENTALS_V6` schema definition**:

1. **Scope of Definition:** Define the additive `IIPS_INVESTMENT_FUNDAMENTALS_V6` schema to type **all finalized items approved under `PA-PH-A-01` through `PA-PH-A-20`** — and **only** those items.
2. **Version Contract Preservation:** Preserve **`V1` through `V5` unchanged** (digest/byte immutability intact).
3. **Nil-Bound Guard:** Require **`requiresBoundNil(V6) === true`**.
4. **Anti-Smuggling Guards:** Preserve **all existing anti-smuggling guards**.
5. **Additivity & No Silent Reinterpretation:** Keep the `V6` extension **additive**; do **not** alter existing version contracts and do **not** silently reinterpret prior fields.
6. **Numeric / Field Scope Limit:** No additional fields, formulas, source rules, applicability conditions, scoring bands or numeric scores are inferred beyond the finalized `PA-PH-A-01..20` decisions. Any such element **requires supporting evidence or a separate authority decision**.

### 24.2 Authority Boundary, Final Register Tally & Downstream Work

- **Authority Boundary (Explicit):** This is **policy / schema-design approval only**. It grants **no implementation, certification, live-qualification or release authority**. Implementation authority remains **ZERO**: no `fundamentals/types.ts` `V6` definition, no `V6` validator, no `requiresBoundNil` wiring, no `mapping.ts` change, no calibration change, and no `EngineRegistry.ts` edit is authorized by this ruling alone. `8 / 8` `CERTIFIED_ENGINES_V2` remain `PENDING_VERIFICATION` / `liveQualificationAllowed: false`, and `PA-B4-QUAL-01` remains `NOT PASSED (Option Q-1)`.
- **Preserved Prior History & Baselines (`100%` Intact):** `PA-PH-A-00` … `PA-PH-A-20`, `v1.0.0`/`A13`, **`70 / 70` Stage-2 SHA-1 pins**, `8 / 8` `CERTIFIED_ENGINES_V2`, `PA-B4-QUAL-01: NOT PASSED (Option Q-1)`, `CR-1`–`CR-7`, `Part B §5.2(1)`, `§5.2(2)` (as dispositioned by `PA-PH-A-20`), `§5.2(4)` (only `§5.2(3)` was overridden, and only for `CM-001`), and `Part B §5.3` remain strictly preserved.
- **Final Phase A Decision Register Tally (`22` Identifiers `PA-PH-A-00..21`):**
  - **`19` Approved (policy only, `0` implementation authority):** `PA-PH-A-00`, `PA-PH-A-01`, `PA-PH-A-02`, `PA-PH-A-03`, `PA-PH-A-04`, `PA-PH-A-05`, `PA-PH-A-06`, `PA-PH-A-07`, `PA-PH-A-08`, `PA-PH-A-09`, `PA-PH-A-10`, `PA-PH-A-11`, `PA-PH-A-12`, `PA-PH-A-16`, `PA-PH-A-17`, `PA-PH-A-18`, `PA-PH-A-19`, `PA-PH-A-20`, **`PA-PH-A-21: Additive V6 schema extension`**
  - **`0` Active Rows Pending PA Ruling** — the active Phase A register is **complete**.
  - **`3` Reserved / Unassigned:** `PA-PH-A-13..15` (available only if PA elects to pull non-Batch-4 `HOLD` items `008/009`, `014/017`, `029/031/034`, `044` into the same `v3.0.0` / `V6` pass; **no ruling is pending on them**).
- **Remaining Reserved Rows & Downstream Work (Not Authorized by This Ruling):**
  1. **`PA-PH-A-13..15`** — reserved; no action unless PA convenes a separate ruling.
  2. **Implementation tranche** — `V6` schema authoring, `mapping.ts` `REQUIRED` updates (`sector.materials::archetype`), `v3.0.0` metric removals (`TL-007`, `AU-007`, `MM-007`) with their renormalizations, and the new `V6` items (`IN_ORDER_INTAKE`, `CONTRACT_ASSETS_UNBILLED`, `OCF_BEFORE_WORKING_CAPITAL`, `UM_OM_EFFICIENCY_PCT`) — **each requires a separate implementation authority grant**.
  3. **`W10`/`W11` wiring and `W05` datasets** — required before any engine clearance claim (notably for `sector.auto`, whose policy blockers are now fully resolved).
  4. **Standing pre-existing item:** CI `Check changed-file whitespace` remains failing on the **6 sealed governance files** (EOF blank lines); no fix or waiver is authorized.
- **Synchronized Cross-Reference:** Master Tracker `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` (`§16.435`).
