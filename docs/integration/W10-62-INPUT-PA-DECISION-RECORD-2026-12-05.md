# W10 62 Blocked Inputs — Formal Principal Authority (PA) Decision Record (`2026-12-05`)

- **Decision Record ID:** `IRR-W10-PA-DECISION-2026-12-05`
- **PA Decision Date:** `2026-12-05` (`5 December 2026`, UTC)
- **Deciding Authority:** **Ramki** — sole owner, sole user, and Principal / Program Authority (`PA`) of the single-user, locally hosted, non-production IIPS platform
- **Preparation Docket (Preserved Byte-Identical):** [`docs/integration/W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (`IRR-W10-PA-DOCKET-2026-12-04`, `734` lines, `199,374` bytes, SHA-256 `94192392349c7496f3ce4af5f26097d019ceea615ddc5284a99a8a3a909f8fa0`)
- **Authoritative Sources Cross-Checked:**
  - Authoritative 5 December 2026 PA-approved 62-input disposition matrix and Common Rules `CR-1`–`CR-7`
  - `iips-platform/src/investment/qualification/mapping.ts` (`mappingVersion = 1.0.0`, `mappingDigest = e0a8079ec70fb59283ef2ff4cb066f9a0a87562b770fc0e6691e5225f0047885`, `13` engines, `192` declared fields, `115` `REQUIRED` = `53` authorized + `62` blocked)
  - [`docs/integration/W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md`](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md) (generated `T1` / `T2` matrix)
  - [`docs/integration/W10-62-INPUT-GAP-DECISION-PREPARATION.md`](W10-62-INPUT-GAP-DECISION-PREPARATION.md) (`36 S / 9 M / 17 S+M` gap register; [IRR #690](https://github.com/ramkivs/iips-review-recovered/issues/690))
  - Frozen engines (`iips-platform/src/sector-engines/**`), contracts (`iips-platform/src/investment/contracts/{lineItems,operatingMetrics,period}.ts`, `fundamentals/types.ts`, `lifecycle/rightsRecord.ts`, `qualification/{qualify,resolve,types}.ts`, `assessment/capitalStructure.ts`, `ingestion/builder.ts`), and [`ies-012-utilities/FROZEN_CALIBRATION_CHANGE_POLICY.md`](../../ies-012-utilities/FROZEN_CALIBRATION_CHANGE_POLICY.md)

> **Binding Preserved-Baseline & Authority-Boundary Notice:**
>
> 1. **Zero automatic technical qualifications (`CR-7`):** Recording these `62` PA decisions yields **0** newly qualified inputs or engines. The authoritative W10 baseline remains **UNCHANGED**: `115` required inputs, `53` authorized (`26 MAPPED + 27 DERIVED`), `62` blocked (`44 UNMAPPED + 18 CONFLICT`), `sector.banking` (`8/8`) ready, `12` sector engines `NOT_QUALIFIED`, W10 **`NOT SUFFICIENT`**, and W11 actual engine execution **BLOCKED**.
> 2. **Documentation & governance authority only:** This record implements **zero** code edits, **zero** mapping changes in `mapping.ts`, **zero** scoring-engine or calibration edits, and **zero** dataset or qualification mutations.
> 3. **Exact PA disposition fidelity with strictly separated technical reconciliation:** All `62` PA disposition categories (across all **7** exact PA categories, without collapsing categories), all `62` approved condition/decision texts, and Common Rules `CR-1`–`CR-7` are preserved verbatim/intact as approved on `5 December 2026`. All technical implementation, source-availability, schema, contract, calibration, and W10 qualification blockers are kept **strictly separate** in each entry's `Technical Reconciliation / Implementation Blockers` bullet and consolidated in **§5** without altering, strengthening, weakening, upgrading, downgrading, or reinterpreting any PA decision.

---

## 1. Disposition Summary Across the Seven Exact PA Categories (`62 / 62`)

| PA Decision Category | Count | `UNMAPPED` | `CONFLICT` | PA Decision Numbers (`001`–`062`) |
|---|---:|---:|---:|---|
| **`APPROVE`** | **11** | 8 | 3 | `001`, `002`, `005`, `007`, `012`, `013`, `015`, `019`, `024`, `038`, `048` |
| **`APPROVE IN PRINCIPLE`** | **12** | 12 | 0 | `006`, `010`, `011`, `018`, `021`, `035`, `036`, `037`, `043`, `047`, `056`, `058` |
| **`APPROVE WITH RESTRICTIONS`** | **5** | 5 | 0 | `027`, `039`, `046`, `054`, `059` |
| **`APPROVE CORRECTION IN A VERSIONED RELEASE`** | **2** | 0 | 2 | `051`, `055` |
| **`HOLD`** | **25** | 13 | 12 | `003`, `004`, `008`, `009`, `014`, `017`, `020`, `022`, `023`, `025`, `026`, `028`, `029`, `031`, `032`, `033`, `034`, `040`, `041`, `044`, `045`, `050`, `052`, `060`, `062` |
| **`REJECT CURRENT METRIC`** | **5** | 4 | 1 | `016`, `030`, `042`, `057`, `061` |
| **`REJECT AS UNIVERSAL REQUIREMENT`** | **2** | 2 | 0 | `049`, `053` |
| **Total** | **62** | **44** | **18** | `001`–`062` (`100%` matched across docket, `mapping.ts`, and W10 matrix) |

### 1.1 Breakdown by Sector Engine (`12` Blocked Sector Engines; `sector.banking` Has `0` Blocked Inputs)

| Engine ID (`IES`) | Total | `APPROVE` | `APPROVE IN PRINCIPLE` | `APPROVE WITH RESTRICTIONS` | `APPROVE CORRECTION IN A VERSIONED RELEASE` | `HOLD` | `REJECT CURRENT METRIC` | `REJECT AS UNIVERSAL REQUIREMENT` |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `sector.insurance` (`IES-007`) | **3** | 2 | 0 | 0 | 0 | 1 | 0 | 0 |
| `sector.capital-markets` (`IES-008`) | **4** | 2 | 1 | 0 | 0 | 1 | 0 | 0 |
| `sector.healthcare` (`IES-009`) | **3** | 0 | 1 | 0 | 0 | 2 | 0 | 0 |
| `sector.hospitality` (`IES-010`) | **7** | 3 | 1 | 0 | 0 | 2 | 1 | 0 |
| `sector.energy` (`IES-011`) | **6** | 1 | 2 | 0 | 0 | 3 | 0 | 0 |
| `sector.utilities` (`IES-012`) | **5** | 1 | 0 | 1 | 0 | 3 | 0 | 0 |
| `sector.consumer` (`IES-013`) | **6** | 0 | 0 | 0 | 0 | 5 | 1 | 0 |
| `sector.industrials` (`IES-014`) | **8** | 1 | 3 | 1 | 0 | 2 | 1 | 0 |
| `sector.technology` (`IES-015`) | **7** | 1 | 2 | 1 | 0 | 2 | 0 | 1 |
| `sector.telecom` (`IES-016`) | **4** | 0 | 0 | 0 | 1 | 2 | 0 | 1 |
| `sector.auto` (`IES-017`) | **4** | 0 | 1 | 1 | 1 | 0 | 1 | 0 |
| `sector.materials` (`IES-020`) | **5** | 0 | 1 | 1 | 0 | 2 | 1 | 0 |
| **Total (`12` blocked engines)** | **62** | **11** | **12** | **5** | **2** | **25** | **5** | **2** |

---

## 2. Approved Common Rules Governing All 62 Decisions (`CR-1` – `CR-7`)

The Principal Authority approved the following **7 common rules** across all `62` decisions on `5 December 2026` (preserved as approved):

- **`CR-1` — Source entitlement:** Apply W05 source-entitlement and retention checks for local personal use.
- **`CR-2` — Redistribution:** Do not redistribute source filings or documents.
- **`CR-3` — Commercial vendor data:** Do not use unauthorized commercial vendor feeds, including STR, NielsenIQ, CRU or Wood Mackenzie, without explicit authority/licensing.
- **`CR-4` — Missing data:** Missing disclosure remains missing. Never convert missing data into zero.
- **`CR-5` — Not applicable:** Use explicit `NOT_APPLICABLE` treatment rather than assigning an artificial score.
- **`CR-6` — Version governance:** Do not silently modify frozen formulas or scoring. Changes require governed versioning.
- **`CR-7` — Approval versus qualification:** PA policy approval is separate from source evidence, provenance, implementation, testing and W10 qualification. Approval does not itself qualify an input.

> **Technical implementation note (separate from PA rule text):** In the codebase, `CR-1`/`CR-2` map to W05 `DatasetRightsRecord` (`rightsRecord.ts`, `MANUAL_PERSONAL_LOCAL`, `REDISTRIBUTION = NOT_AUTHORISED`, independent retention checks); `CR-4` maps to `MISSING` / `NOT_COMPUTABLE` / `FIELD_NIL_NOT_ZERO`; `CR-5` requires field-level `NOT_APPLICABLE` support currently absent in `qualify.ts` (see §5.1); `CR-6` is governed by `FROZEN_CALIBRATION_CHANGE_POLICY.md`; and `CR-7` preserves W10 **`NOT SUFFICIENT`** until code, contracts, mappings, ingestion, and capture-bound re-qualification are separately completed.

---

## 3. Cross-Reference & Structural Validation Matrix (`001`–`062`)

All `62` PA decision IDs (`001`–`062`) match 1-to-1 across the authoritative 5 December 2026 PA matrix, `docs/integration/W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md` (`W11-P1-001`–`062`), `mapping.ts` (`REQUIRED` fields with `status in {'UNMAPPED', 'CONFLICT'}`), `W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md` (`T1` & `T2` rows), and `W10-62-INPUT-GAP-DECISION-PREPARATION.md` (`W10-GAP-001`–`062`, `36 S / 9 M / 17 S+M`):

| PA # | Docket ID | Gap ID | Engine :: Field (`Label`) | Registry Status (`Gap`) | Code & Matrix Refs | Exact PA Decision Category | Technical / Qualification Status (Separate from PA Decision) |
|---:|---|---|---|---|---|---|---|
| `001` | `W11-P1-001` | `W10-GAP-001` | `sector.insurance::IM-003` (Annualised premium equivalent) | `UNMAPPED` (`S`) | `mapping.ts:L1758`, `T1=L247`, `T2=L260` | **`APPROVE`** | Technical blockers logged separately in §5.1 (metric contract / unit / `NOT_APPLICABLE` / W05 provenance). |
| `002` | `W11-P1-002` | `W10-GAP-002` | `sector.insurance::IM-004` (Value of new business) | `CONFLICT` (`M`) | `mapping.ts:L1774`, `T1=L248`, `T2=L261` | **`APPROVE`** | Technical blockers logged separately in §5.1 (metric contract / unit / `NOT_APPLICABLE` / W05 provenance). |
| `003` | `W11-P1-003` | `W10-GAP-003` | `sector.insurance::IM-007` (Expense ratio) | `UNMAPPED` (`S+M`) | `mapping.ts:L1819`, `T1=L251`, `T2=L264` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `004` | `W11-P1-004` | `W10-GAP-004` | `sector.capital-markets::CM-001` (Assets under management) | `CONFLICT` (`M`) | `mapping.ts:L562`, `T1=L277`, `T2=L291` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `005` | `W11-P1-005` | `W10-GAP-005` | `sector.capital-markets::CM-002` (AUM growth) | `UNMAPPED` (`S+M`) | `mapping.ts:L578`, `T1=L278`, `T2=L292` | **`APPROVE`** | Technical blockers logged separately in §5.1 (metric contract / unit / `NOT_APPLICABLE` / W05 provenance). |
| `006` | `W11-P1-006` | `W10-GAP-006` | `sector.capital-markets::CM-005` (Recurring revenue share) | `UNMAPPED` (`S`) | `mapping.ts:L623`, `T1=L281`, `T2=L295` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `007` | `W11-P1-007` | `W10-GAP-007` | `sector.capital-markets::CM-006` (Market share) | `UNMAPPED` (`S`) | `mapping.ts:L639`, `T1=L282`, `T2=L296` | **`APPROVE`** | Technical blockers logged separately in §5.1 (metric contract / unit / `NOT_APPLICABLE` / W05 provenance). |
| `008` | `W11-P1-008` | `W10-GAP-008` | `sector.healthcare::HC-007` (Working capital / receivables (payer-mix proxy)) | `CONFLICT` (`S+M`) | `mapping.ts:L1203`, `T1=L317`, `T2=L335` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `009` | `W11-P1-009` | `W10-GAP-009` | `sector.healthcare::HC-012` (Recurring revenue share) | `UNMAPPED` (`S`) | `mapping.ts:L1275`, `T1=L322`, `T2=L340` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `010` | `W11-P1-010` | `W10-GAP-010` | `sector.healthcare::qualityFlag` (Clinical quality flag) | `UNMAPPED` (`S`) | `mapping.ts:L1291`, `T1=L323`, `T2=L341` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `011` | `W11-P1-011` | `W10-GAP-011` | `sector.hospitality::businessModel` (Hospitality business model) | `UNMAPPED` (`S`) | `mapping.ts:L1316`, `T1=L353`, `T2=L371` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `012` | `W11-P1-012` | `W10-GAP-012` | `sector.hospitality::revparGrowth` (RevPAR growth) | `UNMAPPED` (`S`) | `mapping.ts:L1378`, `T1=L357`, `T2=L375` | **`APPROVE`** | Technical blockers logged separately in §5.1 (metric contract / unit / `NOT_APPLICABLE` / W05 provenance). |
| `013` | `W11-P1-013` | `W10-GAP-013` | `sector.hospitality::gopMargin` (GOP margin) | `UNMAPPED` (`S`) | `mapping.ts:L1394`, `T1=L358`, `T2=L376` | **`APPROVE`** | Technical blockers logged separately in §5.1 (metric contract / unit / `NOT_APPLICABLE` / W05 provenance). |
| `014` | `W11-P1-014` | `W10-GAP-014` | `sector.hospitality::ebitdaMargin` (EBITDA margin) | `CONFLICT` (`M`) | `mapping.ts:L1410`, `T1=L359`, `T2=L377` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `015` | `W11-P1-015` | `W10-GAP-015` | `sector.hospitality::feeMix` (Fee-income mix) | `UNMAPPED` (`S`) | `mapping.ts:L1426`, `T1=L360`, `T2=L378` | **`APPROVE`** | Technical blockers logged separately in §5.1 (metric contract / unit / `NOT_APPLICABLE` / W05 provenance). |
| `016` | `W11-P1-016` | `W10-GAP-016` | `sector.hospitality::demandQualityMix` (Demand-quality mix) | `UNMAPPED` (`S`) | `mapping.ts:L1441`, `T1=L361`, `T2=L379` | **`REJECT CURRENT METRIC`** | Rejected on `v1.0.0`; replacement/removal decision required (§5.2). |
| `017` | `W11-P1-017` | `W10-GAP-017` | `sector.hospitality::roic` (Return on invested capital) | `CONFLICT` (`S+M`) | `mapping.ts:L1472`, `T1=L363`, `T2=L381` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `018` | `W11-P1-018` | `W10-GAP-018` | `sector.energy::productionGrowth` (Production growth) | `UNMAPPED` (`S`) | `mapping.ts:L951`, `T1=L397`, `T2=L417` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `019` | `W11-P1-019` | `W10-GAP-019` | `sector.energy::liftingCost` (Lifting cost) | `CONFLICT` (`M`) | `mapping.ts:L967`, `T1=L398`, `T2=L418` | **`APPROVE`** | Technical blockers logged separately in §5.1 (metric contract / unit / `NOT_APPLICABLE` / W05 provenance). |
| `020` | `W11-P1-020` | `W10-GAP-020` | `sector.energy::roce` (Return on capital employed) | `CONFLICT` (`S+M`) | `mapping.ts:L1043`, `T1=L403`, `T2=L423` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `021` | `W11-P1-021` | `W10-GAP-021` | `sector.energy::transitionMix` (Energy-transition mix) | `UNMAPPED` (`S`) | `mapping.ts:L1059`, `T1=L404`, `T2=L424` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `022` | `W11-P1-022` | `W10-GAP-022` | `sector.energy::fcfYield` (Free-cash-flow yield) | `CONFLICT` (`S+M`) | `mapping.ts:L1074`, `T1=L405`, `T2=L425` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `023` | `W11-P1-023` | `W10-GAP-023` | `sector.energy::evEbitda` (EV / EBITDA) | `CONFLICT` (`S+M`) | `mapping.ts:L1090`, `T1=L406`, `T2=L426` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `024` | `W11-P1-024` | `W10-GAP-024` | `sector.utilities::rateBaseGrowth` (Rate-base growth) | `UNMAPPED` (`S`) | `mapping.ts:L2475`, `T1=L443`, `T2=L465` | **`APPROVE`** | Technical blockers logged separately in §5.1 (metric contract / unit / `NOT_APPLICABLE` / W05 provenance). |
| `025` | `W11-P1-025` | `W10-GAP-025` | `sector.utilities::ffoDebt` (FFO / debt) | `UNMAPPED` (`S`) | `mapping.ts:L2506`, `T1=L445`, `T2=L467` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `026` | `W11-P1-026` | `W10-GAP-026` | `sector.utilities::omEfficiency` (O&M efficiency) | `UNMAPPED` (`S+M`) | `mapping.ts:L2522`, `T1=L446`, `T2=L468` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `027` | `W11-P1-027` | `W10-GAP-027` | `sector.utilities::saidi` (SAIDI) | `UNMAPPED` (`S`) | `mapping.ts:L2551`, `T1=L448`, `T2=L470` | **`APPROVE WITH RESTRICTIONS`** | Blocked on contract/unit/`NOT_APPLICABLE`/provenance restrictions (§5.1). |
| `028` | `W11-P1-028` | `W10-GAP-028` | `sector.utilities::peRatio` (Price / earnings) | `CONFLICT` (`S+M`) | `mapping.ts:L2627`, `T1=L453`, `T2=L475` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `029` | `W11-P1-029` | `W10-GAP-029` | `sector.consumer::priceContribution` (Price contribution) | `UNMAPPED` (`S`) | `mapping.ts:L740`, `T1=L494`, `T2=L516` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `030` | `W11-P1-030` | `W10-GAP-030` | `sector.consumer::brandLoyalty` (Brand loyalty) | `UNMAPPED` (`S`) | `mapping.ts:L756`, `T1=L495`, `T2=L517` | **`REJECT CURRENT METRIC`** | Rejected on `v1.0.0`; replacement/removal decision required (§5.2). |
| `031` | `W11-P1-031` | `W10-GAP-031` | `sector.consumer::marginResilience` (Margin resilience) | `UNMAPPED` (`S`) | `mapping.ts:L771`, `T1=L496`, `T2=L518` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `032` | `W11-P1-032` | `W10-GAP-032` | `sector.consumer::fcfYield` (Free-cash-flow yield) | `CONFLICT` (`S+M`) | `mapping.ts:L801`, `T1=L498`, `T2=L520` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `033` | `W11-P1-033` | `W10-GAP-033` | `sector.consumer::peRatio` (Price / earnings) | `CONFLICT` (`S+M`) | `mapping.ts:L877`, `T1=L503`, `T2=L525` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `034` | `W11-P1-034` | `W10-GAP-034` | `sector.consumer::roic` (Return on invested capital) | `CONFLICT` (`S+M`) | `mapping.ts:L893`, `T1=L504`, `T2=L526` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `035` | `W11-P1-035` | `W10-GAP-035` | `sector.industrials::archetype` (Industrials archetype) | `UNMAPPED` (`S`) | `mapping.ts:L1515`, `T1=L542`, `T2=L564` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `036` | `W11-P1-036` | `W10-GAP-036` | `sector.industrials::evEbitda` (EV / EBITDA (mid-cycle)) | `UNMAPPED` (`S`) | `mapping.ts:L1578`, `T1=L546`, `T2=L568` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `037` | `W11-P1-037` | `W10-GAP-037` | `sector.industrials::roce` (Return on capital employed) | `UNMAPPED` (`S+M`) | `mapping.ts:L1594`, `T1=L547`, `T2=L569` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `038` | `W11-P1-038` | `W10-GAP-038` | `sector.industrials::backlog` (Order backlog) | `CONFLICT` (`M`) | `mapping.ts:L1610`, `T1=L548`, `T2=L570` | **`APPROVE`** | Technical blockers logged separately in §5.1 (metric contract / unit / `NOT_APPLICABLE` / W05 provenance). |
| `039` | `W11-P1-039` | `W10-GAP-039` | `sector.industrials::aftermarketShare` (Aftermarket share) | `UNMAPPED` (`S`) | `mapping.ts:L1641`, `T1=L550`, `T2=L572` | **`APPROVE WITH RESTRICTIONS`** | Blocked on contract/unit/`NOT_APPLICABLE`/provenance restrictions (§5.1). |
| `040` | `W11-P1-040` | `W10-GAP-040` | `sector.industrials::fcfYield` (Free-cash-flow yield) | `UNMAPPED` (`S`) | `mapping.ts:L1656`, `T1=L551`, `T2=L573` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `041` | `W11-P1-041` | `W10-GAP-041` | `sector.industrials::orderGrowth` (Order growth) | `UNMAPPED` (`S`) | `mapping.ts:L1672`, `T1=L552`, `T2=L574` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `042` | `W11-P1-042` | `W10-GAP-042` | `sector.industrials::projectRiskExposure` (Project risk exposure) | `UNMAPPED` (`S`) | `mapping.ts:L1703`, `T1=L554`, `T2=L576` | **`REJECT CURRENT METRIC`** | Rejected on `v1.0.0`; replacement/removal decision required (§5.2). |
| `043` | `W11-P1-043` | `W10-GAP-043` | `sector.technology::archetype` (Technology archetype) | `UNMAPPED` (`S`) | `mapping.ts:L2087`, `T1=L594`, `T2=L620` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `044` | `W11-P1-044` | `W10-GAP-044` | `sector.technology::evRevenue` (EV / revenue) | `UNMAPPED` (`S+M`) | `mapping.ts:L2165`, `T1=L599`, `T2=L625` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `045` | `W11-P1-045` | `W10-GAP-045` | `sector.technology::fcfYield` (Free-cash-flow yield) | `UNMAPPED` (`S`) | `mapping.ts:L2181`, `T1=L600`, `T2=L626` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `046` | `W11-P1-046` | `W10-GAP-046` | `sector.technology::grossMargin` (Gross margin) | `UNMAPPED` (`S+M`) | `mapping.ts:L2226`, `T1=L603`, `T2=L629` | **`APPROVE WITH RESTRICTIONS`** | Blocked on contract/unit/`NOT_APPLICABLE`/provenance restrictions (§5.1). |
| `047` | `W11-P1-047` | `W10-GAP-047` | `sector.technology::rdIntensity` (R&D intensity) | `UNMAPPED` (`S`) | `mapping.ts:L2242`, `T1=L604`, `T2=L630` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `048` | `W11-P1-048` | `W10-GAP-048` | `sector.technology::customerConcentration` (Customer concentration) | `UNMAPPED` (`S`) | `mapping.ts:L2257`, `T1=L605`, `T2=L631` | **`APPROVE`** | Technical blockers logged separately in §5.1 (metric contract / unit / `NOT_APPLICABLE` / W05 provenance). |
| `049` | `W11-P1-049` | `W10-GAP-049` | `sector.technology::usageGrowth` (Usage growth) | `UNMAPPED` (`S`) | `mapping.ts:L2287`, `T1=L607`, `T2=L633` | **`REJECT AS UNIVERSAL REQUIREMENT`** | Unconditionally `REQUIRED` in `v1.0.0`; `v2.0.0` conditional/removable scope needed (§5.2). |
| `050` | `W11-P1-050` | `W10-GAP-050` | `sector.telecom::TL-002` (Subscribers) | `CONFLICT` (`M`) | `mapping.ts:L2328`, `T1=L650`, `T2=L664` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `051` | `W11-P1-051` | `W10-GAP-051` | `sector.telecom::TL-005` (Debt / EBITDA) | `CONFLICT` (`M`) | `mapping.ts:L2374`, `T1=L653`, `T2=L667` | **`APPROVE CORRECTION IN A VERSIONED RELEASE`** | Blocked on frozen `v1.0.0` pending governed `v2.0.0` band fix (§5.2). |
| `052` | `W11-P1-052` | `W10-GAP-052` | `sector.telecom::TL-006` (Free-cash-flow yield) | `UNMAPPED` (`S`) | `mapping.ts:L2390`, `T1=L654`, `T2=L668` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `053` | `W11-P1-053` | `W10-GAP-053` | `sector.telecom::TL-007` (Network quality) | `UNMAPPED` (`S+M`) | `mapping.ts:L2405`, `T1=L655`, `T2=L669` | **`REJECT AS UNIVERSAL REQUIREMENT`** | Unconditionally `REQUIRED` in `v1.0.0`; `v2.0.0` conditional/removable scope needed (§5.2). |
| `054` | `W11-P1-054` | `W10-GAP-054` | `sector.auto::AU-001` (Production volume) | `UNMAPPED` (`S`) | `mapping.ts:L294`, `T1=L683`, `T2=L697` | **`APPROVE WITH RESTRICTIONS`** | Blocked on contract/unit/`NOT_APPLICABLE`/provenance restrictions (§5.1). |
| `055` | `W11-P1-055` | `W10-GAP-055` | `sector.auto::AU-002` (Capacity utilisation) | `CONFLICT` (`M`) | `mapping.ts:L310`, `T1=L684`, `T2=L698` | **`APPROVE CORRECTION IN A VERSIONED RELEASE`** | Blocked on frozen `v1.0.0` pending governed `v2.0.0` band fix (§5.2). |
| `056` | `W11-P1-056` | `W10-GAP-056` | `sector.auto::AU-006` (R&D intensity) | `UNMAPPED` (`S`) | `mapping.ts:L372`, `T1=L688`, `T2=L702` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `057` | `W11-P1-057` | `W10-GAP-057` | `sector.auto::AU-007` (Dealer network) | `UNMAPPED` (`S`) | `mapping.ts:L388`, `T1=L689`, `T2=L703` | **`REJECT CURRENT METRIC`** | Rejected on `v1.0.0`; replacement/removal decision required (§5.2). |
| `058` | `W11-P1-058` | `W10-GAP-058` | `sector.materials::MM-001` (Commodity price trend) | `UNMAPPED` (`S`) | `mapping.ts:L1856`, `T1=L717`, `T2=L733` | **`APPROVE IN PRINCIPLE`** | Blocked on contract/rubric/schema/recalibration preconditions (§5.1). |
| `059` | `W11-P1-059` | `W10-GAP-059` | `sector.materials::MM-002` (Production volume) | `UNMAPPED` (`S`) | `mapping.ts:L1872`, `T1=L718`, `T2=L734` | **`APPROVE WITH RESTRICTIONS`** | Blocked on contract/unit/`NOT_APPLICABLE`/provenance restrictions (§5.1). |
| `060` | `W11-P1-060` | `W10-GAP-060` | `sector.materials::MM-004` (ROCE) | `UNMAPPED` (`S+M`) | `mapping.ts:L1902`, `T1=L720`, `T2=L736` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |
| `061` | `W11-P1-061` | `W10-GAP-061` | `sector.materials::MM-007` (Cost position) | `CONFLICT` (`M`) | `mapping.ts:L1950`, `T1=L723`, `T2=L739` | **`REJECT CURRENT METRIC`** | Rejected on `v1.0.0`; replacement/removal decision required (§5.2). |
| `062` | `W11-P1-062` | `W10-GAP-062` | `sector.materials::MM-008` (Valuation) | `UNMAPPED` (`S`) | `mapping.ts:L1966`, `T1=L724`, `T2=L740` | **`HOLD`** | Held on `v1.0.0`; unresolved formula/calibration/contract preconditions (§5.2). |

---

## 4. Complete Verbatim PA Decision Register (`001`–`062`)

Every entry below preserves the PA's exact disposition category and verbatim approved conditions/decision text (`2026-12-05`). Technical implementation, contract, calibration, and source-availability blockers are kept strictly separate below each decision.

### 4.1 `sector.insurance` (`IES-007` · `insurance-calibration-1.0.0` — `3` inputs)

#### `001` · `W11-P1-001` (`W10-GAP-001`) — `sector.insurance::IM-003` (`Annualised premium equivalent`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1758` · `W10` matrix `T1=L247`, `T2=L260` · Docket [`W11-P1-001`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.1`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Total APE including group single premiums; life insurers only. Other insurance subsectors are NOT_APPLICABLE.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1758`): `operatingMetrics.ts` lacks canonical `IM_APE` (`INR_CRORE`). `qualify.ts:L218` lacks field-level `NOT_APPLICABLE` for non-life insurers, and frozen `InsuranceScoreEngine.ts:L65,73` defaults missing `IM-003` to `50` and divides `IM-004 / IM-003` via `apeRaw()`. Requires canonical metric, W05 provenance, and qualification support.

#### `002` · `W11-P1-002` (`W10-GAP-002`) — `sector.insurance::IM-004` (`Value of new business`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L1774` · `W10` matrix `T1=L248`, `T2=L261` · Docket [`W11-P1-002`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.1`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Actual VNB in INR crore, not VNB margin; life insurers only. Implement the raw metric before qualification.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L1774`): `operatingMetrics.ts:L139` defines only `IM_VNB_MARGIN` (`PERCENT`), whereas `InsuranceScoreEngine.ts:L54-56,72-73` expects raw `IM-004` (`INR_CRORE`). Requires adding canonical raw `IM_VNB` (`INR_CRORE`) to `operatingMetrics.ts`, updating `mapping.ts`, adding subsector `NOT_APPLICABLE` in `qualify.ts:L218`, and W05 filing ingestion before W10 qualification.

#### `003` · `W11-P1-003` (`W10-GAP-003`) — `sector.insurance::IM-007` (`Expense ratio`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1819` · `W10` matrix `T1=L251`, `T2=L264` · Docket [`W11-P1-003`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.1`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Resolve operating expenses versus total expenses of management and validate the formula.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1819`): `operatingMetrics.ts` lacks `IM_EXPENSE_RATIO_PCT`, and frozen `InsuranceScoreEngine.ts:L68` applies `100 - Math.min(100, get('IM-007')! * 2)` without a verified regulatory definition (`operating expenses` vs `total expenses of management`). Blocked on definition/formula resolution.

### 4.2 `sector.capital-markets` (`IES-008` · `capital-markets-calibration-1.0.0` — `4` inputs)

#### `004` · `W11-P1-004` (`W10-GAP-004`) — `sector.capital-markets::CM-001` (`Assets under management`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L562` · `W10` matrix `T1=L277`, `T2=L291` · Docket [`W11-P1-004`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.2`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** AUM scoring bands are defective. Require corrected, versioned calibration.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L562`): `operatingMetrics.ts:L144` defines `CM_AUM` (`INR_CRORE`), while `CapitalMarketsScoreEngine.ts:L23,37-38` evaluates `get('CM-001') >= 5000 ? 90 : bandShare(get('CM-001'))` (`bandShare` `<5/5-10/10-15/>=15`) and `capital-markets-calibration-1.0.0.json` omits `CM-001`. Blocked pending governed `v2.0.0` calibration.

#### `005` · `W11-P1-005` (`W10-GAP-005`) — `sector.capital-markets::CM-002` (`AUM growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L578` · `W10` matrix `T1=L278`, `T2=L292` · Docket [`W11-P1-005`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.2`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Annual closing AUM growth from consecutive financial years; AMC only.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L578`): `operatingMetrics.ts` lacks `CM_AUM_GROWTH_PCT` and `resolve.ts` lacks two-period operating-metric YoY derivation. `qualify.ts:L218` lacks subsector `NOT_APPLICABLE` for non-AMC issuers. Note also that `capital-markets-calibration-1.0.0.json:L32-40` calibrates `CM-002` as `%` (`5/10/20`) while `mapping.ts:L578` flags scoring-path ambiguity vs AUM scale.

#### `006` · `W11-P1-006` (`W10-GAP-006`) — `sector.capital-markets::CM-005` (`Recurring revenue share`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L623` · `W10` matrix `T1=L281`, `T2=L295` · Docket [`W11-P1-006`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.2`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Genuine recurring contractual/management fees; exclude trading gains, treasury income and float. Define subsector consistency.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L623`): `operatingMetrics.ts` has no `CM_RECURRING_REVENUE_PCT` (`TM_RECURRING_REVENUE_PCT` is Technology-scoped), and segmental revenue splits are absent from canonical `LINE_ITEMS`. Requires canonical metric contract + subsector consistency spec before mapping.

#### `007` · `W11-P1-007` (`W10-GAP-007`) — `sector.capital-markets::CM-006` (`Market share`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L639` · `W10` matrix `T1=L282`, `T2=L296` · Docket [`W11-P1-007`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.2`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Relevant disclosed AMC AUM, exchange turnover or depository market share; no estimates.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L639`): `operatingMetrics.ts` lacks a sector-bound `CM_MARKET_SHARE` metric (`AU_MARKET_SHARE` at `L163` is Auto-bound). Requires canonical metric contract, W05-compliant public/regulatory disclosure provenance (`CR-1`/`CR-3`), and mapping update.

### 4.3 `sector.healthcare` (`IES-009` · `healthcare-calibration-1.0.0` — `3` inputs)

#### `008` · `W11-P1-008` (`W10-GAP-008`) — `sector.healthcare::HC-007` (`Working capital / receivables (payer-mix proxy)`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1203` · `W10` matrix `T1=L317`, `T2=L335` · Docket [`W11-P1-008`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.3`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Separate receivable days from payer quality. No combined proxy without an approved method.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L1203`): `HealthcareScoreEngine.ts:L35,37,44-48` reads `HC-007` with opposing directionality (`bandRevenueQuality >=70/50` higher-better when `HC-012` omitted vs `bandEff <30/40/50` lower-better) and ambiguous unit (`PERCENT` or `DAYS`), while `LINE_ITEMS` has no `RECEIVABLES_DAYS` or payer-mix contract. Blocked until split and governed method exist.

#### `009` · `W11-P1-009` (`W10-GAP-009`) — `sector.healthcare::HC-012` (`Recurring revenue share`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1275` · `W10` matrix `T1=L322`, `T2=L340` · Docket [`W11-P1-009`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.3`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Define subsector-specific recurring revenue for hospitals, diagnostics and pharmaceuticals.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1275`): `operatingMetrics.ts` lacks `HC_RECURRING_REVENUE_PCT`. Blocked pending subsector-specific recurring-revenue definitions for hospitals, diagnostics, and pharmaceuticals plus contract addition.

#### `010` · `W11-P1-010` (`W10-GAP-010`) — `sector.healthcare::qualityFlag` (`Clinical quality flag`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1291` · `W10` matrix `T1=L323`, `T2=L341` · Docket [`W11-P1-010`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.3`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Material unresolved regulatory/clinical compliance failures. Form 483 alone is not an automatic failure. Define thresholds and data structure.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1291`): dataset contract has no clinical-quality failure declaration; `HealthcareScoreEngine.ts:L47,66` + `HealthcareDecision.ts:L6,31-32` set `clinicalQuality = 0` and cap verdict at `Avoid` on `'FAIL'` (awarding `90` when absent). Requires explicit contract/thresholds/data structure (`CR-4`).

### 4.4 `sector.hospitality` (`IES-010` · `hospitality-calibration-1.0.0` — `7` inputs)

#### `011` · `W11-P1-011` (`W10-GAP-011`) — `sector.hospitality::businessModel` (`Hospitality business model`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1316` · `W10` matrix `T1=L353`, `T2=L371` · Docket [`W11-P1-011`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Classify dominant room inventory as owned, leased, managed, franchised or asset-light. Define mixed-portfolio treatment.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1316`): `IssuerRecord` (`fundamentals/types.ts:L15-23`) lacks `businessModel`, `operatingMetrics.ts` supports numeric units only, and `HospitalityMetrics.ts:L3` / `hospitality-calibration-1.0.0.json:L20-26` enforce closed 5-literal keys (`owned|leased|managed|franchised|asset-light`) throwing at `HospitalityScoreEngine.ts:L58` if unknown. Mixed-portfolio rule and schema extension required.

#### `012` · `W11-P1-012` (`W10-GAP-012`) — `sector.hospitality::revparGrowth` (`RevPAR growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1378` · `W10` matrix `T1=L357`, `T2=L375` · Docket [`W11-P1-012`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Like-for-like annual RevPAR growth; avoid distortion from newly opened hotels.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1378`): `operatingMetrics.ts:L151` carries level `HM_REVPAR` only, not YoY like-for-like `HM_REVPAR_GROWTH_PCT`, and `resolve.ts` has no two-period operating-metric derivation. Requires LFL metric contract, W05 filing provenance (`CR-3` bars unauthorized `STR`), and mapping update.

#### `013` · `W11-P1-013` (`W10-GAP-013`) — `sector.hospitality::gopMargin` (`GOP margin`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1394` · `W10` matrix `T1=L358`, `T2=L376` · Docket [`W11-P1-013`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Only disclosed, properly defined hotel-level GOP/EBITDA. Do not derive GOP from ordinary EBITDA.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1394`): `operatingMetrics.ts` lacks `HM_GOP_MARGIN_PCT` and `LINE_ITEMS` has no hotel-level GOP item. Note `HospitalityScoreEngine.ts:L37` routes `gopMargin` into `HM-008-gop` (`<15/15-25/25-35/>35%`, `hospitality-calibration-1.0.0.json:L9`). Requires canonical metric, W05 filing disclosure provenance, and verification.

#### `014` · `W11-P1-014` (`W10-GAP-014`) — `sector.hospitality::ebitdaMargin` (`EBITDA margin`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L1410` · `W10` matrix `T1=L359`, `T2=L377` · Docket [`W11-P1-014`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Existing EBITDA-margin scoring is defective. Keep blocked until corrected, versioned scoring exists.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L1410`): `HospitalityScoreEngine.ts:L38` multiplies `input.ebitdaMargin * 2` before evaluating `HM-008-gop` (`<15/15-25/25-35/>35%`), whereas canonical `EBITDA_MARGIN_PCT` (`mapping.ts:L50-59`) already emits percentage points (`1x`). Blocked pending governed `v2.0.0` scoring fix.

#### `015` · `W11-P1-015` (`W10-GAP-015`) — `sector.hospitality::feeMix` (`Fee-income mix`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1426` · `W10` matrix `T1=L360`, `T2=L378` · Docket [`W11-P1-015`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Management/franchise fee revenue divided by operating revenue. Distinguish verified zero from missing data.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1426`): `operatingMetrics.ts` lacks `HM_FEE_MIX_PCT` and `LINE_ITEMS` lacks management/franchise fee revenue. Requires canonical metric/line-item addition, W05 provenance, and explicit `MISSING` vs verified zero (`NIL_BY_DISCLOSURE`) ingestion rules (`CR-4`).

#### `016` · `W11-P1-016` (`W10-GAP-016`) — `sector.hospitality::demandQualityMix` (`Demand-quality mix`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1441` · `W10` matrix `T1=L361`, `T2=L379` · Docket [`W11-P1-016`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Keep blocked. Do not use unsupported third-party data. A replacement/removal decision is required.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1441`): `operatingMetrics.ts` has no demand-quality mix metric, and third-party hotel segment benchmarks (`STR` etc.) are barred without authorization (`CR-3`). Blocked pending PA replacement/removal decision in a future version.

#### `017` · `W11-P1-017` (`W10-GAP-017`) — `sector.hospitality::roic` (`Return on invested capital`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1472` · `W10` matrix `T1=L363`, `T2=L381` · Docket [`W11-P1-017`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.4`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** ROIC scoring is incorrectly wired. Develop the correct formula and calibration in a future version.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L1472`): `HospitalityScoreEngine.ts:L42` computes `this.band('HM-009-revpar-growth', input.roic * 2)` (`<3/3-8/8-15/>15` bands designed for RevPAR growth), and `DEFAULT_QUALIFICATION_POLICY.allowClosingBalanceRatioDerivations` is `false` (`types.ts:L272`). Blocked pending governed `v2.0.0` formula and calibration.

### 4.5 `sector.energy` (`IES-011` · `energy-calibration-1.0.0` — `6` inputs)

#### `018` · `W11-P1-018` (`W10-GAP-018`) — `sector.energy::productionGrowth` (`Production growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L951` · `W10` matrix `T1=L397`, `T2=L417` · Docket [`W11-P1-018`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Segment-specific production. Do not equate upstream production, downstream throughput and midstream transmission.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L951`): `operatingMetrics.ts` lacks `EM_PRODUCTION_GROWTH_PCT` (`EM_RESERVE_REPLACEMENT`, `EM_LIFTING_COST` only), and `EnergyScoreEngine.ts:L34,65-73` throws `Error` if `productionGrowth` is omitted. Needs segment-specific definitions/contracts and subsector applicability handling.

#### `019` · `W11-P1-019` (`W10-GAP-019`) — `sector.energy::liftingCost` (`Lifting cost`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L967` · `W10` matrix `T1=L398`, `T2=L418` · Docket [`W11-P1-019`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Lifting cost in USD/boe for upstream only. Other segments are NOT_APPLICABLE.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L967`): `operatingMetrics.ts:L153` defines `EM_LIFTING_COST` with `unit = 'INR'`, whereas `energy-calibration-1.0.0.json:L9` (`EM-007-lifting-cost`) expects `USD/boe` (`<20/20-35/35-50/>50`). Also `qualify.ts:L218` lacks field-level `NOT_APPLICABLE` for non-upstream segments, and `EnergyScoreEngine.ts:L35,65-73` throws if omitted.

#### `020` · `W11-P1-020` (`W10-GAP-020`) — `sector.energy::roce` (`Return on capital employed`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1043` · `W10` matrix `T1=L403`, `T2=L423` · Docket [`W11-P1-020`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** ROCE scoring is incorrectly wired. Require a corrected engine version.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L1043`): `EnergyScoreEngine.ts:L39` routes `roce` to `EM-006-production-growth` (`<0/0-5/5-10/>10` growth bands), and `resolve.ts:L401` gates closing-balance capital employed. Blocked pending governed `v2.0.0` engine/calibration repair.

#### `021` · `W11-P1-021` (`W10-GAP-021`) — `sector.energy::transitionMix` (`Energy-transition mix`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1059` · `W10` matrix `T1=L404`, `T2=L424` · Docket [`W11-P1-021`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Revenue share from qualifying low-carbon activities. Ordinary natural gas is not automatically eligible; define qualifying activities.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1059`): `operatingMetrics.ts` lacks `EM_TRANSITION_MIX_PCT`, and `EnergyScoreEngine.ts:L38,65-73` throws if omitted. Requires canonical metric contract plus explicit low-carbon activity eligibility rubric before mapping.

#### `022` · `W11-P1-022` (`W10-GAP-022`) — `sector.energy::fcfYield` (`Free-cash-flow yield`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1074` · `W10` matrix `T1=L405`, `T2=L425` · Docket [`W11-P1-022`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Resolve common FCF formula, market-cap denominator, share-count source and negative-FCF treatment.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L1074`): `EnergyScoreEngine.ts:L40` routes `fcfYield` to `EM-006-production-growth` (`<0/0-5/5-10/>10`), `resolve.ts` lacks `PriceRecord[]`/EquiCore/`SHARES_OUTSTANDING` (`DILUTED_SHARES` `dilutionProxy: true`), and negative `CAPITAL_EXPENDITURE` fails at `resolve.ts:L562`. Blocked on policy and `v2.0.0` fix.

#### `023` · `W11-P1-023` (`W10-GAP-023`) — `sector.energy::evEbitda` (`EV / EBITDA`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1090` · `W10` matrix `T1=L406`, `T2=L426` · Docket [`W11-P1-023`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.5`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Correct valuation bands and enforce strict W07 capital-structure checks.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L1090`): `EnergyScoreEngine.ts:L41` routes `evEbitda` to `EM-003-leverage` (`<1.5/1.5-2.5/2.5-3.5/>3.5` Debt/EBITDA bands), and `resolve.ts` lacks `PriceRecord[]`/EquiCore/`structure.netDebt` (W07 `L-038`/`L-039`/`L-040`). Blocked pending governed `v2.0.0` calibration and W07 EV contract.

### 4.6 `sector.utilities` (`IES-012` · `utilities-calibration-1.0.0` — `5` inputs)

#### `024` · `W11-P1-024` (`W10-GAP-024`) — `sector.utilities::rateBaseGrowth` (`Rate-base growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2475` · `W10` matrix `T1=L443`, `T2=L465` · Docket [`W11-P1-024`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.6`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Consecutive-year regulated asset-base growth; regulated businesses only.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2475`): `operatingMetrics.ts:L154` carries level `UM_RAB` (`INR_CRORE`), not YoY `%` growth, `resolve.ts` lacks operating-metric YoY derivation, `qualify.ts:L218` lacks field-level `NOT_APPLICABLE` for unregulated/IPP utilities, and `UtilitiesScoreEngine.ts:L33,60-68` throws if omitted.

#### `025` · `W11-P1-025` (`W10-GAP-025`) — `sector.utilities::ffoDebt` (`FFO / debt`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2506` · `W10` matrix `T1=L445`, `T2=L467` · Docket [`W11-P1-025`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.6`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Define FFO/debt accounting and schema support. Zero debt must be handled by refusal, not an artificial high score.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2506`): `LINE_ITEMS` (`lineItems.ts:L16-79`) lacks cash-interest, cash-tax, or canonical `FFO` components, `resolve.ts` lacks an `FFO / gross debt` derivation, and `UtilitiesScoreEngine.ts:L34,60-68` throws if omitted. Blocked pending accounting/schema contract and zero-debt refusal wiring.

#### `026` · `W11-P1-026` (`W10-GAP-026`) — `sector.utilities::omEfficiency` (`O&M efficiency`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L2522` · `W10` matrix `T1=L446`, `T2=L468` · Docket [`W11-P1-026`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.6`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Define eligible O&M expenses and the revenue denominator.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2522`): `LINE_ITEMS` (`lineItems.ts:L16-79`) carries `EMPLOYEE_BENEFIT_EXPENSE` and `OTHER_EXPENSES` without separating O&M expense (`UtilitiesScoreEngine.ts:L35,60-68` throws if omitted). Blocked pending O&M eligibility and denominator definition.

#### `027` · `W11-P1-027` (`W10-GAP-027`) — `sector.utilities::saidi` (`SAIDI`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2551` · `W10` matrix `T1=L448`, `T2=L470` · Docket [`W11-P1-027`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.6`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Audited, comparable interruption minutes for DISCOMs only. Not generators, transmission businesses or non-comparable data.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2551`): `operatingMetrics.ts` lacks `UM_SAIDI`, `qualify.ts:L218` lacks field-level `NOT_APPLICABLE` for generation/transmission utilities (`DISCOMs only`), and `UtilitiesScoreEngine.ts:L36,60-68` throws if `saidi` is omitted.

#### `028` · `W11-P1-028` (`W10-GAP-028`) — `sector.utilities::peRatio` (`Price / earnings`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L2627` · `W10` matrix `T1=L453`, `T2=L475` · Docket [`W11-P1-028`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.6`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Current P/E engine wiring is defective. Require corrected scoring.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L2627`): `UtilitiesScoreEngine.ts:L38` routes `peRatio` to `UM-003-leverage` (`<3/3-4.5/4.5-6/>6`), and `resolve.ts` lacks `PriceRecord[]`/EquiCore price resolution (`UtilitiesScoreEngine.ts:L60-68` throws if omitted). Blocked pending governed `v2.0.0` wiring.

### 4.7 `sector.consumer` (`IES-013` · `consumer-calibration-1.0.0` — `6` inputs)

#### `029` · `W11-P1-029` (`W10-GAP-029`) — `sector.consumer::priceContribution` (`Price contribution`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L740` · `W10` matrix `T1=L494`, `T2=L516` · Docket [`W11-P1-029`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Require a reliable price-versus-volume contribution method.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L740`): `operatingMetrics.ts` lacks a price-vs-volume contribution metric, and Indian consumer filings seldom report standardized price-mix decomposition (`CR-4`). Blocked pending reliable disclosure method.

#### `030` · `W11-P1-030` (`W10-GAP-030`) — `sector.consumer::brandLoyalty` (`Brand loyalty`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L756` · `W10` matrix `T1=L495`, `T2=L517` · Docket [`W11-P1-030`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Keep blocked. Do not assume or procure proprietary consumer research.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L756`): `operatingMetrics.ts` has no brand-loyalty metric, and unauthorized consumer-panel data (`NielsenIQ`/`Kantar`) is barred (`CR-3`). Blocked pending PA replacement/removal decision in a future version.

#### `031` · `W11-P1-031` (`W10-GAP-031`) — `sector.consumer::marginResilience` (`Margin resilience`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L771` · `W10` matrix `T1=L496`, `T2=L518` · Docket [`W11-P1-031`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Define margin, period and calculation formula.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L771`): `operatingMetrics.ts` lacks margin resilience, and multi-period dispersion formula/period rules are undefined (`ConsumerScoreEngine.ts:L36,60-69` throws if omitted). Blocked pending exact definition.

#### `032` · `W11-P1-032` (`W10-GAP-032`) — `sector.consumer::fcfYield` (`Free-cash-flow yield`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L801` · `W10` matrix `T1=L498`, `T2=L520` · Docket [`W11-P1-032`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Apply common FCF policy after scoring defects are resolved.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L801`): `ConsumerScoreEngine.ts:L45` routes unscaled `1x` `input.fcfYield` into `CM-002-revenue-growth` (`<2/2-5/5-10/>10%` bands), and `resolve.ts` lacks `PriceRecord[]`/EquiCore/`SHARES_OUTSTANDING`. Blocked pending common FCF policy and `v2.0.0` band-routing fix.

#### `033` · `W11-P1-033` (`W10-GAP-033`) — `sector.consumer::peRatio` (`Price / earnings`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L877` · `W10` matrix `T1=L503`, `T2=L525` · Docket [`W11-P1-033`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Require corrected P/E valuation bands.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L877`): `ConsumerScoreEngine.ts:L38` routes `peRatio` into `CM-003-leverage` (`<1.5/1.5-2.5/2.5-3.5/>3.5` Debt/EBITDA bands), and `resolve.ts` lacks `PriceRecord[]`/EquiCore. Blocked pending governed `v2.0.0` P/E calibration.

#### `034` · `W11-P1-034` (`W10-GAP-034`) — `sector.consumer::roic` (`Return on invested capital`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L893` · `W10` matrix `T1=L504`, `T2=L526` · Docket [`W11-P1-034`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.7`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Require correct ROIC formula and scoring.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L893`): `ConsumerScoreEngine.ts:L44` routes unscaled `1x` `input.roic` into `CM-002-revenue-growth` (`<2/2-5/5-10/>10%` bands), and `resolve.ts:L401` gates closing-balance denominators (`types.ts:L272`). Blocked pending governed `v2.0.0` ROIC formula and calibration.

### 4.8 `sector.industrials` (`IES-014` · `industrials-calibration-1.0.0` — `8` inputs)

#### `035` · `W11-P1-035` (`W10-GAP-035`) — `sector.industrials::archetype` (`Industrials archetype`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1515` · `W10` matrix `T1=L542`, `T2=L564` · Docket [`W11-P1-035`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Classify dominant revenue as OEM, EPC or diversified using a documented revenue-dominance threshold.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1515`): `IssuerRecord` (`fundamentals/types.ts:L15-23`) lacks `archetype`, `operatingMetrics.ts` only carries numeric units, and frozen `IndustrialsMetrics.ts:L4` / `industrials-calibration-1.0.0.json:L29-35` define 5 enum values (`oem|aftermarket|epc|distributor|diversified`) with unrenormalized risk weighting (`IndustrialsScoreEngine.ts:L94`).

#### `036` · `W11-P1-036` (`W10-GAP-036`) — `sector.industrials::evEbitda` (`EV / EBITDA (mid-cycle)`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1578` · `W10` matrix `T1=L546`, `T2=L568` · Docket [`W11-P1-036`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** EV/EBITDA using trailing one-year EBITDA consistent with qualification. W07 refusal applies for incomplete capital structure or non-positive EBITDA.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1578`): `resolve.ts` lacks `PriceRecord[]`/EquiCore/`structure.netDebt`, `LINE_ITEMS` lacks closing `SHARES_OUTSTANDING` (`DILUTED_SHARES` `dilutionProxy: true`), W07 EV-equity bridge (`capitalStructure.ts:L410-444`) depends on `L-038`/`L-039`/`L-040`, and `IndustrialsMetrics.ts:L8` / `mapping.ts:L1578` declare `mid-cycle` EBITDA whereas `qualify.ts:L62-66` selects `ANNUAL` periods (PA specifies trailing 1-year EBITDA).

#### `037` · `W11-P1-037` (`W10-GAP-037`) — `sector.industrials::roce` (`Return on capital employed`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1594` · `W10` matrix `T1=L547`, `T2=L569` · Docket [`W11-P1-037`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** ROCE = EBIT / capital employed, using consistent closing balances. Proposed capital employed = equity + W07 gross debt. Refuse zero or negative denominator.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1594`): `DEFAULT_QUALIFICATION_POLICY.allowClosingBalanceRatioDerivations` is `false` (`types.ts:L272`, enforced `resolve.ts:L401`), blocking closing-balance `Capital Employed = equity + W07 gross debt` derivations unless policy-overridden (`ROE_PCT`/`ROA_PCT` precedent) or paired with `ROCE` derivation implementation.

#### `038` · `W11-P1-038` (`W10-GAP-038`) — `sector.industrials::backlog` (`Order backlog`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L1610` · `W10` matrix `T1=L548`, `T2=L570` · Docket [`W11-P1-038`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Order book / operating revenue, with consistent currency scaling. Exclude businesses where this metric is not meaningful.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L1610`): `IN_ORDER_BOOK` (`operatingMetrics.ts:L156`) is `INR_CRORE` whereas `REVENUE_FROM_OPERATIONS` (`lineItems.ts:L110`, `builder.ts:L424`) is `UNIT` (`INR`, `1e7` scale gap), `resolve.ts` lacks cross-source `OperatingMetric ÷ LineItem` derivations, and `qualify.ts:L218` lacks field-level `NOT_APPLICABLE` for issuers where backlog is not meaningful.

#### `039` · `W11-P1-039` (`W10-GAP-039`) — `sector.industrials::aftermarketShare` (`Aftermarket share`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1641` · `W10` matrix `T1=L550`, `T2=L572` · Docket [`W11-P1-039`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Disclosed aftermarket services/replacement-parts share only. No estimates.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1641`): `operatingMetrics.ts` lacks `IN_AFTERMARKET_SHARE_PCT`, `LINE_ITEMS` has no aftermarket segment revenue, and `qualify.ts:L218` lacks field-level `NOT_APPLICABLE` where issuers do not have aftermarket disclosure.

#### `040` · `W11-P1-040` (`W10-GAP-040`) — `sector.industrials::fcfYield` (`Free-cash-flow yield`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1656` · `W10` matrix `T1=L551`, `T2=L573` · Docket [`W11-P1-040`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Apply common FCF policy. No unverified share-count proxy and no conversion of negative FCF into positive.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1656`): `resolve.ts` lacks `PriceRecord[]`/EquiCore, `SHARES_OUTSTANDING` (`DILUTED_SHARES` proxy), and an FCF-yield derivation (`lineItems.ts:L157` / `resolve.ts:L562` enforce positive capex magnitude). Blocked pending common FCF policy.

#### `041` · `W11-P1-041` (`W10-GAP-041`) — `sector.industrials::orderGrowth` (`Order growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1672` · `W10` matrix `T1=L552`, `T2=L574` · Docket [`W11-P1-041`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Define order intake, cancellations, multi-year orders and JV treatment.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1672`): `operatingMetrics.ts` defines `IN_ORDER_BOOK` (`L156`) and `IN_BOOK_TO_BILL` (`L157`) only, with no order-intake growth metric. Blocked pending accounting rules for cancellations, multi-year orders, and JV consolidation.

#### `042` · `W11-P1-042` (`W10-GAP-042`) — `sector.industrials::projectRiskExposure` (`Project risk exposure`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1703` · `W10` matrix `T1=L554`, `T2=L576` · Docket [`W11-P1-042`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.8`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Keep blocked. EPC-specific replacement or removal decision required.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1703`): `operatingMetrics.ts` has no project-risk exposure metric (fixed-price/cost-overrun % is non-standardized in filings). Blocked pending EPC-specific replacement or removal decision.

### 4.9 `sector.technology` (`IES-015` · `technology-calibration-1.0.0` — `7` inputs)

#### `043` · `W11-P1-043` (`W10-GAP-043`) — `sector.technology::archetype` (`Technology archetype`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2087` · `W10` matrix `T1=L594`, `T2=L620` · Docket [`W11-P1-043`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Classify IT services, software/platform or hybrid using disclosed revenue composition. Do not guess hybrid classification.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2087`): `IssuerRecord` (`fundamentals/types.ts:L15-23`) lacks `archetype`, and `TechnologyMetrics.ts:L16,45` / `technology-calibration-1.0.0.json:L21-42` separate `subsegment` (`it-services`, `software-saas`, etc.) from closed 9-literal `archetype` (`services-project|managed-services|subscription|hybrid|...`), so passing `'it-services'` misses `archetypeRisk` (`TechnologyScoreEngine.ts:L91` defaults to `1.0`).

#### `044` · `W11-P1-044` (`W10-GAP-044`) — `sector.technology::evRevenue` (`EV / revenue`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L2165` · `W10` matrix `T1=L599`, `T2=L625` · Docket [`W11-P1-044`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Specify the applicable EV/revenue multiple by subsector.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2165`): `resolve.ts` lacks `PriceRecord[]`/EquiCore/`structure.netDebt`, `SHARES_OUTSTANDING`, and W07 EV-bridge resolution (`capitalStructure.ts:L410-444`), while `technology-calibration-1.0.0.json:L11` (`TM-004`) defines `<8/8-12/12-16/>=16` EV/EBITDA-scale turns across all subsegments. Blocked pending subsector multiple specification.

#### `045` · `W11-P1-045` (`W10-GAP-045`) — `sector.technology::fcfYield` (`Free-cash-flow yield`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2181` · `W10` matrix `T1=L600`, `T2=L626` · Docket [`W11-P1-045`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Resolve common FCF formula, denominator and share-count treatment.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2181`): `resolve.ts` lacks `PriceRecord[]`/EquiCore/`SHARES_OUTSTANDING` and FCF-yield derivation (`lineItems.ts:L157` / `resolve.ts:L562` enforce positive capex). Blocked pending common FCF policy.

#### `046` · `W11-P1-046` (`W10-GAP-046`) — `sector.technology::grossMargin` (`Gross margin`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L2226` · `W10` matrix `T1=L603`, `T2=L629` · Docket [`W11-P1-046`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Use explicitly disclosed, comparable cost-of-sales gross margin. Do not derive it from unrelated Schedule III expenses.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2226`): `LINE_ITEMS` (`lineItems.ts:L16-79`) lacks `COST_OF_REVENUE` / `COST_OF_SERVICES` (and `operatingMetrics.ts` lacks `TM_GROSS_MARGIN_PCT`), and `period.ts:L13` fixes `ReportingCurrency = 'INR'` vs USD Form 20-F cost-of-revenue disclosures. Requires explicit contract addition and currency/provenance handling.

#### `047` · `W11-P1-047` (`W10-GAP-047`) — `sector.technology::rdIntensity` (`R&D intensity`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2242` · `W10` matrix `T1=L604`, `T2=L630` · Docket [`W11-P1-047`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Consolidated R&D including expensed and qualifying capitalised development. Refuse standalone-only data.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2242`): `LINE_ITEMS` (`lineItems.ts:L16-79`) lacks `RD_EXPENSE` and capitalised-development items (`operatingMetrics.ts` lacks `TM_RD_INTENSITY_PCT`), and frozen `technology-calibration-1.0.0.json:L16` (`TM-009` `<5/5-10/>=10%`) scores typical `1-4%` Indian IT R&D at floor `40` (and omits `NOT_APPLICABLE` if nil-R&D).

#### `048` · `W11-P1-048` (`W10-GAP-048`) — `sector.technology::customerConcentration` (`Customer concentration`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2257` · `W10` matrix `T1=L605`, `T2=L631` · Docket [`W11-P1-048`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`APPROVE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Top-ten customer revenue concentration. Do not substitute single-customer concentration.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2257`): `operatingMetrics.ts` lacks `TM_TOP10_CUSTOMER_PCT`. Note Indian Ind AS 108.34 mandates single-customer `>=10%` disclosure only; issuers not voluntarily disclosing Top-10 concentration must remain `MISSING` per `CR-4`.

#### `049` · `W11-P1-049` (`W10-GAP-049`) — `sector.technology::usageGrowth` (`Usage growth`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2287` · `W10` matrix `T1=L607`, `T2=L633` · Docket [`W11-P1-049`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.9`)
- **PA Decision Category:** **`REJECT AS UNIVERSAL REQUIREMENT`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Usage growth is conditional only where meaningful and disclosed. It must not block ordinary IT-services companies.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2287`): `mapping.ts:L2287` marks `usageGrowth` `REQUIRED` on `v1.0.0` (while `TechnologyScoreEngine.ts:L81` drops missing `TM-012` via `renorm()`). Demoting it to conditional applicability so IT-services issuers are not blocked in W10 requires a governed `v2.0.0` mapping/qualification-contract revision (`CR-5`, `CR-6`).

### 4.10 `sector.telecom` (`IES-016` · `telecommunications-calibration-1.0.0` — `4` inputs)

#### `050` · `W11-P1-050` (`W10-GAP-050`) — `sector.telecom::TL-002` (`Subscribers`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L2328` · `W10` matrix `T1=L650`, `T2=L664` · Docket [`W11-P1-050`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.10`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Subscriber scale/scoring placement is defective. Require corrected calibration.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L2328`): `operatingMetrics.ts:L161` defines `TL_SUBSCRIBERS` with `unit = COUNT`, conflicting with `telecommunications-calibration-1.0.0.json:L32-60` (`TL-002` `<1,000/1,000-3,000/3,000-6,000/>=6,000`). Blocked pending governed `v2.0.0` calibration scale fix.

#### `051` · `W11-P1-051` (`W10-GAP-051`) — `sector.telecom::TL-005` (`Debt / EBITDA`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L2374` · `W10` matrix `T1=L653`, `T2=L667` · Docket [`W11-P1-051`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.10`)
- **PA Decision Category:** **`APPROVE CORRECTION IN A VERSIONED RELEASE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Higher debt/EBITDA leverage must score worse. Keep blocked until descending bands are corrected.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L2374`): `telecommunications-calibration-1.0.0.json:L104-132` (`TL-005`) scores `<2 -> 40, 2-5 -> 60, 5-9 -> 68.4, >=9 -> 90` (higher leverage scores higher), inverting `TelecomDecision.ts` (`leverageAlert = 9`). Remains blocked on `v1.0.0` (`CR-6`) pending governed `v2.0.0` release.

#### `052` · `W11-P1-052` (`W10-GAP-052`) — `sector.telecom::TL-006` (`Free-cash-flow yield`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L2390` · `W10` matrix `T1=L654`, `T2=L668` · Docket [`W11-P1-052`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.10`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Apply common FCF policy, explicitly addressing spectrum payments and lease principal.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2390`): `resolve.ts` lacks `PriceRecord[]`/EquiCore/`SHARES_OUTSTANDING` and telecom FCF treatment for spectrum payouts (`CAPEX`/`DEBT` split) and Ind AS 116 lease principal (`resolve.ts:L562` capex sign). Blocked pending common FCF policy.

#### `053` · `W11-P1-053` (`W10-GAP-053`) — `sector.telecom::TL-007` (`Network quality`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L2405` · `W10` matrix `T1=L655`, `T2=L669` · Docket [`W11-P1-053`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.10`)
- **PA Decision Category:** **`REJECT AS UNIVERSAL REQUIREMENT`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Network quality is conditional or removable for tower, infrastructure and equipment businesses where inapplicable.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L2405`): `mapping.ts:L2405` marks `TL-007` unconditionally `REQUIRED` (`40%` of `quality` in `TelecomScoreEngine.ts:L54,64`) across all `telecommunications-calibration-1.0.0.json` segments. Making it conditional/removable for tower/infra/equipment issuers requires a governed `v2.0.0` engine and `qualify.ts` revision (`CR-5`, `CR-6`).

### 4.11 `sector.auto` (`IES-017` · `automobile-calibration-1.0.0` — `4` inputs)

#### `054` · `W11-P1-054` (`W10-GAP-054`) — `sector.auto::AU-001` (`Production volume`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L294` · `W10` matrix `T1=L683`, `T2=L697` · Docket [`W11-P1-054`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.11`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Vehicle manufacturers only. Distinguish production from wholesale dispatches. No vehicle counts for component suppliers.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L294`): `operatingMetrics.ts` lacks `AU_PRODUCTION_VOLUME`, `qualify.ts:L218` lacks field-level `NOT_APPLICABLE` for auto-component suppliers (`supplier` segment at `automobile-calibration-1.0.0.json:L27`), and frozen `AU-001` bands (`<50k/50k-100k/100k-150k/>=150k` driving `50%` quality + `50%` valuation) require governed contract/applicability enforcement.

#### `055` · `W11-P1-055` (`W10-GAP-055`) — `sector.auto::AU-002` (`Capacity utilisation`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L310` · `W10` matrix `T1=L684`, `T2=L698` · Docket [`W11-P1-055`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.11`)
- **PA Decision Category:** **`APPROVE CORRECTION IN A VERSIONED RELEASE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Existing capacity-utilisation bands are unrealistic. Require proper percentage bands and retain refusal until corrected.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L310`): `operatingMetrics.ts:L162` defines `AU_CAPACITY_UTILISATION` (`0..100%`), whereas frozen `automobile-calibration-1.0.0.json:L9` evaluates `<5 / 5-7 / 7-10 / >=10`. Remains `CONFLICT` / blocked on `v1.0.0` (`CR-6`) pending governed `v2.0.0` percentage-band correction.

#### `056` · `W11-P1-056` (`W10-GAP-056`) — `sector.auto::AU-006` (`R&D intensity`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L372` · `W10` matrix `T1=L688`, `T2=L702` · Docket [`W11-P1-056`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.11`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Consolidated R&D with the same Ind AS 38 treatment as technology, including qualifying capitalised development.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L372`): `LINE_ITEMS` (`lineItems.ts:L16-79`) lacks Ind AS 38 expensed + qualifying capitalised development items (`operatingMetrics.ts` lacks `AU_RD_INTENSITY_PCT`), and frozen `automobile-calibration-1.0.0.json:L13` (`AU-006` `<5/5-8/8-12/>=12%`) scores `1-4%` OEM R&D at floor `40`. Requires contract alignment before mapping.

#### `057` · `W11-P1-057` (`W10-GAP-057`) — `sector.auto::AU-007` (`Dealer network`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L388` · `W10` matrix `T1=L689`, `T2=L703` · Docket [`W11-P1-057`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.11`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Keep blocked. Replacement/removal decision required.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L388`): `operatingMetrics.ts` lacks dealer-network metric (`AU-007` calibration `<8/8-12/12-20/>=20` in `automobile-calibration-1.0.0.json:L14` does not match dealership count or `supplier` segment). Blocked pending replacement/removal decision.

### 4.12 `sector.materials` (`IES-020` · `materials-metals-calibration-1.0.0` — `5` inputs)

#### `058` · `W11-P1-058` (`W10-GAP-058`) — `sector.materials::MM-001` (`Commodity price trend`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1856` · `W10` matrix `T1=L717`, `T2=L733` · Docket [`W11-P1-058`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.12`)
- **PA Decision Category:** **`APPROVE IN PRINCIPLE`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Five-year rolling commodity-price percentile, commodity/subsector specific. A diversified revenue-weighted basket must be defensible; otherwise refuse.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1856`): `operatingMetrics.ts` lacks `MM_COMMODITY_PRICE_INDEX`, and `CR-3` bars unauthorized commercial commodity-index feeds (`CRU`/`Platts`/`Fastmarkets`/`Wood Mackenzie`). Requires governed rolling 5-year percentile metric and defensible basket specification.

#### `059` · `W11-P1-059` (`W10-GAP-059`) — `sector.materials::MM-002` (`Production volume`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1872` · `W10` matrix `T1=L718`, `T2=L734` · Docket [`W11-P1-059`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.12`)
- **PA Decision Category:** **`APPROVE WITH RESTRICTIONS`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Comparable commodity-specific production units. Do not combine unlike commodities or impose a universal scale.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1872`): `operatingMetrics.ts` lacks commodity-specific volume metrics, `qualify.ts:L218` lacks subsector unit/applicability gating, and frozen `materials-metals-calibration-1.0.0.json:L32-54` (`MM-002` `<1,000/1,000-2,500/2,500-4,000/>=4,000`) imposes a single numeric band table (`50%` growth + `40%` valuation) unless unit-normalized or `v2.0.0`-recalibrated per commodity.

#### `060` · `W11-P1-060` (`W10-GAP-060`) — `sector.materials::MM-004` (`ROCE`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S+M`) · `mapping.ts:L1902` · `W10` matrix `T1=L720`, `T2=L736` · Docket [`W11-P1-060`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.12`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** ROCE thresholds are unsuitable for Indian materials businesses. Require recalibration.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1902`): `resolve.ts:L401` gates closing-balance capital employed (`types.ts:L272`), and frozen `materials-metals-calibration-1.0.0.json:L80-103` (`MM-004` `<25/25-35/35-50/>=50%`) fails to differentiate `12-24%` Indian materials ROCE. Blocked pending governed `v2.0.0` recalibration.

#### `061` · `W11-P1-061` (`W10-GAP-061`) — `sector.materials::MM-007` (`Cost position`)
- **Registry & Docket Anchor:** `CONFLICT` (`REQUIREMENT = REQUIRED`, gap `M`) · `mapping.ts:L1950` · `W10` matrix `T1=L723`, `T2=L739` · Docket [`W11-P1-061`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.12`)
- **PA Decision Category:** **`REJECT CURRENT METRIC`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Do not use unsupported commercial cost-curve data. Require an observable alternative or removal decision.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Currently `CONFLICT` (`mapping.ts:L1950`): `operatingMetrics.ts:L165` defines `MM_COST_POSITION` (`1..4` ascending index), whereas `materials-metals-calibration-1.0.0.json:L152-175` (`MM-007`) scores `40` at `<1.5`, `90` at `>=3.5`, and `CR-3` prohibits unauthorized `CRU`/`Wood Mackenzie` cost-curve data. Blocked pending observable alternative or removal.

#### `062` · `W11-P1-062` (`W10-GAP-062`) — `sector.materials::MM-008` (`Valuation`)
- **Registry & Docket Anchor:** `UNMAPPED` (`REQUIREMENT = REQUIRED`, gap `S`) · `mapping.ts:L1966` · `W10` matrix `T1=L724`, `T2=L740` · Docket [`W11-P1-062`](W10-62-INPUT-PA-DECISION-DOCKET-2026-12-04.md) (Section `4.12`)
- **PA Decision Category:** **`HOLD`**
- **PA Decision / Approved Conditions (Verbatim, `2026-12-05`):** Decide P/E versus EV/EBITDA and cyclical treatment before enabling the metric.
- **Technical Reconciliation / Implementation Blockers (Separate from PA Decision):** Remains `UNMAPPED` (`mapping.ts:L1966`): neither `MaterialsMetrics.ts` nor `materials-metals-calibration-1.0.0.json` declares whether `MM-008` (`<10/10-25/25-30/>=30` descending) is `P/E` or `EV/EBITDA`, and `resolve.ts` lacks market-data/W07 EV resolution. Blocked pending metric and cyclicality specification.

---

## 5. Technical Reconciliation, Implementation Blockers & Qualification Constraints (Strictly Separate from PA Decisions)

> **Authority Separation Guarantee (`CR-7`):** Nothing in this section modifies, weakens, strengthens, upgrades, downgrades, or reinterprets any PA disposition recorded in §1–§4. Every PA decision remains intact verbatim as decided on `5 December 2026`. This section documents strictly why `mapping.ts`, frozen `v1.0.0` contracts/engines, and W10 **`NOT SUFFICIENT`** remain blocked until separate implementation, versioning, and W05-verified ingestion are executed.

### 5.1 Technical Blockers Across PA-Approved Categories (`11 APPROVE`, `12 APPROVE IN PRINCIPLE`, `5 APPROVE WITH RESTRICTIONS` — `28` Inputs)

None of the `28` policy-approved items currently transitions to `MAPPED` or `DERIVED` in `mapping.ts` without prior technical work across the following five verified blocker classes:

1. **Absent Canonical Metrics & `LINE_ITEMS` / Schema Extensions (`28` approved items):**
   - **`operatingMetrics.ts` additions required:** `IM_APE` (`001`), raw `IM_VNB` in `INR_CRORE` (`002`, replacing `IM_VNB_MARGIN` `CONFLICT`), `CM_AUM_GROWTH_PCT` (`005`), `CM_RECURRING_REVENUE_PCT` (`006`), sector-bound `CM_MARKET_SHARE` (`007`), `HM_REVPAR_GROWTH_PCT` (`012`), `HM_GOP_MARGIN_PCT` (`013`), `HM_FEE_MIX_PCT` (`015`), `EM_PRODUCTION_GROWTH_PCT` (`018`), `EM_TRANSITION_MIX_PCT` (`021`), `UM_RAB_GROWTH_PCT` (`024`), `UM_SAIDI` (`027`), `IN_AFTERMARKET_SHARE_PCT` (`039`), `TM_TOP10_CUSTOMER_PCT` (`048`), `AU_PRODUCTION_VOLUME` (`054`), `MM_COMMODITY_PRICE_INDEX` (`058`), and commodity-specific production metrics (`059`).
   - **`LINE_ITEMS` (`lineItems.ts:L16-79`) / `IssuerRecord` (`fundamentals/types.ts:L15-23`) extensions required:** `qualityFlag` contract (`010`), `businessModel`/`archetype` strings (`011, 035, 043`), closing `SHARES_OUTSTANDING` (`036` — only EPS-implied `DILUTED_SHARES` `dilutionProxy: true` exists today), `COST_OF_REVENUE`/`COST_OF_SERVICES` (`046`), and Ind AS 38 expensed + capitalised `RD_EXPENSE` (`047, 056`).
2. **Field-Level / Subsector `NOT_APPLICABLE` Absent in `qualify.ts` & Engine `band()` Throw/Default Behavior (`001, 002, 018, 019, 024, 027, 038, 039, 054, 059`):**
   - `qualify.ts:L160-170,218-221` and `qualification/types.ts:L77-95` implement `NOT_APPLICABLE` only at **engine level** (`ENGINE_SECTOR_MISMATCH`); any `REQUIRED` field where `outcome !== 'RESOLVED'` forces `ENGINE_REQUIRED_INPUT_UNRESOLVED`.
   - Even if bypassed at qualification, `EnergyScoreEngine.ts:L34-35,65-73` (`productionGrowth`, `liftingCost`) and `UtilitiesScoreEngine.ts:L33,36,60-68` (`rateBaseGrowth`, `saidi`) throw `Error('no band for ...')` when passed `undefined`, while `InsuranceScoreEngine.ts:L65,73` defaults omitted `IM-003` to `50` and computes `vnbMargin` via `apeRaw()`.
3. **Unit, Currency, Formula, & Policy-Gate Conflicts on Approved Items (`002, 013, 019, 036, 037, 038, 046, 054, 059`):**
   - **`002` (`sector.insurance::IM-004`, `APPROVE`):** `operatingMetrics.ts:L139` defines `IM_VNB_MARGIN` (`PERCENT`), conflicting with `InsuranceScoreEngine.ts:L54-56,72-73` expecting raw `INR_CRORE` VNB; canonical raw `IM_VNB` must be implemented first.
   - **`019` (`sector.energy::liftingCost`, `APPROVE`):** `operatingMetrics.ts:L153` defines `EM_LIFTING_COST` with `unit = 'INR'`, conflicting with `energy-calibration-1.0.0.json:L9` `USD/boe` (`<20/20-35/35-50/>50`); metric currency/unit alignment is required.
   - **`038` (`sector.industrials::backlog`, `APPROVE`):** `IN_ORDER_BOOK` (`operatingMetrics.ts:L156`) is stored in `INR_CRORE` while `REVENUE_FROM_OPERATIONS` (`lineItems.ts:L110`, `ingestion/builder.ts:L424`) is scaled to raw `INR` (`UNIT`); future derivation requires `SCALE_FACTOR.CRORE` (`1e7`) normalization and cross-source `OperatingMetric ÷ LineItem` support in `resolve.ts`.
   - **`036` (`sector.industrials::evEbitda`, `APPROVE IN PRINCIPLE`):** `resolve.ts` lacks `PriceRecord[]`/EquiCore/`structure.netDebt`, W07 EV equity bridge (`capitalStructure.ts:L410-444`) enforces `CURRENT_INVESTMENTS` (`L-039`), `PREFERENCE_CAPITAL` (`L-038`), and `L-040` non-zero checks, and `IndustrialsMetrics.ts:L8` / `mapping.ts:L1578` declare `mid-cycle` EBITDA vs PA's trailing 1-year EBITDA (`qualify.ts:L62-66` selects `ANNUAL` periods).
   - **`037` (`sector.industrials::roce`, `APPROVE IN PRINCIPLE`):** `DEFAULT_QUALIFICATION_POLICY.allowClosingBalanceRatioDerivations` is `false` (`types.ts:L272`, enforced `resolve.ts:L401`), currently refusing closing-balance `Capital Employed = equity + W07 gross debt` unless explicitly policy-permitted (`ROE_PCT`/`ROA_PCT` precedent at `mapping.ts:L88,98`) and implemented with `<= 0` denominator refusal.
   - **`046` (`sector.technology::grossMargin`, `APPROVE WITH RESTRICTIONS`):** `period.ts:L13` fixes `ReportingCurrency = 'INR'`, requiring explicit currency handling where Form 20-F cost-of-sales disclosures are filed in `USD`, alongside a new `COST_OF_REVENUE` / `TM_GROSS_MARGIN_PCT` contract.
   - **`054` (`sector.auto::AU-001`) & `059` (`sector.materials::MM-002`, `APPROVE WITH RESTRICTIONS`):** Frozen `automobile-calibration-1.0.0.json:L8` (`50k/100k/150k` vehicle counts across `50%` quality + `50%` valuation) and `materials-metals-calibration-1.0.0.json:L32-54` (`1,000/2,500/4,000` single numeric scale across `50%` growth + `40%` valuation) enforce fixed numeric scales unless commodity/segment normalization or `v2.0.0` calibration alignment is implemented.
4. **Enum & Vocabulary Alignment on Archetype / Business-Model Inputs (`011, 035, 043`, `APPROVE IN PRINCIPLE`):**
   - `HospitalityMetrics.ts:L3` (`owned|leased|managed|franchised|asset-light`), `IndustrialsMetrics.ts:L4` (`oem|aftermarket|epc|distributor|diversified`, plus unrenormalized risk weight at `IndustrialsScoreEngine.ts:L94`), and `TechnologyMetrics.ts:L16,45` (separate `subsegment` vs 9-literal `archetype`: `license|subscription|usage-based|transaction-platform|hardware|foundry-manufacturing|services-project|managed-services|hybrid`) require exact schema/mapping bridges before ingestion (`TechnologyScoreEngine.ts:L91` falls back to `1.0` if passed a `subsegment` literal).
5. **W05 Provenance & `CR-3`/`CR-4` Compliance (`001`–`062`):**
   - Even where public disclosures exist (`007` market share, `012` LFL RevPAR growth, `015` fee mix, `039` aftermarket share, `048` top-10 customer share, `058` 5-year rolling commodity-price percentile), every observation requires W05 `DatasetRightsRecord` verification (`MANUAL_PERSONAL_LOCAL` / filing-backed, `CR-1`/`CR-2`), exclusion of unauthorized commercial data (`CR-3`), and preservation of `MISSING` where disclosures are absent (e.g. Ind AS 108.34 single-customer-only filers on `048`, `CR-4`).

### 5.2 Technical Scope Across Versioned Releases, Holds, and Rejections (`2 APPROVE CORRECTION IN A VERSIONED RELEASE`, `25 HOLD`, `5 REJECT CURRENT METRIC`, `2 REJECT AS UNIVERSAL REQUIREMENT` — `34` Inputs)

All `34` inputs in these four categories remain **blocked on `v1.0.0`** (`UNMAPPED` or `CONFLICT` unchanged in `mapping.ts`), reflecting the following verified frozen-code and governance constraints:

1. **`APPROVE CORRECTION IN A VERSIONED RELEASE` (`051`, `055` — `2` items):**
   - `051` (`sector.telecom::TL-005`): `telecommunications-calibration-1.0.0.json:L104-132` scores `<2->40, 2-5->60, 5-9->68.4, >=9->90`, inverting `TelecomDecision.ts` (`leverageAlert = 9`).
   - `055` (`sector.auto::AU-002`): `automobile-calibration-1.0.0.json:L9` scores `<5/5-7/7-10/>=10` against `0..100%` `AU_CAPACITY_UTILISATION` (`operatingMetrics.ts:L162`). Both remain blocked on `v1.0.0` (`CONFLICT`) until a governed `v2.0.0` release (`CR-6`).
2. **`HOLD` (`25` items — `13 UNMAPPED` + `12 CONFLICT`):**
   - **Verified `CONFLICT` engine/calibration defects held on `v1.0.0` (`12` items):** `004` (`CapitalMarketsScoreEngine.ts:L23,37-38` `bandShare` `<5/5-10/10-15/>=15` + `>=5000 ? 90` with `CM-001` omitted from `capital-markets-calibration-1.0.0.json`); `008` (`HealthcareScoreEngine.ts:L35,37,44-48` opposing dual-read on `HC-007` + `PERCENT`/`DAYS` ambiguity); `014` (`HospitalityScoreEngine.ts:L38` `ebitdaMargin * 2` scaling into `HM-008-gop`); `017` (`HospitalityScoreEngine.ts:L42` `roic * 2` into `HM-009-revpar-growth`); `020` (`EnergyScoreEngine.ts:L39` `roce` into `EM-006-production-growth`); `022` & `023` (`EnergyScoreEngine.ts:L40-41` `fcfYield`/`evEbitda` into `EM-006`/`EM-003`); `028` (`UtilitiesScoreEngine.ts:L38` `peRatio` into `UM-003-leverage`); `032` & `034` (`ConsumerScoreEngine.ts:L44-45` unscaled `1x` `roic`/`fcfYield` into `CM-002-revenue-growth` + `resolve.ts:L401` closing-balance gate); `033` (`ConsumerScoreEngine.ts:L38` `peRatio` into `CM-003-leverage`); and `050` (`telecommunications-calibration-1.0.0.json:L32-60` `1,000/3,000/6,000` vs `operatingMetrics.ts:L161` `COUNT`).
   - **Verified `UNMAPPED` items held on `v1.0.0` (`13` items):** `003` (`IM-007` `100 - min(100, 2 * v)` + expense definition); `009` (`HC-012` subsector recurring revenue); `025` (`ffoDebt` schema/`FFO`/zero-debt refusal); `026` (`omEfficiency` O&M definition); `029` (`priceContribution`); `031` (`marginResilience`); `040`, `045`, `052` (common FCF policy + `PriceRecord[]`/EquiCore/`SHARES_OUTSTANDING` + spectrum/lease/capex sign); `041` (`orderGrowth`); `044` (`evRevenue` subsector multiple vs `TM-004`); `060` (`MM-004` `<25/25-35/35-50/>=50%` thresholds); and `062` (`MM-008` undeclared multiple).
3. **`REJECT CURRENT METRIC` (`5` items — `016, 030, 042, 057, 061`):**
   - All `5` remain blocked on `v1.0.0` pending explicit future replacement or removal decisions in `v2.0.0` (`016` `demandQualityMix`, `030` `brandLoyalty`, `042` `projectRiskExposure`, `057` `AU-007` `Dealer network`, `061` `MM-007` `Cost position` index vs quartile calibration + `CR-3`).
4. **`REJECT AS UNIVERSAL REQUIREMENT` (`2` items — `049, 053`):**
   - Both `049` (`sector.technology::usageGrowth`, `mapping.ts:L2287`) and `053` (`sector.telecom::TL-007`, `mapping.ts:L2405` / `TelecomScoreEngine.ts:L54,64`) are declared unconditionally `REQUIRED` in frozen `v1.0.0` `mapping.ts`. Implementing conditional applicability or subsegment/archetype removal without failing W10 `ENGINE_REQUIRED_INPUT_UNRESOLVED` (`qualify.ts:L218`) requires a governed `v2.0.0` engine and qualification-contract update (`CR-5`, `CR-6`).

---

## 6. Remaining Implementation & Qualification Dependencies

Before W10 can transition from **`NOT SUFFICIENT`** (`53/115` authorized, `62` blocked) to `QUALIFIED` for any blocked sector engine, or W11 `-AttemptActualExecution` can unblock, all four dependency tracks remain outstanding:

1. **Contract & Qualification-Framework Extensions (No Code Modified in This Pass):**
   - Extend `contracts/operatingMetrics.ts`, `contracts/lineItems.ts` (`V4` candidates such as `RD_EXPENSE`, `SHARES_OUTSTANDING`, `COST_OF_REVENUE`, `FFO` components), `fundamentals/types.ts` (`businessModel`/`archetype`), and `qualification/{qualify,resolve,types}.ts` (field-level `NOT_APPLICABLE`, cross-source `OperatingMetric ÷ LineItem` with `1e7` scaling, EquiCore/`PriceRecord` market-cap bridge, `CLOSING_BALANCE_DENOMINATOR` handling).
2. **Governed `v2.0.0` Engine & Calibration Revisions (`CR-6`):**
   - Execute controlled `v2.0.0` updates (per `FROZEN_CALIBRATION_CHANGE_POLICY.md`) for the `2` `APPROVE CORRECTION IN A VERSIONED RELEASE` items (`051, 055`), the `12` `CONFLICT` `HOLD` defects (`004, 008, 014, 017, 020, 022, 023, 028, 032, 033, 034, 050`), the `5` `REJECT CURRENT METRIC` replacement/removal items (`016, 030, 042, 057, 061`), the `2` `REJECT AS UNIVERSAL REQUIREMENT` scoping updates (`049, 053`), `MM-004`/`MM-002`/`AU-001`/`TM-009`/`AU-006` calibration alignment, and `EnergyScoreEngine`/`UtilitiesScoreEngine`/`InsuranceScoreEngine` missing-value handling.
3. **W05 Rights Verification & Filing-Backed Dataset Ingestion (`CR-1`–`CR-4`):**
   - Attach W05 `DatasetRightsRecord` provenance (`MANUAL_PERSONAL_LOCAL` / filing-backed, `REDISTRIBUTION = NOT_AUTHORISED`, retention check) and ingest verified issuer filing observations while keeping undisclosed data strictly `MISSING`.
4. **Capture-Bound Host Re-Qualification & IPD Publication Reconciliation (`CR-7`):**
   - After `mapping.ts`, `mappingDigest`, tests, and dataset ingestion are updated in a separate implementation pass, run capture-bound Step-07 W10 qualification (`STL-07-W10`) proving target-issuer engine `QUALIFIED` status bound to exact capture ID and portfolio revision, publish outstanding sanitized W09/W10/W11 packages to IPD (see Tracker `§16.389`), and only then evaluate `09-w11-execution.ps1 -AttemptActualExecution`.
