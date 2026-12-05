# W10 62 Blocked Inputs — Formal Principal Authority (PA) Decision Record (`2026-12-05`)

- **Decision Record ID:** `IRR-W10-PA-DECISION-2026-12-05`
- **PA Decision Date:** `2026-12-05` (`5 December 2026`, UTC)
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`) of the single-user, locally hosted, non-production IIPS platform
- **Preparation Docket (Preserved Unchanged):** [`docs/integration/W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (`IRR-W10-PA-DOCKET-2026-12-04`, `735` lines, `199,374` bytes, SHA-256 `94192392349c7496f3ce4af5f26097d019ceea615ddc5284a99a8a3a909f8fa0`)
- **Authoritative Sources Cross-Checked:**
  - `iips-platform/src/investment/qualification/mapping.ts` (`mappingVersion = 1.0.0`, `mappingDigest = e0a8079ec70fb59283ef2ff4cb066f9a0a87562b770fc0e6691e5225f0047885`, `13` engines, `192` declared fields, `115` `REQUIRED` = `53` authorized + `62` blocked)
  - [`docs/integration/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md`](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md) (generated `T1` / `T2` matrix)
  - [`docs/integration/W10-62-INPUT-GAP-DECISION-PREPARATION.md`](W10-62-INPUT-GAP-DECISION-PREPARATION.md) (`36 S / 9 M / 17 S+M` gap register; [IRR #690](https://github.com/ramkivs/iips-review-recovered/issues/690))
  - Frozen engines (`iips-platform/src/sector-engines/**`), contracts (`iips-platform/src/investment/contracts/{lineItems,operatingMetrics,period}.ts`, `fundamentals/types.ts`, `lifecycle/rightsRecord.ts`, `qualification/{qualify,resolve,types}.ts`, `assessment/capitalStructure.ts`), and [`ies-012-utilities/FROZEN_CALIBRATION_CHANGE_POLICY.md`](../../ies-012-utilities/FROZEN_CALIBRATION_CHANGE_POLICY.md)

> **Binding Preserved-Baseline & Authority-Boundary Notice:**
>
> 1. **Zero automatic technical qualifications:** Recording these `62` PA decisions yields **0** newly qualified inputs or engines. The authoritative W10 baseline remains **UNCHANGED**: `115` required inputs, `53` authorized (`26 MAPPED + 27 DERIVED`), `62` blocked (`44 UNMAPPED + 18 CONFLICT`), `sector.banking` (`8/8`) ready, `12` sector engines `NOT_QUALIFIED`, W10 **`NOT SUFFICIENT`**, and W11 actual engine execution **BLOCKED**.
> 2. **Documentation & governance authority only:** This record implements **zero** code edits, **zero** mapping changes in `mapping.ts`, **zero** scoring-engine or calibration edits, and **zero** dataset or qualification mutations.
> 3. **Verbatim preservation with transparent discrepancy logging:** All `62` PA dispositions (`001`–`062`) and all `7` approved common rules are recorded verbatim as decided on `5 December 2026`. Where any PA rationale or instruction conflicts with docket source evidence, frozen `v1.0.0` engine code, existing TypeScript contracts, or the currently available implementation path, §4 and §5 log the exact discrepancy without silently altering the PA ruling or inventing a resolution.

---

## 1. Disposition Summary Across the Six Exact PA Categories (`62 / 62`)

| PA Decision Category | Count | `UNMAPPED` | `CONFLICT` | PA Decision Numbers (`001`–`062`) |
|---|---:|---:|---:|---|
| **`APPROVE`** | **1** | 1 | 0 | `001` |
| **`APPROVE IN PRINCIPLE`** | **15** | 14 | 1 | `003`, `006`, `009`, `015`, `018`, `021`, `024`, `027`, `039`, `041`, `048`, `050`, `054`, `056`, `059` |
| **`APPROVE WITH RESTRICTIONS`** | **12** | 11 | 1 | `011`, `035`, `036`, `037`, `038`, `040`, `043`, `044`, `045`, `046`, `052`, `060` |
| **`HOLD`** | **16** | 16 | 0 | `005`, `007`, `010`, `012`, `013`, `016`, `025`, `026`, `029`, `030`, `031`, `042`, `047`, `057`, `058`, `062` |
| **`REJECT CURRENT METRIC`** | **16** | 0 | 16 | `002`, `004`, `008`, `014`, `017`, `019`, `020`, `022`, `023`, `028`, `032`, `033`, `034`, `051`, `055`, `061` |
| **`REJECT AS UNIVERSAL REQUIREMENT`** | **2** | 2 | 0 | `049`, `053` |
| **Total** | **62** | **44** | **18** | `001`–`062` (`100%` matched across docket, `mapping.ts`, and W10 matrix) |

### 1.1 Breakdown by Sector Engine (`12` Blocked Sector Engines; `sector.banking` Has `0` Blocked Inputs)

| Engine ID (`IES`) | Total | `APPROVE` | `APPROVE IN PRINCIPLE` | `APPROVE WITH RESTRICTIONS` | `HOLD` | `REJECT CURRENT METRIC` | `REJECT AS UNIVERSAL REQUIREMENT` |
|---|---:|---:|---:|---:|---:|---:|---:|
| `sector.insurance` (`IES-007`) | **3** | 1 | 1 | 0 | 0 | 1 | 0 |
| `sector.capital-markets` (`IES-008`) | **4** | 0 | 1 | 0 | 2 | 1 | 0 |
| `sector.healthcare` (`IES-009`) | **3** | 0 | 1 | 0 | 1 | 1 | 0 |
| `sector.hospitality` (`IES-010`) | **7** | 0 | 1 | 1 | 3 | 2 | 0 |
| `sector.energy` (`IES-011`) | **6** | 0 | 2 | 0 | 0 | 4 | 0 |
| `sector.utilities` (`IES-012`) | **5** | 0 | 2 | 0 | 2 | 1 | 0 |
| `sector.consumer` (`IES-013`) | **6** | 0 | 0 | 0 | 3 | 3 | 0 |
| `sector.industrials` (`IES-014`) | **8** | 0 | 2 | 5 | 1 | 0 | 0 |
| `sector.technology` (`IES-015`) | **7** | 0 | 1 | 4 | 1 | 0 | 1 |
| `sector.telecom` (`IES-016`) | **4** | 0 | 1 | 1 | 0 | 1 | 1 |
| `sector.auto` (`IES-017`) | **4** | 0 | 2 | 0 | 1 | 1 | 0 |
| `sector.materials` (`IES-020`) | **5** | 0 | 1 | 1 | 2 | 1 | 0 |
| **Total (`12` blocked engines)** | **62** | **1** | **15** | **12** | **16** | **16** | **2** |

---

## 2. Approved Common Rules Governing All 62 Decisions (`CR-1` – `CR-7`)

The Principal Authority approved the following **7 binding common rules** on `5 December 2026` across all `62` inputs:

1. **`CR-1` — W05 Local-Personal-Use Source Entitlement & Retention:** Every newly ingested external metric or disclosure requires explicit source attribution and W05 local-personal-use entitlement and retention verification (`DatasetRightsRecord` in `iips-platform/src/investment/lifecycle/rightsRecord.ts`, using `MANUAL_PERSONAL_LOCAL` where manually extracted from public filings/disclosures, or explicit `EXCHANGE_FILING` / `REGULATORY_FILING` / `ISSUER_DISCLOSURE`), subject to `OPERATING_METRICS` `OPERATOR_ENTERED` minimum source-class floors and independent retention checks.
1. **`CR-2` — No Redistribution:** Strictly no redistribution (`REDISTRIBUTION = NOT_AUTHORISED`), commercial serving, or external multi-user publication for any newly admitted or manually extracted inputs, preserving single-user personal non-production bounds and `LOCAL-ONLY-DO-NOT-PUBLISH` exact-capture rules.
1. **`CR-3` — No Unauthorised Commercial Vendor Substitution:** No silent substitution or scraping/ingestion of unauthorised proprietary or paid commercial vendor feeds (explicitly including `STR`, `NielsenIQ`, `Kantar`, `CRU`, `Platts`, `Fastmarkets`, `Wood Mackenzie`, `IQVIA`, `OpenSignal`, `Ookla`, or paid `AMFI`/exchange/`CRISIL` feeds without explicit W05 and public-disclosure rule compliance).
1. **`CR-4` — Missing Values Never Converted to Zero:** Missing, undisclosed, stale, or `NOT_COMPUTABLE` observations must remain explicitly `MISSING` / `NOT_COMPUTABLE` (and `NIL_BY_DISCLOSURE` remains governed by `FIELD_NIL_NOT_ZERO` where not explicitly permitted); absent inputs or absent governance/clinical flags must never be silently defaulted or coerced to zero or `"clean"`.
1. **`CR-5` — Explicit `NOT_APPLICABLE` Semantics:** Where a metric does not structurally apply to a subsector or issuer business model, preserve explicit `NOT_APPLICABLE` semantics rather than fabricating values or forcing unrelated estimates (noting the architectural gap recorded in §5.2 item 1 where frozen `v1.0.0` `qualify.ts` only implements engine-level `NOT_APPLICABLE`).
1. **`CR-6` — Frozen Engine / Calibration Version Control (`v1.0.0` vs `v2.0.0`):** No frozen `v1.0.0` scoring engine, calibration band, or baseline replay may be silently edited in place; any calibration fix, unit alignment, formula correction, band-routing repair, or required-input scoping change requires an explicit governed `v2.0.0` version bump per `ies-012-utilities/FROZEN_CALIBRATION_CHANGE_POLICY.md` and explicit PA authorization.
1. **`CR-7` — Qualification Remains Separate from Authority Decision:** PA approval, approval in principle, or approval with restrictions records governance direction/source policy only and produces zero automatic technical qualifications; W10 `QUALIFIED` requires implemented contracts (`LINE_ITEMS`/`OPERATING_METRICS`/`DERIVATIONS`/schema), updated `mapping.ts` + `mappingDigest`, verified W05-compliant observations in the governed dataset, passing test suites, and capture-bound W10 re-qualification.

---

## 3. Cross-Reference & Structural Validation Matrix (`001`–`062`)

All `62` PA decision IDs (`001`–`062`) were programmatically validated 1-to-1 against `docs/integration/W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md` (`W11-P1-001`–`062`), `mapping.ts` (`REQUIRED` rows with `status in {'UNMAPPED', 'CONFLICT'}`), `W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md` (`T1` & `T2` rows), and `W10-62-INPUT-GAP-DECISION-PREPARATION.md` (`W10-GAP-001`–`062`, `36 S / 9 M / 17 S+M`):

| PA # | Docket ID | Gap ID | Engine :: Field (`Label`) | Registry Status (`Gap`) | Code & Matrix Refs | PA Decision Category | Discrepancy / Note |
|---:|---|---|---|---|---|---|---|
| `001` | `W11-P1-001` | `W10-GAP-001` | `sector.insurance::IM-003` (Annualised premium equivalent) | `UNMAPPED` (`S`) | `mapping.ts:L1758`, `T1=L247`, `T2=L260` | **`APPROVE`** | **DISCREPANCY / DEPENDENCY FLAGGED (see §5.2 #1, #7)** |
| `002` | `W11-P1-002` | `W10-GAP-002` | `sector.insurance::IM-004` (Value of new business) | `CONFLICT` (`M`) | `mapping.ts:L1774`, `T1=L248`, `T2=L261` | **`REJECT CURRENT METRIC`** | Clean |
| `003` | `W11-P1-003` | `W10-GAP-003` | `sector.insurance::IM-007` (Expense ratio) | `UNMAPPED` (`S+M`) | `mapping.ts:L1819`, `T1=L251`, `T2=L264` | **`APPROVE IN PRINCIPLE`** | Clean |
| `004` | `W11-P1-004` | `W10-GAP-004` | `sector.capital-markets::CM-001` (Assets under management) | `CONFLICT` (`M`) | `mapping.ts:L562`, `T1=L277`, `T2=L291` | **`REJECT CURRENT METRIC`** | **DISCREPANCY FLAGGED (see §5.1 #1)** |
| `005` | `W11-P1-005` | `W10-GAP-005` | `sector.capital-markets::CM-002` (AUM growth) | `UNMAPPED` (`S+M`) | `mapping.ts:L578`, `T1=L278`, `T2=L292` | **`HOLD`** | Clean |
| `006` | `W11-P1-006` | `W10-GAP-006` | `sector.capital-markets::CM-005` (Recurring revenue share) | `UNMAPPED` (`S`) | `mapping.ts:L623`, `T1=L281`, `T2=L295` | **`APPROVE IN PRINCIPLE`** | Clean |
| `007` | `W11-P1-007` | `W10-GAP-007` | `sector.capital-markets::CM-006` (Market share) | `UNMAPPED` (`S`) | `mapping.ts:L639`, `T1=L282`, `T2=L296` | **`HOLD`** | Clean |
| `008` | `W11-P1-008` | `W10-GAP-008` | `sector.healthcare::HC-007` (Working capital / receivables (payer-mix proxy)) | `CONFLICT` (`S+M`) | `mapping.ts:L1203`, `T1=L317`, `T2=L335` | **`REJECT CURRENT METRIC`** | **DISCREPANCY FLAGGED (see §5.1 #2)** |
| `009` | `W11-P1-009` | `W10-GAP-009` | `sector.healthcare::HC-012` (Recurring revenue share) | `UNMAPPED` (`S`) | `mapping.ts:L1275`, `T1=L322`, `T2=L340` | **`APPROVE IN PRINCIPLE`** | Clean |
| `010` | `W11-P1-010` | `W10-GAP-010` | `sector.healthcare::qualityFlag` (Clinical quality flag) | `UNMAPPED` (`S`) | `mapping.ts:L1291`, `T1=L323`, `T2=L341` | **`HOLD`** | Clean |
| `011` | `W11-P1-011` | `W10-GAP-011` | `sector.hospitality::businessModel` (Hospitality business model) | `UNMAPPED` (`S`) | `mapping.ts:L1316`, `T1=L353`, `T2=L371` | **`APPROVE WITH RESTRICTIONS`** | **ALIGNED WITH DOCKET; CONTRACT GAP FLAGGED (see §5.2 #2)** |
| `012` | `W11-P1-012` | `W10-GAP-012` | `sector.hospitality::revparGrowth` (RevPAR growth) | `UNMAPPED` (`S`) | `mapping.ts:L1378`, `T1=L357`, `T2=L375` | **`HOLD`** | Clean |
| `013` | `W11-P1-013` | `W10-GAP-013` | `sector.hospitality::gopMargin` (GOP margin) | `UNMAPPED` (`S`) | `mapping.ts:L1394`, `T1=L358`, `T2=L376` | **`HOLD`** | Clean |
| `014` | `W11-P1-014` | `W10-GAP-014` | `sector.hospitality::ebitdaMargin` (EBITDA margin) | `CONFLICT` (`M`) | `mapping.ts:L1410`, `T1=L359`, `T2=L377` | **`REJECT CURRENT METRIC`** | **NUANCE / SCALING DISCREPANCY FLAGGED (see §5.1 #4)** |
| `015` | `W11-P1-015` | `W10-GAP-015` | `sector.hospitality::feeMix` (Fee-income mix) | `UNMAPPED` (`S`) | `mapping.ts:L1426`, `T1=L360`, `T2=L378` | **`APPROVE IN PRINCIPLE`** | Clean |
| `016` | `W11-P1-016` | `W10-GAP-016` | `sector.hospitality::demandQualityMix` (Demand-quality mix) | `UNMAPPED` (`S`) | `mapping.ts:L1441`, `T1=L361`, `T2=L379` | **`HOLD`** | Clean |
| `017` | `W11-P1-017` | `W10-GAP-017` | `sector.hospitality::roic` (Return on invested capital) | `CONFLICT` (`S+M`) | `mapping.ts:L1472`, `T1=L363`, `T2=L381` | **`REJECT CURRENT METRIC`** | Clean |
| `018` | `W11-P1-018` | `W10-GAP-018` | `sector.energy::productionGrowth` (Production growth) | `UNMAPPED` (`S`) | `mapping.ts:L951`, `T1=L397`, `T2=L417` | **`APPROVE IN PRINCIPLE`** | **ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` GAP FLAGGED (see §5.2 #1)** |
| `019` | `W11-P1-019` | `W10-GAP-019` | `sector.energy::liftingCost` (Lifting cost) | `CONFLICT` (`M`) | `mapping.ts:L967`, `T1=L398`, `T2=L418` | **`REJECT CURRENT METRIC`** | **ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` GAP FLAGGED (see §5.2 #1)** |
| `020` | `W11-P1-020` | `W10-GAP-020` | `sector.energy::roce` (Return on capital employed) | `CONFLICT` (`S+M`) | `mapping.ts:L1043`, `T1=L403`, `T2=L423` | **`REJECT CURRENT METRIC`** | Clean |
| `021` | `W11-P1-021` | `W10-GAP-021` | `sector.energy::transitionMix` (Energy-transition mix) | `UNMAPPED` (`S`) | `mapping.ts:L1059`, `T1=L404`, `T2=L424` | **`APPROVE IN PRINCIPLE`** | Clean |
| `022` | `W11-P1-022` | `W10-GAP-022` | `sector.energy::fcfYield` (Free-cash-flow yield) | `CONFLICT` (`S+M`) | `mapping.ts:L1074`, `T1=L405`, `T2=L425` | **`REJECT CURRENT METRIC`** | Clean |
| `023` | `W11-P1-023` | `W10-GAP-023` | `sector.energy::evEbitda` (EV / EBITDA) | `CONFLICT` (`S+M`) | `mapping.ts:L1090`, `T1=L406`, `T2=L426` | **`REJECT CURRENT METRIC`** | Clean |
| `024` | `W11-P1-024` | `W10-GAP-024` | `sector.utilities::rateBaseGrowth` (Rate-base growth) | `UNMAPPED` (`S`) | `mapping.ts:L2475`, `T1=L443`, `T2=L465` | **`APPROVE IN PRINCIPLE`** | **ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` GAP FLAGGED (see §5.2 #1)** |
| `025` | `W11-P1-025` | `W10-GAP-025` | `sector.utilities::ffoDebt` (FFO / debt) | `UNMAPPED` (`S`) | `mapping.ts:L2506`, `T1=L445`, `T2=L467` | **`HOLD`** | Clean |
| `026` | `W11-P1-026` | `W10-GAP-026` | `sector.utilities::omEfficiency` (O&M efficiency) | `UNMAPPED` (`S+M`) | `mapping.ts:L2522`, `T1=L446`, `T2=L468` | **`HOLD`** | Clean |
| `027` | `W11-P1-027` | `W10-GAP-027` | `sector.utilities::saidi` (SAIDI) | `UNMAPPED` (`S`) | `mapping.ts:L2551`, `T1=L448`, `T2=L470` | **`APPROVE IN PRINCIPLE`** | **ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` GAP FLAGGED (see §5.2 #1)** |
| `028` | `W11-P1-028` | `W10-GAP-028` | `sector.utilities::peRatio` (Price / earnings) | `CONFLICT` (`S+M`) | `mapping.ts:L2627`, `T1=L453`, `T2=L475` | **`REJECT CURRENT METRIC`** | Clean |
| `029` | `W11-P1-029` | `W10-GAP-029` | `sector.consumer::priceContribution` (Price contribution) | `UNMAPPED` (`S`) | `mapping.ts:L740`, `T1=L494`, `T2=L516` | **`HOLD`** | Clean |
| `030` | `W11-P1-030` | `W10-GAP-030` | `sector.consumer::brandLoyalty` (Brand loyalty) | `UNMAPPED` (`S`) | `mapping.ts:L756`, `T1=L495`, `T2=L517` | **`HOLD`** | Clean |
| `031` | `W11-P1-031` | `W10-GAP-031` | `sector.consumer::marginResilience` (Margin resilience) | `UNMAPPED` (`S`) | `mapping.ts:L771`, `T1=L496`, `T2=L518` | **`HOLD`** | Clean |
| `032` | `W11-P1-032` | `W10-GAP-032` | `sector.consumer::fcfYield` (Free-cash-flow yield) | `CONFLICT` (`S+M`) | `mapping.ts:L801`, `T1=L498`, `T2=L520` | **`REJECT CURRENT METRIC`** | **DISCREPANCY FLAGGED (see §5.1 #3)** |
| `033` | `W11-P1-033` | `W10-GAP-033` | `sector.consumer::peRatio` (Price / earnings) | `CONFLICT` (`S+M`) | `mapping.ts:L877`, `T1=L503`, `T2=L525` | **`REJECT CURRENT METRIC`** | Clean |
| `034` | `W11-P1-034` | `W10-GAP-034` | `sector.consumer::roic` (Return on invested capital) | `CONFLICT` (`S+M`) | `mapping.ts:L893`, `T1=L504`, `T2=L526` | **`REJECT CURRENT METRIC`** | **DISCREPANCY FLAGGED (see §5.1 #3)** |
| `035` | `W11-P1-035` | `W10-GAP-035` | `sector.industrials::archetype` (Industrials archetype) | `UNMAPPED` (`S`) | `mapping.ts:L1515`, `T1=L542`, `T2=L564` | **`APPROVE WITH RESTRICTIONS`** | **CONTRACT & VOCABULARY NOTES FLAGGED (see §5.2 #2)** |
| `036` | `W11-P1-036` | `W10-GAP-036` | `sector.industrials::evEbitda` (EV / EBITDA (mid-cycle)) | `UNMAPPED` (`S`) | `mapping.ts:L1578`, `T1=L546`, `T2=L568` | **`APPROVE WITH RESTRICTIONS`** | **CONFLICTS & CONTRACT GAPS FLAGGED (see §5.2 #3)** |
| `037` | `W11-P1-037` | `W10-GAP-037` | `sector.industrials::roce` (Return on capital employed) | `UNMAPPED` (`S+M`) | `mapping.ts:L1594`, `T1=L547`, `T2=L569` | **`APPROVE WITH RESTRICTIONS`** | **POLICY-GATE CONFLICT FLAGGED (see §5.2 #4)** |
| `038` | `W11-P1-038` | `W10-GAP-038` | `sector.industrials::backlog` (Order backlog) | `CONFLICT` (`M`) | `mapping.ts:L1610`, `T1=L548`, `T2=L570` | **`APPROVE WITH RESTRICTIONS`** | **UNIT & CROSS-SOURCE DERIVATION CONFLICTS FLAGGED (see §5.2 #1, #5)** |
| `039` | `W11-P1-039` | `W10-GAP-039` | `sector.industrials::aftermarketShare` (Aftermarket share) | `UNMAPPED` (`S`) | `mapping.ts:L1641`, `T1=L550`, `T2=L572` | **`APPROVE IN PRINCIPLE`** | **ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` GAP FLAGGED (see §5.2 #1)** |
| `040` | `W11-P1-040` | `W10-GAP-040` | `sector.industrials::fcfYield` (Free-cash-flow yield) | `UNMAPPED` (`S`) | `mapping.ts:L1656`, `T1=L551`, `T2=L573` | **`APPROVE WITH RESTRICTIONS`** | **CONTRACT & CAPEX-SIGN CONFLICTS FLAGGED (see §5.2 #3)** |
| `041` | `W11-P1-041` | `W10-GAP-041` | `sector.industrials::orderGrowth` (Order growth) | `UNMAPPED` (`S`) | `mapping.ts:L1672`, `T1=L552`, `T2=L574` | **`APPROVE IN PRINCIPLE`** | Clean |
| `042` | `W11-P1-042` | `W10-GAP-042` | `sector.industrials::projectRiskExposure` (Project risk exposure) | `UNMAPPED` (`S`) | `mapping.ts:L1703`, `T1=L554`, `T2=L576` | **`HOLD`** | Clean |
| `043` | `W11-P1-043` | `W10-GAP-043` | `sector.technology::archetype` (Technology archetype) | `UNMAPPED` (`S`) | `mapping.ts:L2087`, `T1=L594`, `T2=L620` | **`APPROVE WITH RESTRICTIONS`** | **VOCABULARY CONFLATION & CONTRACT GAP FLAGGED (see §5.2 #2)** |
| `044` | `W11-P1-044` | `W10-GAP-044` | `sector.technology::evRevenue` (EV / revenue) | `UNMAPPED` (`S+M`) | `mapping.ts:L2165`, `T1=L599`, `T2=L625` | **`APPROVE WITH RESTRICTIONS`** | **CONTRACT & MARKET-CAP GAPS FLAGGED (see §5.2 #3)** |
| `045` | `W11-P1-045` | `W10-GAP-045` | `sector.technology::fcfYield` (Free-cash-flow yield) | `UNMAPPED` (`S`) | `mapping.ts:L2181`, `T1=L600`, `T2=L626` | **`APPROVE WITH RESTRICTIONS`** | **CONTRACT & CAPEX-SIGN CONFLICTS FLAGGED (see §5.2 #3)** |
| `046` | `W11-P1-046` | `W10-GAP-046` | `sector.technology::grossMargin` (Gross margin) | `UNMAPPED` (`S+M`) | `mapping.ts:L2226`, `T1=L603`, `T2=L629` | **`APPROVE WITH RESTRICTIONS`** | **CONTRACT & CURRENCY GAPS FLAGGED (see §5.2 #6)** |
| `047` | `W11-P1-047` | `W10-GAP-047` | `sector.technology::rdIntensity` (R&D intensity) | `UNMAPPED` (`S`) | `mapping.ts:L2242`, `T1=L604`, `T2=L630` | **`HOLD`** | Clean |
| `048` | `W11-P1-048` | `W10-GAP-048` | `sector.technology::customerConcentration` (Customer concentration) | `UNMAPPED` (`S`) | `mapping.ts:L2257`, `T1=L605`, `T2=L631` | **`APPROVE IN PRINCIPLE`** | Clean |
| `049` | `W11-P1-049` | `W10-GAP-049` | `sector.technology::usageGrowth` (Usage growth) | `UNMAPPED` (`S`) | `mapping.ts:L2287`, `T1=L607`, `T2=L633` | **`REJECT AS UNIVERSAL REQUIREMENT`** | **`v2.0.0` CONTRACT DEPENDENCY FLAGGED (see §5.2 #1)** |
| `050` | `W11-P1-050` | `W10-GAP-050` | `sector.telecom::TL-002` (Subscribers) | `CONFLICT` (`M`) | `mapping.ts:L2328`, `T1=L650`, `T2=L664` | **`APPROVE IN PRINCIPLE`** | **UNIT-MISMATCH HOLD CONFIRMED (see §5.1 #5)** |
| `051` | `W11-P1-051` | `W10-GAP-051` | `sector.telecom::TL-005` (Debt / EBITDA) | `CONFLICT` (`M`) | `mapping.ts:L2374`, `T1=L653`, `T2=L667` | **`REJECT CURRENT METRIC`** | Clean |
| `052` | `W11-P1-052` | `W10-GAP-052` | `sector.telecom::TL-006` (Free-cash-flow yield) | `UNMAPPED` (`S`) | `mapping.ts:L2390`, `T1=L654`, `T2=L668` | **`APPROVE WITH RESTRICTIONS`** | **CONTRACT & CAPEX-SIGN CONFLICTS FLAGGED (see §5.2 #3)** |
| `053` | `W11-P1-053` | `W10-GAP-053` | `sector.telecom::TL-007` (Network quality) | `UNMAPPED` (`S+M`) | `mapping.ts:L2405`, `T1=L655`, `T2=L669` | **`REJECT AS UNIVERSAL REQUIREMENT`** | **CATEGORY/TEXT TENSION & `v2.0.0` CONSTRAINT FLAGGED (see §5.1 #6, §5.2 #1)** |
| `054` | `W11-P1-054` | `W10-GAP-054` | `sector.auto::AU-001` (Production volume) | `UNMAPPED` (`S`) | `mapping.ts:L294`, `T1=L683`, `T2=L697` | **`APPROVE IN PRINCIPLE`** | **ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` & SCALE GAPS FLAGGED (see §5.2 #1, #8)** |
| `055` | `W11-P1-055` | `W10-GAP-055` | `sector.auto::AU-002` (Capacity utilisation) | `CONFLICT` (`M`) | `mapping.ts:L310`, `T1=L684`, `T2=L698` | **`REJECT CURRENT METRIC`** | Clean |
| `056` | `W11-P1-056` | `W10-GAP-056` | `sector.auto::AU-006` (R&D intensity) | `UNMAPPED` (`S`) | `mapping.ts:L372`, `T1=L688`, `T2=L702` | **`APPROVE IN PRINCIPLE`** | Clean |
| `057` | `W11-P1-057` | `W10-GAP-057` | `sector.auto::AU-007` (Dealer network) | `UNMAPPED` (`S`) | `mapping.ts:L388`, `T1=L689`, `T2=L703` | **`HOLD`** | Clean |
| `058` | `W11-P1-058` | `W10-GAP-058` | `sector.materials::MM-001` (Commodity price trend) | `UNMAPPED` (`S`) | `mapping.ts:L1856`, `T1=L717`, `T2=L733` | **`HOLD`** | Clean |
| `059` | `W11-P1-059` | `W10-GAP-059` | `sector.materials::MM-002` (Production volume) | `UNMAPPED` (`S`) | `mapping.ts:L1872`, `T1=L718`, `T2=L734` | **`APPROVE IN PRINCIPLE`** | **ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` & SCALE GAPS FLAGGED (see §5.2 #1, #8)** |
| `060` | `W11-P1-060` | `W10-GAP-060` | `sector.materials::MM-004` (ROCE) | `UNMAPPED` (`S+M`) | `mapping.ts:L1902`, `T1=L720`, `T2=L736` | **`APPROVE WITH RESTRICTIONS`** | **POLICY-GATE & CALIBRATION CONFLICTS FLAGGED (see §5.2 #4)** |
| `061` | `W11-P1-061` | `W10-GAP-061` | `sector.materials::MM-007` (Cost position) | `CONFLICT` (`M`) | `mapping.ts:L1950`, `T1=L723`, `T2=L739` | **`REJECT CURRENT METRIC`** | Clean |
| `062` | `W11-P1-062` | `W10-GAP-062` | `sector.materials::MM-008` (Valuation) | `UNMAPPED` (`S`) | `mapping.ts:L1966`, `T1=L724`, `T2=L740` | **`HOLD`** | Clean |

---

## 4. Complete Verbatim PA Decision Register (`001`–`062`)

Every entry below preserves the PA's exact category and verbatim `5 December 2026` decision wording, paired with cross-references to the unchanged preparation docket and a technical/contract reconciliation against frozen code and contracts.

### 4.1 `sector.insurance` (`IES-007` · `insurance-calibration-1.0.0` — `3` inputs)

#### `001` · `W11-P1-001` (`W10-GAP-001`) — `sector.insurance::IM-003` (`Annualised premium equivalent`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1758` · `W10` matrix `T1=L247`, `T2=L260` · Docket [`W11-P1-001`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.1`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve statutory IRDAI/filing-backed APE ingestion from insurer public disclosures (`L-25` / New Business / investor disclosures) for life/relevant insurers, with explicit `NOT_APPLICABLE` semantics where APE does not apply (pure general/health/non-life insurers). Keep missing values as `MISSING`, never zero.
- **Docket & Frozen-Code Reconciliation (`DISCREPANCY / DEPENDENCY FLAGGED (see §5.2 #1, #7)`):** Aligns with Docket `W11-P1-001` Alternative 2 (IRDAI `L-25`/New Business filings for life insurers, `NOT_APPLICABLE` for general/health). **Code/contract dependencies (`§5.2 #1, #7`):** `operatingMetrics.ts` has no `IM_APE` metric (`mapping.ts:L1758` stays `UNMAPPED`), `qualify.ts:L218` has no field-level `NOT_APPLICABLE` for non-life insurers, and `InsuranceScoreEngine.ts:L65,72-73` silently defaults missing `IM-003` to `50` and divides `IM-004 / IM-003` via `apeRaw()` (`vnbMargin`).

#### `002` · `W11-P1-002` (`W10-GAP-002`) — `sector.insurance::IM-004` (`Value of new business`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L1774` · `W10` matrix `T1=L248`, `T2=L261` · Docket [`W11-P1-002`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.1`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject `IM_VNB_MARGIN` as a direct input to `IM-004` because `IM-004` requires raw VNB (`INR_CRORE`), not percentage margin. Require raw VNB ingestion (`INR_CRORE`) from insurer disclosures for life insurers, or a frozen-engine/contract change (`v2.0.0`) before using `IM_VNB_MARGIN`. Keep `NOT_APPLICABLE` where non-life insurers do not report VNB.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-002` (`CONFLICT C1`), `mapping.ts:L1774`, and `InsuranceScoreEngine.ts:L54-56,72-73` (engine expects raw `IM-004` VNB in `INR_CRORE`, whereas `operatingMetrics.ts:L139` defines `IM_VNB_MARGIN` in `PERCENT`). **Subsector implementation dependency (`§5.2 #1`):** field-level `NOT_APPLICABLE` for non-life insurers is not yet implemented in frozen `qualify.ts:L218`.

#### `003` · `W11-P1-003` (`W10-GAP-003`) — `sector.insurance::IM-007` (`Expense ratio`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1819` · `W10` matrix `T1=L251`, `T2=L264` · Docket [`W11-P1-003`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.1`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve statutory insurer expense-ratio sourcing only after verifying exact regulatory ratio definition and confirming/resolving the frozen-engine `100 - min(100, 2 * value)` scaling transform in a controlled engine/calibration review. Do not silently feed unadjusted expense ratio through an unverified doubling formula.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-003` (`UNMAPPED S+M`), `mapping.ts:L1819`, and `InsuranceScoreEngine.ts:L68` (`100 - Math.min(100, get('IM-007')! * 2)`). Requires controlled `v2.0.0` calibration/engine verification before `IM-007` can be mapped or ingested.

### 4.2 `sector.capital-markets` (`IES-008` · `capital-markets-calibration-1.0.0` — `4` inputs)

#### `004` · `W11-P1-004` (`W10-GAP-004`) — `sector.capital-markets::CM-001` (`Assets under management`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L562` · `W10` matrix `T1=L277`, `T2=L291` · Docket [`W11-P1-004`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.2`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject feeding `CM_AUM` (`INR_CRORE`) into `CM-001` while `CM-001` calibration expects percentage thresholds (`<20`, `20–50`, `50–80`, `>=80`). Require frozen calibration review (`v2.0.0`) or contract alignment before mapping.
- **Docket & Frozen-Code Reconciliation (`DISCREPANCY FLAGGED (see §5.1 #1)`):** Substantive `REJECT CURRENT METRIC` on `v1.0.0` aligns with Docket `W11-P1-004` (`CONFLICT C1`) and `mapping.ts:L562`. **Threshold discrepancy (`§5.1 #1`):** PA decision text cites percentage thresholds `<20`, `20–50`, `50–80`, `>=80`, whereas frozen `CapitalMarketsScoreEngine.ts:L23,37-38` evaluates `get('CM-001')! >= 5000 ? 90 : bandShare(get('CM-001')!)` with `bandShare` thresholds **`<5 / 5–10 / 10–15 / >=15`** (`5 / 10 / 15`), and `capital-markets-calibration-1.0.0.json:L9-41` has no `CM-001` band entry.

#### `005` · `W11-P1-005` (`W10-GAP-005`) — `sector.capital-markets::CM-002` (`AUM growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L578` · `W10` matrix `T1=L278`, `T2=L292` · Docket [`W11-P1-005`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.2`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked until `CM-002` definition (AUM growth percentage vs AUM scale `INR_CRORE`) is reconciled between specification and frozen code.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-005` (`UNMAPPED S+M`), `mapping.ts:L578`, `capital-markets-calibration-1.0.0.json:L32-40` (`AUM Growth` `%` 5/10/20), and `CapitalMarketsScoreEngine.ts:L22,31` (`bandAum` >20/≥10/≥5; `CapitalMarketsDecision.ts:L41` tests `aumGrowth < -5`). Remains `UNMAPPED` / blocked.

#### `006` · `W11-P1-006` (`W10-GAP-006`) — `sector.capital-markets::CM-005` (`Recurring revenue share`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L623` · `W10` matrix `T1=L281`, `T2=L295` · Docket [`W11-P1-006`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.2`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve sourcing recurring/annuity revenue share (`%`) from statutory segment/revenue disclosures (AMC management fees, custody/annuity streams, wealth management) where reliably disclosed by regulated filings, subject to strict non-imputation and explicit segment definition.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-006` Alternative 2 (`UNMAPPED S`) and `mapping.ts:L623` (`TM_RECURRING_REVENUE_PCT` is Technology-bound; requires new `CM_RECURRING_REVENUE_PCT` metric + explicit regulated-filing rubric + W05 `DatasetRightsRecord`). Remains `UNMAPPED` until implemented.

#### `007` · `W11-P1-007` (`W10-GAP-007`) — `sector.capital-markets::CM-006` (`Market share`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L639` · `W10` matrix `T1=L282`, `T2=L296` · Docket [`W11-P1-007`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.2`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked; do not ingest paid commercial exchange/AMFI/CRISIL market-share feeds unless verifiable under W05 local personal-use public-disclosure rules (`AMFI`/exchange/SEBI public monthly/quarterly statistical disclosures). Require explicit source rule if pursued.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-007` (`UNMAPPED S`), `mapping.ts:L639` (`AU_MARKET_SHARE` is Auto-bound), and Common Rules `CR-1`/`CR-3`. Remains `UNMAPPED` / blocked.

### 4.3 `sector.healthcare` (`IES-009` · `healthcare-calibration-1.0.0` — `3` inputs)

#### `008` · `W11-P1-008` (`W10-GAP-008`) — `sector.healthcare::HC-007` (`Working capital / receivables (payer-mix proxy)`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1203` · `W10` matrix `T1=L317`, `T2=L335` · Docket [`W11-P1-008`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.3`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject any ingestion/mapping into `HC-007` under frozen `1.0.0` calibration because the frozen band table has a known non-monotonic defect (`120` band reversal). Requires frozen engine/calibration correction (`v2.0.0`).
- **Docket & Frozen-Code Reconciliation (`DISCREPANCY FLAGGED (see §5.1 #2)`):** Substantive `REJECT CURRENT METRIC` on `v1.0.0` aligns with Docket `W11-P1-008` (`CONFLICT C3`) and `mapping.ts:L1203`. **Defect-description discrepancy (`§5.1 #2`):** PA decision text cites a non-monotonic `120` band reversal; neither `HealthcareScoreEngine.ts` nor `healthcare-calibration-1.0.0.json` contains a `120` band. The actual frozen `v1.0.0` defect (`HealthcareScoreEngine.ts:L35,37,44-48`, `mapping.ts:L1203`) is opposing-direction dual consumption (`bandRevenueQuality >=70/50` higher-better vs `bandEff <30/40/50` lower-better) plus ambiguous `PERCENT or DAYS` unit and `HC-012` fallback.

#### `009` · `W11-P1-009` (`W10-GAP-009`) — `sector.healthcare::HC-012` (`Recurring revenue share`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1275` · `W10` matrix `T1=L322`, `T2=L340` · Docket [`W11-P1-009`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.3`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve sourcing Healthcare recurring/chronic/specialty revenue mix from statutory issuer filings/investor presentations only where explicitly disclosed; never fabricate or extrapolate. Keep `MISSING` when undisclosed.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-009` (`UNMAPPED S`), `mapping.ts:L1275`, and Common Rules `CR-3`/`CR-4` (explicitly excluding proprietary `IQVIA` vendor data). Remains `UNMAPPED` until canonical `OPERATING_METRICS` rubric + W05-backed audited sources exist.

#### `010` · `W11-P1-010` (`W10-GAP-010`) — `sector.healthcare::qualityFlag` (`Clinical quality flag`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1291` · `W10` matrix `T1=L323`, `T2=L341` · Docket [`W11-P1-010`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.3`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked for now unless explicit statutory/regulatory event feed (CDSCO / USFDA / NABH / SEBI LODR regulatory inspection & warning-letter disclosures) is defined and governed; missing flag must remain explicit `MISSING` / `NOT_DECLARED`, never inferred as "clean".
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-010` (`UNMAPPED S`), `mapping.ts:L1291`, `HealthcareScoreEngine.ts:L47,66`, and `HealthcareDecision.ts:L6,31-32` (`clinicalQualityFail` zeroes `clinicalQuality` and caps verdict at `Avoid`). Correctly preserves non-defaulting `MISSING`/`NOT_DECLARED` rule (`CR-4`).

### 4.4 `sector.hospitality` (`IES-010` · `hospitality-calibration-1.0.0` — `7` inputs)

#### `011` · `W11-P1-011` (`W10-GAP-011`) — `sector.hospitality::businessModel` (`Hospitality business model`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1316` · `W10` matrix `T1=L353`, `T2=L371` · Docket [`W11-P1-011`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve manual/issuer-disclosed classification into closed engine vocabulary from company annual reports/filings under W05 personal-use rules, only where unambiguous; never auto-infer or guess mixed models without classification rule.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET; CONTRACT GAP FLAGGED (see §5.2 #2)`):** Matches Docket `W11-P1-011` (`UNMAPPED S`), `mapping.ts:L1316`, and `HospitalityMetrics.ts:L3` / `hospitality-calibration-1.0.0.json:L20-26` (closed enum: `owned | leased | managed | franchised | asset-light`, no `hybrid`, throws at `HospitalityScoreEngine.ts:L58` if unknown). **Contract gap (`§5.2 #2`):** `DatasetContent`/`IssuerRecord` (`fundamentals/types.ts:L15-23`) currently has no `businessModel` or string/enum operating-metric field.

#### `012` · `W11-P1-012` (`W10-GAP-012`) — `sector.hospitality::revparGrowth` (`RevPAR growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1378` · `W10` matrix `T1=L357`, `T2=L375` · Docket [`W11-P1-012`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked for general statutory automation unless company explicitly discloses RevPAR growth in official filings/presentations (and do NOT substitute generic revenue growth). Do not scrape or ingest unauthorized STR paid data.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-012` (`UNMAPPED S`), `mapping.ts:L1378` (no metric-history derivation from `HM_REVPAR` authorized in W10; revenue growth is not RevPAR growth), and `CR-3` (no `STR` scraping/paid data). Remains `UNMAPPED` / blocked.

#### `013` · `W11-P1-013` (`W10-GAP-013`) — `sector.hospitality::gopMargin` (`GOP margin`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1394` · `W10` matrix `T1=L358`, `T2=L376` · Docket [`W11-P1-013`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked unless issuer explicitly discloses hotel-level GOP / segment GOP margin in filings/investor presentations; do not derive synthetic GOP from company-wide EBITDA.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-013` (`UNMAPPED S`) and `mapping.ts:L1394` (`EBITDA` margin is not hotel `GOP` margin). Remains `UNMAPPED` / blocked.

#### `014` · `W11-P1-014` (`W10-GAP-014`) — `sector.hospitality::ebitdaMargin` (`EBITDA margin`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L1410` · `W10` matrix `T1=L359`, `T2=L377` · Docket [`W11-P1-014`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping canonical derived `EBITDA_MARGIN_PCT` into `ebitdaMargin` under frozen `1.0.0` because `HospitalityScoreEngine` scales by `* 2` instead of `* 100` (or expects mis-scaled input). Requires `v2.0.0` engine correction.
- **Docket & Frozen-Code Reconciliation (`NUANCE / SCALING DISCREPANCY FLAGGED (see §5.1 #4)`):** Substantive `REJECT CURRENT METRIC` on `v1.0.0` aligns with Docket `W11-P1-014` (`CONFLICT C2`) and `mapping.ts:L1410`. **Scaling nuance (`§5.1 #4`):** `HospitalityScoreEngine.ts:L38` applies `input.ebitdaMargin * 2` against `HM-008-gop` percentage bands (`15/25/35`, `hospitality-calibration-1.0.0.json:L9`), and `HospitalityMetrics.ts:L9` declares `ebitdaMargin` in `%`; canonical `EBITDA_MARGIN_PCT` (`mapping.ts:L50-59`) already emits percentage points (`1x`), so `* 100` would also mis-scale `EBITDA_MARGIN_PCT` (`20% -> 2000`). Flagged so `v2.0.0` preserves `1x` identity on percentage points.

#### `015` · `W11-P1-015` (`W10-GAP-015`) — `sector.hospitality::feeMix` (`Fee-income mix`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1426` · `W10` matrix `T1=L360`, `T2=L378` · Docket [`W11-P1-015`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve sourcing management/franchise fee mix (`%`) where explicitly disclosed in annual reports / segment notes / investor disclosures; keep `MISSING` where undisclosed.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-015` (`UNMAPPED S`) and `mapping.ts:L1426`. Remains `UNMAPPED` pending `OPERATING_METRICS` contract addition + W05-backed filings.

#### `016` · `W11-P1-016` (`W10-GAP-016`) — `sector.hospitality::demandQualityMix` (`Demand-quality mix`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1441` · `W10` matrix `T1=L361`, `T2=L379` · Docket [`W11-P1-016`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked; reject arbitrary/subjective demand-quality percentages or paid STR corporate/leisure feed without an explicit objective statutory disclosure rule.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-016` (`UNMAPPED S`), `mapping.ts:L1441`, and `CR-3` (no `STR` paid feed or subjective estimates). Remains `UNMAPPED` / blocked.

#### `017` · `W11-P1-017` (`W10-GAP-017`) — `sector.hospitality::roic` (`Return on invested capital`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1472` · `W10` matrix `T1=L363`, `T2=L381` · Docket [`W11-P1-017`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping ROIC under frozen `1.0.0` due to missing canonical metric plus engine doubling and RevPAR-band routing defect. Requires `v2.0.0` engine correction.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-017` (`CONFLICT C2/C3`), `mapping.ts:L1472`, and `HospitalityScoreEngine.ts:L42` (`input.roic * 2` fed into `HM-009-revpar-growth` `3/8/15`). Requires `v2.0.0` engine correction.

### 4.5 `sector.energy` (`IES-011` · `energy-calibration-1.0.0` — `6` inputs)

#### `018` · `W11-P1-018` (`W10-GAP-018`) — `sector.energy::productionGrowth` (`Production growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L951` · `W10` matrix `T1=L397`, `T2=L417` · Docket [`W11-P1-018`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve statutory filing/PPAC-backed production volume growth (`%`) strictly for upstream/E&P issuers where audited/reported production volumes exist; mark refining/marketing/downstream/midstream/city-gas where production volume is inapplicable as `NOT_APPLICABLE` rather than fabricating a metric.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` GAP FLAGGED (see §5.2 #1)`):** Matches Docket `W11-P1-018` (`UNMAPPED S`) and `mapping.ts:L951`. **Engine/qualification gap (`§5.2 #1`):** frozen `qualify.ts:L218` lacks field-level `NOT_APPLICABLE` for downstream/midstream/refining/city-gas issuers, and `EnergyScoreEngine.ts:L34,65-73` throws `Error('no band for EM-006-production-growth value ...')` if `productionGrowth` is omitted.

#### `019` · `W11-P1-019` (`W10-GAP-019`) — `sector.energy::liftingCost` (`Lifting cost`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L967` · `W10` matrix `T1=L398`, `T2=L418` · Docket [`W11-P1-019`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping `EM_LIFTING_COST` (`INR`) into `liftingCost` while frozen engine compares against USD/boe thresholds (`<20`, `20–35`, `35–50`, `>50`). Requires explicit currency/unit conversion contract or `v2.0.0` calibration alignment, and `NOT_APPLICABLE` for downstream/midstream issuers.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` GAP FLAGGED (see §5.2 #1)`):** Matches Docket `W11-P1-019` (`CONFLICT C1`), `mapping.ts:L967`, `operatingMetrics.ts:L153` (`EM_LIFTING_COST` in `INR`), and `energy-calibration-1.0.0.json:L9` (`<20/20–35/35–50/>50` USD/boe). **Engine/qualification gap (`§5.2 #1`):** `EnergyScoreEngine.ts:L35,65-73` throws on missing `liftingCost` and `qualify.ts:L218` lacks subsector `NOT_APPLICABLE` for downstream/midstream.

#### `020` · `W11-P1-020` (`W10-GAP-020`) — `sector.energy::roce` (`Return on capital employed`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1043` · `W10` matrix `T1=L403`, `T2=L423` · Docket [`W11-P1-020`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping `roce` under frozen `1.0.0` because frozen engine routes `roce` to `EM-006` (`0/5/10` production-growth bands). Requires `v2.0.0` engine correction.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-020` (`CONFLICT C2`), `mapping.ts:L1043`, and `EnergyScoreEngine.ts:L39` (routes `roce` to `EM-006-production-growth` `0/5/10`). Requires `v2.0.0`.

#### `021` · `W11-P1-021` (`W10-GAP-021`) — `sector.energy::transitionMix` (`Energy-transition mix`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1059` · `W10` matrix `T1=L404`, `T2=L424` · Docket [`W11-P1-021`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve sourcing renewable/low-carbon revenue or capex share (`%`) only from audited annual reports / BRSR / investor transition disclosures under explicit numerator/denominator rules; keep `MISSING` if not explicitly disclosed.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-021` (`UNMAPPED S`) and `mapping.ts:L1059`. Remains `UNMAPPED` until explicit `OPERATING_METRICS` numerator/denominator rule + audited BRSR/filing ingestion.

#### `022` · `W11-P1-022` (`W10-GAP-022`) — `sector.energy::fcfYield` (`Free-cash-flow yield`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1074` · `W10` matrix `T1=L405`, `T2=L425` · Docket [`W11-P1-022`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping `fcfYield` under frozen `1.0.0` due to `EM-006` band-routing defect. Requires `v2.0.0` engine correction.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-022` (`CONFLICT C2`), `mapping.ts:L1074`, and `EnergyScoreEngine.ts:L40` (routes `fcfYield` to `EM-006-production-growth` `0/5/10`). Requires `v2.0.0`.

#### `023` · `W11-P1-023` (`W10-GAP-023`) — `sector.energy::evEbitda` (`EV / EBITDA`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1090` · `W10` matrix `T1=L406`, `T2=L426` · Docket [`W11-P1-023`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping `evEbitda` under frozen `1.0.0` due to `EM-003` leverage-band defect. Requires `v2.0.0` engine correction.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-023` (`CONFLICT C2`), `mapping.ts:L1090`, and `EnergyScoreEngine.ts:L41` (routes `evEbitda` to `EM-003-leverage` `1.5/2.5/3.5`). Requires `v2.0.0`.

### 4.6 `sector.utilities` (`IES-012` · `utilities-calibration-1.0.0` — `5` inputs)

#### `024` · `W11-P1-024` (`W10-GAP-024`) — `sector.utilities::rateBaseGrowth` (`Rate-base growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2475` · `W10` matrix `T1=L443`, `T2=L465` · Docket [`W11-P1-024`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.6`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve deriving regulatory equity / regulated asset base growth from CERC/SERC tariff orders and regulated asset disclosures strictly for regulated utilities (`regulated-electric`, `gas-distribution`, `water-utilities`). Treat pure merchant/unregulated IPPs as `NOT_APPLICABLE` rather than coercing an estimate.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` GAP FLAGGED (see §5.2 #1)`):** Matches Docket `W11-P1-024` (`UNMAPPED S`), `mapping.ts:L2475`, and `operatingMetrics.ts:L154` (`UM_RAB` is level in `INR_CRORE`, not `%` growth). **Engine/qualification gap (`§5.2 #1`):** frozen `qualify.ts:L218` lacks field-level `NOT_APPLICABLE` for `ipp-merchant` and `UtilitiesScoreEngine.ts:L33,60-68` throws on omitted `rateBaseGrowth`.

#### `025` · `W11-P1-025` (`W10-GAP-025`) — `sector.utilities::ffoDebt` (`FFO / debt`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2506` · `W10` matrix `T1=L445`, `T2=L467` · Docket [`W11-P1-025`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.6`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked until exact canonical FFO formula (`PAT + D&A + deferred tax + non-cash charges` or `OCF before working-capital changes`) and line-item availability are fixed; do not silently substitute standard OCF.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-025` (`UNMAPPED S`), `mapping.ts:L2506`, and `lineItems.ts:L16-79` (`LINE_ITEMS` omits `DEFERRED_TAX` and `OCF_BEFORE_WORKING_CAPITAL_CHANGES`; `OPERATING_CASH_FLOW` is not FFO). Remains `UNMAPPED` / blocked.

#### `026` · `W11-P1-026` (`W10-GAP-026`) — `sector.utilities::omEfficiency` (`O&M efficiency`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L2522` · `W10` matrix `T1=L446`, `T2=L468` · Docket [`W11-P1-026`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.6`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked until exact canonical numerator and denominator (`O&M per MW` vs `O&M / regulated revenue` vs `O&M / RAB`) are declared and matched to frozen calibration.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-026` (`UNMAPPED S+M`) and `mapping.ts:L2522` (denominator undeclared; `LINE_ITEMS` also omits `FUEL_COST`). Remains `UNMAPPED` / blocked.

#### `027` · `W11-P1-027` (`W10-GAP-027`) — `sector.utilities::saidi` (`SAIDI`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2551` · `W10` matrix `T1=L448`, `T2=L470` · Docket [`W11-P1-027`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.6`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve sourcing SAIDI from statutory SERC/DISCOM reliability filings strictly for distribution utilities (`regulated-electric` distribution / multi-utility with distribution). Mark pure generation/transmission utilities as `NOT_APPLICABLE`.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` GAP FLAGGED (see §5.2 #1)`):** Matches Docket `W11-P1-027` (`UNMAPPED S`) and `mapping.ts:L2551`. **Engine/qualification gap (`§5.2 #1`):** frozen `qualify.ts:L218` lacks subsector `NOT_APPLICABLE` for generation/transmission utilities and `UtilitiesScoreEngine.ts:L36,60-68` throws on omitted `saidi`.

#### `028` · `W11-P1-028` (`W10-GAP-028`) — `sector.utilities::peRatio` (`Price / earnings`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L2627` · `W10` matrix `T1=L453`, `T2=L475` · Docket [`W11-P1-028`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.6`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping `peRatio` under frozen `1.0.0` because frozen engine feeds `peRatio` into `UM-003` (`3 / 4.5 / 6` debt-to-EBITDA bands). Requires `v2.0.0` engine correction.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-028` (`CONFLICT C2`), `mapping.ts:L2627`, and `UtilitiesScoreEngine.ts:L38` (`peRatio` fed into `UM-003-leverage` `3/4.5/6`). Requires `v2.0.0`.

### 4.7 `sector.consumer` (`IES-013` · `consumer-calibration-1.0.0` — `6` inputs)

#### `029` · `W11-P1-029` (`W10-GAP-029`) — `sector.consumer::priceContribution` (`Price contribution`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L740` · `W10` matrix `T1=L494`, `T2=L516` · Docket [`W11-P1-029`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked for general statutory automation unless company explicitly quantifies price vs volume contribution in MD&A/investor filings; do not estimate from generic CPI/WPI or scraped Nielsen data.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-029` (`UNMAPPED S`), `mapping.ts:L740`, and `CR-3` (no CPI/WPI proxy or scraped Nielsen data). Remains `UNMAPPED` / blocked.

#### `030` · `W11-P1-030` (`W10-GAP-030`) — `sector.consumer::brandLoyalty` (`Brand loyalty`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L756` · `W10` matrix `T1=L495`, `T2=L517` · Docket [`W11-P1-030`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked unless an objective statutory/audited repeat-rate or retention disclosure contract is defined; reject subjective proxy scores and unauthorized commercial NielsenIQ/Kantar feeds.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-030` (`UNMAPPED S`), `mapping.ts:L756`, and `CR-3` (no subjective proxies or unauthorized `NielsenIQ`/`Kantar` feeds). Remains `UNMAPPED` / blocked.

#### `031` · `W11-P1-031` (`W10-GAP-031`) — `sector.consumer::marginResilience` (`Margin resilience`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L771` · `W10` matrix `T1=L496`, `T2=L518` · Docket [`W11-P1-031`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked until exact multi-year resilience formula (`5Y/3Y gross-margin volatility` vs `margin drawdown`) is specified and verified against frozen calibration.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-031` (`UNMAPPED S`), `mapping.ts:L771`, and `consumer-calibration-1.0.0.json:L11` (`CM-008-margin-resilience` `0.4/0.6/0.8` unitless index). Remains `UNMAPPED` / blocked.

#### `032` · `W11-P1-032` (`W10-GAP-032`) — `sector.consumer::fcfYield` (`Free-cash-flow yield`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L801` · `W10` matrix `T1=L498`, `T2=L520` · Docket [`W11-P1-032`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping `fcfYield` under frozen `1.0.0` due to engine `* 100` scaling and revenue-growth band routing defect. Requires `v2.0.0` engine correction.
- **Docket & Frozen-Code Reconciliation (`DISCREPANCY FLAGGED (see §5.1 #3)`):** Substantive `REJECT CURRENT METRIC` on `v1.0.0` aligns with Docket `W11-P1-032` (`CONFLICT C2`) and `mapping.ts:L801`. **Code discrepancy (`§5.1 #3`):** PA text cites `"engine * 100 scaling"`, whereas frozen `ConsumerScoreEngine.ts:L45` reads `this.band('CM-002-revenue-growth', input.fcfYield)` **with ZERO `* 100` scaling** (`1x` unscaled). Rejection stands on the `CM-002-revenue-growth` band-routing defect (`v2.0.0` required).

#### `033` · `W11-P1-033` (`W10-GAP-033`) — `sector.consumer::peRatio` (`Price / earnings`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L877` · `W10` matrix `T1=L503`, `T2=L525` · Docket [`W11-P1-033`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping `peRatio` under frozen `1.0.0` due to `CM-003` leverage-band routing defect. Requires `v2.0.0` engine correction.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-033` (`CONFLICT C2`), `mapping.ts:L877`, and `ConsumerScoreEngine.ts:L38` (`peRatio` fed into `CM-003-leverage` `1.5/2.5/3.5`). Requires `v2.0.0`.

#### `034` · `W11-P1-034` (`W10-GAP-034`) — `sector.consumer::roic` (`Return on invested capital`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L893` · `W10` matrix `T1=L504`, `T2=L526` · Docket [`W11-P1-034`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping `roic` under frozen `1.0.0` due to engine `* 100` scaling and revenue-growth band routing defect. Requires `v2.0.0` engine correction.
- **Docket & Frozen-Code Reconciliation (`DISCREPANCY FLAGGED (see §5.1 #3)`):** Substantive `REJECT CURRENT METRIC` on `v1.0.0` aligns with Docket `W11-P1-034` (`CONFLICT C2`) and `mapping.ts:L893`. **Code discrepancy (`§5.1 #3`):** PA text cites `"engine * 100 scaling"`, whereas frozen `ConsumerScoreEngine.ts:L44` reads `this.band('CM-002-revenue-growth', input.roic)` **with ZERO `* 100` scaling** (`1x` unscaled). Rejection stands on the `CM-002-revenue-growth` band-routing defect (`v2.0.0` required).

### 4.8 `sector.industrials` (`IES-014` · `industrials-calibration-1.0.0` — `8` inputs)

#### `035` · `W11-P1-035` (`W10-GAP-035`) — `sector.industrials::archetype` (`Industrials archetype`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1515` · `W10` matrix `T1=L542`, `T2=L564` · Docket [`W11-P1-035`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve explicit issuer sub-model classification from annual report business-segment disclosure into closed vocabulary (`oem`, `epc`, `diversified`, etc.) with documented classification rule.
- **Docket & Frozen-Code Reconciliation (`CONTRACT & VOCABULARY NOTES FLAGGED (see §5.2 #2)`):** Matches Docket `W11-P1-035` (`UNMAPPED S`) and `mapping.ts:L1515`. **Vocabulary & contract notes (`§5.2 #2`):** (a) closed `IndustrialsMetrics.ts:L4` / `industrials-calibration-1.0.0.json:L29-35` enum is `['oem', 'aftermarket', 'epc', 'distributor', 'diversified']` (five literals, including `aftermarket` & `distributor`); (b) `IndustrialsScoreEngine.ts:L94` multiplies `w[2]` (`risk`) without renormalizing composite weights; (c) `IssuerRecord` (`fundamentals/types.ts:L15-23`) currently lacks an `archetype` contract field.

#### `036` · `W11-P1-036` (`W10-GAP-036`) — `sector.industrials::evEbitda` (`EV / EBITDA (mid-cycle)`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1578` · `W10` matrix `T1=L546`, `T2=L568` · Docket [`W11-P1-036`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve deterministic `EV / EBITDA` derivation only using EquiCore/verified EOD market cap + W07 `capital-structure/1.0.0` guarded net debt (honoring `L-038`/`L-039`/`L-040` withholding) over trailing positive EBITDA; fail closed on missing debt-deduction components, stale price, or `EBITDA <= 0`.
- **Docket & Frozen-Code Reconciliation (`CONFLICTS & CONTRACT GAPS FLAGGED (see §5.2 #3)`):** Authorizes `EV / EBITDA` directionally with W07 guardrails (`mapping.ts:L1578`), **but four frozen-code/contract conflicts exist (`§5.2 #3`):** (a) `IndustrialsMetrics.ts:L8` & `mapping.ts:L1578` specify **`mid-cycle`** EBITDA (`<8 / 8–12 / 12–16 / >=16`), whereas PA approves **`trailing positive EBITDA`**; (b) `FieldResolver` (`resolve.ts`) does not consume `DatasetContent.prices` (`PriceRecord[]`), EquiCore EOD, or `structure.netDebt`, and `PriceRecord` carries per-share price (`fundamentals/types.ts:L63-71`) while `LINE_ITEMS` has only `DILUTED_SHARES` (`EPS-implied`, `dilutionProxy: true`), not `SHARES_OUTSTANDING`; (c) W07 `equityValueFromEnterprise` (`capitalStructure.ts:L410-444`) spans `netDebt + minorityInterest + preferenceCapital - associatesAndJV` (`L-038` on `PREFERENCE_CAPITAL`, `L-039` on `CURRENT_INVESTMENTS`, `L-040` in `assessment/`), whereas PA states `market cap + W07 guarded net debt`; (d) `qualify.ts:L62-66` selects `ANNUAL` periods, not `TTM`.

#### `037` · `W11-P1-037` (`W10-GAP-037`) — `sector.industrials::roce` (`Return on capital employed`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1594` · `W10` matrix `T1=L547`, `T2=L569` · Docket [`W11-P1-037`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve canonical `ROCE = EBIT / Capital Employed` with `Capital Employed = Total Equity + Gross Debt (W07)`. Disclose period-end vs average denominator clearly. Do not approve `Total Assets - Current Liabilities` until a `TOTAL_CURRENT_LIABILITIES` line item exists in the contract.
- **Docket & Frozen-Code Reconciliation (`POLICY-GATE CONFLICT FLAGGED (see §5.2 #4)`):** Matches Docket `W11-P1-037` Alternative 2 (`TOTAL_EQUITY + W07 grossDebt`, since `lineItems.ts` omits `TOTAL_CURRENT_LIABILITIES`; `mapping.ts:L1594`). **Policy-gate conflict (`§5.2 #4`):** `DEFAULT_QUALIFICATION_POLICY.allowClosingBalanceRatioDerivations` is **`false`** (`types.ts:L272`, enforced `resolve.ts:L401`), so a single-period closing-balance `ROCE` derivation is blocked (`FIELD_DERIVATION_NOT_PERMITTED`) unless either a two-period average `(CE_t + CE_{t-1})/2` is defined or the policy override is explicitly enabled (as for `ROE_PCT`/`ROA_PCT` at `mapping.ts:L88,98`).

#### `038` · `W11-P1-038` (`W10-GAP-038`) — `sector.industrials::backlog` (`Order backlog`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L1610` · `W10` matrix `T1=L548`, `T2=L570` · Docket [`W11-P1-038`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve `Order Book / TTM Revenue` ratio (`IM-006`) for EPC/capital-goods/defense issuers using statutory order-book disclosures (`IN_ORDER_BOOK / Revenue`), NOT raw crore order book directly. Mark non-order-book short-cycle/distributors as `NOT_APPLICABLE`.
- **Docket & Frozen-Code Reconciliation (`UNIT & CROSS-SOURCE DERIVATION CONFLICTS FLAGGED (see §5.2 #1, #5)`):** Matches Docket `W11-P1-038` Alternative 2 (`IN_ORDER_BOOK / Revenue`; `mapping.ts:L1610`). **Implementation/contract conflicts (`§5.2 #1, #5`):** (a) `operatingMetrics.ts:L156` stores `IN_ORDER_BOOK` in `INR_CRORE` while `lineItems.ts:L110` & `builder.ts:L424` store `REVENUE_FROM_OPERATIONS` in raw `INR` (`UNIT` — `10^7` scale factor required); (b) `resolve.ts` has no derivation combining `OperatingMetricRecord` and `LineItemId`; (c) W10 `qualify.ts:L62-66` selects `ANNUAL` revenue rather than `TTM`; (d) `qualify.ts:L218` lacks field-level `NOT_APPLICABLE` for short-cycle/distributors.

#### `039` · `W11-P1-039` (`W10-GAP-039`) — `sector.industrials::aftermarketShare` (`Aftermarket share`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1641` · `W10` matrix `T1=L550`, `T2=L572` · Docket [`W11-P1-039`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve statutory segment/service revenue split where explicitly disclosed in annual report revenue disaggregation (Ind AS 115); treat pure EPC issuers without aftermarket business cleanly as `NOT_APPLICABLE` (or zero only if issuer explicitly reports zero aftermarket/services revenue).
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` GAP FLAGGED (see §5.2 #1)`):** Matches Docket `W11-P1-039` (`UNMAPPED S`) and `mapping.ts:L1641`. **Contract/qualification gap (`§5.2 #1`):** requires canonical `OPERATING_METRICS` rubric + W05-backed filings AND field-level `NOT_APPLICABLE` semantics in `qualify.ts:L218` for pure EPC issuers (distinguishing `NOT_APPLICABLE` vs explicit reported zero).

#### `040` · `W11-P1-040` (`W10-GAP-040`) — `sector.industrials::fcfYield` (`Free-cash-flow yield`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1656` · `W10` matrix `T1=L551`, `T2=L573` · Docket [`W11-P1-040`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve deterministic `FCF Yield = (OCF - Capex) / Market Cap` (or EquiCore market cap + W07-consistent valuation rules), using verified personal-use filings + EquiCore/Dhan EOD market cap, with explicit handling for missing/invalid market cap or negative capex conventions.
- **Docket & Frozen-Code Reconciliation (`CONTRACT & CAPEX-SIGN CONFLICTS FLAGGED (see §5.2 #3)`):** Authorizes deterministic `(OCF - Capex) / Market Cap` directionally (`mapping.ts:L1656`), **subject to contract gaps (`§5.2 #3`):** `FieldResolver` (`resolve.ts`) does not read `PriceRecord[]` or EquiCore EOD; `LINE_ITEMS` has `DILUTED_SHARES` (`dilutionProxy: true`) rather than `SHARES_OUTSTANDING`; and `lineItems.ts:L157` defines `CAPITAL_EXPENDITURE` as `POSITIVE_MAGNITUDE` (`resolve.ts:L562` blocks negative capex via `FIELD_NEGATIVE_BASE`), requiring sign normalization at IID ingestion.

#### `041` · `W11-P1-041` (`W10-GAP-041`) — `sector.industrials::orderGrowth` (`Order growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1672` · `W10` matrix `T1=L552`, `T2=L574` · Docket [`W11-P1-041`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve statutory filing-based order-intake / backlog YoY growth (`%`) where issuer explicitly discloses order inflow or year-end order book series; keep `MISSING` where undisclosed.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-041` (`UNMAPPED S`) and `mapping.ts:L1672`. Remains `UNMAPPED` pending `OPERATING_METRICS` definition + W05-backed filings; missing remains `MISSING` (`CR-4`).

#### `042` · `W11-P1-042` (`W10-GAP-042`) — `sector.industrials::projectRiskExposure` (`Project risk exposure`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1703` · `W10` matrix `T1=L554`, `T2=L576` · Docket [`W11-P1-042`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked unless exact objective contract metric (e.g., fixed-price EPC revenue share `%` / liquidated damages ratio / unbilled-revenue ratio) is defined and matched to frozen calibration.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-042` (`UNMAPPED S`) and `mapping.ts:L1703`. Remains `UNMAPPED` / blocked.

### 4.9 `sector.technology` (`IES-015` · `technology-calibration-1.0.0` — `7` inputs)

#### `043` · `W11-P1-043` (`W10-GAP-043`) — `sector.technology::archetype` (`Technology archetype`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2087` · `W10` matrix `T1=L594`, `T2=L620` · Docket [`W11-P1-043`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve explicit statutory classification into closed technology archetype vocabulary (`it-services`, `software-saas`, `hybrid`, etc.) based on Ind AS 115 revenue-disaggregation notes.
- **Docket & Frozen-Code Reconciliation (`VOCABULARY CONFLATION & CONTRACT GAP FLAGGED (see §5.2 #2)`):** Authorizes statutory archetype classification (`mapping.ts:L2087`), **but PA examples (`it-services`, `software-saas`, `hybrid`) conflate `subsegment` with `archetype` (`§5.2 #2`):** in `TechnologyMetrics.ts:L16,45` & `technology-calibration-1.0.0.json:L21-42`, **`it-services` and `software-saas` are `subsegment` literals**, whereas `archetype` is the closed 9-literal enum `['license', 'subscription', 'usage-based', 'transaction-platform', 'hardware', 'foundry-manufacturing', 'services-project', 'managed-services', 'hybrid']` (IT services issuers map to `services-project`, `managed-services`, or `hybrid` + `hybridDominant`). Passing `'it-services'` as `archetype` silently defaults `TechnologyScoreEngine.ts:L91` risk multiplier to `1.0`. Also `IssuerRecord` (`fundamentals/types.ts:L15-23`) has no `archetype` field.

#### `044` · `W11-P1-044` (`W10-GAP-044`) — `sector.technology::evRevenue` (`EV / revenue`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L2165` · `W10` matrix `T1=L599`, `T2=L625` · Docket [`W11-P1-044`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve deterministic `EV / Revenue` using EquiCore/verified EOD market cap + W07 guarded net debt over TTM/annual `Revenue from Operations`; fail closed on W07 debt-deduction blockers or missing price.
- **Docket & Frozen-Code Reconciliation (`CONTRACT & MARKET-CAP GAPS FLAGGED (see §5.2 #3)`):** Matches Docket `W11-P1-044` (`UNMAPPED S+M`, `mapping.ts:L2165`) in locking denominator to `Revenue from Operations` (resolving `TechnologyMetrics.ts:L23`'s EV/Revenue vs EV/EBITDA ambiguity), **subject to W10 EV/MarketCap contract gaps (`§5.2 #3`):** `FieldResolver` does not read `PriceRecord[]`, EquiCore EOD, or `structure.netDebt`, `LINE_ITEMS` lacks `SHARES_OUTSTANDING`, and W07 equity bridge terms (`minorityInterest`, `preferenceCapital`, `associatesAndJV`) vs `netDebt`-only EV require explicit bridge alignment.

#### `045` · `W11-P1-045` (`W10-GAP-045`) — `sector.technology::fcfYield` (`Free-cash-flow yield`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2181` · `W10` matrix `T1=L600`, `T2=L626` · Docket [`W11-P1-045`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve deterministic `FCF Yield = (OCF - Capex) / Market Cap` using verified filing cash flows and EquiCore/verified EOD market cap; never coerce missing inputs to zero.
- **Docket & Frozen-Code Reconciliation (`CONTRACT & CAPEX-SIGN CONFLICTS FLAGGED (see §5.2 #3)`):** Matches Docket `W11-P1-045` (`UNMAPPED S`, `mapping.ts:L2181`), **subject to contract gaps (`§5.2 #3`):** `FieldResolver` lacks `PriceRecord[]`/EquiCore MarketCap resolution and `SHARES_OUTSTANDING`, and `CAPITAL_EXPENDITURE` (`lineItems.ts:L157`, `resolve.ts:L562`) enforces `POSITIVE_MAGNITUDE`.

#### `046` · `W11-P1-046` (`W10-GAP-046`) — `sector.technology::grossMargin` (`Gross margin`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L2226` · `W10` matrix `T1=L603`, `T2=L629` · Docket [`W11-P1-046`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve deterministic Gross Margin only where Cost of Revenue / Cost of Services is explicitly and unambiguously reported in the filing (e.g., Form 20-F functional P&L for Infosys/TCS/Wipro, or audited Cost of Materials + Inventory + Subcontracting where verified). Never approximate from India Schedule III nature-of-expense lines without explicit mapping rule.
- **Docket & Frozen-Code Reconciliation (`CONTRACT & CURRENCY GAPS FLAGGED (see §5.2 #6)`):** Matches Docket `W11-P1-046` (`UNMAPPED S+M`, `mapping.ts:L2226`) and `CR-4`. **Contract/currency gaps (`§5.2 #6`):** `LINE_ITEMS` (`lineItems.ts:L16-79`) has no `COST_OF_REVENUE` / `COST_OF_SERVICES` / `SUBCONTRACTING_EXPENSE` line item (`V4` or `OPERATING_METRICS` needed), and `period.ts:L13` locks `ReportingCurrency = 'INR'` whereas Form 20-F functional P&Ls for Infosys/TCS/Wipro are USD (requiring consistent same-filing numerator/denominator currency or statutory INR mapping).

#### `047` · `W11-P1-047` (`W10-GAP-047`) — `sector.technology::rdIntensity` (`R&D intensity`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2242` · `W10` matrix `T1=L604`, `T2=L630` · Docket [`W11-P1-047`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked pending explicit contract rule on Ind AS 38 (`expensed R&D + capitalized development` vs `expensed only`) and line-item extension in `LINE_ITEMS` (`RD_EXPENSE`) plus verification for IT services issuers.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE; CALIBRATION NOTE RETAINED`):** Matches Docket `W11-P1-047` (`UNMAPPED S`, `mapping.ts:L2242`) and `lineItems.ts` (`RD_EXPENSE` absent). Technical note retained: frozen `TM-009` 3-band table `<5 / 5–10 / >=10` (`technology-calibration-1.0.0.json:L16`) scores Indian IT services (`~0.5–1.5%`) at floor `40` (`25%` of `growth`). Remains `UNMAPPED` / blocked.

#### `048` · `W11-P1-048` (`W10-GAP-048`) — `sector.technology::customerConcentration` (`Customer concentration`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2257` · `W10` matrix `T1=L605`, `T2=L631` · Docket [`W11-P1-048`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve statutory disclosure extraction only where explicit top-10 / major-customer share is disclosed (e.g., Form 20-F / Ind AS 108.34 >=10% customer disclosure); do not fabricate top-10 percentage when statutory Ind AS filing only discloses whether any single customer >10%.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-048` (`UNMAPPED S`, `mapping.ts:L2257`) and `CR-4` (prohibits fabricating Top-10 `%` from Ind AS 108.34 single-customer `>10%` disclosures). Remains `UNMAPPED` until `OPERATING_METRICS` definition + W05-backed filings.

#### `049` · `W11-P1-049` (`W10-GAP-049`) — `sector.technology::usageGrowth` (`Usage growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2287` · `W10` matrix `T1=L607`, `T2=L633` · Docket [`W11-P1-049`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`REJECT AS UNIVERSAL REQUIREMENT`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject making `usageGrowth` a mandatory blocking requirement for non-usage IT services/outsourcing issuers; scope strictly to usage-priced/consumption SaaS/platform archetypes via `NOT_APPLICABLE` or controlled engine/contract revision (`v2.0.0`).
- **Docket & Frozen-Code Reconciliation (``v2.0.0` CONTRACT DEPENDENCY FLAGGED (see §5.2 #1)`):** Matches Docket `W11-P1-049` (`UNMAPPED S`) Alternative 2 (`v2.0.0` scoping/decommission). **Frozen `v1.0.0` constraint (`§5.2 #1`):** in frozen `mapping.ts:L2287` & `TechnologyScoreEngine.ts:L81`, `usageGrowth` is unconditionally `REQUIRED` (`35%` of `growth` pillar) for all technology issuers including `it-services`, and `qualify.ts:L218` has no subsegment/archetype `NOT_APPLICABLE` bypass. Remains blocking on `v1.0.0` until a governed `v2.0.0` engine/contract revision.

### 4.10 `sector.telecom` (`IES-016` · `telecommunications-calibration-1.0.0` — `4` inputs)

#### `050` · `W11-P1-050` (`W10-GAP-050`) — `sector.telecom::TL-002` (`Subscribers`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L2328` · `W10` matrix `T1=L650`, `T2=L664` · Docket [`W11-P1-050`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.10`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve statutory TRAI / quarterly investor KPI subscriber count in **millions** (matching engine `1,000 / 3,000 / 6,000` or verified unit conversion — NOTE: require calibration/unit reconciliation before enabling `TL_SUBSCRIBERS`, since frozen bands `1,000 / 3,000 / 6,000` in millions exceed global population if read as millions; hold active enablement if unit mismatch confirmed!).
- **Docket & Frozen-Code Reconciliation (`UNIT-MISMATCH HOLD CONFIRMED (see §5.1 #5)`):** Matches Docket `W11-P1-050` (`CONFLICT C1`), `mapping.ts:L2328`, `operatingMetrics.ts:L161` (`TL_SUBSCRIBERS` `unit = COUNT`), and `telecommunications-calibration-1.0.0.json:L32-60` (`<1,000 / 1,000–3,000 / 3,000–6,000 / >=6,000`). **Confirmed per PA's own conditional `NOTE` (`§5.1 #5`):** `1,000–6,000` in **millions** equals `1B–6B` subscribers (exceeding India/global operator bases); the frozen calibration uses an undeclared multiple (lakhs/`'00k`), NOT millions. Therefore active enablement of `TL-002` / `TL_SUBSCRIBERS` remains **HELD** until `v2.0.0` calibration/unit alignment.

#### `051` · `W11-P1-051` (`W10-GAP-051`) — `sector.telecom::TL-005` (`Debt / EBITDA`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L2374` · `W10` matrix `T1=L653`, `T2=L667` · Docket [`W11-P1-051`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.10`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping `Gross Debt / EBITDA` into `TL-005` under frozen `1.0.0` because frozen `TL-005` scoring is inverted (`<2 -> 40`, `>=9 -> 90`, rewarding higher leverage). Requires `v2.0.0` calibration correction.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-051` (`CONFLICT C3`), `mapping.ts:L2374`, and `telecommunications-calibration-1.0.0.json:L104-132` (`<2 -> 40, 2–5 -> 60, 5–9 -> 68.4, >=9 -> 90` inverted). Requires `v2.0.0`.

#### `052` · `W11-P1-052` (`W10-GAP-052`) — `sector.telecom::TL-006` (`Free-cash-flow yield`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2390` · `W10` matrix `T1=L654`, `T2=L668` · Docket [`W11-P1-052`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.10`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve deterministic `FCF Yield = (OCF - Capex) / Market Cap` under W05/EquiCore market-cap and cash-flow guardrails; explicitly note spectrum capex treatment rules before live scoring.
- **Docket & Frozen-Code Reconciliation (`CONTRACT & CAPEX-SIGN CONFLICTS FLAGGED (see §5.2 #3)`):** Matches Docket `W11-P1-052` (`UNMAPPED S`, `mapping.ts:L2390`), **subject to contract gaps (`§5.2 #3`):** `FieldResolver` lacks `PriceRecord[]`/EquiCore MarketCap resolution and `SHARES_OUTSTANDING`, `CAPITAL_EXPENDITURE` enforces `POSITIVE_MAGNITUDE` (`resolve.ts:L562`), and spectrum-auction cash-flow vs deferred-liability capex rules require explicit definition before mapping.

#### `053` · `W11-P1-053` (`W10-GAP-053`) — `sector.telecom::TL-007` (`Network quality`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L2405` · `W10` matrix `T1=L655`, `T2=L669` · Docket [`W11-P1-053`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.10`)
- **PA Decision Category:** **`REJECT AS UNIVERSAL REQUIREMENT`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked for general statutory automation unless TRAI QoS / verified statutory network-KPI scale is explicitly declared and normalized; do not use unverified third-party OpenSignal/Ookla scores without W05 licensing verification and explicit index mapping.
- **Docket & Frozen-Code Reconciliation (`CATEGORY/TEXT TENSION & `v2.0.0` CONSTRAINT FLAGGED (see §5.1 #6, §5.2 #1)`):** **Discrepancies flagged (`§5.1 #6`, `§5.2 #1`):** (a) assigned category is `REJECT AS UNIVERSAL REQUIREMENT`, whereas the body text (`"Keep blocked for general statutory automation unless..."`) reads as a `HOLD` rule without identifying which telecom subsegments (`wireless`, `wireline`, `integrated`) drop `TL-007`; (b) in frozen `v1.0.0` (`mapping.ts:L2405`, `TelecomScoreEngine.ts:L54,64`), `TL-007` is unconditionally `REQUIRED` (`40%` of `quality`) across all three telecom segments (`integrated | wireless | wireline` in `telecommunications-calibration-1.0.0.json`) and cannot be made conditional without a `v2.0.0` engine/contract revision.

### 4.11 `sector.auto` (`IES-017` · `automobile-calibration-1.0.0` — `4` inputs)

#### `054` · `W11-P1-054` (`W10-GAP-054`) — `sector.auto::AU-001` (`Production volume`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L294` · `W10` matrix `T1=L683`, `T2=L697` · Docket [`W11-P1-054`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.11`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve SIAM / FADA / annual-report statutory vehicle production/wholesale volume (`COUNT`) for auto OEMs, subject to explicit unit clarity (`units` vs `'000 units`) and calibration review (`50k/100k/150k` bands vs actual OEM scale); mark pure auto-ancillary suppliers where unit count is non-comparable as `NOT_APPLICABLE`.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` & SCALE GAPS FLAGGED (see §5.2 #1, #8)`):** Matches Docket `W11-P1-054` (`UNMAPPED S`, `mapping.ts:L294`) and `automobile-calibration-1.0.0.json:L8` (`50k/100k/150k`). **Gaps (`§5.2 #1, #8`):** requires `OPERATING_METRICS` contract addition, unit/calibration alignment (`v2.0.0` for OEMs producing `500k–6M` units vs `50k/100k/150k` bands carrying `50%` of `quality` and `50%` of `valuation`), and field-level `NOT_APPLICABLE` in `qualify.ts:L218` for auto-ancillary suppliers.

#### `055` · `W11-P1-055` (`W10-GAP-055`) — `sector.auto::AU-002` (`Capacity utilisation`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L310` · `W10` matrix `T1=L684`, `T2=L698` · Docket [`W11-P1-055`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.11`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping `AU_CAPACITY_UTILISATION` (`0–100%`) into `AU-002` under frozen `1.0.0` while frozen bands are `<5 / 5–7 / 7–10 / >=10`. Requires `v2.0.0` calibration fix.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-055` (`CONFLICT C1`), `mapping.ts:L310`, `operatingMetrics.ts:L162` (`0–100%`), and `automobile-calibration-1.0.0.json:L9` (`<5 / 5–7 / 7–10 / >=10`). Requires `v2.0.0`.

#### `056` · `W11-P1-056` (`W10-GAP-056`) — `sector.auto::AU-006` (`R&D intensity`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L372` · `W10` matrix `T1=L688`, `T2=L702` · Docket [`W11-P1-056`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.11`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve statutory Schedule III / annual-report R&D disclosure (`Form MGT-7 / BRSR / R&D annexure expensed + capitalized R&D`) only after explicit Ind AS 38 accounting-policy rule and `LINE_ITEMS` (`RD_EXPENSE`) extension.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE; CALIBRATION NOTE RETAINED`):** Matches Docket `W11-P1-056` (`UNMAPPED S`), `mapping.ts:L372`, and `lineItems.ts` (`RD_EXPENSE` absent). Technical note retained: frozen `AU-006` (`<5 / 5–8 / 8–12 / >=12%` in `automobile-calibration-1.0.0.json:L13`) penalizes typical Indian auto R&D (`1–4%`) at floor `40` across `40%` of `risk` and `100%` of `capitalEfficiency` (`AutoScoreEngine.ts:L60,62`). Remains `UNMAPPED` pending `LINE_ITEMS` + Ind AS 38 rule.

#### `057` · `W11-P1-057` (`W10-GAP-057`) — `sector.auto::AU-007` (`Dealer network`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L388` · `W10` matrix `T1=L689`, `T2=L703` · Docket [`W11-P1-057`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.11`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked unless annual report / FADA / OEM statutory filing explicitly reports domestic sales & service touchpoints on a consistent definition; reject scraping dealer locators.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-057` (`UNMAPPED S`), `mapping.ts:L388` (note frozen `8 / 12 / 20` at `automobile-calibration-1.0.0.json:L14` vs `hundreds/thousands` of outlets), and `CR-3` (no dealer-locator scraping). Remains `UNMAPPED` / blocked.

### 4.12 `sector.materials` (`IES-020` · `materials-metals-calibration-1.0.0` — `5` inputs)

#### `058` · `W11-P1-058` (`W10-GAP-058`) — `sector.materials::MM-001` (`Commodity price trend`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1856` · `W10` matrix `T1=L717`, `T2=L733` · Docket [`W11-P1-058`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.12`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked; do not ingest paid commercial CRU / Platts / Fastmarkets / Wood Mackenzie benchmarks. Only reconsider if explicit public exchange/ministry benchmark index (`LME`/IBM/MoC public series) is authorized under W05.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-058` (`UNMAPPED S`), `mapping.ts:L1856`, and `CR-3` (no paid `CRU`/`Platts`/`Fastmarkets`/`Wood Mackenzie`). Remains `UNMAPPED` / blocked.

#### `059` · `W11-P1-059` (`W10-GAP-059`) — `sector.materials::MM-002` (`Production volume`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1872` · `W10` matrix `T1=L718`, `T2=L734` · Docket [`W11-P1-059`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.12`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve audited annual-report steel/cement/aluminium production volume **only after explicit unit normalization** (`'000 MT` vs `MTPA` vs `1,000 / 2,500 / 4,000` frozen bands) and issuer applicability (`NOT_APPLICABLE` for diversified/trading where non-additive).
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET; SUBSECTOR `NOT_APPLICABLE` & SCALE GAPS FLAGGED (see §5.2 #1, #8)`):** Matches Docket `W11-P1-059` (`UNMAPPED S`), `mapping.ts:L1872`, and `materials-metals-calibration-1.0.0.json:L32-54` (`1,000 / 2,500 / 4,000`, carrying `50%` of `growth` & `40%` of `valuation` in `MaterialsScoreEngine.ts:L63,67`). **Gaps (`§5.2 #1, #8`):** requires unit normalization / `v2.0.0` alignment (`'000 MT` vs `MTPA`) and field-level `NOT_APPLICABLE` in `qualify.ts:L218` for diversified/trading issuers.

#### `060` · `W11-P1-060` (`W10-GAP-060`) — `sector.materials::MM-004` (`ROCE`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1902` · `W10` matrix `T1=L720`, `T2=L736` · Docket [`W11-P1-060`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.12`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision (Verbatim, `2026-12-05`):** Approve canonical `ROCE = EBIT / (Total Equity + Gross Debt W07)` with explicit period-end vs average disclosure; verify frozen `25% / 35% / 50%` commodity ROCE bands in engine/calibration review.
- **Docket & Frozen-Code Reconciliation (`POLICY-GATE & CALIBRATION CONFLICTS FLAGGED (see §5.2 #4)`):** Matches Docket `W11-P1-060` (`UNMAPPED S+M`) and `mapping.ts:L1902`. **Conflicts (`§5.2 #4`):** (a) single-period `Total Equity + Gross Debt (W07)` hits `DEFAULT_QUALIFICATION_POLICY.allowClosingBalanceRatioDerivations = false` (`types.ts:L272`, `resolve.ts:L401`) unless two-period average or explicit policy override; (b) `materials-metals-calibration-1.0.0.json:L80-103` `MM-004` bands `<25 / 25–35 / 35–50 / >=50` remain unreviewed (`v2.0.0` needed for typical steel/cement/aluminium `12–24%` ROCE). Active enablement must stay blocked pending calibration review.

#### `061` · `W11-P1-061` (`W10-GAP-061`) — `sector.materials::MM-007` (`Cost position`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L1950` · `W10` matrix `T1=L723`, `T2=L739` · Docket [`W11-P1-061`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.12`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision (Verbatim, `2026-12-05`):** Reject mapping `MM_COST_POSITION` into `MM-007` under frozen `1.0.0` because frozen `MM-007` quartile bands are `<3 / 3–5 / 5–8 / >=8` (inverted and mismatched vs quartile `1–4`). Requires `v2.0.0` calibration correction.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-061` (`CONFLICT C1/C3`), `mapping.ts:L1950`, `operatingMetrics.ts:L165` (`1–4` quartile, `1 = lowest-cost`), and `materials-metals-calibration-1.0.0.json:L152-175` (`<3/3–5/5–8/>=8` ascending). Requires `v2.0.0`.

#### `062` · `W11-P1-062` (`W10-GAP-062`) — `sector.materials::MM-008` (`Valuation`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1966` · `W10` matrix `T1=L724`, `T2=L740` · Docket [`W11-P1-062`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.12`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision (Verbatim, `2026-12-05`):** Keep blocked until exact multiple (`EV/EBITDA` vs `EV/ton` vs `P/B`) and denominator/unit are explicitly declared and reconciled to frozen calibration.
- **Docket & Frozen-Code Reconciliation (`ALIGNED WITH DOCKET & CODE`):** Matches Docket `W11-P1-062` (`UNMAPPED S`), `mapping.ts:L1966` (`<10 / 10–25 / 25–30 / >=30` descending), and W07 enterprise-value requirements. Remains `UNMAPPED` / blocked.

---

## 5. Discrepancies & Conflicts Requiring PA Clarification or Contract/Engine Governance

In accordance with PA recording rules, none of the `62` PA decisions above were altered, reinterpreted, or silently corrected. Instead, every conflict discovered between a PA decision and (a) docket source evidence, (b) frozen `v1.0.0` engine/calibration code, (c) existing TypeScript contracts, or (d) currently available implementation paths is itemized below for explicit PA clarification or downstream `v2.0.0` / contract authorization.

### 5.1 Direct Factual / Technical Discrepancies Between PA Rationale and Frozen Code / Calibration (`6` findings)

| # | PA ID (`Field`) | PA Statement (`2026-12-05`) | Verified Frozen Code / Calibration / Docket Evidence | Action Required (Without Altering PA Ruling) |
|---|---|---|---|---|
| **1** | **`004`** (`W11-P1-004`, `sector.capital-markets::CM-001`) | Rejects `CM_AUM` (`INR_CRORE`) while citing calibration thresholds **`<20`, `20–50`, `50–80`, `>=80`** (`REJECT CURRENT METRIC`). | `CapitalMarketsScoreEngine.ts:L23,37-38` evaluates `get('CM-001')! >= 5000 ? 90 : bandShare(get('CM-001')!)` where `bandShare` (`L23`) uses **`<5 / 5–10 / 10–15 / >=15`** (`5 / 10 / 15`); `capital-markets-calibration-1.0.0.json:L9-41` has no `CM-001` entry. | Note discrepancy for record precision; `REJECT CURRENT METRIC` on `v1.0.0` remains fully valid and requires no change. Clarify target `v2.0.0` `CM-001` rupee-crore bands when specifying `v2.0.0`. |
| **2** | **`008`** (`W11-P1-008`, `sector.healthcare::HC-007`) | Rejects `HC-007` citing **`"known non-monotonic defect (120 band reversal)"`** (`REJECT CURRENT METRIC`). | Neither `HealthcareScoreEngine.ts` nor `healthcare-calibration-1.0.0.json` contains a `120` band reversal. Per `mapping.ts:L1203` & `HealthcareScoreEngine.ts:L35,37,44-48`, the frozen `v1.0.0` defect is **opposing-direction dual read (`C3`) + ambiguous unit (`PERCENT or DAYS`) + `HC-012` fallback** (`bandRevenueQuality >=70/50` higher-better vs `bandEff <30/40/50` lower-better). | Preserve `REJECT CURRENT METRIC`; confirm `v2.0.0` repair addresses opposing-direction split (`RECEIVABLE_DAYS` DSO vs separate revenue-quality metric) rather than a non-existent `120` band. |
| **3** | **`032`** (`W11-P1-032`, `sector.consumer::fcfYield`) & **`034`** (`W11-P1-034`, `sector.consumer::roic`) | Both cite **`"due to engine * 100 scaling and revenue-growth band routing defect"`** (`REJECT CURRENT METRIC`). | `ConsumerScoreEngine.ts:L44-45` passes `input.roic` (`L44`) and `input.fcfYield` (`L45`) **unscaled (`1x`, NO `* 100` multiplication)** directly into `this.band('CM-002-revenue-growth', ...)` (`<2 / 2–5 / 5–10 / >10`). | Preserve `REJECT CURRENT METRIC` on both (band-routing defect `CM-002-revenue-growth` is verified at `L44-45`); confirm PA's `v2.0.0` remediation addresses band routing only and does not assume an existing `* 100` multiplier. |
| **4** | **`014`** (`W11-P1-014`, `sector.hospitality::ebitdaMargin`) | Rejects `EBITDA_MARGIN_PCT` citing **`"scales by * 2 instead of * 100 (or expects mis-scaled input)"`** (`REJECT CURRENT METRIC`). | `HospitalityScoreEngine.ts:L38` computes `input.ebitdaMargin * 2` against `HM-008-gop` percentage bands (`<15 / 15–25 / 25–35 / >35`, `hospitality-calibration-1.0.0.json:L9`), while `HospitalityMetrics.ts:L9` declares `ebitdaMargin` in `%`. Canonical `EBITDA_MARGIN_PCT` (`mapping.ts:L50-59`) already emits percentage points (`1x`); multiplying by `* 100` (`20% -> 2000`) would also be invalid. | Preserve `REJECT CURRENT METRIC`; record explicitly that `v2.0.0` correction requires `1x` identity (`%` -> `%`), not `* 100` scaling. |
| **5** | **`050`** (`W11-P1-050`, `sector.telecom::TL-002`) | Approves TRAI/KPI subscriber count in **millions** (`APPROVE IN PRINCIPLE`), with explicit `NOTE` to **hold active enablement if `1,000 / 3,000 / 6,000` in millions mismatch is confirmed**. | `telecommunications-calibration-1.0.0.json:L32-60` bands are `<1,000 / 1,000–3,000 / 3,000–6,000 / >=6,000`, and `operatingMetrics.ts:L161` defines `TL_SUBSCRIBERS` with `unit = COUNT`. Reading `1,000–6,000` as **millions** (`1B–6B` subscribers) exceeds Indian telecom scale (and `6B` approaches global population); the frozen calibration implies an undeclared multiple (lakhs / `'00k`). | Unit mismatch IS confirmed; per the PA decision's own conditional `NOTE`, active mapping/enablement of `TL_SUBSCRIBERS` remains **HELD** until PA chooses exact unit multiple (`v2.0.0` calibration vs `OPERATING_METRICS` unit/scale contract). |
| **6** | **`053`** (`W11-P1-053`, `sector.telecom::TL-007`) | Category is **`REJECT AS UNIVERSAL REQUIREMENT`**, while text reads **`"Keep blocked for general statutory automation unless TRAI QoS / verified statutory network-KPI scale is explicitly declared and normalized..."`**. | (a) Text reads like `HOLD` without specifying which telecom subsegments (`integrated`, `wireless`, `wireline`) retain or drop `TL-007`; (b) in frozen `v1.0.0` (`mapping.ts:L2405`, `TelecomScoreEngine.ts:L54,64`), `TL-007` is unconditionally `REQUIRED` (`40%` of `quality`) across all three telecom segments (`telecommunications-calibration-1.0.0.json`), and `qualify.ts` cannot bypass a `REQUIRED` field without `v2.0.0`. | Request PA clarification confirming (1) whether `TL-007` is kept `HOLD` globally on `v1.0.0` or scoped to specific `v2.0.0` subsegments, and (2) which `v2.0.0` engine/contract revision governs conditional applicability. |

### 5.2 Contract, Vocabulary, and Implementation-Path Conflicts Across Approved / Conditional Dispositions (`8` findings)

1. **Field-Level `NOT_APPLICABLE` Absent in Frozen `qualify.ts` & Engine `band()` Throw Behavior (`001, 002, 018, 019, 024, 027, 038, 039, 049, 053, 054, 059`, plus Common Rule `CR-5`):**
   - `qualify.ts:L160-170,218-221` and `qualification/types.ts:L77-95` define `NOT_APPLICABLE` **only at engine level** (`ENGINE_SECTOR_MISMATCH`), never at field/subsegment level. Every field declared `requirement: 'REQUIRED'` in `mapping.ts` unconditionally fails engine qualification (`ENGINE_REQUIRED_INPUT_UNRESOLVED`) whenever `outcome !== 'RESOLVED'`.
   - In addition, frozen `EnergyScoreEngine.ts:L34-35,65-73` (`productionGrowth`, `liftingCost`) and `UtilitiesScoreEngine.ts:L33,36,60-68` (`rateBaseGrowth`, `saidi`) **throw `Error('no band for ...')`** when handed `undefined`/`null` (unlike `IndustrialsScoreEngine`/`TechnologyScoreEngine`/`TelecomScoreEngine`/`AutoScoreEngine`/`MaterialsScoreEngine` which return `NaN` -> `renorm()`), while `InsuranceScoreEngine.ts:L65,73` defaults omitted `IM-003`/`IM-004` to neutral `50`.
   - For **`049` (`sector.technology::usageGrowth`)** and **`053` (`sector.telecom::TL-007`)**, demoting an unconditionally `REQUIRED` field on frozen `v1.0.0` to subsegment/archetype-scoped `NOT_APPLICABLE` explicitly requires a governed **`v2.0.0` engine + qualification-contract revision**.
2. **Archetype & Business-Model Vocabulary / Schema Conflicts (`011`, `035`, `043`):**
   - **`043` (`sector.technology::archetype`):** PA decision text writes `("it-services", "software-saas", "hybrid", etc.)`. In `TechnologyMetrics.ts:L16,45` and `technology-calibration-1.0.0.json:L21-42`, `it-services` and `software-saas` are **`subsegment`** literals (not `archetype`), whereas the closed `archetype` enum is `['license', 'subscription', 'usage-based', 'transaction-platform', 'hardware', 'foundry-manufacturing', 'services-project', 'managed-services', 'hybrid']`. Feeding `'it-services'` to `TechnologyScoreEngine.ts:L91` silently misses `archetypeRisk` (`services-project = 1.1`, `managed-services = 0.9`, `subscription = 0.8`) and falls back to `1.0`. PA clarification is requested confirming that IT services issuers map into `services-project` / `managed-services` / `hybrid` (`+ hybridDominant`).
   - **`035` (`sector.industrials::archetype`):** Closed 5-literal enum is `['oem', 'aftermarket', 'epc', 'distributor', 'diversified']` (`IndustrialsMetrics.ts:L4`), and `IndustrialsScoreEngine.ts:L94` multiplies `w[2]` (`risk`) without renormalizing composite weights.
   - **`011` (`sector.hospitality::businessModel`):** Closed 5-literal enum is `['owned', 'leased', 'managed', 'franchised', 'asset-light']` (`HospitalityMetrics.ts:L3`, `hospitality-calibration-1.0.0.json:L20-26`); no `hybrid` exists, and unknown literals throw at `HospitalityScoreEngine.ts:L58`.
   - **Shared Dataset Schema Gap (`011, 035, 043`):** `IssuerRecord` (`fundamentals/types.ts:L15-23`) carries only `subSegment: string | null`, and `OPERATING_METRICS` (`operatingMetrics.ts`) supports numeric `MetricUnit` values only — neither can hold `businessModel` or `archetype` without a contract extension.
3. **Market-Cap, Equity-Bridge (`L-038`/`L-039`/`L-040`), `PriceRecord`, `DILUTED_SHARES`, `mid-cycle` EBITDA, and `CAPITAL_EXPENDITURE` Sign Conflicts (`036, 040, 044, 045, 052`):**
   - **`resolve.ts` / `DatasetContent` gap (`036, 040, 044, 045, 052`):** `FieldResolver` (`resolve.ts`) reads neither `DatasetContent.prices` (`PriceRecord[]`) nor EquiCore HTTP market data, and `PriceRecord` (`fundamentals/types.ts:L63-71`) stores per-share price rather than `marketCap`. Meanwhile `LINE_ITEMS` (`lineItems.ts:L77,168`) carries only derived `DILUTED_SHARES` (`EPS-implied`, `dilutionProxy: true`, `capitalStructure.ts:L354-357`), NOT statutory closing `SHARES_OUTSTANDING` (failing closed whenever `EPS_DILUTED <= 0` or omitted). EquiCore `EQUICORE_NSE_EOD` is also `RAW_UNADJUSTED`, requiring corporate-action adjustment / `IID R-6` guardrails before computing share-count × price market cap.
   - **`036` (`sector.industrials::evEbitda`) Mid-Cycle vs Trailing Conflict:** `IndustrialsMetrics.ts:L8` and `mapping.ts:L1578` label `evEbitda` as **`EV / EBITDA (mid-cycle)`**, conflicting with PA `036`'s **`trailing positive EBITDA`** (and W10 `qualify.ts:L62-66` selects `ANNUAL` periods, not `TTM`). PA clarification is needed whether trailing annual positive EBITDA is accepted as a declared methodology deviation on `v1.0.0` or deferred to `v2.0.0`.
   - **`036` & `044` W07 EV-Bridge Scope (`L-038`/`L-039`/`L-040`):** `FieldResolver` currently invokes only `structure.grossDebt` (`resolve.ts:L493`), never `structure.netDebt`. In `capitalStructure.ts:L410-444`, the W07 bridge is `equityValue = enterpriseValue - netDebt - minorityInterest - preferenceCapital + associatesAndJV` (where `L-039` blocks `netDebt` on missing `CURRENT_INVESTMENTS`, `L-038` blocks `preferenceCapital` in the equity bridge, and `L-040` in `assessment/{engine,intrinsic,types,view}.ts` withholds zero-substitution). PA `036`/`044` specify `market cap + W07 guarded net debt`; clarify whether EV also adds `minorityInterest` and `preferenceCapital` (`- associatesAndJV`) per exact W07 bridge inversion.
   - **`040, 045, 052` (`fcfYield`) Capex Sign:** `lineItems.ts:L157` defines `CAPITAL_EXPENDITURE` as `POSITIVE_MAGNITUDE`, and `resolve.ts:L562` refuses negative capex with `FIELD_NEGATIVE_BASE`. Cash-flow outflow sign conventions must therefore be normalized to positive magnitude at IID ingestion (`OCF - Capex`).
4. **`CLOSING_BALANCE_DENOMINATOR` Policy Gate & `MM-004` Bands on `ROCE` (`037, 060`):**
   - `DEFAULT_QUALIFICATION_POLICY.allowClosingBalanceRatioDerivations` is `false` (`qualification/types.ts:L272`, enforced `resolve.ts:L401`), blocking any single-period closing-balance `Capital Employed = Total Equity + Gross Debt (W07)` derivation with `FIELD_DERIVATION_NOT_PERMITTED`. Implementation must clarify between (a) two-period average capital employed `(CE_t + CE_{t-1})/2`, or (b) enabling `allowClosingBalanceRatioDerivations: true` policy override with declared deviation (matching `ROE_PCT` and `ROA_PCT` at `mapping.ts:L88,98`).
   - For **`060` (`sector.materials::MM-004`)**, frozen `materials-metals-calibration-1.0.0.json:L80-103` bands `<25% / 25–35% / 35–50% / >=50%` score typical `12–24%` steel/cement/aluminium ROCE at floor `40`; per PA `060`, active enablement must await engine/calibration review (`v2.0.0`).
5. **`038` (`sector.industrials::backlog`) Unit Mismatch (`INR_CRORE` vs `INR`), Cross-Source Derivation, & `TTM` Period Selection:**
   - `IN_ORDER_BOOK` (`operatingMetrics.ts:L156`) is stored in `INR_CRORE`, whereas `REVENUE_FROM_OPERATIONS` (`lineItems.ts:L110`, `ingestion/builder.ts:L424`) is scaled to raw `INR` (`UNIT`, `10^7` factor difference). Any future derivation must apply `SCALE_FACTOR.CRORE` (`1e7`) so order-book multiples are not understated by `10^7`, extend `FieldResolver` (`resolve.ts`) to support cross-source `OperatingMetricRecord ÷ LineItemId` derivations, and align PA's `TTM Revenue` phrasing with W10's `ANNUAL` period rule (`qualify.ts:L62-66`).
6. **`046` (`sector.technology::grossMargin`) Line-Item & Currency Gaps:**
   - `LINE_ITEMS` (`V1`–`V3`) in `lineItems.ts:L16-79` contains no `COST_OF_REVENUE`, `COST_OF_SERVICES`, or `SUBCONTRACTING_EXPENSE` item; and `period.ts:L13` locks `ReportingCurrency = 'INR'` whereas Form 20-F functional P&Ls for Infosys/TCS/Wipro are filed in `USD`. Mapping requires either an explicit `LINE_ITEMS` (`V4`) / `OPERATING_METRICS` contract addition and consistent filing-currency alignment (or statutory INR functional cost extraction).
7. **`001` (`sector.insurance::IM-003`) Immediate Implementation Blockers Despite Sole `APPROVE`:**
   - Despite receiving the sole unqualified `APPROVE`, `IM-003` remains `UNMAPPED` in `mapping.ts:L1758` until a canonical `IM_APE` metric (`INR_CRORE`, `OPERATOR_ENTERED` / IRDAI filing-backed, W05 `DatasetRightsRecord`) is added to `operatingMetrics.ts`, `mapping.ts` is updated, non-life `NOT_APPLICABLE` handling replaces `qualify.ts:L218` + `InsuranceScoreEngine.ts:L65,73` default-`50` / `vnbMargin` behavior, and life-insurer `IM-004` (`002`) raw VNB ingestion is co-implemented.
8. **Calibration & Contract Preconditions Across `APPROVE IN PRINCIPLE` & `HOLD` Items (`003, 006, 009, 015, 018, 021, 024, 027, 039, 041, 047, 048, 054, 056, 059`):**
   - None of the `15` `APPROVE IN PRINCIPLE` items or `16` `HOLD` items can be mapped in `mapping.ts` until downstream prerequisites are explicitly completed: new `OPERATING_METRICS` / `LINE_ITEMS` (`RD_EXPENSE`, `FFO`) contract additions, `v2.0.0` calibration/scale reconciliations (`IM-007 * 2`, `TL-002` `1k/3k/6k`, `AU-001` `50k/100k/150k`, `MM-002` `1k/2.5k/4k` `'000 MT` vs `MTPA`, `AU-006`/`TM-009` R&D bands), and W05-compliant public/filing source rules.

---

## 6. Remaining Implementation & Qualification Dependencies

Before W10 can transition from **`NOT SUFFICIENT`** (`53/115` authorized, `62` blocked) to `QUALIFIED` for any blocked sector engine, or W11 `-AttemptActualExecution` can unblock, all four dependency tracks remain outstanding:

1. **Contract & Qualification-Framework Extensions (No Code Modified in This Pass):**
   - Extend `contracts/operatingMetrics.ts` (new governed metrics such as `IM_APE`, `CM_RECURRING_REVENUE_PCT`, `HC_RECURRING_REVENUE_PCT`, etc.), `contracts/lineItems.ts` (`V4` candidates: `RD_EXPENSE`, `SHARES_OUTSTANDING`, `TOTAL_CURRENT_LIABILITIES`, `COST_OF_REVENUE` / `FFO` components if approved), `fundamentals/types.ts` (`IssuerRecord.businessModel` / `archetype` / `ENUM` metric support), and `qualification/{qualify,resolve,types}.ts` (subsegment field-level `NOT_APPLICABLE`, cross-source `OperatingMetric ÷ LineItem`, EquiCore/`PriceRecord` market-cap bridge, `CLOSING_BALANCE_DENOMINATOR` policy choice for `ROCE`).
2. **Governed `v2.0.0` Engine & Calibration Revisions:**
   - Execute controlled `v2.0.0` updates (per `FROZEN_CALIBRATION_CHANGE_POLICY.md`) for all `16` `REJECT CURRENT METRIC` inputs (`002, 004, 008, 014, 017, 019, 020, 022, 023, 028, 032, 033, 034, 051, 055, 061`), the `2` `REJECT AS UNIVERSAL REQUIREMENT` inputs (`049, 053`), the `TL-002` unit-scale hold (`050`), `IM-007` scaling verification (`003`), `AU-001`/`MM-002`/`MM-004` scale/band reviews (`054, 059, 060`), `evEbitda` mid-cycle vs trailing alignment (`036`), and throwing `band()` guards in `EnergyScoreEngine` / `UtilitiesScoreEngine`.
3. **W05 Rights Verification & Filing-Backed Dataset Ingestion:**
   - Attach W05 `DatasetRightsRecord` provenance (`MANUAL_PERSONAL_LOCAL` / `EXCHANGE_FILING` / `REGULATORY_FILING`, `REDISTRIBUTION = NOT_AUTHORISED`, independent `RETENTION` audit) and ingest actual issuer filing values for every authorized metric/line item (never converting missing to zero or using prohibited commercial feeds).
4. **Capture-Bound Host Re-Qualification & IPD Publication Reconciliation:**
   - After `mapping.ts`, `mappingDigest`, tests, and dataset ingestion are updated in a separate implementation pass, run capture-bound Step-07 W10 qualification (`STL-07-W10`) proving target-issuer engine `QUALIFIED` status bound to exact capture ID and portfolio revision, publish outstanding sanitized W09/W10/W11 packages to IPD (see Tracker `§16.389`), and only then evaluate `09-w11-execution.ps1 -AttemptActualExecution`.
