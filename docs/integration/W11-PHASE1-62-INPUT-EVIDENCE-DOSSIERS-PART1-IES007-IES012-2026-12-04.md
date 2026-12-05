# W-11 Phase 1 — Individual 13-Attribute Source & Methodology Evidence Dossiers (Part 1 of 2: `IES-007` to `IES-012`, Inputs `W11-P1-001`–`W11-P1-028`)

- **Document class:** Read-only Phase 1 authority-resolution evidence appendix (Deliverable 2, Part 1 of 2). Not an authority act, not a schema/mapping change, and not a W10 or W-11 execution record.
- **Companion master dossier:** [`W11-PHASE1-62-INPUT-AUTHORITY-RESOLUTION-2026-12-04.md`](W11-PHASE1-62-INPUT-AUTHORITY-RESOLUTION-2026-12-04.md)
- **Companion Part 2 (`IES-013`–`IES-020`, `W11-P1-029`–`W11-P1-062`):** [`W11-PHASE1-62-INPUT-EVIDENCE-DOSSIERS-PART2-IES013-IES020-2026-12-04.md`](W11-PHASE1-62-INPUT-EVIDENCE-DOSSIERS-PART2-IES013-IES020-2026-12-04.md)
- **Authoritative registry baseline:** `iips-platform/src/investment/qualification/mapping.ts` (`mappingDigest = e0a8079ea8c31840fa602c91580b00ecaa1316d968504712a1cf22ddd7096b53`), byte-for-byte pinned to [`W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md`](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md) and reconciled with [`W10-62-INPUT-GAP-DECISION-PREPARATION.md`](W10-62-INPUT-GAP-DECISION-PREPARATION.md) (`IRR #690`).
- **Scope of Part 1:** **28 blocked `REQUIRED` inputs** (`18 UNMAPPED` + `10 CONFLICT`) across six certified sector engines:
  1. `sector.insurance` (`IES-007`, `insurance-calibration-1.0.0`) — `W11-P1-001` to `W11-P1-003` (3 inputs)
  2. `sector.capital-markets` (`IES-008`, `capital-markets-calibration-1.0.0`) — `W11-P1-004` to `W11-P1-007` (4 inputs)
  3. `sector.healthcare` (`IES-009`, `healthcare-pharma-calibration-1.0.0`) — `W11-P1-008` to `W11-P1-010` (3 inputs)
  4. `sector.hospitality` (`IES-010`, `hospitality-calibration-1.0.0`) — `W11-P1-011` to `W11-P1-017` (7 inputs)
  5. `sector.energy` (`IES-011`, `energy-oil-gas-calibration-1.0.0`) — `W11-P1-018` to `W11-P1-023` (6 inputs)
  6. `sector.utilities` (`IES-012`, `utilities-power-calibration-1.0.0`) — `W11-P1-024` to `W11-P1-028` (5 inputs)

---

## 1. `sector.insurance` (`IES-007` · `insurance-calibration-1.0.0`)

### `W11-P1-001` — `sector.insurance::IM-003` (`Annualised premium equivalent`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-001` · `sector.insurance::IM-003` — Annualised premium equivalent (`APE`); W10 matrix line `L247`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed exclusively by `sector.insurance` (`iips-platform/src/sector-engines/insurance/scoring/InsuranceScoreEngine.ts` and `metrics/InsuranceMetrics.ts`):
   - **Direct band scoring:** `bandApe(get('IM-003'))` (`<500 → 30`, `500–1,000 → 45`, `1,000–1,500 → 60`, `1,500–2,000 → 75`, `≥2,000 → 90`), weighted `0.50` of the `growth` pillar (`growth` pillar weight = `0.20` of composite → `10.0%` direct composite weight).
   - **Derived denominator for VNB margin:** `vnbMargin(ape, vnb) = (vnb / ape) * 100` when `ape > 0`, scored via `bandVnbMargin` (`<12 → 35`, `12–16 → 50`, `16–20 → 70`, `≥20 → 90`), weighted `0.50` of `growth` (`10.0%` of composite) and `0.50` of `profitability` (`0.50 × 0.25 = 12.5%` of composite). Total composite exposure to `IM-003` is **32.5%**. When `IM-003` is absent or `0`, `InsuranceScoreEngine` defaults `ape` to `0` (`bandApe(0) = 30`) and `vnbMargin` to `0` (`bandVnbMargin(0) = 35`), silently penalising non-life insurers.
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `meaning = "Annualised premium equivalent written in the period"`, `source = { kind: 'NONE', reason: 'no canonical APE metric' }`.
   - `operatingMetrics.ts`: defines `IM_COMBINED_RATIO`, `IM_LOSS_RATIO`, `IM_SOLVENCY_RATIO`, and `IM_VNB_MARGIN`, **not** `IM_APE`.
   - `IMPLEMENTATION_TRACEABILITY_MATRIX_IES007.md` & `insurance-golden-reference-1.0.0.json`: life fixture `IN-001` supplies positive `IM-003` (`2400`) and `IM-004` (`624`); non-life fixtures (`IN-002`, `IN-003`) supply `0` for `IM-003` and `IM-004`, which violates IID's `NIL_NOT_ZERO` / structural-inapplicability discipline for real issuers.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = INR_CRORE`, `currency = INR`, `scale = 1 = ₹1 crore`, `basis = AS_FILED` (or recorded `RESTATED`; `IMPUTED` refused), `scope = CONSOLIDATED` only. Standard Indian actuarial/regulatory convention: `APE = 100% × Annualised Regular First-Year New Business Premium + 10% × Single New Business Premium` (excluding renewal premium).
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (FY ending `31 March` for Indian insurers under the Insurance Act, 1938), `freshnessKind = PNL` (`freshness-policy/1.0.0`: `observedAt` / `periodEnd` within 200 days of `asOf`, and `filedAt ≤ asOf` so post-cutoff restatements or investor updates are never leaked backwards).
6. **Observability Classification:** Directly observable for **Life Insurance** issuers in statutory/investor disclosures (and computable from IRDAI Form `L-4` new-business premium split); **structurally inapplicable (`NOT_APPLICABLE`, not `0`)** for General (Non-Life), Standalone Health (`SAHI`), and Reinsurance (`GIC Re`) issuers.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Statutory Regulator Public Disclosures):** IRDAI Master Circular on Public Disclosures (`IRDA/F&A/Cir/MISC/256/09/2021`) Form `L-4 — Premium Schedule` (First Year Premiums + Single Premiums) and IRDAI *Handbook on Indian Insurance Statistics* / monthly new-business statements on `irdai.gov.in`.
   2. **Tier 2 (SEBI LODR Reg 30 / Reg 33 Listed Life Insurer Disclosures):** Audited annual investor presentation / embedded-value report filed on NSE/BSE by listed life insurers (LIC, HDFC Life, SBI Life, ICICI Prudential Life, Max Financial) stating consolidated/entity APE explicitly.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:**
   - IRDAI Circular `IRDA/F&A/Cir/MISC/256/09/2021` (30 Sep 2021) mandates quarterly and annual publication of Forms `L-1` to `L-45` by every life insurer; Form `L-4` itemises `First year premiums`, `Renewal premiums`, and `Single premiums`.
   - IRDAI Website Copyright Policy (`https://irdai.gov.in/website-policies`) explicitly permits free reproduction of IRDAI-owned portal material in any format/media without specific prior permission, subject to accurate reproduction and source acknowledgement (excluding third-party copyrighted attachments).
9. **Provenance & Reproducibility Characteristics:** High for Life insurers: Form `L-4` line items (`First year premiums + 0.10 × Single premiums`) and EV supplementary disclosures reconcile deterministically; SHA-256 of the source PDF/table, filing timestamp, and exact line coordinates can be sealed per `W05` Step-1 capture contract. Caveat: verify group/annuity single-premium treatment where an insurer reports "Individual APE" vs "Total APE" (`InsuranceScoreEngine` bands `<500` to `≥2,000` ₹ crore correspond to Total APE for mid/large Indian life insurers).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:**
    - `irdai.gov.in` first-party statistical tables: **Open reproduction with attribution** (`PUBLIC_REGULATORY_REPRODUCIBLE`), compatible with local retention and transformation (`INTERNAL_ANALYTICS = AUTHORISED`, `DERIVED_FEATURES = AUTHORISED`).
    - Insurer-hosted `L-4` PDFs or NSE/BSE exchange filings: governed by `W05` Q1–Q7 (`Filing rights are operator-asserted for personal single-user local retention under IID-PA-01; repository/public REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:**
    - **Sub-sector applicability:** Non-life/general/health insurers (`ICICI Lombard`, `Star Health`, `New India Assurance`, `GIC Re`) do not write life APE; feeding `0` fabricates weak scores (`30` and `35`) across `32.5%` of composite.
    - **Total APE vs Individual APE:** Listed Indian life insurers publish both Total APE (including group single premiums at 10%) and Individual APE; denominator must match `IM-004` (`VoNB`) scope.
    - **Holding-company consolidated scope:** For `Max Financial Services` (holding company of `Axis Max Life`), `L-4` is filed by the life-insurance subsidiary whereas listed equity is at the consolidated holding company (`CONSOLIDATED` scope rule in `mapping.ts`).
12. **Missing Evidence or Unresolved Questions:**
    - Principal selection of **Total APE** (matching Total VoNB) vs **Individual APE**.
    - Principal rule for **Non-Life / SAHI / Reinsurance** issuers (`NOT_QUALIFIED` refusal on `sector.insurance` v1.0.0 vs sector-engine v2.0.0 sub-sector branching).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `SOURCE_VERIFIED` (Source Authority Class: `Tier 1 — Verified authoritative source`; Rights: `PUBLIC_REGULATORY_REPRODUCIBLE` on IRDAI tables / `W05` operator-asserted local-only on issuer filings; Methodology: `METHODOLOGY_UNRESOLVED` on non-life inapplicability and Total-vs-Individual APE).
    - **Principal Decision Required (`PA-D06` / `DG-04`):** (a) Authorize `IM_APE` (`INR_CRORE`, `>= 0`) in `OPERATING_METRICS` defined as **Total Annualised Premium Equivalent** (`100% Regular First-Year + 10% Single Premium`, aligned to Total `VoNB` scope); (b) Mandate fail-closed `NOT_APPLICABLE` refusal (never `0`) for Non-Life/Health/Reinsurance issuers until a Non-Life scoring branch is introduced in `sector.insurance` v2.0.0.

---

### `W11-P1-002` — `sector.insurance::IM-004` (`Value of new business`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-002` · `sector.insurance::IM-004` — Value of new business (`VNB` / `VoNB`); W10 matrix line `L248`; current W10 status: `CONFLICT` (prep classification: `M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.insurance` (`InsuranceMetrics.ts` L21–24, `InsuranceScoreEngine.ts` L43–50):
   - Computes `vnbMargin(IM-003, IM-004) = (IM-004 / IM-003) * 100`.
   - `bandVnbMargin` (`<12 → 35`, `12–16 → 50`, `16–20 → 70`, `≥20 → 90`) drives `0.50` of `growth` (`10.0%` of composite) and `0.50` of `profitability` (`12.5%` of composite) = **22.5% total composite weight**.
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'OPERATING_METRIC', metricId: 'IM_VNB_MARGIN' }`.
   - `operatingMetrics.ts` L45: defines `IM_VNB_MARGIN` with `unit = 'PERCENT'`, `bounds = { min: -100, max: 100 }` (`Value of new business margin`).
   - `InsuranceScoreEngine.ts` L43: expects `IM-004` to be raw monetary **VNB in ₹ crore** (`INR_CRORE`), **not** VNB margin (`%`), because the engine itself divides `IM-004` by `IM-003` (`APE`) and multiplies by `100`!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = INR_CRORE`, `currency = INR`, `scale = 1 = ₹1 crore` (post-cost actuarial present value of future profits on new business written during the annual period under Indian Embedded Value `IEV` / Market Consistent Embedded Value `MCEV`), `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (actuarial VoNB certified annually; major listed life insurers also disclose quarterly VoNB), `freshnessKind = PNL` (200-day window; `filedAt ≤ asOf`).
6. **Observability Classification:** Directly observable actuarial disclosure for listed Indian **Life Insurance** issuers; **structurally inapplicable (`NOT_APPLICABLE`)** for Non-Life / SAHI / Reinsurance issuers.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (Listed Life Insurer Statutory/Exchange Actuarial Disclosures):** Annual Embedded Value & VoNB Actuarial Disclosure (independent actuarial opinion per Institute of Actuaries of India **APS 10** + SEBI LODR Reg 30/33 annual outcome / Annual Report, linked alongside Form `L-44` Embedded Value disclosures).
   2. **Mathematical adapter from `IM_VNB_MARGIN` × `IM_APE`:** Only if both `IM_APE` and `IM_VNB_MARGIN` are sourced from the same filing (`IM-004 = (IM_VNB_MARGIN / 100) × IM_APE`), though direct raw `IM_VNB` (`INR_CRORE`) avoids rounding drift.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:**
   - Institute of Actuaries of India (IAI) **Actuarial Practice Standard 10 (APS 10)** (*Determination of Embedded Value*) and IRDAI Public Disclosure Form `L-44` / IPO & post-listing SEBI disclosures govern Indian Embedded Value (`IEV`) and Value of One Year's New Business (`VoNB`) for LIC, HDFC Life, SBI Life, ICICI Prudential Life, and Axis Max Life.
   - Note: Unlisted or non-life insurers do not publish APS 10 `VoNB` in standard IRDAI `NL-*` forms.
9. **Provenance & Reproducibility Characteristics:** High for the 5 major NSE-listed life insurers (independent consulting actuary review letter — e.g., Milliman / Willis Towers Watson — states exact ₹ crore `VoNB` and `APE` to 1 decimal place).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` for redistribution (`W05` operator-asserted local retention from NSE/BSE Reg 30/33 filings permitted for personal single-user use under `IID-PA-01`; `REDISTRIBUTION = NOT_AUTHORISED` in public/shared git artifacts).
11. **Methodology Conflicts & Competing Definitions:**
    - **Core W10 `CONFLICT` (`Class C2` — Unit/Normalization Mismatch):** Canonical `IM_VNB_MARGIN` is in `PERCENT` (e.g., `26.0%`), whereas `InsuranceScoreEngine` expects raw `INR_CRORE` (e.g., `₹624 cr` on `₹2,400 cr` APE → `(624 / 2400) × 100 = 26.0% → 90`). Passing `26.0` as `IM-004` yields `(26.0 / 2400) × 100 = 1.08% → 35` (false minimum score!).
    - **Life vs Non-Life structural split:** Non-life insurers have no `VoNB`.
12. **Missing Evidence or Unresolved Questions:** Whether Principal prefers adding raw `IM_VNB` (`INR_CRORE`) to `OPERATING_METRICS` (cleanest, zero engine touch) vs versioning `InsuranceScoreEngine` to consume `IM_VNB_MARGIN` directly.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation`; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D03` & `PA-D06` / `DG-02`, `DG-04`):** Add `IM_VNB` (`INR_CRORE`, APS 10 post-tax/post-cost Total VoNB) to `OPERATING_METRICS` and map `sector.insurance::IM-004 → IM_VNB` (keeping frozen `InsuranceScoreEngine` `1.0.0` untouched while retaining `IM_VNB_MARGIN` for cross-validation), with `NOT_APPLICABLE` fail-closed refusal for Non-Life insurers.

---

### `W11-P1-003` — `sector.insurance::IM-007` (`Expense ratio`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-003` · `sector.insurance::IM-007` — Expense ratio; W10 matrix line `L251`; current W10 status: `UNMAPPED` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.insurance` (`InsuranceScoreEngine.ts` L41, L48):
   - Computes `expense = get('IM-007') !== undefined ? 100 - Math.min(100, get('IM-007')! * 2) : 60`.
   - Weighted `0.40` of the `underwriting` pillar (`underwriting` pillar weight = `0.30` of composite → **12.0% total composite weight**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical Insurance expense-ratio metric; frozen transform is undeclared' }`.
   - `insurance-calibration-1.0.0.json`: declares `IM-001` Combined Ratio, `IM-002` Loss Ratio, `IM-004` VNB Margin, `IM-005` Solvency Ratio, **omitting explicit band thresholds for `IM-007`**, while `InsuranceScoreEngine.ts` hard-codes linear formula `100 - min(100, 2 * value)` (so `10% → 80`, `15% → 70`, `20% → 60`, `30% → 40`, `≥50% → 0`).
   - `insurance-golden-reference-1.0.0.json`: supplies `IM-007 = 14.5` (`IN-001`), `28.0` (`IN-002`), `34.0` (`IN-003`), confirming the frozen engine expects a `0–50%` percentage ratio.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR` (numerator and denominator both INR), `scale = 1 = 1 percentage point`, `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Directly observable in statutory IRDAI analytical-ratio schedules (`L-22` for Life; `NL-30` for Non-Life/SAHI).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (IRDAI Statutory Analytical Ratios & EoM Returns):** IRDAI Public Disclosure Form `L-22` (*Analytical Ratios* — Ratios 10/11: Operating Expense to Gross Premium / Total Expenses including Commission to Gross Premium) for Life insurers, and Form `NL-30` (*Analytical Ratios* — Expense of Management to Gross Direct Premium / Net Written Premium) for Non-Life insurers, governed by *IRDAI (Expenses of Management, including Commission, of Insurers) Regulations, 2024*.
   2. **Consistency check for Non-Life:** `IM-001 (Combined Ratio) − IM-002 (Loss Ratio)` equals the underwriting expense + commission ratio when both use the same IRDAI denominator (Gross Written/Direct Premium vs Net Earned/Written Premium).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:**
   - *IRDAI (Expenses of Management, including Commission, of Insurers) Regulations, 2024* and Master Circular (15 May 2024) define total **Expenses of Management (`EoM`)** = Operating Expenses (`L-6`/`NL-6`) + Commission (`L-5`/`NL-5`) relative to Gross Premium; Forms `L-22` and `NL-30` mandate publication of both Operating Expense Ratio (excluding commission) and Total EoM Ratio.
   - Golden-reference fixtures (`14.5%` life, `28.0%`–`34.0%` non-life) match **Total Expenses of Management (OpEx + Commission) ÷ Gross Written Premium** (`EoM %`), since Indian non-life EoM regulatory ceilings under the 2024 Regulations are `30%` (general) and `35%` (standalone health), aligning directly with `28% → score 44` and `34% → score 32`!
9. **Provenance & Reproducibility Characteristics:** Deterministic and auditable from statutory `L-4`/`L-5`/`L-6`/`L-22` and `NL-4`/`NL-5`/`NL-6`/`NL-30` schedules.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** IRDAI statistical handbook tables: `PUBLIC_REGULATORY_REPRODUCIBLE` (free reproduction with attribution); insurer-hosted `L-22`/`NL-30` schedules: `W05` local-only operator-asserted rights (`REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:**
    - **OpEx-only vs Total EoM (OpEx + Commission):** Life `L-22` publishes both; Non-Life `IM-001 − IM-002` includes net commission. Mixing OpEx-only for Life (`~9–11%`) with Total EoM for Non-Life (`~28–35%`) or vice versa alters `100 - 2×value` by `15–25` points.
    - **Undeclared linear transform:** `InsuranceScoreEngine` applies `100 - min(100, 2 × value)` without declaring it in `insurance-calibration-1.0.0.json`.
12. **Missing Evidence or Unresolved Questions:** Principal confirmation of **Total EoM Ratio (`(Operating Expenses + Commission) ÷ Gross Written Premium × 100`)** vs **Operating Expense Ratio ex-commission**, and explicit acceptance (or calibration v1.1.0 documentation) of the `100 - min(100, 2 × value)` scoring curve.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `SOURCE_VERIFIED` (Source Authority Class: `Tier 1 — Verified authoritative source`; Rights: `PUBLIC_REGULATORY_REPRODUCIBLE` / `W05` local-only; Methodology: `METHODOLOGY_UNRESOLVED` on OpEx vs Total EoM and undeclared linear transform).
    - **Principal Decision Required (`PA-D06` / `DG-04`):** Authorize `IM_EXPENSE_RATIO` (`PERCENT`, `0–100`) in `OPERATING_METRICS` defined per IRDAI `L-22`/`NL-30` Total Expenses of Management ÷ Gross Written Premium, and explicitly ratify (or re-calibrate in v1.1.0) `100 − min(100, 2 × value)`.

---

## 2. `sector.capital-markets` (`IES-008` · `capital-markets-calibration-1.0.0`)

### `W11-P1-004` — `sector.capital-markets::CM-001` (`Assets under management`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-004` · `sector.capital-markets::CM-001` — Assets under management (`AUM`); W10 matrix line `L277`; current W10 status: `CONFLICT` (prep classification: `M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.capital-markets` (`CapitalMarketsScoreEngine.ts` L37–38):
   - Computes `aumScale = get('CM-001') !== undefined ? (get('CM-001')! >= 5000 ? 90 : bandShare(get('CM-001')!)) : bandShare(0)`.
   - Weighted `0.50` of `franchise` (`franchise` pillar weight = `0.20` of composite → **10.0% total composite weight**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'OPERATING_METRIC', metricId: 'CM_AUM' }`.
   - `operatingMetrics.ts` L47: defines `CM_AUM` in `INR_CRORE` (`>= 0`).
   - `CapitalMarketsScoreEngine.ts` L37: if `CM-001 >= 5000`, returns `90`; if `< 5000`, passes `CM-001` (an INR crore monetary figure!) into `bandShare` (`>=15 → 90`, `>=10 → 75`, `>=5 → 60`, `<5 → 40`), so **any AMC with AUM ≥ ₹15 crore** (every listed AMC in India has `₹50,000–₹8,00,000+ crore`!) scores `90` identically, collapsing all scale differentiation! Furthermore, `capital-markets-golden-reference-1.0.0.json` spans non-AMC sub-sectors (brokers, exchanges, depositories, IBs) that have `0` mutual-fund AUM in fixtures.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = INR_CRORE`, `currency = INR`, `scale = 1 = ₹1 crore` (Quarterly Average AUM `QAAuM` or Closing FY-end AUM), `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (Q4 `QAAuM` or 31-March closing AUM), `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Directly observable for **AMCs / Wealth Managers**; **structurally inapplicable (`NOT_APPLICABLE`)** for Exchanges (`BSE`, `MCX`), Depositories/RTAs (`CDSL`, `CAMS`, `KFintech` — which have Assets Under Custody/Service, not managed AUM), Discount/Full-Service Brokers (`Angel One`, `ICICI Securities`), and pure Investment Banks.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (SEBI Statutory AMC Disclosures):** Mandatory AMC statutory AAUM disclosures published pursuant to **SEBI Circular `CIR/IMD/DF/05/2014`** (24 Mar 2014) and SEBI LODR Reg 30/33 Annual Reports of listed AMCs (`HDFC AMC`, `Nippon Life India AMC`, `UTI AMC`, `Aditya Birla Sun Life AMC`).
   2. **AMFI (`amfiindia.com/aum-data/aum-disclosure`) — BLOCKED FOR ELECTRONIC STORAGE/DERIVATIVE USE WITHOUT WRITTEN APPROVAL:** See Rights assessment below.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:**
   - SEBI Circular `CIR/IMD/DF/05/2014` mandates monthly/quarterly AAUM disclosure by every Mutual Fund/AMC on its website and to AMFI.
   - **AMFI Website Terms of Use (`https://www.amfiindia.com/terms-of-use`)**: explicitly restricts users to personal non-commercial display/print and states: *"You may not... modify, or create derivative works based on anything available through the Site, in whole or in part. You shall not store electronically any significant portion of any part of the Site."*
9. **Provenance & Reproducibility Characteristics:** High when sourced from the AMC's own SEBI-mandated quarterly AAUM filing / audited Annual Report MDA (exact `INR_CRORE` figure); non-reproducible across non-AMC Capital Markets sub-sectors without sub-sector branching.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:**
    - `amfiindia.com`: **PROHIBITED** for automated/electronic dataset storage or derivative-feature computation without prior written AMFI permission.
    - Individual AMC SEBI LODR filings / Annual Reports: `W05` local-only operator-asserted personal use (`REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:**
    - **Core W10 `CONFLICT` (`Class C3` — Broken Calibration / Cross-Function Fallback):** `CM-001 < 5000 ? bandShare(CM-001) : 90` feeds INR crore into market-share `%` thresholds (`5 / 10 / 15`), making `₹15 crore` indistinguishable from `₹8,00,000 crore`.
    - **Sub-sector inapplicability:** Exchanges, depositories, and pure brokers do not manage AUM (`NIL_NOT_ZERO`).
    - **QAAuM vs Closing AUM:** AMCs report both Q4 Average AUM (`QAAuM`) and 31-March Closing AUM.
12. **Missing Evidence or Unresolved Questions:** Re-calibrated Indian AMC AUM thresholds (e.g., `<25,000 / 25,000–1,00,000 / 1,00,000–3,00,000 / ≥3,00,000 ₹ crore`), sub-sector handling for non-AMCs, and exclusion of `amfiindia.com` unless written permission is obtained.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation`; Rights: `RIGHTS_UNVERIFIED` [`amfiindia.com` barred; issuer filings W05 local-only]; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D04` & `PA-D06` / `DG-03`, `DG-04`):** Retain `CONFLICT` fail-closed refusal under `1.0.0`; authorize a versioned `CapitalMarketsScoreEngine` / calibration update (`v2.0.0` per A13 SemVer policy) fixing `aumScale` bands in `INR_CRORE`, separating AMC vs non-AMC sub-sectors, and restricting `CM_AUM` sourcing to issuer SEBI filings (prohibiting `amfiindia.com` scraping without written AMFI license).

---

### `W11-P1-005` — `sector.capital-markets::CM-002` (`AUM growth`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-005` · `sector.capital-markets::CM-002` — AUM growth; W10 matrix line `L278`; current W10 status: `UNMAPPED` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.capital-markets` in two places:
   - `CapitalMarketsScoreEngine.ts` L21, L30, L34: `aum = bandAum(get('CM-002'))` (`>20 → 90`, `10–20 → 75`, `5–10 → 60`, `<5 → 40`), weighted `0.50` of `growth` (`growth` pillar = `0.20` of composite → **10.0% composite weight**).
   - `CapitalMarketsDecision.ts`: reads `aumGrowth = CM-002`; when `aumGrowth < -5`, triggers `severe-aum-outflow` override reducing recommendation by one notch.
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts` L419–454: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical AUM-growth metric; the frozen consumption treats the field as an AUM scale' }`.
   - **Phase 1 Forensic Clarification of `mapping.ts` Note:** While `mapping.ts` inferred from the helper name `bandAum` (`>20 / >=10 / >=5`) that scoring treated `CM-002` as an AUM magnitude, direct inspection of `capital-markets-calibration-1.0.0.json` L30–40 proves `CM-002` is explicitly calibrated as **`"name": "AUM Growth", "unit": "%"`** (`Exceptional >20%`, `Strong 10–20%`, `Adequate 5–10%`, `Weak <5%`), which is **100% consistent** with `CapitalMarketsDecision.ts` (`aumGrowth < -5%`)! Nevertheless, `CM-002` remains genuinely blocked because: (a) no `CM_AUM_GROWTH` metric or multi-period `OPERATING_METRICS` derivation exists in `operatingMetrics.ts` / `DERIVATIONS`, and (b) non-AMC sub-sectors have no AUM.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR` (underlying INR AUM YoY growth `(AUM_t - AUM_{t-1}) / AUM_{t-1} × 100`), `scale = 1 = 1 percentage point`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (YoY Q4 `QAAuM` growth or YoY 31-March closing AUM growth across two consecutive `ANNUAL` periods `t` and `t-1`), `freshnessKind = PNL` (200 days; both `t` and `t-1` must have `filedAt ≤ asOf`).
6. **Observability Classification:** Derivable from two consecutive annual `CM_AUM` observations (or directly observable in AMC Annual Report MDA) for **AMCs / Wealth Managers**; **structurally inapplicable (`NOT_APPLICABLE`)** for Exchanges, Depositories, Brokers, and pure IBs.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Two-period derivation over issuer-filed `CM_AUM` (`t`, `t-1`)** from SEBI `CIR/IMD/DF/05/2014` / LODR Reg 33 AMC disclosures (preferred once `CM_AUM` basis is fixed).
   2. **AMFI (`amfiindia.com`) — BARRED** for electronic dataset storage/derivative computation under AMFI Terms of Use without written approval.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `capital-markets-calibration-1.0.0.json` L30–40 (`CM-002: AUM Growth, unit: %`); SEBI Circular `CIR/IMD/DF/05/2014`; `https://www.amfiindia.com/terms-of-use`.
9. **Provenance & Reproducibility Characteristics:** Deterministic if computed from two governed annual `CM_AUM` observations (`AUM_{t-1} > 0`) on identical `QAAuM` basis; requires corporate-action/scheme-merger disclosure check so inorganic AMC acquisitions are flagged.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`amfiindia.com` ToU blocks storage/derivatives; AMC issuer filings governed by `W05` local-only operator-asserted rights).
11. **Methodology Conflicts & Competing Definitions:**
    - Resolved internal false-alarm: `bandAum` in `CapitalMarketsScoreEngine.ts` **is** `%` AUM growth per `capital-markets-calibration-1.0.0.json` L30–40, matching `CapitalMarketsDecision.ts`.
    - Remaining true methodology issues: (1) `QAAuM` YoY vs Closing AUM YoY; (2) `NIL_NOT_ZERO` structural inapplicability for non-AMC Capital Markets issuers (feeding `0%` awards `40` Weak).
12. **Missing Evidence or Unresolved Questions:** Principal authorization of multi-period `OPERATING_METRICS` YoY derivation (`CM_AUM_YOY_PCT`), confirmation of `QAAuM` basis, and non-AMC sub-sector rule.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `RIGHTS_UNVERIFIED` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation`; Rights: `RIGHTS_UNVERIFIED`; Methodology: `METHODOLOGY_UNRESOLVED` on QAAuM vs Closing & non-AMC split).
    - **Principal Decision Required (`PA-D06` / `DG-04`, `DG-05`):** Confirm issuer SEBI filings (not `amfiindia.com`) as sole source for `CM_AUM`, authorize two-period `CM_AUM` YoY `%` derivation (`Q4 QAAuM` basis), and enforce `NOT_APPLICABLE` refusal for non-AMC sub-sectors until `sector.capital-markets` v2.0.0 adds sub-sector pillars.

---

### `W11-P1-006` — `sector.capital-markets::CM-005` (`Recurring revenue share`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-006` · `sector.capital-markets::CM-005` — Recurring revenue share; W10 matrix line `L281`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.capital-markets` (`CapitalMarketsScoreEngine.ts` L20, L29, L33):
   - `bandRecur(get('CM-005'))` (`>70 → 90`, `50–70 → 70`, `<50 → 40`) constitutes `100%` of the `earnings-quality` pillar (`0.25` of composite → **25.0% total composite weight**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical Capital Markets recurring-revenue metric' }`. `TM_RECURRING_REVENUE_PCT` in `operatingMetrics.ts` is strictly Technology-scoped and cannot be silently reused.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null` (INR/INR ratio × 100), `scale = 1 = 1 percentage point` (`0–100`), `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Sector-specific derived proxy from **Ind AS 115 disaggregated revenue footnotes** (not a standard NSE/BSE XBRL face line item).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (Audited Consolidated Financial Statement Footnotes — Ind AS 115 para 114):** Disaggregation of `Revenue from Operations` note in Annual Report PDFs across Indian Capital Markets issuers.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:**
   - **Ind AS 115 paragraph 114** requires entities to disaggregate revenue recognized from contracts with customers into categories depicting how nature, amount, timing, and uncertainty of revenue/cash flows are affected by economic factors.
   - Across Indian listed Capital Markets issuers, however, revenue streams vary fundamentally by sub-sector: AMCs earn `Investment Management Fees` (~95%+ of operating revenue, Asset-based trail/management — treated as recurring in AMC analyst practice even though NAV-linked); RTAs (`CAMS`, `KFintech`) earn asset-based MF fee vs non-asset transaction fees; Depositories (`CDSL`) earn `Annual Issuer Charges` (truly recurring) vs `Transaction/IPO/KYC charges` (cyclical); Brokers (`Angel One`, `ICICI Sec`) earn broking commissions (transactional), MTF interest, and trail distribution fees; Exchanges (`BSE`, `MCX`) earn listing/annual charges vs transaction/clearing charges.
9. **Provenance & Reproducibility Characteristics:** Low-to-medium without an explicit line-item rubric: two analysts reading CDSL's or HDFC AMC's Ind AS 115 footnote can classify NAV-linked management fees or MTF interest differently by `40–80` percentage points!
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** Audited Annual Report PDFs fall under `W05` local-only operator-asserted rights (`REDISTRIBUTION = NOT_AUTHORISED`); not available in NSE/BSE structured XBRL face tags.
11. **Methodology Conflicts & Competing Definitions:** Contractual fixed-fee recurring revenue (annual issuer/listing/AMC subscription fees) vs AUM/AUC-linked trail/management fees (recurring relationship, market-sensitive magnitude) vs interest/float income.
12. **Missing Evidence or Unresolved Questions:** Sub-sector-specific recurring-revenue classification rubric across AMC, RTA, Depository, Exchange, Wealth, and Broking business models.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `RIGHTS_UNVERIFIED` [W05 local PDF extraction]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D07` / `DG-07`):** Define an explicit, closed Ind AS 115 revenue-category inclusion rubric per Capital Markets sub-sector before adding `CM_RECURRING_REVENUE_PCT` (`0–100%`) to `OPERATING_METRICS`; retain fail-closed `UNMAPPED` until codified.

---

### `W11-P1-007` — `sector.capital-markets::CM-006` (`Market share`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-007` · `sector.capital-markets::CM-006` — Market share; W10 matrix line `L282`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.capital-markets` (`CapitalMarketsScoreEngine.ts` L22, L31, L34, L38):
   - `ms = bandShare(get('CM-006'))` (`>=15 → 90`, `10–15 → 75`, `5–10 → 60`, `<5 → 40`), weighted `0.50` of `growth` (`10.0%` of composite) and `0.50` of `franchise` (`10.0%` of composite) = **20.0% total composite weight**.
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no sector-bound Capital Markets market-share metric' }`. `AU_MARKET_SHARE` is strictly Auto-bound.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null`, `scale = 1 = 1 percentage point` (`0–100`), `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (FY average or 31-March share), `freshnessKind = PNL` (200 days; industry denominator and issuer numerator must both have `publishedAt ≤ asOf`).
6. **Observability Classification:** External industry-denominator ratio (`Issuer Volume/AUM/Active Clients ÷ Industry Total × 100`).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **SEBI Monthly Bulletin / SEBI Annual Report** (`sebi.gov.in` — publishes aggregate Mutual Fund AUM, exchange turnover, demat account totals across NSDL + CDSL).
   2. **NSE / BSE / AMFI segment tables** — **RESTRICTED** by portal Terms of Use (`amfiindia.com` prohibits electronic storage/derivative works; NSE/BSE website ToU restrict automated scraping/commercial redistribution).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:**
   - SEBI *Handbook of Statistics on Indian Securities Market* and *SEBI Monthly Bulletin* publish industry totals for MF AUM, cash/derivatives exchange turnover, and NSDL/CDSL demat accounts; `sebi.gov.in` allows informational reference, though sub-sector denominators are completely incommensurable:
     - AMCs: QAAuM market share (`~1–13%` for top players);
     - Exchanges (`MCX` commodity futures `~95%+`, `BSE` equity cash `~7–15%`);
     - Depositories (`CDSL` demat accounts `~75%+` vs AUC share `~15–20%`);
     - RTAs (`CAMS` MF AAUM serviced `~68%`);
     - Brokers (`Angel One` NSE active client share `~15%` vs retail ADTO share).
9. **Provenance & Reproducibility Characteristics:** Non-reproducible without fixing a single sub-sector denominator per business model: for `CDSL`, demat-account market share (`~78% → 90`) vs custody-value share (`~17% → 90` or `<15% → 75`) yields totally different numbers; for an IB (`JM Financial`, `IIFL Capital`), ECM league-table share comes from proprietary Dealogic/Bloomberg/Prime Database subscriptions!
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`amfiindia.com`, NSE active-client tables, and Prime Database / Bloomberg league tables have explicit storage/licensing restrictions).
11. **Methodology Conflicts & Competing Definitions:** Single `5 / 10 / 15%` band set applied uniformly across fragmented industries (broking/AMC where `12%` is a top-3 leader) and natural duopolies/monopolies (depositories/RTAs/commodity exchanges where every player has `30–98%`!).
12. **Missing Evidence or Unresolved Questions:** Sub-sector denominator specification, SEBI open-data rights confirmation vs prohibited AMFI/Prime Database sources, and calibration suitability for duopoly market-infrastructure issuers.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `RIGHTS_UNVERIFIED` (Source Authority Class: `Tier 4 — Unverified/uncertain source` across non-AMC sub-sectors / `Tier 2` via SEBI Bulletin for AMC/Depository totals; Rights: `RIGHTS_UNVERIFIED`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D07` / `DG-07`):** Retain `UNMAPPED` fail-closed refusal until Principal both (a) fixes sub-sector-specific market-share denominators using only SEBI public statistical series (excluding `amfiindia.com` and paid league tables) and (b) addresses duopoly band distortion in `sector.capital-markets` v2.0.0.

---

## 3. `sector.healthcare` (`IES-009` · `healthcare-pharma-calibration-1.0.0`)

### `W11-P1-008` — `sector.healthcare::HC-007` (`Working capital / receivables (payer-mix proxy)`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-008` · `sector.healthcare::HC-007` — Working capital / receivables (payer-mix proxy); W10 matrix line `L317`; current W10 status: `CONFLICT` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed twice in **opposite directions** inside `sector.healthcare` (`HealthcareScoreEngine.ts` L21–22, L31–33):
   - **Consumption 1 (`revenue-quality` fallback when `HC-012` is absent):** `revQ = get('HC-012') !== undefined ? bandRevenueQuality(get('HC-012')!) : (get('HC-007') !== undefined ? bandRevenueQuality(get('HC-007')!) : 70)`, where `bandRevenueQuality(v)` rewards **higher** values (`>=70 → 90`, `50–70 → 70`, `<50 → 40`; `20.0%` of composite).
   - **Consumption 2 (`capital-efficiency` always):** `eff = get('HC-007') !== undefined ? bandEff(get('HC-007')!) : 75`, where `bandEff(v)` rewards **lower** values (`<30 → 90`, `30–40 → 75`, `40–50 → 60`, `>=50 → 35`; `15.0%` of composite).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'NONE', reason: 'no canonical receivables proxy; the frozen scoring reads the field in two opposing directions' }`.
   - `IMPLEMENTATION_TRACEABILITY_MATRIX_IES009.md` & `healthcare-pharma-golden-reference-1.0.0.json`: `HC-007` represents Receivable / Working-Capital Days (`<30 / 30–40 / 40–50 / >=50` days in `bandEff`), while `HealthcareScoreEngine.ts` erroneously passed raw `HC-007` into `bandRevenueQuality` (intended for `%` cash/private payer or recurring share) whenever `HC-012` was omitted. Note: when `HC-012` **is** supplied (which W10 independently marks `REQUIRED`!), the `HC-012 !== undefined` branch short-circuits Consumption 1, leaving only `bandEff(HC-007)` active — **however**, `qualify.ts` evaluates each `FieldMapping` contract independently, and `mapping.ts` rightly refuses to map a field whose frozen code declares contradictory dual-direction semantics and whose unit (`DAYS` vs `%` NWC/Revenue) is undeclared in `healthcare-pharma-calibration-1.0.0.json`!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** Ambiguous in frozen code (`DAYS` of receivables `<30 / 30–40 / 40–50 / >=50` in `bandEff` vs `PERCENT` `50 / 70` in `bandRevenueQuality`), `currency = INR`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (year-end `TRADE_RECEIVABLES` or `NWC` vs annual `REVENUE_FROM_OPERATIONS`), `freshnessKind = PNL` (note: if derived using balance-sheet `TRADE_RECEIVABLES`, `BALANCE_SHEET` 120-day freshness also applies!).
6. **Observability Classification:** Receivable days (`TRADE_RECEIVABLES / REVENUE_FROM_OPERATIONS × 365`) would be derivable from existing `LINE_ITEMS` (`TRADE_RECEIVABLES` is in `lineItems.ts` `V1`) **only after** fixing the opposing-direction defect and unit definition.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` — once engine conflict is resolved):** `TRADE_RECEIVABLES` and `REVENUE_FROM_OPERATIONS` in `lineItems.ts` (`DSO = TRADE_RECEIVABLES ÷ REVENUE_FROM_OPERATIONS × 365`).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Ind AS Schedule III Balance Sheet (`Trade receivables`) & Statement of Profit and Loss (`Revenue from operations`) in NSE/BSE XBRL (`V1` canonical line items); `HealthcareScoreEngine.ts` L21–33.
9. **Provenance & Reproducibility Characteristics:** `TRADE_RECEIVABLES` and `REVENUE_FROM_OPERATIONS` are 100% deterministic in governed XBRL datasets; however, for Indian **Pharma exporters** (`Sun Pharma`, `Dr. Reddy's`, `Cipla`, `Lupin`), normal US-generics DSO is `75–110 days` (which scores `35` Weak on `<30/40/50` hospital-cash bands!), whereas cash-pay **Diagnostics/Hospitals** (`Dr. Lal PathLabs`, `Apollo Hospitals`) have `15–45 days`!
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** Already governed under IID `LINE_ITEMS` (`AUTHORIZED_INTERNAL_DERIVATION` once dataset is admitted under `W05`).
11. **Methodology Conflicts & Competing Definitions:**
    - **Core W10 `CONFLICT` (`Class C3` — Opposing Monotonicity & Undeclared Unit):** `bandRevenueQuality` (`>=70` best) vs `bandEff` (`<30` best) on the same `HC-007` field, plus hospital-centric `<30 / 30–40 / 40–50` thresholds applied to `healthcare-pharma-calibration-1.0.0`.
12. **Missing Evidence or Unresolved Questions:** Removal of the opposing `HC-007` fallback in `HealthcareScoreEngine` (`v2.0.0`), explicit declaration of `DAYS` (`DSO`) vs `NWC % of Revenue`, and Pharma-vs-Hospital DSO band calibration.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [for raw `TRADE_RECEIVABLES`/`REVENUE`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D04` / `DG-03`):** Keep `HC-007` fail-closed `CONFLICT` under `1.0.0`; resolve in `sector.healthcare` `v2.0.0` by removing the inverted `bandRevenueQuality(HC-007)` fallback, declaring `HC-007` explicitly as Consolidated `DSO` (`DAYS`), and calibrating separate Pharma vs Hospital/Diagnostics DSO bands.

---

### `W11-P1-009` — `sector.healthcare::HC-012` (`Recurring revenue share`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-009` · `sector.healthcare::HC-012` — Recurring revenue share; W10 matrix line `L322`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.healthcare` (`HealthcareScoreEngine.ts` L21, L31):
   - `bandRevenueQuality(get('HC-012'))` (`>=70 → 90`, `50–70 → 70`, `<50 → 40`), driving `100%` of `revenue-quality` (**20.0% total composite weight**) and displacing the broken `HC-007` proxy branch.
3. **Current Repository Definition & Methodology Contract:** `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical Healthcare recurring-revenue metric' }`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null`, `scale = 1 = 1 percentage point` (`0–100`), `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Unstandardized external/investor-presentation proxy across three incompatible Healthcare business models (Formulations Pharma, CDMO/API, Hospitals/Diagnostics).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 4 (Voluntary Investor Presentations / IQVIA Chronic Therapy Share):** Indian domestic pharma companies frequently cite "Chronic + Sub-chronic % of India branded formulations" in investor presentations, **sourced from proprietary IQVIA TSA audits**; Hospitals report "Repeat/Institutional vs Walk-in" inconsistently; US generic pharma has zero recurring contract guarantee due to distributor chargebacks/re-bidding.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Ind AS 108 / Ind AS 115 notes in Indian Pharma/Hospital Annual Reports disaggregate revenue by **geography** (India, North America, Europe, RoW) or **business segment** (APIs, Formulations, Hospital services, Pharmacy), **not** "recurring vs non-recurring". IQVIA chronic-share figures cited in pharma decks carry explicit third-party IQVIA copyright disclaimers.
9. **Provenance & Reproducibility Characteristics:** Poor across sub-sectors: no audited accounting standard defines "Healthcare recurring revenue", and IQVIA figures cover only domestic branded formulations (often `25–35%` of total consolidated revenue for exporters like Sun Pharma / Dr. Reddy's).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` / **PROPRIETARY VENDOR RISK** where investor-deck chronic shares reproduce proprietary IQVIA market-audit data; `W05` local-only for issuer-originated revenue splits.
11. **Methodology Conflicts & Competing Definitions:** Chronic therapy share (domestic pharma) vs multi-year commercial supply agreements (CDMO) vs B2C/wellness subscription share (diagnostics) vs private/insurance payer mix (hospitals).
12. **Missing Evidence or Unresolved Questions:** Both a non-IQVIA auditable accounting definition and sub-sector comparability across Pharma, CDMO, Hospitals, and Diagnostics are absent.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 4 — Unverified/uncertain source`; Rights: `RIGHTS_UNVERIFIED`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D07` / `DG-07`):** Retain `UNMAPPED` fail-closed refusal; either define an audited Ind AS geographic/segment revenue-stability rubric in `sector.healthcare` v2.0.0 or replace `HC-012` with an observable filing metric.

---

### `W11-P1-010` — `sector.healthcare::qualityFlag` (`Clinical quality flag`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-010` · `sector.healthcare::qualityFlag` — Clinical quality flag; W10 matrix line `L323`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.healthcare` (`HealthcareScoreEngine.ts` L34, `HealthcareDecision.ts`):
   - **Load-bearing scoring input (NOT merely advisory):** `clinicalQuality = metrics.qualityFlag === 'FAIL' ? 0 : 90`, weighted `0.20` of composite (**20.0% total composite weight**, an `18.0`-point composite swing between `'FAIL'` and any non-`'FAIL'` value!), plus triggers `clinical-safety-issue` / `Avoid` cap in `HealthcareDecision.ts`.
3. **Current Repository Definition & Methodology Contract:** `mapping.ts`: `declaredType = 'string'`, `requirement = 'REQUIRED'`, `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'the dataset contract has no clinical-quality declaration field' }`. Because omitting `qualityFlag` silently awards `90` across `20%` of the composite, W10 rightly classifies it `REQUIRED` (unlike boolean override flags that only penalise when true).
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = ENUM` (`'PASS' | 'FAIL'` string literal, where literal `'FAIL'` zeroes the pillar), `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** Event-driven / point-in-time status as of `asOf` (`filedAt ≤ asOf` for any unresolved regulatory action active at `asOf`).
6. **Observability Classification:** External regulatory-compliance / statutory Reg 30 material-event composite flag.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 / Tier 3 (Public Regulator Enforcement Databases + SEBI LODR Reg 30):**
      - **USFDA Inspection Classification & Warning Letters / Import Alerts** (`fda.gov` Data Dashboard — US federal government public domain, `17 U.S.C. § 105`!) for Indian pharma plants exporting to the US;
      - **SEBI LODR Regulation 30 Schedule III Para A/B** mandatory material-event disclosures on NSE/BSE (mandatory immediate disclosure of regulatory inspections, Form 483 observations, OAI classifications, Warning Letters, Import Alerts, CDSCO license suspensions, or hospital NABH/clinical-establishment suspensions).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:**
   - USFDA Inspection Classification Database (`datadashboard.fda.gov`) publishes facility-level `NAI` (No Action Indicated), `VAI` (Voluntary Action Indicated), `OAI` (Official Action Indicated), Warning Letters, and Import Alerts in the US public domain.
   - SEBI Circular `SEBI/HO/CFD/CFD-PoD-1/P/CIR/2023/123` (13 Jul 2023) under LODR Reg 30 mandates listed Indian entities to disclose regulatory/statutory orders, warnings, and actions within 24 hours.
9. **Provenance & Reproducibility Characteristics:** Raw events (`USFDA Import Alert`, `Warning Letter`, `OAI`) are verifiable with exact dates, **but** mapping multi-plant pharma groups to a single binary `'PASS' | 'FAIL'` is completely unspecified: almost every large Indian pharma exporter (`Sun Pharma` Halol, `Cipla` Goa/Pithampur, `Dr. Reddy's`, `Aurobindo`) has had at least one plant under `OAI` or `Form 483` at various points while 15 other plants remain `VAI`/`NAI`!
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** USFDA enforcement records are **US Federal Public Domain** (`SOURCE_VERIFIED` rights); SEBI LODR Reg 30 corporate announcements are covered under the prospective `D06-M1` NSE announcement governance track (`W05` local-only, `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** Does `'FAIL'` trigger on: (a) any single Form 483 observation (nearly 100% of pharma exporters would `'FAIL'`), (b) unresolved `OAI` / `Warning Letter` on any facility, (c) `Import Alert` / license suspension affecting `≥X%` of consolidated revenue, or (d) Phase-3 clinical trial safety halt / hospital license revocation?
12. **Missing Evidence or Unresolved Questions:** Explicit severity threshold rubric mapping facility/product regulatory statuses to `'PASS'` vs `'FAIL'`, plus schema support for enum/string operating indicators (`OPERATING_METRICS` currently permits numeric or closed sub-sector enum values).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `PUBLIC_REGULATORY_REPRODUCIBLE` for USFDA / `W05` local-only for Reg 30; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D05` / `DG-06`):** Define the exact objective trigger rubric for `qualityFlag = 'FAIL'` (e.g., active facility Import Alert / license suspension affecting `≥10%` of consolidated revenue, or criminal/fraudulent data-integrity consent decree) vs `'PASS'`, and add a closed enum `HC_QUALITY_STATUS` (`PASS | FAIL`) to `OPERATING_METRICS`.

---

## 4. `sector.hospitality` (`IES-010` · `hospitality-calibration-1.0.0`)

### `W11-P1-011` — `sector.hospitality::businessModel` (`Hospitality business model`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-011` · `sector.hospitality::businessModel` — Hospitality business model; W10 matrix line `L353`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.hospitality` (`HospitalityScoreEngine.ts` L44–55, `hospitality-calibration-1.0.0.json`):
   - Required enum `'assetLight' | 'assetHeavy' | 'hybrid'` selecting the composite pillar-weight vector across all 6 pillars (**100% of composite weighting**; throws runtime error on an unrecognized string).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `declaredType = "'assetLight' | 'assetHeavy' | 'hybrid'"`, `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'the dataset contract has no ownership-model field' }`. Note: `HM_SUBSEGMENT` in `operatingMetrics.ts` classifies property tier (`luxury`, `upscale`, `midscale`, etc.), **not** ownership model (`assetLight` / `assetHeavy` / `hybrid`).
   - `ies-010-hospitality/docs/IES-010_06_METRIC_LIBRARY.md`: distinguishes managed/franchised (`assetLight`), owned/leased (`assetHeavy`), and mixed (`hybrid`) hotel operators, but sets no exact room-count or revenue-% cutoffs.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = ENUM` (`'assetLight' | 'assetHeavy' | 'hybrid'`), `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (portfolio room-inventory split as of period-end), `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Issuer classification derived from operational portfolio room-mix disclosure (owned/leased keys vs managed/franchised keys).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (Audited Annual Report / MDA / Investor Presentation Portfolio Table):** Indian listed hotel groups (`Indian Hotels Co. Ltd [IHCL]`, `EIH`, `Chalet Hotels`, `Lemon Tree Hotels`, `Juniper Hotels`, `SAMHI Hotels`, `APEJAY Surrendra Park`) publish exact operational room counts split into Owned, Leased/Revenue-Share, and Managed/Franchised keys in Annual Reports.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** IHCL, Lemon Tree, Chalet, and SAMHI Annual Reports publish portfolio room tables; e.g., Chalet and SAMHI are `>95%` owned/leased (`assetHeavy`), whereas IHCL and Lemon Tree operate ~45–55% managed keys alongside ~45–55% owned/leased keys (`hybrid`).
9. **Provenance & Reproducibility Characteristics:** High **once** quantitative room-share cutoffs are fixed (without cutoffs, an operator with 25% managed keys could be labelled either `assetHeavy` or `hybrid`).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `W05` local-only operator-asserted rights on Annual Reports (`REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** Room-count share vs revenue share cutoffs (e.g., `≥70%` managed/franchised keys = `assetLight`; `≥70%` owned/leased keys = `assetHeavy`; `30–70%` = `hybrid`).
12. **Missing Evidence or Unresolved Questions:** Quantitative threshold rubric for `'assetLight' | 'assetHeavy' | 'hybrid'` and addition of `HM_BUSINESS_MODEL` enum to `OPERATING_METRICS`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D05` / `DG-06`):** Fix objective key-share cutoffs (`≥70%` managed/franchised operational keys → `'assetLight'`; `≥70%` owned/leased keys → `'assetHeavy'`; else `'hybrid'`) and add `HM_BUSINESS_MODEL` enum to `OPERATING_METRICS`.

---

### `W11-P1-012` — `sector.hospitality::revparGrowth` (`RevPAR growth`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-012` · `sector.hospitality::revparGrowth` — RevPAR growth; W10 matrix line `L357`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.hospitality` (`HospitalityScoreEngine.ts` L23–36):
   - Scored against `HM-009-revpar-growth` (`<3 → 40`, `3–8 → 60`, `8–15 → 75`, `>15 → 90`), driving **100% of the `growth` pillar** (`15–20%` of composite depending on `businessModel`) and **30% of the `capital-risk` / risk-adjusted pillar** (`4.5–6.0%` of composite) = **19.5%–26.0% total composite weight**.
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical RevPAR-growth metric; revenue growth is not RevPAR growth' }`.
   - Crucially, `HM_REVPAR` (`INR`, `>= 0`) **already exists** in `operatingMetrics.ts` (and `sector.hospitality::revpar` is already `MAPPED` at matrix `L356`!). W10 refused `revparGrowth` solely because `DERIVATIONS` in `types.ts` currently defines YoY growth only over `LINE_ITEMS` (`REVENUE_GROWTH_YOY_PCT`), not over two consecutive annual `OPERATING_METRICS` observations (`HM_REVPAR_t`, `HM_REVPAR_{t-1}`).
   - `IES-010_08_FORMULA_LIBRARY.md`: defines `RevPAR Growth = (RevPAR_t − RevPAR_{t-1}) ÷ RevPAR_{t-1} × 100`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `basis = AS_FILED`, `scope = CONSOLIDATED` (owned/leased consolidated hotel portfolio or system-wide — must match `HM_REVPAR` scope across `t` and `t-1`).
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (two consecutive `ANNUAL` periods `t` and `t-1` separated by 12 months), `freshnessKind = PNL` (200 days; both `t` and `t-1` observations must have `observedAt / filedAt ≤ asOf`).
6. **Observability Classification:** **Derived from existing authorized `OPERATING_METRICS` contract (`HM_REVPAR`)** across periods `t` and `t-1` (once `HM_REVPAR` is populated for both annual periods).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Closed Multi-Period Derivation over Canonical `HM_REVPAR`):** `((HM_REVPAR_t − HM_REVPAR_{t-1}) / HM_REVPAR_{t-1}) × 100` where both `HM_REVPAR` rows are `VALID`, `ANNUAL`, `CONSOLIDATED`, and `HM_REVPAR_{t-1} > 0` (sourced from Annual Report MDA / investor presentation under `W05`).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `operatingMetrics.ts` (`HM_REVPAR`); `IES-010_08_FORMULA_LIBRARY.md`; Annual Reports of IHCL, EIH, Lemon Tree, Chalet, and SAMHI publish consolidated owned/leased portfolio `RevPAR` in ₹/room-night for `FY_t` and `FY_{t-1}`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic from two governed `HM_REVPAR` records; requires a scope-consistency check (both `t` and `t-1` must be Consolidated Owned/Leased RevPAR, not mixing Same-Store/Like-for-Like RevPAR in one year with Total Portfolio RevPAR in the other).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** Inherits `HM_REVPAR` dataset rights (`AUTHORIZED_INTERNAL_DERIVATION` over `W05`-governed `OPERATING_METRICS`).
11. **Methodology Conflicts & Competing Definitions:** Total Consolidated Owned/Leased Portfolio RevPAR YoY vs Like-for-Like (Same-Store) RevPAR YoY (when new hotels open mid-year, Total Portfolio RevPAR can dip temporarily while Same-Store RevPAR rises).
12. **Missing Evidence or Unresolved Questions:** Principal authorization to add `REVPAR_GROWTH_YOY_PCT` to closed `DERIVATIONS` (requiring two consecutive `ANNUAL` `HM_REVPAR` rows with `HM_REVPAR_{t-1} > 0` on Total Consolidated Owned/Leased basis).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `READY_FOR_PRINCIPAL_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [closed derivation over canonical `HM_REVPAR`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_RESOLVED_SPEC_MATCH` per `IES-010-D08`).
    - **Principal Decision Required (`PA-D02` / `DG-05`):** Authorize closed derivation `HM_REVPAR_YOY_PCT` in `DERIVATIONS` (`resolve.ts`) over consecutive `ANNUAL` `CONSOLIDATED` `HM_REVPAR` observations (`HM_REVPAR_{t-1} > 0`, Total Consolidated Owned/Leased portfolio basis; fail-closed if `t-1` is absent).

---

### `W11-P1-013` — `sector.hospitality::gopMargin` (`GOP margin`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-013` · `sector.hospitality::gopMargin` — Gross operating profit (`GOP`) margin; W10 matrix line `L358`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.hospitality` (`HospitalityScoreEngine.ts` L27):
   - Scored against `HM-008-gop` (`<15 → 35`, `15–25 → 55`, `25–35 → 75`, `>35 → 90` — note `mapping.ts` summarises `<35 / 35–50`), weighted **60% of the `profitability` pillar** (`profitability` = `0.20` of composite → **12.0% total composite weight**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical GOP metric' }`.
   - `IES-010_06_METRIC_LIBRARY.md` & `IES-010_08_FORMULA_LIBRARY.md`: define `GOP Margin = Gross Operating Profit ÷ Total Hotel Revenue × 100` under **USALI** (*Uniform System of Accounts for the Lodging Industry*), before management fees, property taxes, insurance, rent, and corporate overhead.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Non-GAAP / USALI hospitality operational metric (not an Ind AS Schedule III line item).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 / Tier 4 (SEBI LODR Reg 30 Quarterly/Annual Investor Presentations):** Some Indian hotel owners (`SAMHI`, `Chalet`, `Lemon Tree` hotel-level EBITDA/GOP) disclose hotel-level GOP margin, **whereas** `IHCL` and `EIH` report **Consolidated EBITDA Margin** in Ind AS financial statements and investor decks without always publishing a consolidated USALI GOP number!
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Ind AS Schedule III P&L aggregates hotel Departmental Expenses and Undistributed Operating Expenses with corporate overhead into natural expense heads (`Food and beverages consumed`, `Employee benefit expense`, `Power and fuel`, `Other expenses`), making USALI `GOP` non-derivable from audited Ind AS financial statements unless management separately reports Hotel-level Operating Margin / GOP in investor presentations.
9. **Provenance & Reproducibility Characteristics:** Low across the full Indian Hospitality peer set: mandatory Ind AS filings do not contain USALI GOP, and "Hotel-level EBITDA" in Lemon Tree / Chalet decks is not identical to USALI GOP if property taxes/insurance are already deducted.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only on issuer investor presentations; non-XBRL manual/parsed PDF source).
11. **Methodology Conflicts & Competing Definitions:** USALI GOP (before management fees, property tax, insurance, corporate G&A) vs Indian "Hotel-level EBITDA" (before corporate G&A, after property tax/insurance) vs Consolidated Ind AS EBITDA.
12. **Missing Evidence or Unresolved Questions:** Whether major Indian listed hotels (`IHCL`, `EIH`) publish auditable consolidated GOP in every annual period; if not, `sector.hospitality` cannot qualify `IHCL`/`EIH` whenever `gopMargin` remains `REQUIRED`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `RIGHTS_UNVERIFIED` (Source Authority Class: `Tier 4 — Unverified/uncertain source` across full sector / `Tier 2` for subset disclosing USALI GOP; Rights: `RIGHTS_UNVERIFIED`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D07` / `DG-07`):** Either restrict `HM_GOP_MARGIN` in `OPERATING_METRICS` strictly to issuers publishing explicit USALI GOP / Hotel-Level Operating Profit (leaving non-disclosing hotels `NOT_QUALIFIED` fail-closed) or revise `sector.hospitality` v2.0.0 to rely on audited Ind AS `EBITDA Margin` once `W11-P1-014` (`ebitdaMargin × 2` defect) is fixed.

---

### `W11-P1-014` — `sector.hospitality::ebitdaMargin` (`EBITDA margin`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-014` · `sector.hospitality::ebitdaMargin` — EBITDA margin; W10 matrix line `L359`; current W10 status: `CONFLICT` (prep classification: `M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.hospitality` (`HospitalityScoreEngine.ts` L28):
   - Frozen line: `const ebitdaScore = bandScore(input.ebitdaMargin * 2, profile.metricThresholds['HM-008-gop']);`
   - Weighted **40% of the `profitability` pillar** (`0.40 × 0.20 =` **8.0% total composite weight**), plus raw `input.ebitdaMargin` is checked in `HospitalityDecision.ts` (`ebitdaMargin < 10` distress check).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'DERIVATION', derivationId: 'EBITDA_MARGIN_PCT' }`.
   - `IES-010_08_FORMULA_LIBRARY.md`: defines standard `EBITDA Margin = EBITDA ÷ Revenue × 100` (`%`).
   - **Proven Frozen-Code Defect (`Class C1`):** `HospitalityScoreEngine.ts` L28 multiplies `input.ebitdaMargin` by **`2`** before evaluating it against `HM-008-gop` (`<35 / 35–50` or `15/25/35/50` GOP thresholds)! Thus a mediocre `18%` EBITDA margin becomes `36%` (`score 75`), and a `26%` EBITDA margin becomes `52%` (`score 90` top band)!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** Canonical `EBITDA_MARGIN_PCT` is `PERCENT` (`0–100`), `currency = INR`, `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** **Derived from existing authorized `LINE_ITEMS`** (`EBITDA_MARGIN_PCT` already authorized in `DERIVATIONS` and already `DERIVED` across 8 other sector engines!).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Existing Authorized Derivation `EBITDA_MARGIN_PCT`):** `(OPERATING_PROFIT + DEPRECIATION_AMORTIZATION) ÷ REVENUE_FROM_OPERATIONS × 100` from governed NSE/BSE consolidated XBRL (`lineItems.ts`).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `resolve.ts` (`EBITDA_MARGIN_PCT`); `HospitalityScoreEngine.ts` L28; `hospitality-calibration-1.0.0.json` (`HM-008-gop`).
9. **Provenance & Reproducibility Characteristics:** 100% deterministic in governed `LINE_ITEMS`; blocked **exclusively** by the `× 2` scaling hack in frozen `HospitalityScoreEngine.ts`.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION` (zero new external data source required).
11. **Methodology Conflicts & Competing Definitions:**
    - **Core W10 `CONFLICT` (`Class C1` — Spec-to-Code Scaling & Wrong-Table Bug):** `HospitalityScoreEngine` `1.0.0` omitted dedicated `EBITDA Margin` thresholds from `hospitality-calibration-1.0.0.json` and hacked `input.ebitdaMargin * 2` into `HM-008-gop`. Pre-halving the input (`0.5 × EBITDA_MARGIN_PCT`) is **impossible** because `HospitalityDecision.ts` reads raw `input.ebitdaMargin` (`< 10` penalty check) — halving a healthy `18%` margin to `9%` to fix scoring would falsely trigger the `< 10%` distress override in `HospitalityDecision.ts`!
12. **Missing Evidence or Unresolved Questions:** None — the defect is 100% reproduced from repository code.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `EBITDA_MARGIN_PCT`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D01` / `DG-01`):** Retain `CONFLICT` refusal on `sector.hospitality` `1.0.0`; authorize `sector.hospitality` **`v2.0.0`** (per `VERSIONING_POLICY.md` & `FROZEN_CALIBRATION_CHANGE_POLICY.md`, preserving `1.0.0` replay baseline or updating under explicit SemVer governance) with dedicated `EBITDA Margin` calibration bands (`<15 / 15–25 / 25–35 / ≥35%`) and `input.ebitdaMargin` unscaled (`× 1`), then bind `EBITDA_MARGIN_PCT`.

---

### `W11-P1-015` — `sector.hospitality::feeMix` (`Fee-income mix`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-015` · `sector.hospitality::feeMix` — Fee-income mix; W10 matrix line `L360`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.hospitality` (`HospitalityScoreEngine.ts` L29):
   - Scored against `HM-010-fee-mix` (`<15 → 40`, `15–30 → 60`, `30–50 → 75`, `>50 → 90`), driving **100% of the `earnings-quality` pillar** (`15–25%` of composite depending on `businessModel`).
3. **Current Repository Definition & Methodology Contract:** `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical fee-mix metric' }`. `IES-010_08_FORMULA_LIBRARY.md`: `Fee Mix = Management & Franchise Fee Revenue ÷ Total Revenue from Operations × 100`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null` (INR/INR × 100), `scale = 1 = 1 percentage point` (`0–100`), `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Directly observable in **Ind AS 115 Revenue from Operations footnote** (`Management and operating fees` line item; legitimately `0%` [`NIL_BY_DISCLOSURE`] when an asset-heavy hotel owner discloses zero management-fee revenue in its audited revenue schedule!).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (Audited Consolidated Financial Statements — Note on Revenue from Operations / Ind AS 115):** IHCL, EIH, Lemon Tree, Chalet, and SAMHI explicitly break down `Revenue from operations` in audited Schedule III Notes into `Room income`, `Food, beverage & banqueting`, `Management and operating fees`, and `Membership / other operating income`.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Ind AS Schedule III Division II Note on `Revenue from operations` + Ind AS 115 para 114 disaggregation in audited Annual Reports (e.g., IHCL separately states `Management and operating fees` in ₹ crore; pure hotel owners like SAMHI/Chalet report Room + F&B + Lease/Other with zero third-party management fees).
9. **Provenance & Reproducibility Characteristics:** High from audited Annual Report `Revenue from operations` schedule (exact audited numerator ÷ `REVENUE_FROM_OPERATIONS`). Note: requires audited PDF note extraction (not in standard XBRL face tags).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only operator-asserted rights on Annual Report PDFs; `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** Distinguish true `NIL_BY_DISCLOSURE` (`0%` fee mix for pure asset-heavy owners like SAMHI/Chalet whose audited revenue note itemises 100% of `Revenue from operations` with zero management fees) from `UNREPORTED`. Also confirm exclusion of loyalty/membership fees (`Chambers` / `Taj InnerCircle`) unless contractually management/franchise fees.
12. **Missing Evidence or Unresolved Questions:** Principal confirmation of `Management, franchise & brand license fees ÷ Consolidated Revenue from Operations × 100` and `NIL_BY_DISCLOSURE = 0%` rule when audited revenue disaggregation sums to 100% with no fee line.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `RIGHTS_UNVERIFIED` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation`; Rights: `RIGHTS_UNVERIFIED` [W05 PDF extraction]; Methodology: `METHODOLOGY_RESOLVED_SPEC_MATCH` subject to fee-line scope confirmation).
    - **Principal Decision Required (`PA-D06` / `DG-04`):** Add `HM_FEE_MIX_PCT` (`0–100%`) to `OPERATING_METRICS` sourced from the audited `Revenue from Operations` footnote under `W05` local-retention provenance, permitting `0%` only on verified `NIL_BY_DISCLOSURE` where itemized revenue components sum to 100% of `REVENUE_FROM_OPERATIONS`.

---

### `W11-P1-016` — `sector.hospitality::demandQualityMix` (`Demand-quality mix`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-016` · `sector.hospitality::demandQualityMix` — Demand-quality mix; W10 matrix line `L361`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.hospitality` (`HospitalityScoreEngine.ts` L25):
   - Scored against `HM-011-demand-quality` (`<40 → 40`, `40–60 → 60`, `60–80 → 75`, `≥80 → 90`), weighted **30% of the `demand / revpar` quality pillar** (`4.5%–6.0%` of composite).
3. **Current Repository Definition & Methodology Contract:** `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical demand-quality metric' }`. `IES-010_06_METRIC_LIBRARY.md`: conceptualises direct/loyalty/contracted corporate + MICE demand vs high-commission OTA/wholesale transient mix.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null`, `scale = 1 = 1 percentage point` (`0–100`), `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL`.
6. **Observability Classification:** Internal commercial channel-mix KPI — **not** a statutory, accounting, or standard industry disclosure.
7. **Candidate Canonical Source(s) (Ordered by Authority):** **None (`Tier 5 — No viable source identified`)** across the Indian listed Hospitality universe.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Neither Ind AS 115, SEBI LODR, Ministry of Tourism, nor FHRAI mandates channel-mix (`Direct + Corporate + Loyalty %` vs `OTA %`) disclosure; across IHCL, EIH, Chalet, Lemon Tree, Juniper, and SAMHI Annual Reports, channel/segment mix is either omitted altogether or mentioned only sporadically in non-comparable qualitative anecdotes.
9. **Provenance & Reproducibility Characteristics:** Non-reproducible across peers.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `NOT_APPLICABLE_NO_SOURCE`.
11. **Methodology Conflicts & Competing Definitions:** Even where an issuer mentions "Corporate vs Leisure" or "Direct bookings", definitions vary incompatibly (room-nights vs room revenue vs total revenue; corporate negotiated vs MICE vs brand.com loyalty).
12. **Missing Evidence or Unresolved Questions:** No standardized public source exists for Indian listed hotels.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `NO_VIABLE_SOURCE_IDENTIFIED` (Source Authority Class: `Tier 5 — No viable source identified`; Rights: `NOT_APPLICABLE_NO_SOURCE`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D08` / `DG-10`):** Retain fail-closed `UNMAPPED` refusal under `1.0.0`; in `sector.hospitality` `v2.0.0`, either demote `demandQualityMix` to optional contextual metadata or reallocate its `0.30` demand-pillar weight to observable `occupancy` and `revpar`.

---

### `W11-P1-017` — `sector.hospitality::roic` (`Return on invested capital`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-017` · `sector.hospitality::roic` — Return on invested capital (`ROIC`); W10 matrix line `L363`; current W10 status: `CONFLICT` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.hospitality` (`HospitalityScoreEngine.ts` L32):
   - Frozen line: `const roicScore = bandScore(input.roic * 2, profile.metricThresholds['HM-009-revpar-growth']);`
   - Drives **100% of the `capital-efficiency` pillar** (`10–15%` of composite depending on `businessModel`).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'NONE', reason: 'no canonical ROIC metric; frozen consumption doubles the value and applies RevPAR-growth bands' }`.
   - `IES-010_08_FORMULA_LIBRARY.md`: defines standard `ROIC = NOPAT ÷ Invested Capital × 100` (`%`).
   - **Proven Frozen-Code Defect (`Class C1`):** `HospitalityScoreEngine.ts` L32 **doubles** `input.roic` (`roic * 2`) AND evaluates it against **`HM-009-revpar-growth`** (`<3 → 40`, `3–8 → 60`, `8–15 → 75`, `>15 → 90`)! Thus a weak `8%` ROIC (below cost of capital!) becomes `16%` and scores **`90` (Exceptional)**!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (and `BALANCE_SHEET` 120-day alignment on Invested Capital).
6. **Observability Classification:** Derivable from existing governed `LINE_ITEMS` (`OPERATING_PROFIT`, `TAX_EXPENSE`, `PROFIT_BEFORE_TAX`, `TOTAL_EQUITY`, `grossDebt`, `CASH_AND_EQUIVALENTS`) **only after** fixing the frozen `roic * 2` + `HM-009-revpar-growth` bug and fixing the canonical `NOPAT / Invested Capital` formula.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` Derivation — post engine fix):** `NOPAT = EBIT × (1 − EffectiveTaxRate)` (clamped `[0%, 35%]` or statutory `25.17%` when `PBT ≤ 0`), `Invested Capital = TOTAL_EQUITY + grossDebt − CASH_AND_EQUIVALENTS` (subject to `W07` debt/cash completeness guards).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `lineItems.ts`; `HospitalityScoreEngine.ts` L32; `IES-010_08_FORMULA_LIBRARY.md`.
9. **Provenance & Reproducibility Characteristics:** Deterministic once `NOPAT / Invested Capital` formula and `HospitalityScoreEngine` `v2.0.0` calibration bands are fixed.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION` (over governed `LINE_ITEMS`).
11. **Methodology Conflicts & Competing Definitions:**
    - **Core W10 `CONFLICT` (`Class C1`):** `roic * 2` evaluated against `HM-009-revpar-growth` (`3 / 8 / 15`).
    - **Canonical ROIC definition:** Effective tax rate handling when `PBT ≤ 0`, average vs closing invested capital, and Ind AS 116 `LEASE_LIABILITIES` inclusion in `grossDebt` (critical for hotels with long-term land/building leases like Lemon Tree / IHCL!).
12. **Missing Evidence or Unresolved Questions:** Engine `v2.0.0` dedicated ROIC calibration bands (e.g., `<6 / 6–10 / 10–15 / ≥15%`) and canonical `ROIC_PCT` derivation specification.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `LINE_ITEMS`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D01` & `PA-D02` / `DG-01`, `DG-05`):** Retain `CONFLICT` refusal on `1.0.0`; fix `HospitalityScoreEngine` in `v2.0.0` (remove `× 2` and add dedicated `HM-ROIC` bands) and authorize a single cross-sector `ROIC_PCT` derivation in `DERIVATIONS`.

---

## 5. `sector.energy` (`IES-011` · `energy-oil-gas-calibration-1.0.0`)

### `W11-P1-018` — `sector.energy::productionGrowth` (`Production growth`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-018` · `sector.energy::productionGrowth` — Production growth; W10 matrix line `L397`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.energy` (`EnergyScoreEngine.ts` L24):
   - Scored against `EM-006-production-growth` (`<0 → 40`, `0–5 → 60`, `5–10 → 75`, `>10 → 90`), driving **70% of the `growth` pillar** (`10.5%–14.0%` of composite depending on `segment`: `upstream`, `integrated`, `midstream`, `downstream`).
3. **Current Repository Definition & Methodology Contract:** `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical production-volume metric or series' }`. `IES-011_08_FORMULA_LIBRARY.md`: `Production Growth = (Production_t − Production_{t-1}) ÷ Production_{t-1} × 100` (`MMboe` hydrocarbon output).
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null`, `scale = 1 = 1 percentage point`, `scope = CONSOLIDATED` (working-interest consolidated oil + natural gas equivalent `MMboe`, `1 BCM gas ≈ 6.29 MMboe` or issuer-stated `MMtoe`/`MMboe`).
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (YoY volume change across `FY_t` and `FY_{t-1}`), `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Sector-specific physical volume growth: observable for **Upstream / Integrated E&P** (`ONGC`, `Oil India`, `Reliance` O&G), **structurally mismatched** for pure **Downstream OMC / Refining** (`IOCL`, `BPCL`, `HPCL`, `Chennai Petroleum`, `MRPL` — which report **refining throughput in MMT**, not upstream hydrocarbon extraction `MMboe`) and **Midstream Gas Transmission / CGD** (`GAIL`, `Petronet LNG`, `IGL`, `MGL`, `Gujarat Gas` — which report **gas transmission/sales volume in MMSCMD**)!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (Audited Annual Report / MDA / Form 20-F / Reg 30 Operational Updates):** ONGC and Oil India publish exact annual crude oil (`MMT`) and natural gas (`BCM`) consolidated + JV working-interest production in Annual Reports.
   2. **MoPNG Petroleum Planning & Analysis Cell (`ppac.gov.in`):** Publishes monthly/annual *Snapshot of India's Oil & Gas Data* (`ONGC`, `OIL`, `PSC/JVs`), subject to standard NIC website reproduction-permission policy unless sourced from `data.gov.in` under **GODL-India**.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** ONGC & Oil India Annual Reports (statutory physical performance tables); PPAC *Ready Reckoner* (`ppac.gov.in`); `data.gov.in` GODL-India Gazette Notification (Feb 2017).
9. **Provenance & Reproducibility Characteristics:** High for upstream E&P once oil+gas conversion factor (`MMtoe` vs `MMboe`) and standalone-vs-OVL/JV consolidated working interest are fixed; **ambiguous** for downstream/midstream unless sub-sector volume proxies (refining throughput MMT / gas volume MMSCMD) are explicitly authorized.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`ppac.gov.in` NIC portal requires permission unless dataset is fetched from `data.gov.in` under GODL-India; issuer Annual Reports are `W05` local-only).
11. **Methodology Conflicts & Competing Definitions:** (1) Upstream `MMboe` extraction vs Downstream refining throughput (`MMT`) vs Midstream gas transmission (`MMSCMD`) — `EnergyScoreEngine` requires `productionGrowth` across **all four** `segment` values! (2) Gas-to-BOE conversion (`MMtoe` vs `MMboe`).
12. **Missing Evidence or Unresolved Questions:** Principal definition of `EM_PRODUCTION_VOLUME` per `segment` (`upstream`: working-interest `MMboe`; `downstream`: refining throughput `MMT`; `midstream`: transmission/sales volume `MMSCMD`) so YoY `%` growth is well-defined across all four segments.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `RIGHTS_UNVERIFIED` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation`; Rights: `RIGHTS_UNVERIFIED`; Methodology: `METHODOLOGY_UNRESOLVED` on downstream/midstream segment volume equivalence).
    - **Principal Decision Required (`PA-D06` / `DG-04`, `DG-05`):** Add `EM_PRODUCTION_VOLUME` (or `EM_PRODUCTION_GROWTH_PCT`) to `OPERATING_METRICS` with explicit per-`segment` physical volume definitions sourced from Annual Report MDA / GODL-India series.

---

### `W11-P1-019` — `sector.energy::liftingCost` (`Lifting cost`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-019` · `sector.energy::liftingCost` — Lifting cost; W10 matrix line `L398`; current W10 status: `CONFLICT` (prep classification: `M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.energy` (`EnergyScoreEngine.ts` L26):
   - Scored against `EM-007-lifting-cost` (`<20 → 90`, `20–35 → 75`, `35–50 → 55`, `>50 → 35`, descending), driving **40% of the `quality / asset` pillar** (`8.0%–10.0%` of composite across all segments).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'OPERATING_METRIC', metricId: 'EM_LIFTING_COST' }`.
   - `operatingMetrics.ts` L53: defines `EM_LIFTING_COST` with **`unit = 'INR'`** (`>= 0`).
   - `energy-oil-gas-calibration-1.0.0.json`: defines `EM-007` thresholds `20 / 35 / 50` in **`USD/boe`** (`IES-011_06_METRIC_LIBRARY.md` confirms `USD/boe`)!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** Frozen engine expects `USD/boe` (`scale = 1 = USD 1/boe`), whereas canonical `EM_LIFTING_COST` is typed `INR` (`~₹800–₹2,500/boe`, ~84× larger!).
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; if FX-converted, requires period-average RBI reference `USD/INR` rate for the exact fiscal year).
6. **Observability Classification:** Upstream E&P operational cost metric (`USD/bbl` or `USD/boe` disclosed in Oil India / ONGC investor presentations; **structurally inapplicable (`NOT_APPLICABLE`)** for pure Downstream refiners/OMCs like `BPCL`/`HPCL`/`CPCL` and Midstream gas utilities like `GAIL`/`Petronet`/`IGL`!).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (Upstream Issuer Investor Presentations / Annual Report MDA):** Oil India and ONGC disclose statutory/management lifting/production cost in `USD/bbl` (and `INR/MT` or `INR/boe`), excluding statutory levies (royalty, OIDB cess, windfall SAED) or stating with/without levies.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Oil India & ONGC Annual Reports / Investor Presentations; `IES-011_06_METRIC_LIBRARY.md` (`EM-007`: Lifting Cost per BOE in `USD/boe`); RBI Reference Rate Archive (for INR-to-USD conversion if reported in INR).
9. **Provenance & Reproducibility Characteristics:** Medium for ONGC/Oil India (must lock **excluding royalty & statutory levies** vs including statutory levies — statutory royalty/cess adds `$15–$25/bbl`!); **zero** for Downstream/Midstream issuers that have no oilfield lifting cost (and Note: `reserveReplacement` `EM-008`, though `MAPPED` in W10, will also be `NOT_APPLICABLE` at runtime for Downstream/Midstream!).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `W05` local-only operator-asserted rights on issuer filings (`REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:**
    - **Core W10 `CONFLICT` (`Class C2` — Currency/Unit Mismatch):** `EM_LIFTING_COST` in `operatingMetrics.ts` is `INR`, while `EnergyScoreEngine` `EM-007` is calibrated in `USD/boe` (`20 / 35 / 50`). Feeding `₹1,200/boe` (~`$14/boe` low-cost producer, true score `90`) into `EM-007` yields **`35` (worst band)**!
    - **Royalty/cess inclusion** (`Lease Operating Expense` ex-royalty/cess vs total production cost) and **Downstream/Midstream structural inapplicability**.
12. **Missing Evidence or Unresolved Questions:** Currency harmonization (`EM_LIFTING_COST_USD_BOE` vs INR calibration bands in `v1.1.0`/`v2.0.0`), ex-royalty/cess definition, and Downstream/Midstream segment branching in `sector.energy` `v2.0.0`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation`; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D03` & `PA-D06` / `DG-02`, `DG-04`):** Add `EM_LIFTING_COST_USD_BOE` (`USD_PER_BOE`, ex-royalty/cess) to `OPERATING_METRICS` (or re-calibrate `EM-007` to `INR/boe` in calibration `v1.1.0`), and enforce `NOT_APPLICABLE` refusal for pure `downstream` / `midstream` issuers until `sector.energy` `v2.0.0` removes upstream-only metrics from non-upstream segments.

---

### `W11-P1-020` — `sector.energy::roce` (`Return on capital employed`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-020` · `sector.energy::roce` — Return on capital employed (`ROCE`); W10 matrix line `L403`; current W10 status: `CONFLICT` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.energy` (`EnergyScoreEngine.ts` L31):
   - Frozen line: `const roceScore = bandScore(input.roce, profile.metricThresholds['EM-006-production-growth']);`
   - Weighted **50% of `capital-efficiency`** (`5.0%–7.5%` of composite).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'NONE', reason: 'no canonical ROCE metric; frozen consumption applies production-growth bands' }`.
   - `IES-011_08_FORMULA_LIBRARY.md`: defines `ROCE = EBIT ÷ Capital Employed × 100`.
   - **Proven Frozen-Code Defect (`Class C1`):** `EnergyScoreEngine.ts` L31 routes `input.roce` into **`EM-006-production-growth`** (`<0 → 40`, `0–5 → 60`, `5–10 → 75`, `>10 → 90`)! Any mediocre `10.1%` pre-tax ROCE receives **`90` (Exceptional)** because `10.1%` would be exceptional hydrocarbon production growth!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` + `BALANCE_SHEET` (120-day alignment).
6. **Observability Classification:** Derivable from existing governed `LINE_ITEMS` (`EBIT = PROFIT_BEFORE_TAX + FINANCE_COSTS` or `OPERATING_PROFIT`; `Capital Employed = TOTAL_ASSETS − CURRENT_LIABILITIES`) **only after** fixing the `EM-006-production-growth` cross-wiring bug in `EnergyScoreEngine.ts`.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` — post engine fix):** Consolidated XBRL `LINE_ITEMS` (`lineItems.ts`).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `EnergyScoreEngine.ts` L31; `energy-oil-gas-calibration-1.0.0.json`; `IES-011_08_FORMULA_LIBRARY.md`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic once `ROCE_PCT` denominator and `EnergyScoreEngine` `v2.0.0` calibration table are fixed.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:**
    - **Core W10 `CONFLICT` (`Class C1`):** Cross-wired to `EM-006-production-growth` (`0 / 5 / 10`).
    - **Capital Employed denominator:** `TOTAL_ASSETS − CURRENT_LIABILITIES` vs `TOTAL_EQUITY + grossDebt` (and treatment of Capital Work-in-Progress `CWIP` for long-gestation deepwater/refinery projects).
12. **Missing Evidence or Unresolved Questions:** Engine `v2.0.0` fix adding dedicated `EM-ROCE` calibration bands (`<8 / 8–12 / 12–18 / >18%`) and Principal selection of canonical `ROCE_PCT` denominator.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `LINE_ITEMS`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D01` & `PA-D02` / `DG-01`, `DG-05`):** Retain `CONFLICT` refusal on `1.0.0`; fix cross-wiring in `sector.energy` `v2.0.0` and authorize canonical `ROCE_PCT` in `DERIVATIONS`.

---

### `W11-P1-021` — `sector.energy::transitionMix` (`Energy-transition mix`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-021` · `sector.energy::transitionMix` — Energy-transition mix; W10 matrix line `L404`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.energy` (`EnergyScoreEngine.ts` L25):
   - Scored against `EM-011-transition` (`<10 → 40`, `10–20 → 60`, `20–40 → 75`, `>40 → 90`), driving **30% of the `growth` pillar** (`4.5%–6.0%` of composite).
3. **Current Repository Definition & Methodology Contract:** `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical transition-mix metric' }`. `IES-011_06_METRIC_LIBRARY.md`: conceptualises share of low-carbon / renewable / natural-gas / green-capex transition portfolio, without fixing whether the ratio is **Capex %**, **Revenue %**, or **Installed Capacity %**.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null`, `scale = 1 = 1 percentage point` (`0–100`), `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** ESG / strategic-portfolio proxy with competing statutory BRSR indicators.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (SEBI LODR Reg 34(2)(f) BRSR Filing — Principle 2 Essential Indicator 1):** Mandatory for top 1,000 NSE/BSE listed entities (filed in Annual Report + NSE/BSE BRSR XBRL!), Principle 2 Essential Indicator 1 discloses **`% of R&D and Capital Expenditure (Capex) investments in specific technologies to improve the environmental and social impacts of product and processes`**.
   2. **Ind AS 108 Segment Revenue / Capex:** Only where an issuer reports a separate "New Energy / Renewables" operating segment (most Indian OMCs/ONGC keep sub-threshold renewables inside "Others").
   3. **BRSR Principle 6 Essential Indicator 1:** Discloses renewable share of **internal operational energy consumed** (NOT product/revenue/capex transition mix!).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** SEBI Circular `SEBI/HO/CFD/CMD-2/P/CIR/2021/562` (10 May 2021) & `SEBI/HO/CFD/CFD-SEC-2/P/CIR/2023/122` (12 Jul 2023 — BRSR Core); NSE BRSR XBRL taxonomy.
9. **Provenance & Reproducibility Characteristics:** Medium if bound to BRSR Principle 2 Capex `%` (structured XBRL field exists for top 1,000 issuers), **but** self-reported issuer boundaries of "environmental/social capex" (e.g., BS-VI desulphurisation / natural gas pipelines vs solar/green hydrogen) vary widely across ONGC, IOCL, BPCL, GAIL, and Reliance!
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** BRSR filings on NSE/BSE / Annual Reports fall under `W05` local-only operator-asserted rights (`REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** Green Capex `%` of Total Capex vs Low-Carbon Revenue `%` of Total Revenue vs Natural Gas + Renewables `%` of Energy Output (for `GAIL`/`IGL`/`Petronet`, natural gas is `~100%` if gas counts as transition fuel, or `<5%` if only solar/hydrogen/CBG counts!).
12. **Missing Evidence or Unresolved Questions:** Principal taxonomy decision on whether natural gas counts as transition mix and whether numerator/denominator is Green Capex `%`, Revenue `%`, or BRSR Principle 2 Capex `%`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `RIGHTS_UNVERIFIED` [W05 BRSR]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D07` / `DG-07`):** Fix exact `transitionMix` definition (Green/Renewable Capex ÷ Consolidated Capex `%`, explicitly stating whether natural-gas infrastructure qualifies) before adding `EM_TRANSITION_MIX_PCT` to `OPERATING_METRICS`.

---

### `W11-P1-022` — `sector.energy::fcfYield` (`Free-cash-flow yield`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-022` · `sector.energy::fcfYield` — Free-cash-flow yield; W10 matrix line `L405`; current W10 status: `CONFLICT` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.energy` (`EnergyScoreEngine.ts` L32):
   - Frozen line: `const fcfScore = bandScore(input.fcfYield, profile.metricThresholds['EM-006-production-growth']);`
   - Weighted **50% of `capital-efficiency`** (`5.0%–7.5%` of composite).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'NONE', reason: 'no canonical FCF-yield metric; frozen consumption applies production-growth bands' }`.
   - **Proven Frozen-Code Defect (`Class C1`):** `EnergyScoreEngine.ts` L32 evaluates `fcfYield` against **`EM-006-production-growth`** (`<0 / 0–5 / 5–10 / >10`) instead of a dedicated FCF-yield band table!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` FCF (`OPERATING_CASH_FLOW − CAPEX`, 200-day freshness) paired with point-in-time `MarketCap` as of `asOf` (`PriceRecord` freshness ≤ 5 trading days per `W12`).
6. **Observability Classification:** Derivable from existing governed `LINE_ITEMS` (`OPERATING_CASH_FLOW`, `CAPEX`, `SHARES_OUTSTANDING`) + governed `PriceRecord` (`close` adjusted or corporate-action guarded per `W12`) **after** fixing the `EM-006-production-growth` cross-wiring bug.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` + `PriceRecord` — post engine fix):** `(OPERATING_CASH_FLOW − CAPEX) ÷ (Price_asOf × SHARES_OUTSTANDING) × 100`, aligned with `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md`.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `EnergyScoreEngine.ts` L32; `IES-011_08_FORMULA_LIBRARY.md`; `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic once `MarketCap` vs `EV` denominator (`W12`) and `EnergyScoreEngine` `v2.0.0` calibration table are fixed.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION` (over governed XBRL `LINE_ITEMS` + IPD/NSE `PriceRecord`).
11. **Methodology Conflicts & Competing Definitions:** (1) **Core W10 `CONFLICT` (`Class C1`):** Cross-wired to `EM-006-production-growth`. (2) `FCF / MarketCap` vs `FCF / EnterpriseValue` denominator (where `EV` additionally invokes `W07` `L-038`/`L-039` balance-sheet debt/cash guards).
12. **Missing Evidence or Unresolved Questions:** Engine `v2.0.0` dedicated `EM-FCF-YIELD` calibration table and Principal confirmation of `FCF / MarketCap` (`W12` alignment).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `LINE_ITEMS` + `PriceRecord`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D01` & `PA-D02` / `DG-01`, `DG-05`):** Retain `CONFLICT` refusal on `1.0.0`; fix cross-wiring in `sector.energy` `v2.0.0` and bind canonical `FCF_YIELD_MCAP_PCT` (`W12`-aligned).

---

### `W11-P1-023` — `sector.energy::evEbitda` (`EV / EBITDA`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-023` · `sector.energy::evEbitda` — Enterprise value / EBITDA; W10 matrix line `L406`; current W10 status: `CONFLICT` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.energy` (`EnergyScoreEngine.ts` L33):
   - Frozen line: `const valScore = bandScore(input.evEbitda, profile.metricThresholds['EM-003-leverage']);`
   - Drives **100% of the `valuation` pillar** (`10.0%–15.0%` of composite).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'NONE', reason: 'no canonical EV/EBITDA metric; frozen consumption applies leverage bands' }`.
   - **Proven Frozen-Code Defect (`Class C1`):** `EnergyScoreEngine.ts` L33 evaluates `evEbitda` against **`EM-003-leverage`** (`<1.5 → 90`, `1.5–2.5 → 75`, `2.5–3.5 → 55`, `>3.5 → 30`, descending)! Every normal energy company trading at `4.5×–9.0× EV/EBITDA` is crushed into the worst band (`score 30`, identical to `>3.5×` distressed leverage)!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = TIMES`, `currency = INR`, `scale = 1 = 1 turn`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` `EBITDA` (200-day freshness) + latest consolidated `netDebt` (120-day `BALANCE_SHEET` freshness, `W07`-guarded) + `asOf` `MarketCap` (`PriceRecord` ≤ 5 trading days, corporate-action split-adjusted per `S4-R8` & `W12`).
6. **Observability Classification:** Derivable from governed `PriceRecord` + `LINE_ITEMS` + `W07` capital-structure builder **only after** fixing the `EM-003-leverage` cross-wiring bug.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `PriceRecord` + `LINE_ITEMS` + `W07` `buildCapitalStructure` — post engine fix):** `EV = MarketCap + grossDebt + minorityInterest + preferenceCapital − cashAndLiquidInvestments`, divided by canonical `EBITDA` (`EBITDA > 0`, `EV > 0`; fail-closed whenever `W07` `L-038`/`L-039` flags unresolved `CURRENT_INVESTMENTS` or `PREFERENCE_CAPITAL`, or `EBITDA ≤ 0` per `L-040`!).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `EnergyScoreEngine.ts` L33; `W07` (`w07FinancialLimitationResolution.test.ts`); `L-040` (`l040ValuationZeroSubstitution.test.ts`); `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic once `EnergyScoreEngine` `v2.0.0` adds dedicated `EV/EBITDA` bands (`<4.5 / 4.5–6.5 / 6.5–9.0 / >9.0×`) and `W12` EV rules are applied.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** **Core W10 `CONFLICT` (`Class C1`):** Cross-wired to `EM-003-leverage` (`1.5 / 2.5 / 3.5`). Secondary: `W07` net-debt completeness and `EBITDA ≤ 0` refusal (`L-040`).
12. **Missing Evidence or Unresolved Questions:** Engine `v2.0.0` dedicated `EV/EBITDA` calibration table and `W12` EV convention sign-off.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `LINE_ITEMS` + `PriceRecord`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D01` & `PA-D02` / `DG-01`, `DG-05`):** Retain `CONFLICT` refusal on `1.0.0`; fix cross-wiring in `sector.energy` `v2.0.0` with dedicated `EV/EBITDA` thresholds and bind `W07`/`W12`-guarded `EV_TO_EBITDA_X`.

---

## 6. `sector.utilities` (`IES-012` · `utilities-power-calibration-1.0.0`)

### `W11-P1-024` — `sector.utilities::rateBaseGrowth` (`Rate-base growth`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-024` · `sector.utilities::rateBaseGrowth` — Rate-base growth; W10 matrix line `L443`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.utilities` (`UtilitiesScoreEngine.ts` L23):
   - Scored against `UM-006-rate-base-growth` (`<2 → 40`, `2–5 → 60`, `5–8 → 75`, `>8 → 90`), driving **80% of the `growth` pillar** (`12.0%–16.0%` of composite) and recorded in the engine's output snapshot.
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical rate-base-growth metric' }`.
   - Crucially, `UM_RAB` (`INR_CRORE`, `>= 0`, Regulated Asset Base) **already exists** in `operatingMetrics.ts`! `IES-012_08_FORMULA_LIBRARY.md` (`UF-001`) defines `Rate Base Growth = (RAB_t − RAB_{t-1}) ÷ RAB_{t-1} × 100`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (YoY growth across consecutive `ANNUAL` `UM_RAB` observations `t` and `t-1`), `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Derivable from two consecutive annual `UM_RAB` observations **for CERC/SERC regulated cost-plus utilities** (`NTPC`, `Power Grid`, `NHPC`, `SJVN`, `CESC`, `Torrent Power` regulated distribution/generation); **structurally inapplicable (`NOT_APPLICABLE`)** for pure **Section 63 Tariff-Based Competitive Bidding (`TBCB`) / Merchant Renewable & IPP Generators** (`Adani Green`, `JSW Energy` merchant/PPA, `ACME Solar`, `KPI Green`) which have **no CERC/SERC regulated rate base (`Admitted Capital Cost`)**!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 / Tier 2 (Closed Two-Period Derivation over Canonical `UM_RAB` sourced from Issuer Regulated Equity / Regulated Capital Base disclosures & CERC Tariff Orders):** Under **CERC (Terms and Conditions of Tariff) Regulations, 2024**, Indian regulated central utilities (`NTPC`, `Power Grid`, `NHPC`) disclose **Regulated Equity** (normative `30%` of Admitted Capital Cost) and Commercialised Regulated Capital Base in audited Annual Reports / Investor Presentations!
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** CERC Tariff Regulations 2024 (`No. L-1/268/2022/CERC`, normative 70:30 debt-equity on Admitted Capital Cost); NTPC & Power Grid Annual Reports / Investor Presentations explicitly publish "Regulated Equity" in ₹ crore (from which `Admitted Capital Cost = Regulated Equity ÷ 0.30` or direct Regulated Capital Base growth is identical when normative gearing is constant at 30%!).
9. **Provenance & Reproducibility Characteristics:** High for NTPC / Power Grid / NHPC once `UM_RAB` is fixed to Consolidated Regulated Capital Base (or `Regulated Equity`) in `INR_CRORE`; **non-existent** for pure TBCB/merchant IPPs unless `sector.utilities` `segment = 'renewableGenerator'` uses Operational Installed Capacity (`MW`) growth or Gross Block growth in `v2.0.0`.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION` over `UM_RAB` (`W05` local-only on issuer filings; CERC tariff orders on `cercind.gov.in` are public quasi-judicial orders).
11. **Methodology Conflicts & Competing Definitions:** Indian CERC `Regulated Equity` / `Admitted Capital Cost` vs US/UK `RAB`; and structural absence of `RAB` for Section 63 competitive-bidding renewable IPPs (`segment = 'renewableGenerator'`).
12. **Missing Evidence or Unresolved Questions:** Principal authorization of `UM_RAB_YOY_PCT` derivation in `DERIVATIONS`, definition of `UM_RAB` as Consolidated Regulated Capital Base / Admitted Capital Cost, and `NOT_APPLICABLE` refusal rule for non-cost-plus merchant/TBCB IPPs under `1.0.0`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `READY_FOR_PRINCIPAL_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [two-period derivation over canonical `UM_RAB` for regulated utilities]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_UNRESOLVED` on non-regulated IPP `NIL_NOT_ZERO` scope).
    - **Principal Decision Required (`PA-D02` & `PA-D06` / `DG-04`, `DG-05`):** Authorize `UM_RAB_YOY_PCT` in `DERIVATIONS` over consecutive `ANNUAL` `UM_RAB` observations (`UM_RAB_{t-1} > 0`, CERC/SERC Admitted Regulated Capital Base), and enforce fail-closed `NOT_APPLICABLE` refusal for pure merchant/Section-63 IPPs until `sector.utilities` `v2.0.0` differentiates regulated vs competitive-bid segments.

---

### `W11-P1-025` — `sector.utilities::ffoDebt` (`FFO / debt`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-025` · `sector.utilities::ffoDebt` — Funds from operations / total debt (`FFO / Debt`); W10 matrix line `L445`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed across **three pillars** in `sector.utilities` (`UtilitiesScoreEngine.ts` L26, L29, L31):
   - Scored against `UM-004-ffo-debt` (`<10 → 35`, `10–15 → 55`, `15–20 → 75`, `>20 → 90`), driving **30% of `quality`**, **40% of `profitability`**, and **100% of `capital-efficiency`** = **~24%–29% total composite weight**!
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical FFO metric; operating cash flow is not FFO' }`.
   - `ies-012-utilities/docs/IES-012_08_FORMULA_LIBRARY.md` (`UF-002`): defines credit-agency utility `FFO = Operating Cash Flow before Working Capital Changes` (or `PAT + Depreciation & Amortisation + Deferred Tax / Non-cash adjustments − Interest Reclassification`) divided by `Total Gross Debt`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (`FFO` 200-day freshness aligned to same period-end `grossDebt` 120-day `BALANCE_SHEET` freshness), `filedAt ≤ asOf`.
6. **Observability Classification:** **Derivable from existing governed `LINE_ITEMS` (or `Cash Flow before Working Capital Changes` XBRL tag)** once the exact canonical `FFO` formula and zero-debt (`grossDebt = 0`) semantics are fixed by the Principal!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` Earnings-Cash Proxy):** `FFO_basic = PROFIT_AFTER_TAX + DEPRECIATION_AMORTIZATION` (both `V1` canonical `LINE_ITEMS` in `lineItems.ts`!), divided by `buildCapitalStructure` `grossDebt` (`LONG_TERM_BORROWINGS + SHORT_TERM_BORROWINGS + LEASE_LIABILITIES`).
   2. **Tier 1B (NSE/BSE Ind AS 7 Cash Flow Statement XBRL Tag):** `Operating profit before working capital changes` minus `Income taxes paid` (and minus `Finance costs paid` under Ind AS 7 where interest paid is classified in financing cash flows, matching S&P / Moody's / CRISIL / ICRA utility FFO methodology!).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `IES-012_08_FORMULA_LIBRARY.md` (`UF-002`); Ind AS 7 *Statement of Cash Flows* (note that under Ind AS 7 for non-financial corporates, `OPERATING_CASH_FLOW` **excludes** interest paid [which sits in Financing] and **includes** working-capital swings — crucial in Indian utilities whenever DISCOM receivables or Regulatory Deferral Account balances under **Ind AS 114** swing by thousands of crore!).
9. **Provenance & Reproducibility Characteristics:** `PAT + D&A` is 100% deterministic from existing `V1` `LINE_ITEMS` (note: under Ind AS, `PAT` is already net of finance costs and total tax expense, closely approximating S&P `FFO = EBITDA − Cash Interest − Cash Taxes` except for deferred tax timing!). Adding `OPERATING_CASH_FLOW_BEFORE_WC` + `TAXES_PAID` + `INTEREST_PAID` to `LINE_ITEMS` (`V4`) achieves exact credit-agency FFO fidelity.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION` (governed XBRL `LINE_ITEMS`).
11. **Methodology Conflicts & Competing Definitions:** (1) `PAT + D&A` (available immediately in `V1` `LINE_ITEMS`) vs exact Ind AS 7 `Cash Flow before WC − Cash Taxes − Cash Interest` (requires `LINE_ITEMS` `V4` extension). (2) Debt-free utility edge case (`grossDebt = 0`, e.g., `IEX` if mis-classified as utility, or zero-debt subsidiary): mirroring `GROSS_DEBT_TO_EBITDA_X` (`grossDebt = 0 → ceiling band` vs refusal).
12. **Missing Evidence or Unresolved Questions:** Principal choice between `FFO = PAT + D&A` (immediate `DERIVATIONS` extension over `V1`) vs `LINE_ITEMS` `V4` (`OCF_BEFORE_WC − TAXES_PAID − INTEREST_PAID`).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `READY_FOR_PRINCIPAL_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [governed XBRL cash-flow/earnings lines]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_UNRESOLVED` between `PAT + D&A` vs `LINE_ITEMS V4` exact Ind AS 7 pre-WC FFO).
    - **Principal Decision Required (`PA-D02` / `DG-05`):** Fix canonical `FFO` formula (recommend exact Ind AS 7 `OCF_BEFORE_WC − CASH_TAXES_PAID − INTEREST_PAID` via `LINE_ITEMS V4`, or authorize `PAT + DEPRECIATION_AMORTIZATION` if avoiding `LINE_ITEMS` expansion) divided by `W07`-guarded `grossDebt`, and add `FFO_TO_GROSS_DEBT_PCT` to `DERIVATIONS`.

---

### `W11-P1-026` — `sector.utilities::omEfficiency` (`O&M efficiency`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-026` · `sector.utilities::omEfficiency` — O&M efficiency (`O&M expense ratio`); W10 matrix line `L446`; current W10 status: `UNMAPPED` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.utilities` (`UtilitiesScoreEngine.ts` L27):
   - Scored against `UM-008-om-efficiency` (`<15 → 90`, `15–25 → 75`, `25–35 → 55`, `>35 → 35`, descending — lower cost ratio is better), driving **40% of the `quality` pillar** (`8.0%–10.0%` of composite).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical O&M-efficiency metric; denominator not declared' }`.
   - `ies-012-utilities/docs/IES-012_08_FORMULA_LIBRARY.md` (`UF-004`): **explicitly resolves the denominator**, defining `O&M Cost Ratio = Non-Fuel Operation & Maintenance Expenses ÷ Revenue from Operations × 100`! However, Ind AS Schedule III does not report a single face line item called "O&M Expenses".
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Derived ratio over Ind AS Schedule III operating-expense lines (`Employee benefits expense + Other operating/R&M expenses` excluding fuel/power purchase cost).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (Ind AS Schedule III Consolidated P&L + Expense Notes in XBRL / Annual Report):** For Indian utilities (`NTPC`, `Power Grid`, `Tata Power`, `JSW Energy`, `NHPC`, `CESC`, `Torrent Power`), Ind AS P&L separates `Fuel cost` and `Cost of power purchased` / `Transmission charges` from **`Employee benefits expense`** and **`Other expenses`** (repairs & maintenance of plant/lines, station O&M, security, admin). Thus `Non-Fuel O&M = Total Operating Expenses (ex-D&A, ex-Finance) − Fuel Cost − Cost of Power Purchased = (REVENUE_FROM_OPERATIONS − EBITDA) − Fuel − PowerPurchased = Employee Benefits + Other Expenses`!
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `IES-012_08_FORMULA_LIBRARY.md` (`UF-004`); Ind AS Schedule III P&L of NTPC (`Fuel`, `Electricity purchased for trading`, `Employee benefits expense`, `Other expenses`) & Power Grid (`Employee benefits expense`, `Other expenses` — for pure transmission `Power Grid`, fuel/power purchase is zero, so `(Revenue − EBITDA) ÷ Revenue` equals `~12–15%`, matching `<15 / 15–25%` bands!).
9. **Provenance & Reproducibility Characteristics:** High **once** `Employee benefits expense + Other expenses (ex-exceptional/impairment)` is codified as canonical Non-Fuel O&M; note that for high-fuel-pass-through thermal/DISCOM utilities (`NTPC`, `Tata Power`), `Non-Fuel O&M ÷ Revenue` is naturally lower (`~8–14%`) than for hydro/renewable/transmission utilities (`~12–22%`) that have zero fuel pass-through in revenue!
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** NSE/BSE XBRL contains `EmployeeBenefitExpense` and `OtherExpenses` (`W05` governed dataset lines once admitted to `LINE_ITEMS`).
11. **Methodology Conflicts & Competing Definitions:** Including vs excluding `Employee benefits expense` alongside `Other expenses` (CERC normative O&M regulations include employee + R&M + A&G expenses together as O&M!), and exclusion of provisions/impairment inside `Other expenses`.
12. **Missing Evidence or Unresolved Questions:** Principal confirmation of `Non-Fuel O&M = Employee Benefits Expense + Other Operating Expenses` divided by `REVENUE_FROM_OPERATIONS` per `IES-012-D08` `UF-004`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `AUTHORIZED_INTERNAL_DERIVATION` [via XBRL `LINE_ITEMS` extension]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D05` / `DG-05`):** Ratify `IES-012-D08` `UF-004` (`(Employee_Benefits_Expense + Other_Operating_Expenses) ÷ REVENUE_FROM_OPERATIONS × 100`) and either extend `LINE_ITEMS` with `EMPLOYEE_BENEFIT_EXPENSE` + `OTHER_EXPENSES` or add `UM_OM_EFFICIENCY_PCT` to `OPERATING_METRICS`.

---

### `W11-P1-027` — `sector.utilities::saidi` (`SAIDI`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-027` · `sector.utilities::saidi` — System Average Interruption Duration Index (`SAIDI`); W10 matrix line `L448`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.utilities` (`UtilitiesScoreEngine.ts` L28):
   - Scored against `UM-009-saidi` (`<100 → 90`, `100–200 → 75`, `200–300 → 55`, `>300 → 35` minutes/customer/year, descending), driving **30% of the `quality` pillar** (`6.0%–7.5%` of composite).
3. **Current Repository Definition & Methodology Contract:** `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical SAIDI metric' }`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = MINUTES`, `currency = null`, `scale = 1 = 1 minute per customer per year` (`>= 0`), `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Distribution-network regulatory reliability KPI — observable **only** for **Retail Distribution Licensees (`DISCOMs`)** (`CESC` Kolkata, `Torrent Power` Ahmedabad/Surat, `Tata Power` Mumbai/Delhi/Odisha); **structurally non-existent (`NOT_APPLICABLE`, never `0`!)** for pure **Generation (`GenCo` / `IPP`)** (`NTPC`, `NHPC`, `SJVN`, `JSW Energy`, `Adani Power`, `Adani Green` — which measure **Plant Availability Factor `PAF %` / `PLF %`**, not customer outage minutes!) and **Transmission (`TransCo`)** (`Power Grid`, `Adani Energy Solutions` transmission — which measure **Transmission System Availability Factor `%`**, e.g., `99.8%`)!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (State Electricity Regulatory Commission `SERC` Standards of Performance `SoP` Quarterly/Annual Returns & Distribution Licensee Sustainability/Annual Reports):** Mandated by **Rule 10 of the Electricity (Rights of Consumers) Rules, 2020** (MoP G.S.R. 818(E), 31 Dec 2020, amended 2022).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:**
   - Ministry of Power *Electricity (Rights of Consumers) Rules, 2020* Rule 10 directs SERCs to specify reliability standards (`SAIFI` and `SAIDI`) for distribution licensees (`powermin.gov.in`).
   - MERC (Maharashtra), GERC (Gujarat), DERC (Delhi), and WBERC (West Bengal) mandate DISCOM SoP reliability filings; however: (a) some SERCs/DISCOMs report SAIDI in **hours** vs **minutes**, (b) sustained-interruption cutoffs vary (`>3 min` vs `>5 min`), (c) multi-circle conglomerates (`Tata Power` across Mumbai, Delhi DDL, and 4 Odisha rural DISCOMs!) have no statutory consolidated customer-weighted SAIDI, and (d) `NTPC` / `Power Grid` / `NHPC` / `JSW Energy` (over 80% of listed Indian Utilities market cap!) are **not DISCOMs** and have **no SAIDI**!
9. **Provenance & Reproducibility Characteristics:** Low across the Indian listed Utilities universe: structurally inapplicable to GenCos/TransCos (`segment = 'regulatedGeneration' | 'renewableGenerator' | 'regulatedElectric'` transmission), and cross-state SERC calculation bases differ even for DISCOMs.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (individual SERC websites carry state NIC portal copyright policies; issuer Sustainability/Integrated Reports are `W05` local-only).
11. **Methodology Conflicts & Competing Definitions:** (1) Structural non-applicability to Generation & Transmission utilities (passing `0` minutes would falsely award `90` Exceptional reliability!). (2) Hours-to-minutes conversion and customer-weighted consolidation across multiple licensed distribution circles.
12. **Missing Evidence or Unresolved Questions:** Engine `v2.0.0` segment-conditional reliability metric (`PAF %` for GenCos, `System Availability %` for TransCos, `SAIDI minutes` for DISCOMs).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `RIGHTS_UNVERIFIED` (Source Authority Class: `Tier 2` for single-circle DISCOMs / `Tier 5` structurally inapplicable for GenCos & TransCos; Rights: `RIGHTS_UNVERIFIED`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D06` & `PA-D08` / `DG-04`, `DG-10`):** Under `1.0.0`, enforce fail-closed `NOT_APPLICABLE` refusal for all non-distribution utilities (`GenCos`, `IPPs`, `TransCos`); for pure DISCOMs, require customer-weighted consolidated `MINUTES` from audited SERC SoP disclosures; schedule `sector.utilities` `v2.0.0` to branch reliability KPIs by `segment`.

---

### `W11-P1-028` — `sector.utilities::peRatio` (`Price / earnings`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-028` · `sector.utilities::peRatio` — Price / earnings (`P/E`); W10 matrix line `L453`; current W10 status: `CONFLICT` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.utilities` (`UtilitiesScoreEngine.ts` L33):
   - Frozen line: `const valScore = bandScore(input.peRatio, profile.metricThresholds['UM-003-leverage']);`
   - Drives **100% of the `valuation` pillar** (`10.0%–15.0%` of composite).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'NONE', reason: 'no canonical P/E metric; frozen consumption applies leverage bands' }`.
   - **Proven Frozen-Code Defect (`Class C1`):** `UtilitiesScoreEngine.ts` L33 routes `input.peRatio` into **`UM-003-leverage`** (`<3.0 → 90`, `3.0–4.5 → 75`, `4.5–6.0 → 55`, `>6.0 → 30`, descending)! Every solvent Indian utility trading at `12×–30× P/E` (`NTPC`, `Power Grid`, `Tata Power`, `CESC`) exceeds `6.0` and automatically receives the floor distress score **`30`**!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = TIMES`, `currency = INR`, `scale = 1 = 1 turn`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` consolidated `PROFIT_AFTER_TAX` (`> 0`, 200-day freshness) paired with `asOf` `MarketCap` (`PriceRecord × SHARES_OUTSTANDING`, ≤ 5 trading days per `W12`).
6. **Observability Classification:** Derivable from existing governed `PriceRecord` + `LINE_ITEMS` (`MarketCap ÷ PROFIT_AFTER_TAX`, refusing loss-making `PAT ≤ 0` per `L-040`) **only after** fixing the `UM-003-leverage` cross-wiring bug.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `PriceRecord` + `LINE_ITEMS` — post engine fix):** `(Price_asOf × SHARES_OUTSTANDING) ÷ PROFIT_AFTER_TAX` (or `Parent Equityholders PAT` where minority interest is material, aligned with `W12`).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `UtilitiesScoreEngine.ts` L33; `utilities-power-calibration-1.0.0.json`; `L-040` (`l040ValuationZeroSubstitution.test.ts`); `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic once `UtilitiesScoreEngine` `v2.0.0` adds dedicated `P/E` calibration bands (`<12 / 12–18 / 18–25 / >25×`) and `W12` P/E rules (`PAT > 0`, parent-attributable vs total consolidated PAT) are applied.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** **Core W10 `CONFLICT` (`Class C1`):** Cross-wired to `UM-003-leverage` (`3.0 / 4.5 / 6.0`). Secondary: `PAT ≤ 0` refusal (`L-040`) and parent-attributable vs consolidated `PAT` (`W12`).
12. **Missing Evidence or Unresolved Questions:** Engine `v2.0.0` dedicated `UM-PE-RATIO` calibration table and `W12` P/E convention sign-off.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `PriceRecord` + `LINE_ITEMS`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D01` & `PA-D02` / `DG-01`, `DG-05`):** Retain `CONFLICT` refusal on `1.0.0`; fix cross-wiring in `sector.utilities` `v2.0.0` with dedicated `P/E` bands and bind `W12`-aligned `PE_RATIO_X`.
