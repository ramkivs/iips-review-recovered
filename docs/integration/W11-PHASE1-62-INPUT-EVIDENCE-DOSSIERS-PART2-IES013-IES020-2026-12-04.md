# W-11 Phase 1 — Individual 13-Attribute Source & Methodology Evidence Dossiers (Part 2 of 2: `IES-013` to `IES-020`, Inputs `W11-P1-029`–`W11-P1-062`)

- **Document class:** Read-only Phase 1 authority-resolution evidence appendix (Deliverable 2, Part 2 of 2). Not an authority act, not a schema/mapping change, and not a W10 or W-11 execution record.
- **Companion master dossier:** [`W11-PHASE1-62-INPUT-AUTHORITY-RESOLUTION-2026-12-04.md`](W11-PHASE1-62-INPUT-AUTHORITY-RESOLUTION-2026-12-04.md)
- **Companion Part 1 (`IES-007`–`IES-012`, `W11-P1-001`–`W11-P1-028`):** [`W11-PHASE1-62-INPUT-EVIDENCE-DOSSIERS-PART1-IES007-IES012-2026-12-04.md`](W11-PHASE1-62-INPUT-EVIDENCE-DOSSIERS-PART1-IES007-IES012-2026-12-04.md)
- **Authoritative registry baseline:** `iips-platform/src/investment/qualification/mapping.ts` (`mappingDigest = e0a8079ea8c31840fa602c91580b00ecaa1316d968504712a1cf22ddd7096b53`), byte-for-byte pinned to [`W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md`](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md) and reconciled with [`W10-62-INPUT-GAP-DECISION-PREPARATION.md`](W10-62-INPUT-GAP-DECISION-PREPARATION.md) (`IRR #690`).
- **Scope of Part 2:** **34 blocked `REQUIRED` inputs** (`26 UNMAPPED` + `8 CONFLICT`) across six certified sector engines:
  7. `sector.consumer` (`IES-013`, `consumer-calibration-1.0.0`) — `W11-P1-029` to `W11-P1-034` (6 inputs)
  8. `sector.industrials` (`IES-014`, `industrials-calibration-1.0.0`) — `W11-P1-035` to `W11-P1-042` (8 inputs)
  9. `sector.technology` (`IES-015`, `technology-calibration-1.0.0`) — `W11-P1-043` to `W11-P1-049` (7 inputs)
  10. `sector.telecom` (`IES-016`, `telecommunications-calibration-1.0.0`) — `W11-P1-050` to `W11-P1-053` (4 inputs)
  11. `sector.auto` (`IES-017`, `automobile-calibration-1.0.0`) — `W11-P1-054` to `W11-P1-057` (4 inputs)
  12. `sector.materials` (`IES-020`, `materials-metals-calibration-1.0.0`) — `W11-P1-058` to `W11-P1-062` (5 inputs)

---

## 7. `sector.consumer` (`IES-013` · `consumer-calibration-1.0.0`)

### `W11-P1-029` — `sector.consumer::priceContribution` (`Price contribution`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-029` · `sector.consumer::priceContribution` — Price contribution (`Pricing Power / Volume Mix`); W10 matrix line `L494`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.consumer` (`ConsumerScoreEngine.ts` L34, L41, L50–55):
   - Scored via `band('CM-006-pricing-power', input.priceContribution)` (`<30 → 40`, `30–50 → 60`, `50–70 → 75`, `>70 → 90`). Note: `consumer-calibration-1.0.0.json` L9 defines only `gt 70`, `range 50–70`, `range 30–50`, `lt 30` (exact boundary `30`, `50`, `70` falls in inclusive `range` except `70` is covered by `range 50–70`!).
   - Drives **40% of `quality` pillar** (`quality` weight = `0.35` in `staples`/`luxury`, `0.30` in `dtc`, `0.25` in `discretionary`/`retailer`/`restaurant` → **10.0%–14.0% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical price/volume decomposition metric' }`.
   - `ies-013-consumer/docs/IES-013_08_FORMULA_LIBRARY.md` (`CF-001`): defines `Price Contribution = price-driven growth ÷ total growth`.
   - `operatingMetrics.ts`: has no `CM_PRICE_CONTRIBUTION_PCT` metric (`Consumer` declares zero mandatory operating metrics in `methodMatrix.ts` per `IID-S4-R6`).
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null` (ratio of growth components), `scale = 1 = 1 percentage point` (expected `0–100%+`), `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Irregularly/qualitatively observable in Indian FMCG/retail Annual Report MDA and quarterly investor updates (e.g., some FMCG issuers report underlying volume growth `%` alongside consolidated value growth `%`), **not** a uniform statutory XBRL line item; undefined when total revenue growth ≤ 0 or when volume/mix are both negative.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (Audited Annual Report MDA / SEBI LODR Reg 30 Investor Presentations):** Explicit management disclosure of `Price Growth %` or `Underlying Volume Growth (UVG) %` vs consolidated `Revenue Growth %` (when `Revenue Growth > 0` and `M&A/FX` scope change is disclosed), yielding `Price/Mix Contribution = (Total Growth − Volume Growth) ÷ Total Growth × 100`.
   2. **Tier 3 (Direct Ind AS 115 footnote / segmental ASPs):** Only for single-commodity or mono-product consumer firms disclosing tonnage/unit volumes alongside product revenue.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:**
   - Ind AS 115 para 114 requires disaggregation of revenue by timing/category/geography, **not** price-vs-volume growth variance decomposition.
   - Real-issuer precedent in this repository: `evidence/real-issuer` O3 `Marico` discloses domestic volume growth narrative in earnings releases/MDA rather than in Schedule III XBRL, and no uniform statutory standard governs `price-only` vs `price + mix` separation.
9. **Provenance & Reproducibility Characteristics:** Moderate-to-low without an explicit inclusion/edge-case formula: (a) negative total growth or negative volume growth produces `priceContribution > 100%` or `< 0%`; (b) separating pure price increases from premiumization mix is non-uniform across Indian consumer companies.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` operator-asserted local retention from issuer Annual Reports/LODR Reg 30 filings under `IID-PA-01`; `REDISTRIBUTION = NOT_AUTHORISED`). Paid syndicated retail panels (`NielsenIQ`, `Kantar`) are excluded unless licensed.
11. **Methodology Conflicts & Competing Definitions:** (1) Pure price vs price+mix (`(g_rev − g_vol)/g_rev`) when `g_rev ≤ 0`; (2) Domestic/India-only volume growth vs Consolidated `CONSOLIDATED` scope in `mapping.ts`; (3) Multi-category conglomerates (e.g., `ITC`, `HUL`, `Titan`) that do not publish a consolidated aggregate volume growth rate.
12. **Missing Evidence or Unresolved Questions:** Explicit edge-case rule when `revenueGrowth <= 0`, approval of `price+mix` proxy (`(g_rev − g_vol) / g_rev`) vs explicit reported price %, and consolidated-scope threshold.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `SOURCE_CANDIDATE` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D07` / `DG-09`):** Retain `UNMAPPED` fail-closed refusal until Principal fixes a closed `CM_PRICE_CONTRIBUTION_PCT` rubric (defining `price + mix` fallback, negative-growth clamping/refusal, and minimum consolidated-revenue coverage % for multi-segment consumer issuers) OR schedules re-weighting in `sector.consumer` `v2.0.0`.

---

### `W11-P1-030` — `sector.consumer::brandLoyalty` (`Brand loyalty`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-030` · `sector.consumer::brandLoyalty` — Brand loyalty; W10 matrix line `L495`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.consumer` (`ConsumerScoreEngine.ts` L35, L41):
   - Scored via `band('CM-007-brand-loyalty', input.brandLoyalty)` (`<40 → 40`, `40–60 → 60`, `60–80 → 75`, `>80 → 90`).
   - Drives **30% of `quality` pillar** (`quality` weight = `0.25–0.35` → **7.5%–10.5% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical brand-loyalty metric' }`.
   - `IES-013_06_METRIC_LIBRARY.md` & `IES-013_08_FORMULA_LIBRARY.md` (`CF-002`): `"Brand Loyalty = repeat-purchase % (or market-share stability)"`.
   - `IES-013_19_REFERENCE_DATA_SOURCES.md`: cites *"Market/consumer surveys — brand equity, repeat purchase"*.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null`, `scale = 1 = 1 percentage point` (`0–100%`), `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** **Non-observable in statutory financial filings.** Repeat-purchase %, brand equity scores, and household penetration/retention across FMCG/retail/apparel brands are proprietary consumer-panel constructs.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Paid Commercial Syndicated Consumer Panels (Excluded Without Commercial License):** `Kantar Worldpanel`, `NielsenIQ`, `Euromonitor` — prohibited under read-only/local personal-use baseline (`no paid vendor subscriptions assumed`).
   2. **Exceptions only for QSR/DTC loyalty-program issuers:** Occasional voluntary investor-presentation disclosure of loyalty-member repeat order rate (`%`), unstandardized and unavailable for >90% of Indian consumer issuers.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Neither Companies Act, 2013, Ind AS, nor SEBI LODR requires disclosure of brand repeat-purchase rates or consumer loyalty metrics. `ConsumerScoreEngine` golden fixture `CS-001` supplies synthetic `brandLoyalty: 85`.
9. **Provenance & Reproducibility Characteristics:** None across Indian public filings; non-reproducible without proprietary panel subscriptions.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `NOT_APPLICABLE_NO_SOURCE` (`Kantar`/`NielsenIQ` require paid commercial agreements barring redistribution and unauthorized local dataset capture).
11. **Methodology Conflicts & Competing Definitions:** `CF-002` conflates repeat-purchase `%` with market-share stability `%` under a single numeric threshold (`<40 / 40–60 / 60–80 / >80`), yet statutory filings provide neither metric uniformly.
12. **Missing Evidence or Unresolved Questions:** Whether `sector.consumer` `v2.0.0` should replace `brandLoyalty` with an auditable financial proxy (e.g., gross margin / advertising-efficiency ratio) or remove/make optional the survey metric.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `NO_VIABLE_SOURCE_IDENTIFIED` (Source Authority Class: `Tier 5 — No viable source identified`; Rights: `NOT_APPLICABLE_NO_SOURCE`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D08` / `DG-10`):** Retain fail-closed `UNMAPPED` refusal on `1.0.0` (prohibiting fabrication or uncontracted vendor scraping); in `sector.consumer` `v2.0.0`, decommission `brandLoyalty` or replace it with an auditable Ind AS disclosure metric.

---

### `W11-P1-031` — `sector.consumer::marginResilience` (`Margin resilience`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-031` · `sector.consumer::marginResilience` — Margin resilience; W10 matrix line `L496`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.consumer` (`ConsumerScoreEngine.ts` L36, L41):
   - Scored via `band('CM-008-margin-resilience', input.marginResilience)` (`<0.4 → 40`, `0.4–0.6 → 60`, `0.6–0.8 → 75`, `>0.8 → 90`).
   - Drives **30% of `quality` pillar** (`quality` weight = `0.25–0.35` → **7.5%–10.5% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical margin-resilience index' }`.
   - `IES-013_08_FORMULA_LIBRARY.md` (`CF-003`): `"Margin Resilience = margin stability index (volatility-adjusted)"` — **does not specify** the exact formula (`1 − σ / μ`? `min / max`? `1 − ΔGM / ΔCOGS`?), lookback window (`3Y` vs `5Y`), or margin metric (`Gross Margin` vs `EBITDA Margin`)!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = INDEX`, `currency = null`, `scale = 0.0–1.0 index` (golden fixture `CS-001 = 0.85`; bands `0.4 / 0.6 / 0.8`), `basis = DERIVED` or `AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (multi-year annual window ending `asOf`), `freshnessKind = PNL` (200 days).
6. **Observability Classification:** **Derivable in principle from multi-year governed XBRL `LINE_ITEMS`** (`EBITDA`, `REVENUE_FROM_OPERATIONS`, or gross-margin inputs over e.g. 3–5 trailing annual periods), **not** an externally reported figure — blocked solely by missing canonical formula specification and multi-year `DERIVATIONS` support.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (Internal Multi-Year XBRL `LINE_ITEMS` Derivation — pending formula authorization):** e.g., `1 − (σ(EBITDA_Margin_{t..t-4}) ÷ μ(EBITDA_Margin_{t..t-4}))` clamped to `[0, 1]` (note: a stable Indian FMCG issuer with `μ = 22%`, `σ = 1.5%` scores `1 − 1.5/22 = 0.93` → `90`; volatile discretionary with `μ = 12%`, `σ = 4.5%` scores `0.625` → `75`; severe stress `σ = 8%` scores `0.33` → `40`), matching `CS-001 = 0.85` and `0.4/0.6/0.8` bands!
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `IES-013_08_FORMULA_LIBRARY.md` (`CF-003`); `consumer-calibration-1.0.0.json` L11; `LINE_ITEMS` `EBITDA` and `REVENUE_FROM_OPERATIONS` already governed (`V1`).
9. **Provenance & Reproducibility Characteristics:** 100% deterministic and reproducible across governed `W05` datasets once lookback years (`N`), minimum period count (handling IPO/short-history issuers), and exact mathematical formula are codified in `DERIVATIONS`.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION` (if computed solely from governed `W05` `LINE_ITEMS` `EBITDA` and `REVENUE_FROM_OPERATIONS`).
11. **Methodology Conflicts & Competing Definitions:** (1) `EBITDA Margin` stability vs `Gross Margin` pass-through stability; (2) Lookback window (`3Y` vs `5Y`); (3) Formula variant (`1 − CV` vs `1 − Range/Mean` vs `Downside_Capture`); (4) Handling negative mean margin (`μ ≤ 0`).
12. **Missing Evidence or Unresolved Questions:** Exact canonical formula for `CF-003`, required trailing `N` annual periods (`N = 3` or `5`), and behavior when `< N` periods exist in the dataset.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D05` / `DG-07`):** Codify `MARGIN_RESILIENCE_INDEX` formula in `DERIVATIONS` (e.g., `clamp(1 − stddev_pop(EBITDA_MARGIN_PCT, 5Y) / mean(EBITDA_MARGIN_PCT, 5Y), 0, 1)` with fail-closed refusal if `mean <= 0` or `< 3` consecutive consolidated annual periods) and map `sector.consumer::marginResilience → MARGIN_RESILIENCE_INDEX`.

---

### `W11-P1-032` — `sector.consumer::fcfYield` (`Free-cash-flow yield`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-032` · `sector.consumer::fcfYield` — Free-cash-flow yield (`CM-010`); W10 matrix line `L498`; current W10 status: `CONFLICT` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.consumer` (`ConsumerScoreEngine.ts` L45, L52–55):
   - Frozen line: `const capitalEfficiency = r1h2e(this.band('CM-002-revenue-growth', input.fcfYield));`
   - Drives **100% of `capitalEfficiency` pillar** (**10.0% of composite** across all 6 segments).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'NONE', reason: 'no canonical FCF-yield metric; frozen consumption uses revenue-growth bands' }`.
   - **Proven Frozen-Code Defect (`Class C1`):** `ConsumerScoreEngine.ts` L45 routes `input.fcfYield` into **`CM-002-revenue-growth`** (`<2 → 40`, `2–5 → 60`, `5–10 → 75`, `>10 → 90`) instead of a dedicated `CM-010-fcf-yield` band table (notice `consumer-calibration-1.0.0.json` L6–13 omits `CM-010-fcf-yield` altogether!). For `CS-001` golden input (`fcfYield = 4%`, `revenue-growth` bands score `4` as `60`).
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` `OCF − CAPEX` (200-day freshness, `filedAt ≤ asOf`) paired with `asOf` `MarketCap` (`PriceRecord × SHARES_OUTSTANDING`, `≤ 5` trading days per `W12`).
6. **Observability Classification:** Derivable internally from existing `LINE_ITEMS` (`OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE`) and governed `PriceRecord × SHARES_OUTSTANDING` (`FCF ÷ MarketCap × 100` per `IES-013-D08` `CF-005`) **once** engine cross-wiring is fixed in `sector.consumer` `v2.0.0`.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` + `PriceRecord` — post engine fix):** `(OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (Price_asOf × SHARES_OUTSTANDING) × 100`.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `ConsumerScoreEngine.ts` L45; `consumer-calibration-1.0.0.json` L8; `IES-013-D08` `CF-005`; `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md`; `lineItems.ts` (`OPERATING_CASH_FLOW`, `CAPITAL_EXPENDITURE`, `SHARES_OUTSTANDING`).
9. **Provenance & Reproducibility Characteristics:** 100% deterministic once `sector.consumer` `v2.0.0` declares dedicated `CM-010-fcf-yield` bands and `FCF_YIELD_MCAP_PCT` is added to `DERIVATIONS`.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** **Core W10 `CONFLICT` (`Class C1`):** `CM-002-revenue-growth` mis-banding. Secondary (`W12`): Market-Cap denominator (`CF-005`) vs EV denominator, and negative-FCF (`OCF < Capex`) treatment.
12. **Missing Evidence or Unresolved Questions:** Dedicated `CM-010` calibration thresholds (`<2 / 2–4 / 4–7 / ≥7%` vs `2/5/10%`) in `sector.consumer` `v2.0.0` and `W12` alignment for negative FCF.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `LINE_ITEMS` + `PriceRecord`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D01` & `PA-D02` / `DG-01`, `DG-05`):** Retain `CONFLICT` refusal on `1.0.0`; fix `ConsumerScoreEngine` L45 in `sector.consumer` `v2.0.0` with dedicated `CM-010-fcf-yield` bands and bind `W12`-aligned `FCF_YIELD_MCAP_PCT`.

---

### `W11-P1-033` — `sector.consumer::peRatio` (`Price / earnings`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-033` · `sector.consumer::peRatio` — Price / earnings (`CM-004`); W10 matrix line `L503`; current W10 status: `CONFLICT` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.consumer` (`ConsumerScoreEngine.ts` L38, L46):
   - Frozen line: `const sVal = this.band('CM-003-leverage', input.peRatio); const valuation = sVal;`
   - Drives **100% of `valuation` pillar** (**5.0% of composite** across all 6 segments).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'NONE', reason: 'no canonical P/E metric; frozen consumption applies leverage bands' }`.
   - **Proven Frozen-Code Defect (`Class C1`):** `ConsumerScoreEngine.ts` L38 feeds `input.peRatio` into **`CM-003-leverage`** (`<1.5 → 90`, `1.5–2.5 → 75`, `2.5–3.5 → 55`, `>3.5 → 30`, descending)! Every listed Indian consumer issuer trading at `25×–70×` P/E scores the distress leverage floor `30`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = TIMES`, `currency = INR`, `scale = 1 = 1 turn`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` `PROFIT_AFTER_TAX` (`> 0`, 200-day window) paired with `asOf` `MarketCap` (`≤ 5` trading days per `W12`).
6. **Observability Classification:** Derivable internally (`MarketCap ÷ PROFIT_AFTER_TAX`, refusing `PAT ≤ 0` per `L-040`) **only after** `sector.consumer` `v2.0.0` separates `CM-004-valuation` from `CM-003-leverage`.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `PriceRecord` + `LINE_ITEMS` — post engine fix):** `(Price_asOf × SHARES_OUTSTANDING) ÷ PROFIT_AFTER_TAX` (or `Parent Equityholders PAT`, aligned with `W12`).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `ConsumerScoreEngine.ts` L38; `consumer-calibration-1.0.0.json` L12; `L-040` (`l040ValuationZeroSubstitution.test.ts`); `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic once `sector.consumer` `v2.0.0` introduces Consumer-appropriate `P/E` bands (e.g., `<25 / 25–40 / 40–55 / ≥55×` for Indian staples/consumer multiples) and `PE_RATIO_X` is codified in `DERIVATIONS`.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** **Core W10 `CONFLICT` (`Class C1`):** Cross-wired to `CM-003-leverage` (`1.5 / 2.5 / 3.5`). Secondary: `PAT ≤ 0` refusal (`L-040`) and parent-attributable vs total consolidated `PAT`.
12. **Missing Evidence or Unresolved Questions:** Dedicated `CM-004-pe-ratio` calibration thresholds in `sector.consumer` `v2.0.0` (note `CS-001` uses `peRatio = 25`, scoring `30` under `1.0.0`!).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `PriceRecord` + `LINE_ITEMS`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D01` & `PA-D02` / `DG-01`, `DG-05`):** Retain `CONFLICT` refusal on `1.0.0`; fix cross-wiring in `sector.consumer` `v2.0.0` with dedicated `P/E` bands and bind `W12`-aligned `PE_RATIO_X`.

---

### `W11-P1-034` — `sector.consumer::roic` (`Return on invested capital`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-034` · `sector.consumer::roic` — Return on invested capital (`CM-005`); W10 matrix line `L504`; current W10 status: `CONFLICT` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.consumer` (`ConsumerScoreEngine.ts` L44, L52–55):
   - Frozen line: `const profitability = r1h2e(sEb * 0.7 + this.band('CM-002-revenue-growth', input.roic) * 0.3);`
   - Drives **30% of `profitability` pillar** (`profitability` weight = `0.15–0.20` → **4.5%–6.0% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'NONE', reason: 'no canonical ROIC metric; frozen consumption applies revenue-growth bands' }`.
   - **Proven Frozen-Code Defect (`Class C1`):** `ConsumerScoreEngine.ts` L44 routes `input.roic` into **`CM-002-revenue-growth`** (`<2 / 2–5 / 5–10 / >10%`) instead of a dedicated `CM-005-roic` band table! A `10.1%` ROIC receives the maximum `90` score, collapsing discrimination across `12%`–`60%+` ROIC Indian consumer issuers.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (`NOPAT` duration + `Invested Capital` at period-end or 2-point average; closing-balance deviation rule consistent with `W10`), `freshnessKind = BALANCE_SHEET` / `PNL`.
6. **Observability Classification:** Derivable internally from existing `LINE_ITEMS` (`EBIT`, `TAX_EXPENSE`, `PROFIT_BEFORE_TAX`, `TOTAL_EQUITY`, `W07` `grossDebt`, `CASH_AND_EQUIVALENTS`) **only after** `sector.consumer` `v2.0.0` introduces `CM-005-roic` bands and `ROIC_PCT` is added to `DERIVATIONS`.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` — post engine fix):** `NOPAT ÷ Invested Capital × 100` (`NOPAT = EBIT × (1 − Effective Tax Rate)` clamped `[0, 1]`; `Invested Capital = TOTAL_EQUITY + W07 Gross Debt − CASH_AND_EQUIVALENTS`, optionally excluding `CURRENT_INVESTMENTS` if W07-resolved).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `ConsumerScoreEngine.ts` L44; `IES-013-D06` (`CM-005: NOPAT ÷ Invested Capital`); `IID-L038` / `IID-L039` (`CURRENT_INVESTMENTS` & `PREFERENCE_CAPITAL` W07 guards).
9. **Provenance & Reproducibility Characteristics:** 100% deterministic once `Invested Capital` cash-deduction / `CURRENT_INVESTMENTS` W07 dependency and closing-vs-average policy gate are codified.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** **Core W10 `CONFLICT` (`Class C1`):** Cross-wired to `CM-002-revenue-growth` (`2/5/10%`). Secondary: `Invested Capital` operating vs financing deduction (`CASH_AND_EQUIVALENTS` only vs `+ CURRENT_INVESTMENTS` blocked on `KEC L-039`) and closing vs average balance sheet.
12. **Missing Evidence or Unresolved Questions:** Dedicated `CM-005-roic` calibration thresholds (`<10 / 10–18 / 18–30 / ≥30%`) in `sector.consumer` `v2.0.0` and shared `ROIC_PCT` definition matching `W11-P1-017` (`hospitality.roic`).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `LINE_ITEMS`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D01` & `PA-D02` / `DG-01`, `DG-05`):** Retain `CONFLICT` refusal on `1.0.0`; fix cross-wiring in `sector.consumer` `v2.0.0` with dedicated `ROIC` bands and authorize shared `ROIC_PCT` in `DERIVATIONS`.

---

## 8. `sector.industrials` (`IES-014` · `industrials-calibration-1.0.0`)

### `W11-P1-035` — `sector.industrials::archetype` (`Industrials archetype`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-035` · `sector.industrials::archetype` — Industrials archetype; W10 matrix line `L542`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.industrials` (`IndustrialsScoreEngine.ts` L91–98):
   - Reads `this.calibration.archetypeRisk[input.archetype] ?? 1.0` (`oem: 1.2`, `aftermarket: 0.8`, `epc: 1.3`, `distributor: 1.0`, `diversified: 1.0`) and multiplies `w[2]` (`risk` pillar weight) **without renormalizing** the remaining weights!
   - An omitted or unrecognized `archetype` silently defaults to `1.0` inside `IndustrialsScoreEngine` (`risk` weight = `0.15–0.30` of composite), distorting `composite` by `2–6` points for `oem` (`1.2×`), `epc` (`1.3×`), and `aftermarket` (`0.8×`) issuers.
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'the dataset contract has no archetype field' }`.
   - `Issuer` record in `fundamentals/types.ts`: carries `sector` and `subSegment` only, **no `archetype` field** (note that `KEC International` in `evidence/real-issuer/WI8-INDUSTRIALS-KEC-2026-11-07` would be `subsegment = 'eandc'`, `archetype = 'epc'`, triggering `1.3×` risk multiplier!).
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = ENUM` (`oem | aftermarket | epc | distributor | diversified`), `currency = null`, `scale = risk multiplier 0.8–1.3`, `scope = CONSOLIDATED` issuer-level classification.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = STATIC / ANNUAL_REVIEW` (issuer structural business-model attribute, updated on material M&A/re-segmentation, `freshnessKind = PNL` checked annually at `asOf`).
6. **Observability Classification:** Derivable/assignable from audited Ind AS 108 segment-revenue mix and Annual Report business-model description (`revenue > 50%` from EPC turnkey projects → `epc`; equipment manufacturing → `oem`; service/parts → `aftermarket`; trading → `distributor`; no >50% dominant → `diversified`), **not** currently present in `fundamentals` or `OPERATING_METRICS`.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (Audited Ind AS 108 Operating Segment & Annual Report Business Description via `Issuer.archetype` or `IN_ARCHETYPE` enum):** Deterministic threshold classification anchored to consolidated segment revenue breakdown (`50%+` majority rule → `diversified` fallback only when audited segments confirm multi-archetype split).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `industrials-calibration-1.0.0.json` L29–35; `IES-014_05_METHODOLOGY_PRINCIPLES.md` §3 (*Business-model archetypes*); `WI8-INDUSTRIALS-KEC-2026-11-07/README.md` (documenting `KEC International` as an EPC/T&D turnkey contractor); `Ind AS 108 Operating Segments`.
9. **Provenance & Reproducibility Characteristics:** High once a strict `>50% consolidated revenue` rubric is adopted, preventing subjective analyst drift between `oem`, `epc`, and `diversified`.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `W05` local-only operator-asserted issuer classification from Annual Report (`REDISTRIBUTION = NOT_AUTHORISED` for raw source text; derived enum classification storable in governed dataset metadata).
11. **Methodology Conflicts & Competing Definitions:** (1) Pure-play cutoff (`>50%` vs `>60%` vs `>66.7%` revenue) when an OEM also executes EPC substations (`Siemens India`, `ABB India`, `BHEL`); (2) Unrenormalized weight multiplication (`Σw ≠ 1.0` when `archetypeRisk ≠ 1.0`) inside frozen `IndustrialsScoreEngine.ts` L94.
12. **Missing Evidence or Unresolved Questions:** Exact quantitative revenue cutoff separating `oem` vs `epc` vs `aftermarket` vs `diversified`, and choice between schema extension (`Issuer.archetype`) vs enum operating metric (`IN_ARCHETYPE`).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `RIGHTS_UNVERIFIED` [W05 local classification]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D05` / `DG-06`):** Approve a closed, revenue-share classification rubric (`>50%` consolidated Ind AS 108 segment revenue rule, else `diversified`) and authorize adding `archetype` (`oem | aftermarket | epc | distributor | diversified`) to the governed issuer/dataset schema (paired with `W11-P1-043`).

---

### `W11-P1-036` — `sector.industrials::evEbitda` (`EV / EBITDA (mid-cycle)`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-036` · `sector.industrials::evEbitda` — EV / EBITDA (mid-cycle) (`IM-004`); W10 matrix line `L546`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.industrials` (`IndustrialsScoreEngine.ts` L51, L87):
   - Scored via `band('IM-004', input.evEbitda)` (`<8 → 90`, `8–12 → 75`, `12–16 → 60`, `≥16 → 40`, descending).
   - Drives **100% of `valuation` pillar** (`5.0%` in 5 subsegments, **`10.0%` in `diversified`**). Unlike `sector.energy`, `IndustrialsScoreEngine` applies the **correct `IM-004` band table** — zero frozen-engine cross-wiring defect!
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical EV/EBITDA metric; EV requires market data and a W07-guarded net-debt side' }`.
   - `IES-014_08_FORMULA_LIBRARY.md` (`IF-006`): defines `"Normalized EBITDA = mid-cycle EBITDA (not peak/trough); EV/EBITDA_normalized = EV ÷ Normalized EBITDA"` (but does not specify the cycle-averaging period, e.g., `5Y` average EBITDA vs trailing `1Y` EBITDA!).
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = TIMES`, `currency = INR`, `scale = 1 = 1 turn`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (`EBITDA` 200-day freshness, or multi-year mid-cycle `N`-year mean `EBITDA`) paired with `W07` `capital-structure/1.0.0` balance-sheet instant and `asOf` `MarketCap` (`≤ 5` trading days per `W12`).
6. **Observability Classification:** Derivable internally from existing governed `PriceRecord`, `LINE_ITEMS` (`SHARES_OUTSTANDING`, `EBITDA`, `CASH_AND_EQUIVALENTS`, `CURRENT_INVESTMENTS`), and `W07` `buildCapitalStructure` (`grossDebt`), **subject to** fixing `W07` `netDebt` readiness (e.g., `KEC L-039` `CURRENT_INVESTMENTS` missing blocks `netDebt`) and settling trailing vs `N`-year mid-cycle `EBITDA`.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `PriceRecord` + `LINE_ITEMS` + `W07` Capital Structure):** `EV = MarketCap_asOf + W07_NetDebt` (strictly refusing whenever `W07 netDebt` is null/unresolved, e.g., `KEC L-039`!) divided by `EBITDA_trailing` (or `N`-year mid-cycle `EBITDA` average if multi-period dataset exists), refusing `EBITDA ≤ 0` (`L-040`).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `industrials-calibration-1.0.0.json` L10 (`IM-004`); `IES-014-D08` `IF-006`; `IID-L039-KEC-CURRENT-INVESTMENTS-DELTA-2026-11-17.md`; `W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md` §9; `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic and auditable under `W07`/`W12` once `mid-cycle` averaging horizon (`1Y` trailing vs `3Y/5Y` average) and `CURRENT_INVESTMENTS` inclusion are explicitly fixed.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** (1) Trailing `1Y` `EBITDA` vs `3Y`/`5Y` mid-cycle normalized `EBITDA` (`IF-006`); (2) `EV` net-debt dependency on `W07` (`PREFERENCE_CAPITAL` `L-038`, `CURRENT_INVESTMENTS` `L-039`) and non-controlling minority interest; (3) Refusal when `EBITDA ≤ 0` or `EV ≤ 0`.
12. **Missing Evidence or Unresolved Questions:** Principal selection between `1Y` trailing `EBITDA` vs `5Y` average `EBITDA` (for cycle-normalization), plus `NCI` inclusion in `EV` (`W12`).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `READY_FOR_PRINCIPAL_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `PriceRecord` + `LINE_ITEMS` + `W07`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_UNRESOLVED` solely on 1Y trailing vs N-year mid-cycle EBITDA).
    - **Principal Decision Required (`PA-D02` / `DG-05`):** Authorize `W07`-guarded `EV_TO_EBITDA_X` in `DERIVATIONS` (explicitly choosing trailing `1Y` vs `5Y` average EBITDA, refusing missing `CURRENT_INVESTMENTS`/`PREFERENCE_CAPITAL` rather than substituting `0`, and refusing `EBITDA ≤ 0`) and map `sector.industrials::evEbitda → EV_TO_EBITDA_X` (unlocks `1.0.0` with **zero** frozen-engine code change!).

---

### `W11-P1-037` — `sector.industrials::roce` (`Return on capital employed`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-037` · `sector.industrials::roce` — Return on capital employed (`IM-005`); W10 matrix line `L547`; current W10 status: `UNMAPPED` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.industrials` (`IndustrialsScoreEngine.ts` L52, L83, L85):
   - Scored via `band('IM-005', input.roce)` (`<8 → 40`, `8–15 → 60`, `15–25 → 75`, `≥25 → 90`). Notice calibration thresholds **genuinely match `ROCE %`**, unlike `sector.energy`!
   - Drives **20% of `profitability`** (`0.15–0.20` of composite → `3.0%–4.0%`) and **50% of `capitalEfficiency`** (`0.10` of composite → `5.0%`) = **8.0%–9.0% composite weight**.
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical ROCE metric; capital-employed definition is not fixed' }`.
   - `lineItems.ts`: already carries `EBIT`, `TOTAL_ASSETS`, `TOTAL_CURRENT_LIABILITIES`, `TOTAL_EQUITY`, and `W07` `grossDebt` (`V1`/`V2`).
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `basis = DERIVED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (`EBIT` duration aligned to same `periodEnd` balance sheet; closing-balance vs average policy gate per `W10`), `freshnessKind = BALANCE_SHEET` / `PNL`.
6. **Observability Classification:** Immediately derivable internally from existing `V1`/`V2` `LINE_ITEMS` (`EBIT ÷ (TOTAL_ASSETS − TOTAL_CURRENT_LIABILITIES) × 100`, or `EBIT ÷ (TOTAL_EQUITY + W07 Gross Debt) × 100`) with **zero** frozen-engine code modifications once the Principal fixes the `Capital Employed` formula!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` Derivation):** Option A: Pre-tax `EBIT ÷ (TOTAL_ASSETS − TOTAL_CURRENT_LIABILITIES) × 100` (classic Indian Schedule III ROCE = Total Assets minus Current Liabilities, using `V1` `LINE_ITEMS` directly without lease-classification ambiguity because Ind AS 116 lease liabilities split current/non-current consistently); Option B: `EBIT ÷ (TOTAL_EQUITY + W07_GROSS_DEBT) × 100` (pre-tax financing-side capital employed, aligned with `W07`).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `industrials-calibration-1.0.0.json` L12 (`IM-005`); `lineItems.ts` (`EBIT`, `TOTAL_ASSETS`, `TOTAL_CURRENT_LIABILITIES`, `TOTAL_EQUITY`); `W10` `NET_PROFIT_TO_ASSETS_PCT` closing-balance policy gate precedent (`allowClosingBalanceRatioDerivations`).
9. **Provenance & Reproducibility Characteristics:** 100% deterministic from audited XBRL balance sheet & P&L already ingested by `W05`, subject to `allowClosingBalanceRatioDerivations` policy gate (or 2-period average when `t−1` is present).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** (1) `Total Assets − Current Liabilities` vs `Total Equity + Gross Debt` (difference: non-current non-debt liabilities like deferred tax liabilities & long-term customer advances/provisions common in EPC); (2) Pre-tax `EBIT` vs post-tax `NOPAT`; (3) Closing-balance vs 2-point average `Capital Employed`.
12. **Missing Evidence or Unresolved Questions:** Principal selection of `Capital Employed` formula and closing-balance vs 2-point average rule.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `READY_FOR_PRINCIPAL_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `LINE_ITEMS`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_UNRESOLVED` solely on Capital Employed denominator & closing-vs-average rule).
    - **Principal Decision Required (`PA-D02` / `DG-05`):** Authorize canonical `ROCE_PCT` in `DERIVATIONS` (recommend pre-tax `EBIT ÷ (TOTAL_EQUITY + W07 Gross Debt)` or `EBIT ÷ (TOTAL_ASSETS − TOTAL_CURRENT_LIABILITIES)`, refusing denominator `≤ 0` and carrying the declared closing-balance policy gate) and map `sector.industrials::roce → ROCE_PCT`.

---

### `W11-P1-038` — `sector.industrials::backlog` (`Order backlog`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-038` · `sector.industrials::backlog` — Order backlog (`IM-006`); W10 matrix line `L548`; current W10 status: `CONFLICT` (prep classification: `M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.industrials` (`IndustrialsScoreEngine.ts` L53, L79):
   - Scored via `band('IM-006', input.backlog)` (`<1 → 40`, `1–2 → 60`, `2–3 → 75`, `≥3 → 90`).
   - Drives **40% of `growth` pillar** (`growth` weight = `0.15–0.25` → **6.0%–10.0% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'OPERATING_METRIC', metricId: 'IN_ORDER_BOOK' }`.
   - `operatingMetrics.ts` L156: defines `IN_ORDER_BOOK` in `INR_CRORE` (`Open order book`, `range: >= 0`).
   - `IES-014_08_FORMULA_LIBRARY.md` (`IF-002`): explicitly specifies **`Backlog = contracted future revenue; normalized as Backlog ÷ trailing revenue (for banding)`**!
   - **Proven `Class C2` Unit/Normalization Mismatch:** `mapping.ts` has no division derivation converting `IN_ORDER_BOOK (INR_CRORE)` ÷ `REVENUE_FROM_OPERATIONS (INR_CRORE)` into `TIMES` (years of revenue). Notice in `WI8-INDUSTRIALS-KEC-2026-11-07`, KEC explicitly discloses closing order book **`₹36,267 crore`** alongside consolidated FY26 revenue (`~₹21,800+ crore` → `1.66×` = `60` Adequate, vs passing `36,267` which falsely awards `90`!).
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = TIMES`, `currency = INR` (numerator and denominator both `INR_CRORE`), `scale = 1 = 1 year of trailing annual revenue`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (year-end open order book at `periodEnd` divided by same-FY `REVENUE_FROM_OPERATIONS`, `freshnessKind = PNL` / `BALANCE_SHEET` aligned to `periodEnd`).
6. **Observability Classification:** Directly observable in Indian Capital Goods, Defense, Electrical Equipment, and EPC filings (`KEC`, `L&T`, `BHEL`, `HAL`, `BEL`, `Cummins`, `Thermax`, `ABB`), AND **`IN_ORDER_BOOK` ALREADY EXISTS in `OPERATING_METRICS`**! Only the `IN_ORDER_BOOK ÷ REVENUE_FROM_OPERATIONS` `DERIVATIONS` entry is missing. *(Structurally inapplicable for asset-light Transportation/Logistics/Distributors that do not maintain multi-year contracted order books — `NIL_NOT_ZERO`!)*
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (Audited Annual Report MDA / SEBI LODR Reg 30 Investor Presentations + Internal `LINE_ITEMS`):** `IN_ORDER_BOOK (INR_CRORE) ÷ (REVENUE_FROM_OPERATIONS in INR_CRORE)` — requiring `IN_ORDER_BOOK` to be normalized to consolidated order book excluding L1 (not-yet-awarded) pipeline unless explicitly defined.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `IES-014-D08` `IF-002`; `operatingMetrics.ts` L156 (`IN_ORDER_BOOK`); `WI8-INDUSTRIALS-KEC-2026-11-07/README.md` §7 (`order book ₹36,267 crore` — explicitly noting `IN_ORDER_BOOK` is already defined in `OPERATING_METRICS`); Ind AS 115 para 120 (*Transaction price allocated to remaining performance obligations*).
9. **Provenance & Reproducibility Characteristics:** Deterministic once `LINE_ITEMS` scale (`INR` vs `INR_CRORE` unit conversion factor) and L1-excluded contracted order-book definition are codified.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only operator transcription from issuer Annual Reports/Reg 30 filings under `IID-PA-01`; `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** (1) `Class C2` level (`INR_CRORE`) vs ratio (`TIMES`) resolved by `DERIVATIONS`; (2) Contracted firm order book vs "order book + L1 lowest-bidder pipeline"; (3) Inapplicability to non-order-book Industrials subsegments (`transportation`, `distributor`).
12. **Missing Evidence or Unresolved Questions:** Principal ratification of `IN_BACKLOG_TO_REVENUE_X = IN_ORDER_BOOK / REVENUE_FROM_OPERATIONS` (excluding L1 pipeline, verifying `INR` vs `INR_CRORE` unit scaling) and `NOT_APPLICABLE` rule for `transportation` / `distributor` subsegments.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation`; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `CONFLICT_REQUIRES_DECISION` — pure `Class C2` unit-bridge fixable **without touching frozen `sector.industrials` `1.0.0`**).
    - **Principal Decision Required (`PA-D03` & `PA-D06` / `DG-02`, `DG-04`):** Add `IN_BACKLOG_TO_REVENUE_X = IN_ORDER_BOOK ÷ REVENUE_FROM_OPERATIONS_CRORE` to `DERIVATIONS` (firm contracted order book ex-L1 only), re-map `sector.industrials::backlog` from raw `OPERATING_METRIC` to `DERIVATION`, and enforce `NOT_APPLICABLE` refusal for subsegments without contracted backlogs.

---

### `W11-P1-039` — `sector.industrials::aftermarketShare` (`Aftermarket share`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-039` · `sector.industrials::aftermarketShare` — Aftermarket share (`IM-008`); W10 matrix line `L550`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.industrials` (`IndustrialsScoreEngine.ts` L55, L72–76):
   - Scored via `band('IM-008', input.aftermarketShare)` (`<15 → 40`, `15–30 → 60`, `30–50 → 75`, `≥50 → 90`).
   - Drives **40% of `quality` pillar** (`quality` weight = `0.20–0.30` → **8.0%–12.0% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical aftermarket-share metric' }`.
   - `IES-014_08_FORMULA_LIBRARY.md` (`IF-003`): `Aftermarket % = Services/Aftermarket Revenue ÷ Total Revenue`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null`, `scale = 1 = 1 percentage point` (`0–100%`), `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Partially/unevenly observable under **Ind AS 115 para 114 & Ind AS 108**: Indian capital-goods/defense OEMs (`Siemens`, `ABB`, `Cummins`, `Thermax`, `HAL`, `BEML`) sometimes report *Sale of Services + Spares* vs *Sale of Products* in Revenue Note, whereas EPC contractors (`KEC`, `Kalpataru`) typically report only construction/erection contracts (`0%` aftermarket or unsplit O&M services).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (Audited Consolidated Ind AS 115 `Revenue from Operations` Note — "Sale of Services" + "Spares/Aftermarket" disaggregation):** Observable only where Note explicitly breaks out recurring service/maintenance/spares revenue (`Sale of Services` alone understates OEM spares sold as products!).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Ind AS 115 para 114 (disaggregated revenue categories in audited Financial Statements); Indian Schedule III Division II P&L Note (*Sale of Products*, *Sale of Services*, *Other Operating Revenues*); `IES-014-D08` `IF-003`.
9. **Provenance & Reproducibility Characteristics:** Moderate where Note explicitly labels `Service + Spares`; low for mixed industrial conglomerates where spare parts are bundled inside `Sale of Products` without separate disclosure.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only operator transcription from issuer Annual Report Notes; `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** (1) Pure `Sale of Services` vs `Services + Spare Parts`; (2) `NIL_NOT_ZERO` distinction between true `0%` (e.g., pure-play EPC with zero O&M contract revenue confirmed by exhaustive Note sum) vs undisclosed spares bundled in product sales (`MISSING`, never `0`).
12. **Missing Evidence or Unresolved Questions:** Closed inclusion rubric defining whether `Sale of Services` alone qualifies when `Spares` is unsplit, and whether pure `epc` / `transportation` issuers get `NIL_BY_DISCLOSURE` vs `NOT_APPLICABLE` in `v2.0.0`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `SOURCE_CANDIDATE` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D07` / `DG-09`):** Define closed Ind AS 115 Note inclusion rubric for `IN_AFTERMARKET_SHARE_PCT` (`Service + Disclosed Spares ÷ Revenue from Operations`, refusing unsplit product-bundled issuers rather than coercing to `0`), or schedule segment-conditional optionality in `sector.industrials` `v2.0.0`.

---

### `W11-P1-040` — `sector.industrials::fcfYield` (`Free-cash-flow yield`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-040` · `sector.industrials::fcfYield` — Free-cash-flow yield (`IM-009`); W10 matrix line `L551`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.industrials` (`IndustrialsScoreEngine.ts` L56, L85):
   - Scored via `band('IM-009', input.fcfYield)` (`<3 → 40`, `3–6 → 60`, `6–10 → 75`, `≥10 → 90`). Zero frozen-engine defect!
   - Drives **50% of `capitalEfficiency` pillar** (`0.10` of composite across all 6 subsegments → **5.0% composite weight**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical FCF-yield metric' }`.
   - `IES-014_08_FORMULA_LIBRARY.md` (`IF-005`): `FCF Yield = Free Cash Flow ÷ Market Cap`.
   - `lineItems.ts`: already governs `OPERATING_CASH_FLOW`, `CAPITAL_EXPENDITURE`, and `SHARES_OUTSTANDING`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `basis = DERIVED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (`OCF − CAPEX`, 200-day freshness, `filedAt ≤ asOf`) paired with `asOf` `MarketCap` (`PriceRecord × SHARES_OUTSTANDING`, `≤ 5` trading days per `W12`).
6. **Observability Classification:** Immediately derivable internally from existing `V1` `LINE_ITEMS` + governed `PriceRecord` (`(OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ MarketCap × 100`) with **zero** frozen-engine changes.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` + `PriceRecord`):** `(OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (Price_asOf × SHARES_OUTSTANDING) × 100`.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `IES-014-D08` `IF-005`; `industrials-calibration-1.0.0.json` L16; `lineItems.ts`; `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic across all governed Indian issuers once `W12` Market-Cap calculation and Ind AS 116 lease principal-payment handling (if adjusted vs raw `OCF − Capex`) are ratified.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** (1) `Market Cap` (`IF-005`) vs `EV` (the former avoids `W07 netDebt` refusal on `KEC L-039`!); (2) Negative FCF (`OCF < CAPEX` during heavy capex cycle — valid negative `%` landing in `<3 → 40`, vs refusal); (3) Ind AS 116 lease principal repayments appearing in Financing Cash Flow rather than `OCF`.
12. **Missing Evidence or Unresolved Questions:** Principal confirmation of `FCF = OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE`, `MarketCap` denominator per `IF-005`, and negative-FCF validity (`<3% → 40`).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `READY_FOR_PRINCIPAL_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `LINE_ITEMS` + `PriceRecord`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_UNRESOLVED` solely on lease-payment adjustment & negative-FCF band mapping).
    - **Principal Decision Required (`PA-D02` / `DG-05`):** Authorize cross-sector `FCF_YIELD_MCAP_PCT` in `DERIVATIONS` (`100 × (OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (Price_asOf × SHARES_OUTSTANDING)`, allowing finite negative yield into `<3` band per `W12` alignment) and map `sector.industrials::fcfYield → FCF_YIELD_MCAP_PCT`.

---

### `W11-P1-041` — `sector.industrials::orderGrowth` (`Order growth`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-041` · `sector.industrials::orderGrowth` — Order growth (`IM-010`); W10 matrix line `L552`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.industrials` (`IndustrialsScoreEngine.ts` L57, L79):
   - Scored via `band('IM-010', input.orderGrowth)` (`<0 → 40`, `0–5 → 60`, `5–10 → 75`, `≥10 → 90`).
   - Drives **35% of `growth` pillar** (`0.15–0.25` of composite → **5.25%–8.75% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical order-growth metric' }`.
   - `IES-014_08_FORMULA_LIBRARY.md` (`IF-004`): `Order Growth = (New Orders(t) − New Orders(t−1)) ÷ New Orders(t−1)`.
   - `operatingMetrics.ts`: includes `IN_ORDER_BOOK` and `IN_BOOK_TO_BILL`, **neither** `IN_ORDER_INTAKE` nor `IN_ORDER_GROWTH_PCT`!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR` (YoY growth of `INR_CRORE` annual order inflow), `scale = 1 = 1 percentage point`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (requiring two consecutive annual `IN_ORDER_INTAKE` periods `t` and `t−1`, both `filedAt ≤ asOf`), `freshnessKind = PNL` (200 days).
6. **Observability Classification:** Observable in Annual Report MDA / SEBI LODR Reg 30 investor presentations for Indian EPC/Capital-Goods/Defense issuers (`KEC` FY26 order intake `₹25,280 cr` in `WI8`), **provided** two consecutive annual periods are transcribed (`S4-R6` specifically noted that KEC's single FY26 presentation omitted FY25 intake, blocking derivation from a 1-year snapshot!). Structurally inapplicable to `transportation` / `distributor` subsegments.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (Two-Period Derivation over Governed `IN_ORDER_INTAKE` from Audited Annual Reports / Reg 30 Filings):** `(IN_ORDER_INTAKE_t − IN_ORDER_INTAKE_{t-1}) ÷ IN_ORDER_INTAKE_{t-1} × 100` (`IN_ORDER_INTAKE_{t-1} > 0`). Notice adding `IN_ORDER_INTAKE` also allows cross-validating `IN_BOOK_TO_BILL = IN_ORDER_INTAKE ÷ REVENUE`!
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `IES-014-D08` `IF-004`; `IID-S4-R6-OPERATING-METRICS-2026-11-18.md` §4 (`KEC` order intake `₹25,280 cr`); `WI8-INDUSTRIALS-KEC-2026-11-07/README.md` §7.
9. **Provenance & Reproducibility Characteristics:** Deterministic across two consecutive governed annual periods; lumpy single mega-order spikes create volatile YoY growth (`±50%`), which lands unambiguously in `<0` or `≥10`.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only operator transcription from issuer Annual Reports/Reg 30 filings under `IID-PA-01`; `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** (1) Gross new order inflows vs net order inflows (after cancellations/scope reductions); (2) Single-year dataset gap (`KEC S4-R6` requires `t−1` historical backfill); (3) Inapplicability to `transportation` / `distributor` subsegments.
12. **Missing Evidence or Unresolved Questions:** Authorization of `IN_ORDER_INTAKE` (`INR_CRORE`, net of cancellations if disclosed) and two-period YoY `IN_ORDER_GROWTH_PCT` in `DERIVATIONS` + `NOT_APPLICABLE` rule for non-order-book subsegments.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `RIGHTS_UNVERIFIED` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation`; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `METHODOLOGY_UNRESOLVED` on net-vs-gross inflows & multi-period rule).
    - **Principal Decision Required (`PA-D06` / `DG-04`, `DG-05`):** Add `IN_ORDER_INTAKE` (`INR_CRORE`, consolidated annual new orders) to `OPERATING_METRICS`, authorize two-period `IN_ORDER_GROWTH_YOY_PCT` in `DERIVATIONS`, and enforce `NOT_APPLICABLE` refusal for `transportation`/`distributor` issuers.

---

### `W11-P1-042` — `sector.industrials::projectRiskExposure` (`Project risk exposure`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-042` · `sector.industrials::projectRiskExposure` — Project risk exposure (`IM-012`); W10 matrix line `L554`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.industrials` (`IndustrialsScoreEngine.ts` L59, L81):
   - Scored via `band('IM-012', input.projectRiskExposure)` (`<15 → 90`, `15–30 → 75`, `30–50 → 60`, `≥50 → 40`, descending — lower exposure is safer).
   - Drives **30% of `risk` pillar** (`0.15–0.30` of composite, scaled up by `archetypeRisk = 1.3` for `epc` / `1.2` for `oem` → **4.5%–11.7% effective composite weight**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical project-risk metric' }`.
   - `IES-014_06_METRIC_LIBRARY.md`: defines `IM-012` as `"EPC/project share of revenue"`; `mapping.ts` specifies `"Share of revenue exposed to fixed-price / project risk"`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null`, `scale = 1 = 1 percentage point` (`0–100%`), `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days).
6. **Observability Classification:** **Not uniformly observable in Indian statutory financial statements.** While Ind AS 115 para 113–115 requires separating revenue recognized *over time* vs *at a point in time*, Indian companies report turnkey EPC, construction, and engineering **contract-pricing type (fixed-price lump-sum vs cost-plus / item-rate with pass-through escalation)** inconsistently and almost never as an exact consolidated revenue `%`.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Weak Proxy Only (Not Equivalent): Ind AS 115 `"Revenue recognised over time"` ÷ Total Revenue** — fails to separate low-risk cost-plus / pass-through / AMC over-time service contracts from high-risk fixed-price turnkey EPC!
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Ind AS 115 para 114–115; `IES-014_06_METRIC_LIBRARY.md` (`IM-012`); `industrials-golden-reference-1.0.0.json` (`IN-001` synthetic `projectRiskExposure = 20`). No uniform Indian statutory table reports fixed-price vs variable-price EPC revenue %.
9. **Provenance & Reproducibility Characteristics:** Low/non-reproducible across Indian industrials: `L&T` and `KEC` occasionally give order-book mix (fixed-price vs escalation-linked) in investor calls, not revenue mix in audited financial statements.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `NOT_APPLICABLE_NO_SOURCE` (no standardized regulatory or filing series).
11. **Methodology Conflicts & Competing Definitions:** `EPC/project share of revenue` (`IES-014-D06`) vs `fixed-price contract share of revenue` (`mapping.ts`) vs `unindexed order-book share`; using Ind AS 115 "over-time revenue" penalizes low-risk recurring O&M contracts identically to risky fixed-price EPC.
12. **Missing Evidence or Unresolved Questions:** Whether `sector.industrials` `v2.0.0` should replace `IM-012` with an observable balance-sheet contract-risk metric (`Contract Assets / Unbilled Revenue ÷ Revenue` or `Receivables + Unbilled Days`) or restrict `IM-012` to `epc` segment with explicit `NIL_NOT_ZERO` rules.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `NO_VIABLE_SOURCE_IDENTIFIED` (Source Authority Class: `Tier 5 — No viable source identified`; Rights: `NOT_APPLICABLE_NO_SOURCE`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D08` / `DG-10`):** Retain fail-closed `UNMAPPED` refusal under `1.0.0` (never default `projectRiskExposure` to `0` or equate "over-time" O&M with fixed-price risk); in `sector.industrials` `v2.0.0`, replace `IM-012` with an auditable Ind AS 115 metric (e.g., `Unbilled Revenue / Contract Assets %`) or reweight `risk` pillar.

---

## 9. `sector.technology` (`IES-015` · `technology-calibration-1.0.0`)

### `W11-P1-043` — `sector.technology::archetype` (`Technology archetype`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-043` · `sector.technology::archetype` — Technology archetype; W10 matrix line `L594`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.technology` (`TechnologyMetrics.ts` L16–17, L72; `TechnologyScoreEngine.ts` L74, L91–96):
   - Reads `this.calibration.archetypeRisk[archetype] ?? 1.0` across 9 values: `license: 1.1`, `subscription: 0.8`, `usage-based: 0.9`, `transaction-platform: 0.9`, `hardware: 1.2`, `foundry-manufacturing: 1.3`, `services-project: 1.1`, `managed-services: 0.9`, `hybrid: 1.0` (if `hybrid`, `TechnologyMetricsEvaluator.resolve` uses `input.hybridDominant ?? 'hybrid'`).
   - Multiplies `w[2]` (`risk` pillar weight `0.15–0.30`) **without renormalizing** remaining weights (`0.8×` to `1.3×`), altering `composite` for real issuers like **Infosys (`INFY`)**.
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'the dataset contract has no archetype field' }`.
   - `evidence/real-issuer/REL-1-INFOSYS-2026-11-06`: Infosys (`IN:CIN:L85110KA1981PLC013115`) is the sole target of `09-w11-execution.ps1` and currently fails `archetype` with `FIELD_SOURCE_UNSUPPORTED` (alongside `subsegment` `SELECTOR_UNRESOLVED` because `issuers.csv` `subSegment = null`!).
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = ENUM` (9-member closed union + optional `hybridDominant`), `currency = null`, `scale = risk multiplier 0.8–1.3`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = STATIC / ANNUAL_REVIEW` (updated on M&A/business-model shift, `freshnessKind = PNL`).
6. **Observability Classification:** Assignable from audited Ind AS 108 / Annual Report business-model & contract-type disclosures (`Time-and-Material / Fixed-Price Project` vs `Managed Services / Multi-Year Annuity` vs `SaaS Subscription` vs `Transaction Platform`), **provided** a deterministic revenue-share rubric separates `services-project` (`1.1`), `managed-services` (`0.9`), and `hybrid` (`1.0`).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (Audited Annual Report / Form 20-F Contract & Revenue Disaggregation via `Issuer.archetype` or `TM_ARCHETYPE`):** For Indian IT Services (`Infosys`, `TCS`, `Wipro`, `HCLTech`), audited Annual Report / Form 20-F distinguishes *Fixed-Price / Time-and-Materials project* vs *Managed Services / Annuity* vs *Software Products/Platforms* (`Infosys` FY24 Form 20-F & Annual Report explicitly report Fixed-Price `%` vs Time-and-Materials `%` and Software/Platform `%`, or multi-model `hybrid`!).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `technology-calibration-1.0.0.json` L32–42; `TechnologyMetrics.ts` L16–17, L72; `REL-1-INFOSYS-2026-11-06` (`w11IssuerEngineExecution.test.ts` L152); `Ind AS 115` / `Form 20-F` contract disaggregation.
9. **Provenance & Reproducibility Characteristics:** High once a strict `>50% consolidated revenue` + `hybridDominant` rule is adopted; without it, two operators can legitimately label `Infosys` either `services-project` (`1.1×` risk) or `managed-services` (`0.9×`) or `hybrid` (`1.0×`), changing composite!
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `W05` local-only operator classification from issuer filings (`REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** (1) Threshold separating `services-project` vs `managed-services` vs `hybrid` when Indian IT Services firms bundle multi-year managed-service contracts under Fixed-Price billing; (2) Schema location (`Issuer` roster record vs `OPERATING_METRICS`); (3) Unrenormalized weight multiplication in `TechnologyScoreEngine.ts` L91.
12. **Missing Evidence or Unresolved Questions:** Objective threshold table mapping all 9 enum values (and `hybridDominant`) to audited Ind AS 115 / Annual Report revenue splits, plus dataset-contract extension.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `RIGHTS_UNVERIFIED` [W05 local classification]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D05` / `DG-06`):** Codify the objective revenue-mix rubric across all 9 `Technology` archetypes (paired with `W11-P1-035`) and authorize `archetype` (plus optional `hybridDominant`) in the governed dataset schema.

---

### `W11-P1-044` — `sector.technology::evRevenue` (`EV / revenue`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-044` · `sector.technology::evRevenue` — EV / revenue (`TM-004`); W10 matrix line `L599`; current W10 status: `UNMAPPED` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.technology` (`TechnologyScoreEngine.ts` L85, L105):
   - Scored via `band(subsegment, 'TM-004', input.evRevenue)` (`<8 → 90`, `8–12 → 75`, `12–16 → 60`, `≥16 → 40`, descending). Note: `technology-calibration-1.0.0.json` L43–54 defines **no** subsegment override for `TM-004`, so **every subsegment** — including `it-services` (`TE-002`!), `semiconductors`, and `electronics-hardware` — uses the exact same `8 / 12 / 16` thresholds!
   - Drives **100% of `valuation` pillar** (`5.0%` of composite across all 9 subsegments).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: "the field’s denominator is not declared; EV needs market data and a guarded net-debt side" }`.
   - `IES-015_06_METRIC_LIBRARY.md`: labels `TM-004` `"EV/Revenue (growth) or EV/EBITDA (lower better in cyclical/mature)"` **while `technology-calibration-1.0.0.json` L11 applies one single `8 / 12 / 16` table (`EV/Revenue` growth-software scale)**! Note that in `technology-golden-reference-1.0.0.json`, `TE-002` IT Services has `evRevenue: 10`, which equals an `EV/EBITDA` or `EV/Revenue` multiple ambiguous between `5–8× EV/Revenue` vs `15–20× EV/EBITDA` for Indian IT Services (`INFY`).
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = TIMES`, `currency = INR`, `scale = 1 = 1 turn`, `basis = DERIVED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (`REVENUE_FROM_OPERATIONS` or `EBITDA`, 200-day freshness) paired with `W07` `capital-structure/1.0.0` balance-sheet instant and `asOf` `MarketCap` (`≤ 5` trading days per `W12`).
6. **Observability Classification:** Derivable internally from existing `LINE_ITEMS`, governed `PriceRecord`, and `W07` `buildCapitalStructure` (`netDebt` — **blocked whenever `CURRENT_INVESTMENTS` or `PREFERENCE_CAPITAL` is missing/unresolved**, making `W07` verification on `Infosys` critical!) **once** Principal fixes whether `TM-004` means `EV/Revenue` everywhere in `1.0.0` or branches by `subsegment` in `v2.0.0`.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `PriceRecord` + `LINE_ITEMS` + `W07` Net Debt):** `(MarketCap_asOf + W07_NetDebt) ÷ REVENUE_FROM_OPERATIONS` (`EV/Revenue` matching `8 / 12 / 16` table) OR `EV ÷ EBITDA` for cyclical/mature subsegments (`it-services`, `semiconductors`, `electronics-hardware`) under a `v2.0.0` calibration override.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `IES-015-D06` (`TM-004`); `technology-calibration-1.0.0.json` L11 & L43–54; `TechnologyMetrics.ts` L23; `W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic under `W07` + `W12` once denominator (`REVENUE_FROM_OPERATIONS` vs `EBITDA`) per `subsegment` is unambiguously fixed. Note: Indian cash-rich IT Services (`Infosys`, `TCS`) have **net cash** (`MarketCap + GrossDebt − Cash − CurrentInvestments < MarketCap`); `EV` requires valid `CURRENT_INVESTMENTS` under `W07` (otherwise `netDebt = null` fails closed!).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** (1) `IES-015-D06` allows `EV/Revenue` OR `EV/EBITDA` by subsegment without mapping which subsegment uses which denominator in `technology-calibration-1.0.0.json`; (2) `EV` net-cash deduction requires resolved `CURRENT_INVESTMENTS` (`W07`).
12. **Missing Evidence or Unresolved Questions:** Principal selection: bind `EV_TO_REVENUE_X` across all subsegments under `1.0.0` (consistent with `8/12/16` bands, or note that Indian IT services at `4–7× EV/Revenue` uniformly score `90`) vs create subsegment-specific `EV/EBITDA` `calibratedBandTables` in `sector.technology` `v1.1.0`/`v2.0.0`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `READY_FOR_PRINCIPAL_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `PriceRecord` + `LINE_ITEMS` + `W07`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_UNRESOLVED` solely on `EV/Revenue` vs subsegment `EV/EBITDA` denominator rule).
    - **Principal Decision Required (`PA-D02` / `DG-05`):** Explicitly choose between (a) binding `W07`-guarded `EV_TO_REVENUE_X` uniformly for `TM-004` (`1.0.0`-compatible without engine change) or (b) splitting `TM-004` into `EV_TO_EBITDA_X` for mature/cyclical subsegments (`it-services`, `semiconductors`, `electronics-hardware`) via a versioned calibration `v1.1.0`/`v2.0.0`.

---

### `W11-P1-045` — `sector.technology::fcfYield` (`Free-cash-flow yield`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-045` · `sector.technology::fcfYield` — Free-cash-flow yield (`TM-005`); W10 matrix line `L600`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.technology` (`TechnologyScoreEngine.ts` L84, L105):
   - Scored via `band(subsegment, 'TM-005', input.fcfYield)` (`<2 → 40`, `2–4 → 60`, `4–7 → 75`, `≥7 → 90`). Zero frozen-engine defect!
   - Drives **100% of `capitalEfficiency` pillar** (**10.0% of composite** across all 9 subsegments).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical FCF-yield metric' }`.
   - `IES-015_06_METRIC_LIBRARY.md`: `TM-005 = FCF ÷ market cap`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `basis = DERIVED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (`OCF − CAPEX`, 200-day freshness) paired with `asOf` `MarketCap` (`≤ 5` trading days per `W12`).
6. **Observability Classification:** Immediately derivable internally from existing `V1` `LINE_ITEMS` (`OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE`) and `PriceRecord × SHARES_OUTSTANDING` with **zero** frozen-engine changes.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` + `PriceRecord`):** `(OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (Price_asOf × SHARES_OUTSTANDING) × 100`.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `IES-015-D06` (`TM-005`); `technology-calibration-1.0.0.json` L12; `REL-1-INFOSYS-2026-11-06` (`OPERATING_CASH_FLOW`, `CAPITAL_EXPENDITURE`, `SHARES_OUTSTANDING` present in `LINE_ITEMS`); `W12`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic under `W12` alignment (`MarketCap` avoids `W07` `netDebt` uncertainty, unlike `EV`).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** Ind AS 116 lease principal payments vs standard `OCF − CAPEX` (for cash-rich Indian IT services like `INFY`, difference is `< 0.2%` of Market Cap); capitalized intangible/software additions already included in `CAPITAL_EXPENDITURE` when extracted consistently from Cash Flow from Investing (`Purchase of PPE + Intangibles`).
12. **Missing Evidence or Unresolved Questions:** Principal ratification of `FCF_YIELD_MCAP_PCT` (`(OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ MarketCap × 100`) and `CAPITAL_EXPENDITURE` scope (`PPE + Intangibles`).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `READY_FOR_PRINCIPAL_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `LINE_ITEMS` + `PriceRecord`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_UNRESOLVED` solely on `CAPEX` PPE+Intangibles & negative-FCF edge policy).
    - **Principal Decision Required (`PA-D02` / `DG-05`):** Authorize cross-sector `FCF_YIELD_MCAP_PCT` in `DERIVATIONS` and map `sector.technology::fcfYield → FCF_YIELD_MCAP_PCT` (unlocks **10.0%** of `sector.technology` with zero engine code change).

---

### `W11-P1-046` — `sector.technology::grossMargin` (`Gross margin`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-046` · `sector.technology::grossMargin` — Gross margin (`TM-008`); W10 matrix line `L603`; current W10 status: `UNMAPPED` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.technology` (`TechnologyScoreEngine.ts` L80, L83, L106):
   - Scored via `band(subsegment, 'TM-008', input.grossMargin)` (baseline `<30 → 40`, `30–50 → 60`, `50–70 → 75`, `≥70 → 90`; `semiconductors` override `<20 → 35`, `20–35 → 55`, `35–50 → 75`, `≥50 → 90`).
   - Drives **30% of `quality` pillar** (`0.20–0.30` of composite → `6.0%–9.0%`) and **50% of `profitability` pillar** (`0.10–0.25` of composite → `5.0%–12.5%`) = **11.0%–21.5% composite weight** (`17.5%` in `it-services`!).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical gross-margin metric and no unambiguous COGS composition' }`.
   - `IES-015_08_FORMULA_LIBRARY.md` (`TF-003`): `Gross Margin = Gross Profit ÷ Revenue`.
   - `lineItems.ts`: **does not carry `COST_OF_REVENUE` or `GROSS_PROFIT`**!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `basis = AS_FILED` or `DERIVED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** **Structural Indian Ind AS Schedule III asymmetry!** Under Schedule III Division II (P&L *by nature of expense*), Indian companies do **not** present a `Cost of Goods Sold` / `Gross Profit` subtotal on the face of the Ind AS Statement of Profit and Loss (unlike US GAAP / Form 20-F *by function of expense*):
   - **Product/Hardware/Semis issuers** (`Kaynes`, `Dixon`, `Syrma`) report `Cost of materials consumed + Purchase of stock-in-trade + Changes in inventories`, excluding direct manufacturing wages/power.
   - **IT Services & Software/Platform issuers** (`Infosys`, `TCS`, `Wipro`, `KPIT`, `Zomato`, `Policybazaar`) either report `Cost of technical sub-contractors / third-party items` in Schedule III *without separating delivery employee cost from SG&A employee cost* — **or** report functional `Cost of sales` / `Gross Profit` **only in Form 20-F / IFRS supplementary statements or Investor Fact Sheets** (e.g., Infosys discloses exact `Gross Profit = Revenue − Cost of sales` of `~30.1%` in Form 20-F / Annual Report IFRS summary, matching `TE-002 = 32%`!).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (Audited IFRS/US-GAAP Supplemental Functional P&L or Audited Financial Statement Note / MDA):** Where the issuer publishes audited functional `Gross Profit` / `Cost of Sales` (e.g. Form 20-F / IFRS Fact Sheet for `Infosys`, `Wipro`), or audited Schedule III `Cost of Materials + Purchases + Inventory Changes` for pure hardware/semiconductor OEMs (`electronics-hardware`, `semiconductors`), mapped to a closed `TM_GROSS_MARGIN_PCT` rubric!
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** MCA Companies (Indian Accounting Standards) Rules Schedule III Division II (*Statement of Profit and Loss by nature of expense*); `mapping.ts` L603 (`"cost of materials, purchases and inventory changes do not compose a service gross margin"`); `IES-015-D08` `TF-003`; Infosys Annual Report / Form 20-F functional `Cost of sales` (`~69.9%` of revenue → `30.1%` Gross Margin).
9. **Provenance & Reproducibility Characteristics:** High **only** if a subsegment-aware inclusion rubric explicitly lists what constitutes Cost of Revenue (explicit audited `Gross Profit` where published; `Materials + Purchases + ΔInv` strictly for `hardware`/`semis` only; **never** deriving service gross margin from materials lines!).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only operator transcription from Form 20-F / Annual Report / MDA where explicit `Gross Profit` is reported; `AUTHORIZED_INTERNAL_DERIVATION` only if `LINE_ITEMS V4` adds `COST_OF_REVENUE` for product issuers).
11. **Methodology Conflicts & Competing Definitions:** Equating `Materials + Inventory` (`~1–3%` for IT services!) with service `Cost of Sales` (`~65–70%` delivery payroll + subcontractors + software!) would falsely yield **`98%` Gross Margin** for `Infosys` (`→ 90`), destroying validity! Even between IT firms, treatment of `D&A` of delivery centers/cloud hosting inside `Cost of Revenue` varies.
12. **Missing Evidence or Unresolved Questions:** Principal authorization of a subsegment-aware `TM_GROSS_MARGIN_PCT` rubric (`Audited functional Gross Profit` required for services/SaaS/platforms; `LINE_ITEMS` materials-COGS only for hardware/semis, or `NOT_COMPUTABLE` refusal when functional Cost of Sales is omitted).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `RIGHTS_UNVERIFIED` [W05 filing/Form 20-F]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D05` / `DG-07`):** Define a strict subsegment-aware `TM_GROSS_MARGIN_PCT` inclusion rubric (requiring audited functional `Gross Profit ÷ Revenue` for `it-services`, `software-saas`, `digital-platforms`, `internet-consumer-tech`, `cybersecurity`, `data-infrastructure`, `tech-enabled-services`, prohibiting materials-only derivation for services) and add `TM_GROSS_MARGIN_PCT` to `OPERATING_METRICS`.

---

### `W11-P1-047` — `sector.technology::rdIntensity` (`R&D intensity`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-047` · `sector.technology::rdIntensity` — R&D intensity (`TM-009`); W10 matrix line `L604`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.technology` (`TechnologyScoreEngine.ts` L81, L106):
   - Scored via **inherently 3-band** `TM-009` (`<5 → 40`, `5–10 → 60`, `≥10 → 75`, capped at `75` per `IES-015-D06` v1.1!).
   - Drives **25% of `growth` pillar** (`0.15–0.30` of composite → **3.75%–7.50% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical R&D metric or line item' }`.
   - `IES-015_08_FORMULA_LIBRARY.md` (`TF-004`): `R&D Intensity = R&D Expense ÷ Revenue`.
   - `lineItems.ts`: **does not include `RD_EXPENSE`**.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Partially observable under two conflicting Indian legal frameworks:
   - **Ind AS 38 paragraph 126** (*Intangible Assets*): mandates disclosure of *"the aggregate amount of research and development expenditure recognised as an expense during the period"* in the **Consolidated** financial statement notes — **when material**.
   - **Companies (Accounts) Rules, 2014 Rule 8(3)(B)(iv)** (Form B of Board's Report): mandates disclosure of Capital + Recurring R&D expenditure, **but Rule 8(1) explicitly binds the Board's Report to Standalone entity accounts** (`"prepared based on standalone financial statements of the company"`), contradicting W10's `CONSOLIDATED only` scope gate!
   - **SEBI LODR Reg 34(2)(f) BRSR Principle 2 (Essential Indicator 1):** discloses `% of R&D and capital expenditure investments in specific technologies to improve environmental and social impacts` — a narrow ESG share, **not** total commercial R&D intensity!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (Audited Consolidated Ind AS 38 para 126 Note / Form 20-F Research & Development Line Item):** Where disclosed in consolidated accounts (e.g., `Infosys`, `Tata Elxsi`, `KPIT`, `Quick Heal`), giving Consolidated `Expensed R&D` (plus optional capitalized product-development disclosure in Intangibles note).
   2. **Board's Report Form B (Rule 8(3)(B)(iv)) — Standalone-Scope Warning:** Usable only where consolidated R&D = standalone R&D (zero foreign-subsidiary R&D), otherwise **blocked by `SCOPE_MISMATCH`** unless Principal authorizes a standalone-scope fallback when foreign R&D is verified immaterial.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Ind AS 38 para 126 (`mca.gov.in`); Companies (Accounts) Rules, 2014 Rule 8(1) & Rule 8(3)(B)(iv); SEBI BRSR XBRL Principle 2 EI-1; `IES-015-D06` (`TM-009` 3-band rule). Note also: Indian IT Services firms spend `~0.6%–1.5%` on R&D (whereas US SaaS spends `15%–25%`), so under `TM-009` (`<5% → 40`), Indian IT Services score `40` uniformly regardless!
9. **Provenance & Reproducibility Characteristics:** Moderate-to-low across Indian issuers unless capitalized-vs-expensed treatment and missing-note-equals-immaterial vs `MISSING` policy are codified.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only operator extraction from Annual Report notes under `IID-PA-01`; `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** (1) Ind AS 38 para 126 Consolidated Expensed R&D vs Rule 8(3)(B)(iv) Standalone Capital+Recurring R&D; (2) Including vs excluding Capitalized software/IP development under Ind AS 38 para 57; (3) Absence of an R&D line in consolidated notes (`immaterial` vs undisclosed `MISSING`, never silent `0`).
12. **Missing Evidence or Unresolved Questions:** Principal selection of `Expensed Consolidated R&D (Ind AS 38.126)` vs `Expensed + Capitalized Consolidated R&D`, and treatment when an IT-services/digital-platform issuer omits an R&D note (`NIL_BY_DISCLOSURE` vs `UNSUPPORTED`).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D05` / `DG-07`):** Codify `TM_RD_INTENSITY_PCT` as **Consolidated Ind AS 38.126 Expensed R&D ÷ Revenue** (explicitly disallowing standalone Rule 8(3)(B)(iv) substitution where subsidiaries operate, and barring silent `0` unless positively confirmed `NIL_BY_DISCLOSURE`), and reconsider Indian IT-services calibration in `sector.technology` `v2.0.0`.

---

### `W11-P1-048` — `sector.technology::customerConcentration` (`Customer concentration`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-048` · `sector.technology::customerConcentration` — Customer concentration (`TM-010`); W10 matrix line `L605`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.technology` (`TechnologyScoreEngine.ts` L82, L107):
   - Scored via `band(subsegment, 'TM-010', input.customerConcentration)` (`<10 → 90`, `10–25 → 75`, `25–50 → 60`, `≥50 → 40`, descending — lower concentration is safer).
   - Drives **35% of `risk` pillar** (`0.15–0.30` of composite × `archetypeRisk 0.8–1.3` → **4.2%–13.65% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical customer-concentration metric' }`.
   - `IES-015_08_FORMULA_LIBRARY.md` (`TF-005`): explicitly specifies **`Customer Concentration = Top-10 Customer Revenue ÷ Total Revenue`**!
   - `technology-golden-reference-1.0.0.json`: `TE-002` IT Services **omits** `customerConcentration` completely (`renorm` silently drops `TM-010` in `TechnologyScoreEngine`!), whereas `TE-001` = `20%`, `TE-003` = `15%`, `TE-013` = `60%`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null`, `scale = 1 = 1 percentage point` (`0–100%`), `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** **Statutory vs Voluntary Disclosure Mismatch!**
   - **Ind AS 108 paragraph 34** (*Information about major customers*) mandates disclosure **only if revenue from transactions with a single external customer amounts to `≥ 10%` of entity revenues** (or explicitly states `"no single customer contributed 10% or more"`).
   - Ind AS 108 **does NOT require Top-10 customer concentration (`TF-005`)**! A few large IT Services exporters (`Infosys`, `TCS`, `Wipro`) voluntarily publish **Top-1 / Top-5 / Top-10 client revenue %** in quarterly/annual investor fact sheets & Form 20-F (e.g., Infosys Top-10 clients ~`20%`), whereas mid-cap software/hardware/platform companies publish **only** Ind AS 108 `≥10%` single-customer disclosures (or `"no single customer ≥ 10%"`)!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 4 (Voluntary Investor Fact Sheet / Form 20-F Client Metrics for `Top-10 Customer %` per `TF-005`):** Available selectively for Tier-1 IT Services (`Infosys`, `TCS`, `HCL`, `Wipro`, `Tech Mahindra`); absent for most non-IT-services tech issuers.
   2. **Tier 1 Statutory Alternative (Requires Calibration Change): Ind AS 108 para 34 `Top-1 / ≥10%-Customer Revenue %`:** Statutorily audited for **all** listed Ind AS issuers (though threshold `<10 / 10–25 / 25–50 / ≥50` gives `"no single customer ≥10%"` `→ <10 → 90` while Top-10 would be `15–35% → 60–75`!).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Ind AS 108 para 34 (`mca.gov.in`); `IES-015_08_FORMULA_LIBRARY.md` (`TF-005`: Top-10 Customer Revenue ÷ Total Revenue); `technology-golden-reference-1.0.0.json` (`TE-002` omitting `customerConcentration`).
9. **Provenance & Reproducibility Characteristics:** High for Ind AS 108 para 34 single-customer `≥10%` disclosure (mandatory statutory audit note); uneven/non-universal for voluntary Top-10 customer revenue `%` (`TF-005`).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only operator transcription from Form 20-F / Investor Fact Sheets / Ind AS 108 notes; `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** **Direct definition collision:** `TF-005` (`Top-10 Customer %`) vs Ind AS 108.34 (`Single Customer ≥10%` or `Top-1 %`). Mixing Top-1 (`<10%`) for one company with Top-10 (`20–35%`) for Infosys creates severe cross-issuer bias (`90` vs `60–75`).
12. **Missing Evidence or Unresolved Questions:** Principal decision fixing either (a) strict `Top-10 Customer %` (`TF-005`, qualifying only issuers publishing Top-10 client revenue % such as `Infosys`) or (b) amending `TM-010` in `sector.technology` `v2.0.0` to audited Ind AS 108.34 `Single-Customer ≥10% / Top-1 %` with recalibrated bands (`0%` when Ind AS 108 positively certifies no single customer ≥10%).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 4 — Unverified/uncertain source` for universal `Top-10` vs `Tier 1` for Ind AS 108 single-customer; Rights: `RIGHTS_UNVERIFIED`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D07` / `DG-09`):** Choose either strict `TM_TOP10_CUSTOMER_CONCENTRATION_PCT` (`TF-005`, leaving non-disclosing issuers `MISSING`/refused rather than mixing Top-1 with Top-10) OR re-specify `TM-010` in `sector.technology` `v2.0.0` onto audited Ind AS 108 para 34 single-customer concentration.

---

### `W11-P1-049` — `sector.technology::usageGrowth` (`Usage growth`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-049` · `sector.technology::usageGrowth` — Usage growth (`TM-012`); W10 matrix line `L607`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.technology` (`TechnologyScoreEngine.ts` L81, L108):
   - Scored via `band(subsegment, 'TM-012', input.usageGrowth)` (`<5 → 40`, `5–15 → 60`, `15–30 → 75`, `≥30 → 90`).
   - Drives **35% of `growth` pillar** (`0.15–0.30` of composite → **5.25%–10.50% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical usage-growth metric' }`.
   - `IES-015_08_FORMULA_LIBRARY.md` (`TF-007`): `Usage Growth = (Usage(t) − Usage(t−1)) ÷ Usage(t−1)`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null`, `scale = 1 = 1 percentage point`, `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (two-period YoY physical/telemetry usage change), `freshnessKind = PNL` (200 days).
6. **Observability Classification:** **Non-observable across statutory Indian filings and structurally inapplicable to IT Services / Hardware / Foundries!**
   - IT Services firms (`Infosys`, `TCS`) sell person-months/fixed-price software delivery and have **no platform "usage volume"** metric (`utilization %` is a static level, not YoY consumption volume!).
   - Consumer internet / digital platforms (`Zomato` GOV/orders, `Paytm` MTU/GMV, `PB Fintech` premiums) report heterogeneous non-comparable business KPIs; pure SaaS telemetry (`API calls`, `active seats`, `GB ingested`) is proprietary and undisclosed under Ind AS / SEBI LODR.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **None globally standardized.** Only narrow internet-platform issuers voluntarily publish `Monthly Transacting Users / Order Volume` in shareholder letters, with zero unified metric across the 9 `sector.technology` subsegments.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `IES-015_08_FORMULA_LIBRARY.md` (`TF-007`); `IES-015_19_REFERENCE_DATA_SOURCES.md` (*"Operator/subscription disclosures — usage"*); `mapping.ts` L607. No Companies Act / Ind AS / SEBI disclosure standard covers usage volume.
9. **Provenance & Reproducibility Characteristics:** None across `it-services`, `semiconductors`, `electronics-hardware`, `cybersecurity`, or `software-saas` statutory filings.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `NOT_APPLICABLE_NO_SOURCE`.
11. **Methodology Conflicts & Competing Definitions:** Conflates unrelated units (`orders` vs `MTU` vs `wafer shipments` vs `billable headcount/hours`) into one generic `usageGrowth` %, and leaves `it-services` (`INFY`) permanently unqualifiable under `1.0.0`.
12. **Missing Evidence or Unresolved Questions:** Making `TM-012` conditional/subsegment-specific (`digital-platforms` / `internet-consumer-tech` only) or decommissioning it in `sector.technology` `v2.0.0`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `NO_VIABLE_SOURCE_IDENTIFIED` (Source Authority Class: `Tier 5 — No viable source identified`; Rights: `NOT_APPLICABLE_NO_SOURCE`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D08` / `DG-10`):** Retain fail-closed `UNMAPPED` refusal under `1.0.0`; in `sector.technology` `v2.0.0`, remove `TM-012` from `REQUIRED` inputs (or scope it strictly to platform subsegments with defined audited KPIs, reallocating its `0.35` growth weight to `TM-002 Revenue Growth` + `TM-007 NRR` / backlog where absent).

---

## 10. `sector.telecom` (`IES-016` · `telecommunications-calibration-1.0.0`)

*Governance Baseline Note (`IES-016`):* `sector.telecom` (`1.0.0`) holds D38/D42 freeze status (`EngineRegistry.ts`), but **no `IES-016_06_METRIC_LIBRARY.md` or `IES-016_08_FORMULA_LIBRARY.md` exists in `ies-016-telecom/`** (only `IES-016_FREEZE_MANIFEST.json`, recording historical backup `D16 M1–M15`). All calibration evidence below comes directly from frozen `TelecomScoreEngine.ts`, `TelecomDecision.ts`, `telecommunications-calibration-1.0.0.json`, and `telecommunications-golden-reference-1.0.0.json`.

### `W11-P1-050` — `sector.telecom::TL-002` (`Subscribers`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-050` · `sector.telecom::TL-002` — Active subscriber base (`Subscribers`); W10 matrix line `L650`; current W10 status: `CONFLICT` (prep classification: `M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.telecom` (`TelecomScoreEngine.ts` L49, L65, L69):
   - Scored via `band('TL-002', input['TL-002'])` (`<1,000 → 40`, `1,000–3,000 → 60`, `3,000–6,000 → 68.4`, `≥6,000 → 90`).
   - Drives **55% of `growth` pillar** (`0.15–0.20` of composite → `8.25%–11.0%`) and **50% of `valuation` pillar** (`0.10` of composite → `5.0%`) = **13.25%–16.0% composite weight**! (Anomalous in methodology terms too: subscriber *count* feeds both `growth` and `valuation`!)
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'OPERATING_METRIC', metricId: 'TL_SUBSCRIBERS' }`.
   - `operatingMetrics.ts` L161: defines `TL_SUBSCRIBERS` with `unit = 'COUNT'`, `range: >= 0`, `"Active subscriber base"`.
   - **Proven `Class C3` Unspecified Scale Conflict:** `telecommunications-calibration-1.0.0.json` L32–55 sets thresholds `1,000 / 3,000 / 6,000` (and golden input `TL-001 = 4,500`, `TL-002 = 6,000`, `TL-003 = 800`), whereas real Indian telecom operators (`Reliance Jio ~470M`, `Bharti Airtel ~355M`, `Vodafone Idea ~210M`) have `200,000,000–470,000,000` subscribers (`COUNT`) — **78,000× larger** than `6,000`! Even in lakhs (`10^5`), `355M = 3,550 lakh` (which happens to fall in `3,000–6,000`), or in `'00,000` / `lakhs`, yet `TL_SUBSCRIBERS` specifies `COUNT` (raw individuals = `355,000,000`), and neither `mapping.ts` nor `IES-016` declares any scaling divisor!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = COUNT (unspecified multiple: 1,000 / 3,000 / 6,000 vs canonical raw COUNT)`, `currency = null`, `basis = AS_FILED`, `scope = CONSOLIDATED` (India + Africa for Bharti Airtel vs India-only!).
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (FY-end 31 March active / VLR / total subscribers), `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Directly observable in TRAI *Indian Telecom Services Performance Indicators (QPIR)* and issuer quarterly KPI reports (`Jio`, `Bharti Airtel`, `Vodafone Idea`), **structurally inapplicable (`NOT_APPLICABLE`, never `0`)** for telecom infrastructure/tower/subsea/equipment issuers (`Indus Towers`, `Tata Communications`, `Tejas Networks`, `HFCL`, `Sterlite Tech`, `RailTel`) that do not operate retail mobile/wireline subscriber bases!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (SEBI LODR Reg 30 Quarterly/Annual KPI Releases & Audited Annual Reports):** `Bharti Airtel`, `Reliance Industries (Jio)`, `Vodafone Idea`, `Bharti Hexacom`, `MTNL` publish exact closing consolidated mobile + homes/wireline customer bases (`in millions`).
   2. **Tier 2 (TRAI Quarterly Performance Indicator Report — `trai.gov.in`):** Publishes total & VLR active wireless subscribers per operator per Licensed Service Area (India-only scope). **Note Website Policy restriction below.**
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:**
   - **TRAI Website Copyright & Hyperlinking Policy (`https://www.trai.gov.in/website-policy`):** explicitly states: *"The contents of this website may not be reproduced partially or fully, without due permission from Telecom Regulatory Authority of India... Permission to reproduce this material does not extend to any material which is identified as being copyright of a third party."* Prior written/email permission from TRAI is required before ingesting/reproducing TRAI QPIR documents!
   - TRAI *Indian Telecom Services Performance Indicators* (`QPIR_01122026.pdf`): separates Total Wireless Subscribers vs Active (`VLR`) Wireless Subscribers vs Wireline/Broadband Subscribers.
9. **Provenance & Reproducibility Characteristics:** High from issuer Reg 30 KPI releases once (a) exact scale (`COUNT` vs `LAKHS` vs `MILLIONS`), (b) VLR-active vs total-reported subscribers, and (c) consolidated vs India-only scope are settled.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`trai.gov.in` explicitly prohibits reproduction without prior TRAI permission; issuer Reg 30 KPI releases governed by `W05` local-only operator-asserted rights under `IID-PA-01`, `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:**
    - **Core W10 `CONFLICT` (`Class C3`):** Unspecified scale (`1,000 / 3,000 / 6,000`) vs canonical `COUNT` (`355,000,000`). Note: in `10^5` (`Lakhs`), `Vodafone Idea ≈ 2,100`, `Airtel ≈ 3,550–4,000`, `Jio ≈ 4,700` — fitting `1,000 / 3,000 / 6,000`, OR `10^4` (`ten-thousands`); **without an authoritative scale declaration, any unit guess is fabrication!**
    - **VLR active vs Total HLR subscribers** & **Consolidated vs India-only** (`Bharti Airtel` has ~150M Africa subscribers).
    - **Sub-sector inapplicability:** TowerCos (`Indus Towers`), enterprise fiber/equipment (`Tata Comm`, `Tejas`) have no retail subscribers.
12. **Missing Evidence or Unresolved Questions:** Authoritative scale multiplier for `TL-002` (or recalibration to `MILLIONS` in `sector.telecom` `v2.0.0`), VLR vs Total basis, TRAI permission vs issuer Reg 30 KPI exclusive sourcing, and non-carrier refusal rule.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation`; Rights: `RIGHTS_UNVERIFIED` [`trai.gov.in` requires permission; issuer filings W05 local-only]; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D04` & `PA-D06` / `DG-03`, `DG-04`):** Retain `CONFLICT` refusal on `1.0.0`; resolve in `sector.telecom` `v2.0.0` by explicitly declaring `TL-002` unit (`MILLIONS` or `COUNT` with Indian telecom thresholds, removing subscriber count from the `valuation` pillar), restricting acquisition to issuer Reg 30 filings unless TRAI grants email permission, and enforcing `NOT_APPLICABLE` for non-carrier telecom issuers.

---

### `W11-P1-051` — `sector.telecom::TL-005` (`Debt / EBITDA`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-051` · `sector.telecom::TL-005` — Leverage: debt over EBITDA; W10 matrix line `L653`; current W10 status: `CONFLICT` (prep classification: `M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.telecom` (`TelecomScoreEngine.ts` L52, L66):
   - Scored via `band('TL-005', input['TL-005'])`: **`<2 → 40`, `2–5 → 60`, `5–9 → 68.4`, `≥9 → 90`**.
   - Drives **60% of `risk` pillar** (`0.15–0.20` of composite → **9.0%–12.0% of composite**).
   - Simultaneously, `TelecomDecision.ts` L42–46 reads `debtEbitda` against `leverageAlert = 9` and caps verdict to `'Watch'` when `debtEbitda > 9`!
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'DERIVATION', derivationId: 'GROSS_DEBT_TO_EBITDA_X' }`.
   - **Proven Frozen-Calibration Defect (`Class C3` — Inverted Band Direction):** `telecommunications-calibration-1.0.0.json` L104–127 literally assigns **higher scores to higher leverage** (`<2× → 40`, `≥9× → 90`) while `TelecomDecision.ts` treats `debtEbitda > 9` as distress (`leverage-alert` → `'Watch'`)! Thus a low-debt operator (`1.5×`) receives the distress score `40`, while a near-insolvent operator at `9.5×` receives `90` in scoring! (Note: golden reference `TL-001` has `TL-005 = 8.5` scoring `68.4`, `TL-002` has `TL-005 = 2.0` scoring `60` — **the frozen D38/D42 replay artifact itself baked in this inversion!**)
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = TIMES`, `currency = INR`, `scale = 1 = 1 turn` (lower MUST be better), `basis = DERIVED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (W07 one-instant debt ÷ same-period `EBITDA`), `freshnessKind = BALANCE_SHEET`.
6. **Observability Classification:** **100% observable and already computed internally** by governed `GROSS_DEBT_TO_EBITDA_X` (`W07 capital-structure/1.0.0` + `LINE_ITEMS` `EBITDA`) — blocked **solely** by the inverted band direction in `telecommunications-calibration-1.0.0.json`!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `GROSS_DEBT_TO_EBITDA_X` Derivation):** Already verified in `mapping.ts` & `resolve.ts` (post `v2.0.0` calibration repair).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `telecommunications-calibration-1.0.0.json` L104–127 & L219; `TelecomScoreEngine.ts` L66; `TelecomDecision.ts` L42–46; `telecommunications-golden-reference-1.0.0.json`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic from governed `LINE_ITEMS` + `W07` `capital-structure/1.0.0` (`GROSS_DEBT_TO_EBITDA_X`).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** **Core W10 `CONFLICT` (`Class C3`):** Inverted calibration bands (`<2 → 40`, `≥9 → 90`) directly contradicting `TelecomDecision` (`leverageAlert = 9`) and fundamental credit risk semantics. Secondary: `GROSS_DEBT` (including spectrum/AGR deferred payment obligations and Ind AS 116 tower-lease liabilities, which are massive in Indian telecom) vs `NET_DEBT`.
12. **Missing Evidence or Unresolved Questions:** Principal authorization of `sector.telecom` `v2.0.0` reversing `TL-005` direction (`<2.0 → 90`, `2.0–4.0 → 75`, `4.0–6.0 → 55`, `≥6.0 → 30` with corresponding `leverageAlert` aligned to `5.0–6.0×` or `9.0×`).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `GROSS_DEBT_TO_EBITDA_X`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `CONFLICT_REQUIRES_DECISION` — pure calibration-inversion defect).
    - **Principal Decision Required (`PA-D01` / `DG-03`):** Retain `CONFLICT` fail-closed refusal on `1.0.0`; authorize `sector.telecom` `v2.0.0` (A13 SemVer evolution preserving `1.0.0` replay baseline) inverting `TL-005` so lower leverage scores higher, then enable the already-built `GROSS_DEBT_TO_EBITDA_X` derivation.

---

### `W11-P1-052` — `sector.telecom::TL-006` (`Free-cash-flow yield`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-052` · `sector.telecom::TL-006` — Free-cash-flow yield; W10 matrix line `L654`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.telecom` (`TelecomScoreEngine.ts` L53, L67–68):
   - Scored via `band('TL-006', input['TL-006'])` (`<2 → 40`, `2–4 → 60`, `4–15 → 68.4`, `≥15 → 90`). Zero cross-wiring bug!
   - Drives **50% of `profitability` pillar** (`0.20` of composite → `10.0%`) and **100% of `capitalEfficiency` pillar** (`0.10–0.15` of composite) = **20.0%–25.0% composite weight**!
3. **Current Repository Definition & Methodology Contract:** `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical FCF-yield metric' }`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `basis = DERIVED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (`OCF − CAPEX`, 200-day freshness) paired with `asOf` `MarketCap` (`≤ 5` trading days per `W12`).
6. **Observability Classification:** Immediately derivable internally from existing `V1` `LINE_ITEMS` (`OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE`) and `PriceRecord × SHARES_OUTSTANDING` with **zero** frozen-engine code changes.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` + `PriceRecord`):** `(OPERATING_CASH_FLOW − CAPITAL_EXPENDITURE) ÷ (Price_asOf × SHARES_OUTSTANDING) × 100`.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `telecommunications-calibration-1.0.0.json` L128–151 (`TL-006`); `TelecomScoreEngine.ts` L67–68; `lineItems.ts`; `W12`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic from governed cash-flow and share/price records under `W12`.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** In Indian telecom (Ind AS 116 / spectrum auctions), `CAPITAL_EXPENDITURE` must consistently treat spectrum auction deferred-payment outlays (`Investing` cash outflows vs `Financing` repayments) and tower lease principal repayments (`Financing` under Ind AS 116, whereas pre-Ind AS 116 rent was `OCF`!). Also `4–15%` intermediate band (`68.4`) is unusually wide (`≥15%` unrealistic for Indian telecom equity yields).
12. **Missing Evidence or Unresolved Questions:** Principal confirmation of standard `FCF_YIELD_MCAP_PCT` (`OCF − CAPEX`, where `CAPEX` covers PPE + Spectrum/Intangible additions per Cash Flow from Investing) and `W12` negative-FCF rule (`<2% → 40`).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `READY_FOR_PRINCIPAL_DECISION` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `LINE_ITEMS` + `PriceRecord`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_UNRESOLVED` solely on spectrum/Ind AS 116 capex scope & negative-FCF band handling).
    - **Principal Decision Required (`PA-D02` / `DG-05`):** Authorize cross-sector `FCF_YIELD_MCAP_PCT` in `DERIVATIONS` and map `sector.telecom::TL-006 → FCF_YIELD_MCAP_PCT` (unlocks `20–25%` of `sector.telecom` with zero engine code change).

---

### `W11-P1-053` — `sector.telecom::TL-007` (`Network quality`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-053` · `sector.telecom::TL-007` — Network-quality index; W10 matrix line `L655`; current W10 status: `UNMAPPED` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.telecom` (`TelecomScoreEngine.ts` L54, L64):
   - Scored via `band('TL-007', input['TL-007'])` (`<15 → 40`, `15–25 → 60`, `25–35 → 68.4`, `≥35 → 90`, ascending — higher is better).
   - Drives **40% of `quality` pillar** (`0.20–0.25` of composite → **8.0%–10.0% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical network-quality metric; the index scale is not declared' }`.
   - `ies-016-telecom/`: **zero metric definitions or index formula documentation committed**! Golden fixtures supply unexplained numbers `12` (`TL-003`), `28` (`TL-001`), `35` (`TL-002`) — matching `Mbps` download speed or an arbitrary `0–50` sub-index, **never declared**.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = INDEX` (undeclared formula/units: `Mbps` speed? `0–100` composite? `<15 / 15–25 / 25–35 / ≥35`), `currency = null`, `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days).
6. **Observability Classification:** **No viable public, reproducible, single-scalar source exists!**
   - **Commercial crowd-sourced telemetry vendors (`Opensignal`, `Ookla Speedtest Intelligence`, `Tutela`):** Require paid enterprise data licenses and prohibit unauthorized scraping/redistribution (excluded under baseline rules).
   - **TRAI QoS Disclosures (`QPIR` / `MyCall` / `TRAI Analytics`):** Publish multi-LSA disaggregated tables per circle (`Drop Call Rate %`, `TCH Congestion %`, `Call Setup Success Rate %`, `Data throughput`) across 22 Indian circles — **no composite `0–50` or `TL-007` index**, **no African/international coverage** for consolidated `Bharti Airtel`, **no applicability** for TowerCos/Equipment vendors, and **`trai.gov.in` requires prior written/email TRAI permission for reproduction**!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Excluded Commercial Vendors (`Opensignal`, `Ookla`):** Unavailable without commercial subscription/license.
   2. **TRAI LSA-level QoS reports (`trai.gov.in`):** Restricted reproduction rights and lacks any consolidated scalar formula matching `<15 / 15–25 / 25–35 / ≥35`.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** TRAI Website Policy (`https://www.trai.gov.in/website-policy` — prior permission required); TRAI `QPIR_01122026.pdf` (22-LSA disaggregated QoS tables, zero composite index); `telecommunications-calibration-1.0.0.json` L152–175.
9. **Provenance & Reproducibility Characteristics:** None: `TL-007`'s `<15 / 15–25 / 25–35 / ≥35` index is mathematically undefined in the repository and absent from audited issuer disclosures.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `NOT_APPLICABLE_NO_SOURCE` (`Opensignal`/`Ookla` commercial; `trai.gov.in` requires prior permission and lacks the index).
11. **Methodology Conflicts & Competing Definitions:** Missing metric definition (`Mbps` speed vs QoS composite index vs NPS), consolidated vs India-circle aggregation, and inapplicability to telecom infra/equipment issuers.
12. **Missing Evidence or Unresolved Questions:** Replacement or removal of `TL-007` in `sector.telecom` `v2.0.0` (e.g., reallocating quality weight to `TL-001 ARPU` or an auditable financial/capex-return KPI).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `NO_VIABLE_SOURCE_IDENTIFIED` (Source Authority Class: `Tier 5 — No viable source identified`; Rights: `NOT_APPLICABLE_NO_SOURCE`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D08` / `DG-10`):** Retain fail-closed `UNMAPPED` refusal under `1.0.0`; in `sector.telecom` `v2.0.0`, decommission `TL-007` (prohibiting uncontracted `Opensignal`/`Ookla` usage and unapproved TRAI scraping) unless TRAI permission + an explicit 22-LSA aggregation formula are separately authorized.

---

## 11. `sector.auto` (`IES-017` · `automobile-calibration-1.0.0`)

*Governance Baseline Note (`IES-017`):* `sector.auto` (`1.0.0`) holds D38/D42 freeze status preserving Option-A explicit left-to-right summation (`AutoScoreEngine.ts`), with **no `IES-017_06_METRIC_LIBRARY.md` or `IES-017_08_FORMULA_LIBRARY.md` committed in `ies-017-auto/`**.

### `W11-P1-054` — `sector.auto::AU-001` (`Production volume`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-054` · `sector.auto::AU-001` — Production volume (units manufactured); W10 matrix line `L683`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.auto` (`AutoScoreEngine.ts` L58, L63):
   - Scored via `band('AU-001', input['AU-001'])` (`<50,000 → 40`, `50,000–100,000 → 60`, `100,000–150,000 → 71.6`, `≥150,000 → 90`).
   - Drives **50% of `quality` pillar** (`0.20–0.25` of composite → `10.0%–12.5%`) and **50% of `valuation` pillar** (`0.10` of composite → `5.0%`) = **15.0%–17.5% composite weight**! (Anomalous in methodology: vehicle unit count drives 50% of `valuation`!)
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical production-volume line item or operating metric exists' }`.
   - `operatingMetrics.ts`: has `AU_CAPACITY_UTILISATION` and `AU_MARKET_SHARE`, **not** `AU_PRODUCTION_VOLUME`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = COUNT`, `currency = null`, `scale = 1 = 1 vehicle/unit per period` (calibration `50,000 / 100,000 / 150,000`), `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Directly observable in audited **Auto OEM** Annual Reports / SEBI LODR Reg 30 monthly & annual production/sales releases (`Maruti Suzuki`, `Tata Motors`, `Mahindra & Mahindra`, `Bajaj Auto`, `Hero MotoCorp`, `Eicher`, `TVS Motor`); **structurally inapplicable (`NOT_APPLICABLE`, never `0`)** for **Auto Component Suppliers** (`segment = 'supplier'`: `Bosch`, `Motherson`, `Bharat Forge`, `Sona BLW`, `Uno Minda`, `MRF`/`Apollo Tyres` which manufacture millions of diverse parts/forgings/ECUs incomparable to whole-vehicle `50k–150k` thresholds!).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (Listed Auto OEM Annual Reports & SEBI LODR Reg 30 Monthly/Annual Production-Sales Filings):** Exact consolidated vehicle production/wholesale volume disclosed directly by the OEM to NSE/BSE (`AS_FILED`).
   2. **Excluded Proprietary Association Feed: SIAM (`siam.in`) Statistical Database:** Paid membership/subscription — **NOT assumed or authorized** under Phase 1 constraints.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** SEBI LODR Reg 30 (monthly/annual OEM auto production & dispatch filings on NSE/BSE); Annual Report *Management Discussion & Analysis* / *Statistical Tables* (note: Companies Act Schedule III removed mandatory quantitative installed-capacity/production notes after 2011, leaving production volume as a voluntary/Reg 30 disclosure by major OEMs). Note also Indian calibration mismatch: 2-wheeler/PV leaders (`Hero ~5.6M`, `Maruti ~2.1M`, `Bajaj ~4.4M`) exceed `150,000` by `14×–37×`, whereas heavy CV/EV bus makers (`Ashok Leyland CV`, `Force`, `Olectra`) sit near `15,000–200,000`.
9. **Provenance & Reproducibility Characteristics:** High for listed Indian vehicle OEMs filing Reg 30 monthly/annual dispatches (`production` vs `wholesale sales` must be strictly distinguished!); structurally non-comparable across `2W` vs `PV` vs `CV` vs `Tractors` vs `Auto Suppliers`.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only operator transcription from issuer Annual Reports/Reg 30 filings under `IID-PA-01`; `SIAM` commercial feeds excluded; `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** (1) `Production volume` vs `Wholesale dispatch / Retail sales` (when OEM filings publish wholesale dispatches rather than plant production); (2) 2W vs PV vs CV scale distortion (`50k–150k` calibrated for ~100k-unit scale vs 5M 2-wheelers); (3) **Structural non-applicability to `supplier` segment (`segment = 'supplier'` exists right inside `automobile-calibration-1.0.0.json` L27!)**; (4) Production volume sitting inside `valuation` pillar (`AutoScoreEngine.ts` L63).
12. **Missing Evidence or Unresolved Questions:** Authorization of `AU_PRODUCTION_VOLUME` (`COUNT`, OEM-only) with wholesale-vs-production clarity, `NOT_APPLICABLE` refusal for `supplier` issuers, and removal of unit counts from `valuation` in `sector.auto` `v2.0.0`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `RIGHTS_UNVERIFIED` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation` [OEM Reg 30/Annual Reports; `SIAM` excluded]; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `METHODOLOGY_UNRESOLVED` on OEM-only vs Supplier inapplicability & 2W/PV/CV unit-scale distortion).
    - **Principal Decision Required (`PA-D06` / `DG-04`):** Add `AU_PRODUCTION_VOLUME` (`COUNT`, pure Auto OEMs only via Reg 30/Annual Reports, banning `SIAM` scraping), enforce fail-closed `NOT_APPLICABLE` for `supplier` issuers, and schedule `sector.auto` `v2.0.0` to normalize volume growth & restore valuation multiples to `valuation`.

---

### `W11-P1-055` — `sector.auto::AU-002` (`Capacity utilisation`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-055` · `sector.auto::AU-002` — Capacity utilisation; W10 matrix line `L684`; current W10 status: `CONFLICT` (prep classification: `M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.auto` (`AutoScoreEngine.ts` L59):
   - Scored via `band('AU-002', input['AU-002'])`: **`<5 → 40`, `5–7 → 60`, `7–10 → 71.6`, `≥10 → 90`**.
   - Drives **50% of `growth` pillar** (`0.15–0.18` of composite → **7.5%–9.0% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'OPERATING_METRIC', metricId: 'AU_CAPACITY_UTILISATION' }`.
   - `operatingMetrics.ts` L162: defines `AU_CAPACITY_UTILISATION` with `unit = 'PERCENT'`, `range: 0–100`, `"Utilised capacity / installed capacity"`.
   - **Proven `Class C3` Broken-Calibration Defect:** `automobile-calibration-1.0.0.json` L9 defines `<5 / 5–7 / 7–10 / ≥10` (matching golden inputs `AU-001 = 8.2`, `AU-002 = 6`, `AU-003 = 3` — clearly growth-rate bands accidentally copied into `AU-002`, **not** `0–100%` capacity utilisation!). Feeding genuine Indian OEM plant utilisation (`65%–90%` per `AU_CAPACITY_UTILISATION`) causes **every non-idle plant (`≥10%`) to score `90` identically**!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = null`, `scale = 1 = 1 percentage point` (`0–100%`, proper auto thresholds e.g. `<60 / 60–75 / 75–85 / ≥85%`), `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Selectively observable in listed Auto OEM / Tyre / Component Annual Reports and Investor Presentations (`Maruti Suzuki`, `Bajaj Auto`, `Eicher`, `Apollo Tyres`, `Bharat Forge`), though multi-plant OEMs sometimes disclose utilisation per segment rather than a single consolidated percentage.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (Issuer Annual Reports / SEBI LODR Reg 30 Investor Presentations):** Direct consolidated plant utilisation `%` (or `Actual Production ÷ Installed Capacity × 100` where both figures share identical product units across consolidated plants).
   2. **Excluded Proprietary Association Feed: SIAM (`siam.in`).**
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `automobile-calibration-1.0.0.json` L9 (`5 / 7 / 10`); `automobile-golden-reference-1.0.0.json` (`8.2 / 6 / 3`); `operatingMetrics.ts` L162 (`AU_CAPACITY_UTILISATION` `PERCENT` `[0, 100]`); `mapping.ts` L684.
9. **Provenance & Reproducibility Characteristics:** Moderate where issuer explicitly prints consolidated plant capacity and production; low for multi-line suppliers where capacity varies by product shift/line mix.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only operator transcription from issuer filings under `IID-PA-01`; `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** **Core W10 `CONFLICT` (`Class C3`):** Calibration thresholds (`<5 / 5–7 / 7–10 / ≥10`) vs canonical `AU_CAPACITY_UTILISATION` (`0–100%`). Secondary: installed name-plate capacity (2-shift vs 3-shift) and plant-by-plant vs consolidated aggregation.
12. **Missing Evidence or Unresolved Questions:** Principal authorization of `sector.auto` `v2.0.0` recalibrating `AU-002` to realistic plant utilisation thresholds (`<60 / 60–75 / 75–85 / ≥85%`), plus 2-shift vs 3-shift capacity rubric.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation`; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D04` & `PA-D06` / `DG-03`, `DG-04`):** Retain `CONFLICT` refusal on `1.0.0`; authorize `sector.auto` `v2.0.0` recalibrating `AU-002` to `0–100%` utilisation bands (and moving it from `growth` to `capitalEfficiency`/`quality`), establish `W05` local provenance for `AU_CAPACITY_UTILISATION`, and define shift/consolidation rules.

---

### `W11-P1-056` — `sector.auto::AU-006` (`R&D intensity`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-056` · `sector.auto::AU-006` — Research and development spend as a share of revenue; W10 matrix line `L688`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.auto` (`AutoScoreEngine.ts` L60, L62):
   - Scored via `band('AU-006', input['AU-006'])` (`<5 → 40`, `5–8 → 60`, `8–12 → 71.6`, `≥12 → 90`).
   - Drives **40% of `risk` pillar** (`0.20` of composite → `8.0%`) and **100% of `capitalEfficiency` pillar** (`0.10` of composite) = **18.0% composite weight**!
3. **Current Repository Definition & Methodology Contract:** `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical R&D line item and no canonical operating metric' }`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point` (`<5 / 5–8 / 8–12 / ≥12%`), `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Partially observable under the **same Indian statutory split as `W11-P1-047`** — **crucially compounded in Auto by R&D capitalization!** Indian Auto OEMs (`Tata Motors` incl. JLR, `M&M`, `Bajaj`, `Maruti`) capitalize substantial BS-VI/EV platform development costs under **Ind AS 38 para 57** (`Capitalized Product Development` in Cash Flow / Intangible Additions) rather than expensing them under **Ind AS 38 para 126** (`Research and development expense`), while **Rule 8(3)(B)(iv) Form B** (`Capital + Recurring R&D`) is legally **Standalone-only** under Rule 8(1)!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (Audited Consolidated Ind AS 38 Note — Expensed R&D + Disclosed Capitalized Product Development Additions):** E.g., `Tata Motors` discloses total Engineering/R&D expenditure (expensed + capitalized) in consolidated notes/Form 20-F (`~3.5%–5.5%` incl. JLR); `Maruti` / `Bajaj` / `Hero` typically report `~0.8%–2.5%` (predominantly standalone/domestic, mostly falling in `<5% → 40`!).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** Ind AS 38 para 57 & 126 (`mca.gov.in`); Companies (Accounts) Rules, 2014 Rule 8(1) & Rule 8(3)(B)(iv); `automobile-calibration-1.0.0.json` L13 (`<5 / 5–8 / 8–12 / ≥12%`); `mapping.ts` L688.
9. **Provenance & Reproducibility Characteristics:** Low across consolidated Indian Auto groups unless capitalized-development inclusion vs expensed-only and `Standalone` vs `Consolidated` scope rules are explicitly resolved.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only operator extraction under `IID-PA-01`; `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** (1) Expensed-only R&D (`Ind AS 38.126`) vs Total R&D (`Expensed + Capitalized Development`); (2) `Rule 8(3)(B)(iv)` Standalone Board's Report vs `CONSOLIDATED` scope gate; (3) Calibration distortion (`≥12%` threshold matches global pharma/tech, whereas profitable Indian ICE/EV OEMs spend `1%–5%` and score `40` floor!).
12. **Missing Evidence or Unresolved Questions:** Shared R&D inclusion rubric (`PA-D05` / `DG-07`, aligned with `W11-P1-047`) and `v2.0.0` calibration alignment (`<1.5 / 1.5–3 / 3–5 / ≥5%`) for Indian Auto OEMs & suppliers.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D05` / `DG-07`):** Codify `AU_RD_INTENSITY_PCT` inclusion rubric (Consolidated Ind AS 38 expensed R&D + capitalized product-development additions where audited, prohibiting standalone Rule 8 substitution where foreign/JV R&D subsidiaries exist) and re-calibrate `5/8/12%` thresholds in `sector.auto` `v2.0.0`.

---

### `W11-P1-057` — `sector.auto::AU-007` (`Dealer network`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-057` · `sector.auto::AU-007` — Size of the distribution / dealer network; W10 matrix line `L689`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.auto` (`AutoScoreEngine.ts` L61):
   - Scored via `band('AU-007', input['AU-007'])` (`<8 → 40`, `8–12 → 60`, `12–20 → 71.6`, `≥20 → 90`).
   - Drives **40% of `profitability` pillar** (`0.20` of composite → **8.0% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical network-size metric' }`.
   - `automobile-golden-reference-1.0.0.json`: uses `14` (`AU-001`), `10` (`AU-002`), `6` (`AU-003`) — clearly scaled in **hundreds** or **completely mismatched** to real Indian OEM outlet counts (`Maruti ~3,800+ sales outlets`, `Hero ~9,000+ customer touchpoints`, `TVS ~4,000+ dealers`)!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = COUNT (outlets)` vs broken `<8 / 8–12 / 12–20 / ≥20` bands, `currency = null`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days).
6. **Observability Classification:** **Non-standardized and non-viable under `1.0.0`!**
   - **No statutory financial filing rule** requires disclosing dealer/touchpoint count (`Maruti` reports Arenas+Nexa+Commercial outlets; `Hero` reports primary dealers + secondary ASCs/sub-dealers interchangeably; global OEMs like `Tata Motors / JLR` mix domestic showrooms with global importers).
   - **Structurally non-existent for Auto Suppliers (`segment = 'supplier'`):** B2B Tier-1 OEM suppliers (`Bharat Forge`, `Sona BLW`, `Samvardhana Motherson`) sell directly to vehicle OEMs, not through retail dealer networks!
   - Even for OEMs, `AU-007` bands (`8 / 12 / 20` raw outlets!) make **every real Indian OEM (`≥20` outlets)** score `90` identically, **and** dealer network size sits inside **`profitability`** (`AutoScoreEngine.ts` L61)!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **None standardized or uniform.** Paid association/dealer directories (`FADA`) or inconsistent voluntary Annual Report commentary without standardized primary-dealer vs touchpoint boundaries.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `automobile-calibration-1.0.0.json` L14 (`<8 / 8–12 / 12–20 / ≥20`); `automobile-golden-reference-1.0.0.json` (`14 / 10 / 6`); `AutoScoreEngine.ts` L61 (`profitability = 0.6×AU-004 + 0.4×AU-007`). No statutory disclosure mandate exists in Ind AS or SEBI LODR.
9. **Provenance & Reproducibility Characteristics:** Unreproducible (`dealer` vs `sales outlet` vs `service center` vs `touchpoint` definitions vary by `3×–5×` across OEMs; unavailable for B2B suppliers).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `NOT_APPLICABLE_NO_SOURCE`.
11. **Methodology Conflicts & Competing Definitions:** `8/12/20` bands (`hundreds` vs `COUNT`), primary-dealer vs total-touchpoint definition drift, structural absence for `supplier` issuers, and misplacement in `profitability` pillar.
12. **Missing Evidence or Unresolved Questions:** Decommissioning or replacing `AU-007` in `sector.auto` `v2.0.0` (e.g., allocating `profitability` cleanly to `EBITDA Margin` + `ROCE`/`ROE`).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `NO_VIABLE_SOURCE_IDENTIFIED` (Source Authority Class: `Tier 5 — No viable source identified`; Rights: `NOT_APPLICABLE_NO_SOURCE`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D08` / `DG-10`):** Retain fail-closed `UNMAPPED` refusal under `1.0.0`; decommission `AU-007` in `sector.auto` `v2.0.0` (eliminating retail-dealer count from `profitability` and unblocking `supplier` issuers).

---

## 12. `sector.materials` (`IES-020` · `materials-metals-calibration-1.0.0`)

*Governance Baseline Note (`IES-020`):* `sector.materials` (`1.0.0`) holds D38/D42 freeze status preserving G1–G6 (`subsegment`, `archetype` defaulting to `'integrated'` in `MaterialsScoreEngine.ts` L77!), with **no `IES-020_06_METRIC_LIBRARY.md` or `IES-020_08_FORMULA_LIBRARY.md` committed in `ies-020-materials/`**.

### `W11-P1-058` — `sector.materials::MM-001` (`Commodity price trend`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-058` · `sector.materials::MM-001` — Commodity price trend index for the issuer's basket; W10 matrix line `L717`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.materials` (`MaterialsScoreEngine.ts` L62):
   - Scored via `band('MM-001', input['MM-001'])` (`<40 → 40`, `40–60 → 60`, `60–75 → 74.9`, `≥75 → 90`, ascending).
   - Drives **60% of `quality` pillar** (`0.20–0.25` of composite → **12.0%–15.0% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical commodity-price-index metric' }`.
   - `materials-metals-calibration-1.0.0.json` L8–31: expects an ascending `0–100+` index (`<40 / 40–60 / 60–75 / ≥75`; golden inputs `65` steel, `75` cement, `30` stressed), **but declares zero formula, baseline year, commodity basket weights, or currency basis**!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = INDEX`, `currency = null` (index over USD/INR commodity prices), `scale = undeclared (bands 40 / 60 / 75)`, `scope = CONSOLIDATED` (issuer commodity mix).
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (period-end/trailing-12M index vs historical base window), `freshnessKind = PNL` (200 days; `observedAt ≤ asOf`).
6. **Observability Classification:** **Public authoritative underlying commodity series exist under open licenses** (World Bank *Pink Sheet* for global metals/coal; GoI OEA WPI / Ministry of Steel / IBM for domestic Indian cement/steel), **but the composite index transformation (`0–100` scaling, trailing horizon, and per-issuer basket weights) is completely unspecified**!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 3 (World Bank Commodity Price Data — "The Pink Sheet", monthly USD series):** Covers Aluminum, Copper, Zinc, Lead, Nickel, Tin, Iron Ore (CFR China), Coal (Australian/South African) globally. **Explicitly licensed under CC BY 4.0** (`https://thedocs.worldbank.org/.../world-bank-commodities-price-data-the-pink-sheet`). **Gap:** does **not** include domestic Indian Hot-Rolled Coil (`HRC`) steel regional prices or **Indian regional Cement prices (`UltraTech`, `Shree`, `Ambuja`)**!
   2. **Tier 3 (Government of India Open Data — Office of the Economic Adviser `WPI` / Indian Bureau of Mines / `data.gov.in`):** Official Indian Wholesale Price Index sub-indices (`Manufacture of Basic Metals`, `Manufacture of Cement, Lime and Plaster`) published under **GODL-India (Government Open Data License — India)**.
   3. **Excluded Commercial Vendors:** `LME` real-time redistribution feeds, `Argus`, `Platts`, `Fastmarkets`, `CMIE` (paid commercial subscriptions — excluded).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** World Bank Pink Sheet (`CC BY 4.0`, permits commercial/non-commercial analytical storage & transformation with attribution); GoI **GODL-India** (`https://www.data.gov.in/policies` — permits local storage, processing, adaptation, and derived outputs with attribution); `materials-metals-calibration-1.0.0.json` L8–31.
9. **Provenance & Reproducibility Characteristics:** Underlying World Bank / GoI WPI monthly tables are 100% reproducible with SHA-256 ingestion; however, mapping raw `$/tonne` or `WPI 2011-12=100` series onto `<40 / 40–60 / 60–75 / ≥75` is **non-reproducible** without an authoritative normalization formula (e.g., 5-year trailing percentile rank `0–100`, or realized YoY % + spread index).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `PUBLIC_OPEN_DATA_WITH_ATTRIBUTION` (`CC BY 4.0` World Bank + `GODL-India` GoI WPI — **fully cleared for local retention and analytical derivation**, subject to attribution and excluded third-party exchange feeds!).
11. **Methodology Conflicts & Competing Definitions:** (1) Index construction formula (`5-year percentile rank` vs `10Y z-score` vs `YoY price momentum`); (2) Output commodity price alone vs **Input-Spread** (e.g., Steel HRC minus Iron Ore + Coking Coal; Aluminium minus Alumina/Power); (3) Per-issuer basket weighting across `steel`, `cement`, `aluminium`, and `diversified` (especially missing global-benchmark coverage for regional Indian Cement!).
12. **Missing Evidence or Unresolved Questions:** Principal ratification of exact `MM_COMMODITY_INDEX` formula (e.g., `5Y rolling percentile 0–100` of GoI WPI / World Bank Pink Sheet basket mapped by `subsegment`) OR redesigning `MM-001` in `sector.materials` `v2.0.0` around issuer-reported `Realized Gross Spread / Tonne` or `Gross Margin Trend`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 3 — Candidate source requiring methodology/definition approval`; Rights: `PUBLIC_OPEN_DATA_WITH_ATTRIBUTION` [World Bank CC BY 4.0 + GoI GODL-India]; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D07` / `DG-08`):** Approve an explicit mathematical index formula (e.g., 5Y trailing percentile `0–100` from World Bank CC BY 4.0 + GoI WPI GODL-India by `subsegment`) and add `MM_COMMODITY_PRICE_INDEX` to `OPERATING_METRICS`, OR defer `MM-001` pending `sector.materials` `v2.0.0`.

---

### `W11-P1-059` — `sector.materials::MM-002` (`Production volume`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-059` · `sector.materials::MM-002` — Production volume in the period; W10 matrix line `L718`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.materials` (`MaterialsScoreEngine.ts` L63, L67):
   - Scored via `band('MM-002', input['MM-002'])` (`<1,000 → 40`, `1,000–2,500 → 60`, `2,500–4,000 → 74.9`, `≥4,000 → 90`).
   - Drives **50% of `growth` pillar** (`0.10–0.15` of composite → `5.0%–7.5%`) and **40% of `valuation` pillar** (`0.10` of composite → `4.0%`) = **9.0%–11.5% composite weight**! (Again anomalous: physical production tonnage sits inside `valuation`!)
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical production-volume metric' }`.
   - `operatingMetrics.ts`: has `MM_RESERVE_LIFE` and `MM_COST_POSITION`, **not** `MM_PRODUCTION_VOLUME`.
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = COUNT (tonnes/units — specifically scaled so 1,000 / 2,500 / 4,000 matches thousands of tonnes or 10k-tonne units; notice Indian Tier-1 steel/cement leaders produce 15–150 MTPA = 15,000–150,000 thousand tonnes vs mid-caps 1–4 MTPA = 1,000–4,000 thousand tonnes!)`, `currency = null`, `basis = AS_FILED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days; `filedAt ≤ asOf`).
6. **Observability Classification:** Directly observable in audited Indian Metals, Mining, and Cement **Annual Reports & SEBI LODR Reg 30 quarterly/annual production releases** (`Tata Steel`, `JSW Steel`, `SAIL`, `Hindalco`, `Vedanta`, `UltraTech Cement`, `Ambuja Cements`, `Shree Cement`, `NMDC`, `Coal India`) — **requiring exact unit scaling normalization** (`'000 tonnes` vs `Million Tonnes` vs `kilo-tonnes` vs mixed diversified metals!).
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 2 (Issuer Annual Reports & SEBI LODR Reg 30 Operational Updates):** Explicitly disclose consolidated crude-steel / saleable-steel / clinker & cement / primary aluminium / zinc-lead production or dispatch tonnage.
   2. **Excluded Proprietary Sources:** Paid industry databases (`World Steel`, `CRU`, `WoodMac`) not assumed.
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** SEBI LODR Reg 30 production & sales volume releases (published quarterly & FY-end by `Tata Steel`, `JSW Steel`, `UltraTech`, `Hindalco`, `NMDC`, `Coal India`); `materials-metals-calibration-1.0.0.json` L32–55 (`1,000 / 2,500 / 4,000`); `mapping.ts` L718.
9. **Provenance & Reproducibility Characteristics:** High for single-commodity producers (`steel`, `cement`, `aluminium`) once scale (`'000 tonnes` vs `MTPA × 1,000`) is locked; **low for `diversified` multi-metal conglomerates (`Vedanta` across aluminium + zinc + oil + iron ore + copper!)** where summing tonnes across aluminium and iron ore is physically meaningless!
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `RIGHTS_UNVERIFIED` (`W05` local-only operator transcription from issuer Annual Reports/Reg 30 filings under `IID-PA-01`; `REDISTRIBUTION = NOT_AUTHORISED`).
11. **Methodology Conflicts & Competing Definitions:** (1) Scale ambiguity: `1,000–4,000` `'000 tonnes` (`1–4 MTPA`) puts every major Indian steel/cement producer (`15–140 MTPA`) uniformly into `≥4,000 → 90`; (2) **Multi-metal aggregation impossibility (`diversified` subsegment)**; (3) Crude production vs saleable dispatch volume; (4) Placing physical volume inside the `valuation` pillar (`MaterialsScoreEngine.ts` L67).
12. **Missing Evidence or Unresolved Questions:** Explicit unit (`'000 MT` saleable production), `NOT_APPLICABLE` / `NOT_AGGREGATABLE` rule for `diversified` multi-commodity issuers, and `sector.materials` `v2.0.0` recalibration replacing `MM-002` in `valuation` with an actual multiple.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `RIGHTS_UNVERIFIED` (Source Authority Class: `Tier 2 — Credible candidate source requiring rights/terms confirmation`; Rights: `RIGHTS_UNVERIFIED` [W05 local-only]; Methodology: `METHODOLOGY_UNRESOLVED` on unit scale `'000 MT`, diversified non-additivity & valuation-pillar placement).
    - **Principal Decision Required (`PA-D06` / `DG-04`):** Add `MM_PRODUCTION_VOLUME_KT` (`'000 metric tonnes`, single-primary-commodity subsegments only) to `OPERATING_METRICS`, refuse mixed-unit `diversified` summation rather than adding incomparable tonnes, and schedule `sector.materials` `v2.0.0` re-calibration.

---

### `W11-P1-060` — `sector.materials::MM-004` (`ROCE`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-060` · `sector.materials::MM-004` — Return on capital employed; W10 matrix line `L720`; current W10 status: `UNMAPPED` (prep classification: `S+M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.materials` (`MaterialsScoreEngine.ts` L65):
   - Scored via `band('MM-004', input['MM-004'])` (`<25 → 40`, `25–35 → 60`, `35–50 → 74.9`, `≥50 → 90`).
   - Drives **50% of `profitability` pillar** (`0.20–0.25` of composite → **10.0%–12.5% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'no canonical ROCE metric; band basis is not declared' }`.
   - **Calibration Anomaly:** Notice `materials-metals-calibration-1.0.0.json` L80–103 demands **`25% / 35% / 50%` ROCE** (`<25%` scores the floor `40`!) — **more than double** `sector.industrials` `IM-005` (`8% / 15% / 25%`) and `3×` real-world capital-intensive Indian steel/cement/aluminium ROCEs (`8%–20%`)!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = PERCENT`, `currency = INR`, `scale = 1 = 1 percentage point`, `basis = DERIVED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (`EBIT` duration + `Capital Employed` at same `periodEnd`; closing-balance policy gate per `W10`), `freshnessKind = BALANCE_SHEET` / `PNL`.
6. **Observability Classification:** **100% derivable internally from existing `LINE_ITEMS`** (`ROCE_PCT`), **blocked because binding standard pre-tax ROCE (`8%–22%`) against `<25 / 25–35 / 35–50 / ≥50%` penalizes virtually every healthy Indian materials issuer with the `40` floor**!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `LINE_ITEMS` Derivation — `ROCE_PCT`):** Pre-tax `EBIT ÷ (TOTAL_EQUITY + W07 Gross Debt)` or `EBIT ÷ (TOTAL_ASSETS − TOTAL_CURRENT_LIABILITIES)` (shared cross-sector formula with `W11-P1-020` & `W11-P1-037`).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `materials-metals-calibration-1.0.0.json` L80–103 (`25 / 35 / 50`); `materials-metals-golden-reference-1.0.0.json` (`42 / 50 / 15` — matching `ROCE` or `Gross Margin` / undeclared sector basis!); `lineItems.ts`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic from governed `W05` XBRL `LINE_ITEMS` once `ROCE_PCT` definition and `sector.materials` calibration bands are aligned.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** Standard `EBIT ÷ Capital Employed` (`~8–22%` for steel/cement) vs `materials-metals-calibration-1.0.0.json` (`25 / 35 / 50%`, strongly resembling pre-depreciation `EBITDA ÷ Invested Capital` or mis-pasted margin bands!). Mapping standard `ROCE_PCT` into `1.0.0` without Principal sign-off or `v2.0.0` recalibration systematically rates `18%` ROCE steel/cement leaders as `40` Weak!
12. **Missing Evidence or Unresolved Questions:** Principal decision choosing between (a) binding shared `ROCE_PCT` only after `sector.materials` `v2.0.0` aligns `MM-004` bands (`<8 / 8–15 / 15–22 / ≥22%`) OR (b) confirming an alternative pre-tax/cash ROCE definition matching `25–50%`.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `LINE_ITEMS`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D02` & `PA-D04` / `DG-05`, `DG-08`):** Retain `UNMAPPED` refusal on `1.0.0`; authorize `sector.materials` `v2.0.0` calibrating `MM-004` to standard mid-cycle pre-tax Indian Materials `ROCE` (`<8 / 8–15 / 15–22 / ≥22%`) and bind shared `ROCE_PCT`.

---

### `W11-P1-061` — `sector.materials::MM-007` (`Cost position`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-061` · `sector.materials::MM-007` — Cost position within the global cost curve; W10 matrix line `L723`; current W10 status: `CONFLICT` (prep classification: `M`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.materials` (`MaterialsScoreEngine.ts` L62, L64):
   - Scored via `band('MM-007', input['MM-007'])`: **`<3 → 40`, `3–5 → 60`, `5–8 → 74.9`, `≥8 → 90` (ascending)**.
   - Drives **40% of `quality` pillar** (`0.20–0.25` of composite → `8.0%–10.0%`) and **30% of `risk` pillar** (`0.20–0.25` of composite × `archetypeRisk 1.0–1.1` → `6.0%–8.25%`) = **14.0%–18.25% composite weight**!
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'CONFLICT'`, `source = { kind: 'OPERATING_METRIC', metricId: 'MM_COST_POSITION' }`.
   - `operatingMetrics.ts` L165: defines `MM_COST_POSITION` with `unit = 'INDEX'`, `range: 1–4` (`"Global cost curve quartile (1 = lowest cost)"`).
   - **Dual Blocker — `Class C3` Semantic Inversion + `Tier 5` No Non-Proprietary Source:**
     1. *Calibration inversion (`Class C3`):* `MM_COST_POSITION` is a `1–4` quartile where **`1` = lowest-cost (best)** and `4` = highest-cost (worst). Yet `materials-metals-calibration-1.0.0.json` L152–175 rewards `≥8 → 90` and penalizes `<3 → 40` — **meaning quartiles `1` and `2` (the two lowest-cost quartiles in the world!) both score `40` floor, while quartile `4` scores `60`, and `≥8` is unreachable on `1–4`**!
     2. *Source/Rights barrier (`Tier 5`):* Global commodity cost-curve quartile rankings (`1st–4th quartile` across global blast-furnace steel mills, Bayer-Hall aluminium smelters, and mining pits) exist **only in expensive proprietary industry cost curves (`CRU Group`, `Wood Mackenzie`, `S&P Global Commodity Insights`)**, never in Indian statutory filings!
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = INDEX` (conflicting `1–4` descending quartile vs `<3 / 3–5 / 5–8 / ≥8` ascending!), `currency = null`, `basis = VENDOR` (`CRU`/`WoodMac`), `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL`, `freshnessKind = PNL` (200 days).
6. **Observability Classification:** **Non-observable without commercial subscription (`CRU` / `Wood Mackenzie`).** Note also `operatingMetrics.ts` `minimumSourceClass = 'OPERATOR_ENTERED'` (`IID-S4-R6` confirms `VENDOR` is *below* the `OPERATOR_ENTERED` floor!). While occasional issuers (`Hindalco` / `Vedanta Zinc`) assert `"1st quartile global cost position"` in investor presentations, selective marketing quotes cannot produce a verified, uniform `1–4` quartile series across steel/cement/aluminium issuers.
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Excluded Commercial Vendors (`CRU`, `Wood Mackenzie`, `S&P Global`):** Require paid enterprise data subscriptions ($10k+/yr); barred under baseline constraints.
   2. **Alternative (Requires `v2.0.0` Metric Replacement):** Audited financial/operational cost proxy (`Conversion Cost / Tonne` or `Captive Iron-Ore / Captive Coal Integration %` or `Power & Fuel Cost / Revenue %` from Schedule III filings).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `operatingMetrics.ts` L165 (`MM_COST_POSITION`, `INDEX [1, 4]`); `materials-metals-calibration-1.0.0.json` L152–175 (`<3 / 3–5 / 5–8 / ≥8`); `IID-S4-R6-OPERATING-METRICS-2026-11-18.md` §2 (`VENDOR` below `OPERATOR_ENTERED` floor!).
9. **Provenance & Reproducibility Characteristics:** Zero reproducibility from open/public sources (`CRU`/`WoodMac` methodologies are proprietary).
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `NOT_APPLICABLE_NO_SOURCE` (`CRU` / `WoodMac` commercial subscriptions prohibited/unfunded).
11. **Methodology Conflicts & Competing Definitions:** Dual blocker: (a) `Class C3` inverted `1–4` quartile vs ascending `3/5/8` calibration, and (b) `Tier 5` proprietary-only cost curve + `VENDOR` below `OPERATOR_ENTERED` floor.
12. **Missing Evidence or Unresolved Questions:** Whether `sector.materials` `v2.0.0` replaces `MM-007` with an observable Indian filing metric (e.g., `Power & Raw Material Cost ÷ Revenue` or `Captive Input Integration %`) OR removes `MM-007` unless Principal purchases a licensed `CRU`/`WoodMac` feed.
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `CONFLICT_REQUIRES_DECISION` (mutually exclusive register status matching W10 `CONFLICT`, explicitly dual-flagged: Source Authority Class: `Tier 5 — No viable source identified`; Rights: `NOT_APPLICABLE_NO_SOURCE`; Methodology: `CONFLICT_REQUIRES_DECISION`).
    - **Principal Decision Required (`PA-D04` & `PA-D08` / `DG-03`, `DG-10`):** Retain `CONFLICT` refusal on `1.0.0` (do **not** procure `CRU`/`WoodMac` or invert `MM_COST_POSITION` without engine revision); in `sector.materials` `v2.0.0`, replace global cost-curve quartile `MM-007` with an auditable Ind AS cost-efficiency metric (e.g., `Operating Cost ÷ Revenue` or `Captive Integration %`).

---

### `W11-P1-062` — `sector.materials::MM-008` (`Valuation`)

1. **Stable Input ID & Canonical Metric Name:** `W11-P1-062` · `sector.materials::MM-008` — Valuation multiple for the issuer; W10 matrix line `L724`; current W10 status: `UNMAPPED` (prep classification: `S`).
2. **Consuming Sector Engine(s) & Downstream Calculations:** Consumed by `sector.materials` (`MaterialsScoreEngine.ts` L67):
   - Scored via `band('MM-008', input['MM-008'])` (`<10 → 90`, `10–25 → 74.9`, `25–30 → 60`, `≥30 → 40`, descending).
   - Drives **60% of `valuation` pillar** (`0.10` of composite → **6.0% of composite**).
3. **Current Repository Definition & Methodology Contract:**
   - `mapping.ts`: `status = 'UNMAPPED'`, `source = { kind: 'NONE', reason: 'the field does not declare its multiple; no canonical valuation metric' }`.
   - `ies-020-materials/`: contains no `D06` or `D08` doc clarifying whether `MM-008` is `P/E` or `EV/EBITDA` or `EV/Tonne`!
   - **Ambiguity in Calibration & Golden Inputs:** Thresholds `<10 / 10–25 / 25–30 / ≥30` (and golden inputs `22` steel, `12` cement, `35` stressed) span **P/E-like** values (`10–30×`, too high for steel `EV/EBITDA` `4–8×`, yet `<10 → 90` fits `EV/EBITDA` while `10–25` fits `P/E` or high-multiple Indian cement `EV/EBITDA` `12–20×`!).
4. **Expected Unit, Scale, Currency & Accounting/Reporting Basis:** `engineUnit = TIMES (descending)`, `currency = INR`, `scale = 1 = 1 turn` (ambiguous multiple!), `basis = DERIVED`, `scope = CONSOLIDATED`.
5. **Expected Frequency, Reporting Period & Point-in-Time Semantics:** `periodType = ANNUAL` (`EBITDA` or `PAT`, 200-day freshness) paired with `asOf` `MarketCap` (`≤ 5` trading days per `W12`) + `W07` `netDebt` if `EV/EBITDA` is chosen.
6. **Observability Classification:** **100% derivable internally from existing `LINE_ITEMS` + governed `PriceRecord` (+ `W07 netDebt` if `EV/EBITDA`)**, blocked **solely** because `MM-008` never declares which valuation multiple it expects!
7. **Candidate Canonical Source(s) (Ordered by Authority):**
   1. **Tier 1 (Internal Governed `PriceRecord` + `LINE_ITEMS` + `W07`):** Either `PE_RATIO_X` (`MarketCap ÷ PROFIT_AFTER_TAX`, matching `<10 / 10–25 / 25–30 / ≥30` numerical range for cyclical steel & cement P/E, refusing `PAT ≤ 0`) OR `W07`-guarded `EV_TO_EBITDA_X` (requiring `v2.0.0` recalibration of `10 / 25 / 30` down to `<6 / 6–9 / 9–12 / ≥12×` for cyclical metals, or `<10 / 10–15 / 15–20 / ≥20×` for cement!).
8. **Exact Source Documentation / Filing / Regulator / Vendor Evidence Found:** `materials-metals-calibration-1.0.0.json` L176–199; `materials-metals-golden-reference-1.0.0.json` (`22 / 12 / 35`); `mapping.ts` L724; `L-040`; `W12`.
9. **Provenance & Reproducibility Characteristics:** 100% deterministic under `W07`/`W12` once the Principal designates `PE_RATIO_X` vs `EV_TO_EBITDA_X`.
10. **Licensing, Redistribution, Commercial-Use & Local-Retention Rights Status:** `AUTHORIZED_INTERNAL_DERIVATION`.
11. **Methodology Conflicts & Competing Definitions:** Undeclared multiple (`EV/EBITDA` vs `P/E` vs `P/B` for cyclical troughs when `PAT ≤ 0` or `EBITDA` collapses at cycle bottom); `<10 / 10–25 / 25–30 / ≥30` fits `P/E` numerically except `<10` is unusually low for Indian cement `P/E` (`25–45×`) and `10–25` is high for integrated steel `EV/EBITDA` (`5–8×`).
12. **Missing Evidence or Unresolved Questions:** Principal selection of `PE_RATIO_X` (usable immediately under `1.0.0` with `W12` alignment and `L-040` `PAT ≤ 0` refusal) vs `EV_TO_EBITDA_X` in `sector.materials` `v2.0.0` (with subsegment-calibrated `steel/aluminium` vs `cement` bands).
13. **Recommended Disposition & Exact Principal Decision Required:**
    - **Phase 1 Disposition:** `METHODOLOGY_UNRESOLVED` (Source Authority Class: `Tier 1 — Verified authoritative source` [internal `PriceRecord` + `LINE_ITEMS` + `W07`]; Rights: `AUTHORIZED_INTERNAL_DERIVATION`; Methodology: `METHODOLOGY_UNRESOLVED`).
    - **Principal Decision Required (`PA-D02` & `PA-D05` / `DG-05`, `DG-08`):** Designate canonical multiple for `MM-008` — recommend `W07`-guarded `EV_TO_EBITDA_X` paired with `sector.materials` `v2.0.0` subsegment thresholds (`steel/aluminium` vs `cement`, preserving earnings/asset-cycle comparability when cyclical `PAT ≤ 0`), or explicitly bind `PE_RATIO_X` if preserving `1.0.0` `<10/10–25/25–30/≥30` bands.

---

## Appendix A — Part 2 Disposition Summary (`W11-P1-029`–`W11-P1-062`, 34 Inputs)

| Phase 1 Disposition | Count | Part 2 Input IDs |
|---|---:|---|
| `CONFLICT_REQUIRES_DECISION` | 8 | `W11-P1-032`, `033`, `034`, `038`, `050`, `051`, `055`, `061` |
| `READY_FOR_PRINCIPAL_DECISION` | 6 | `W11-P1-036`, `037`, `040`, `044`, `045`, `052` |
| `SOURCE_VERIFIED` | 0 | — *(both `SOURCE_VERIFIED` inputs `001`, `003` are in Part 1)* |
| `RIGHTS_UNVERIFIED` | 3 | `W11-P1-041`, `054`, `059` |
| `METHODOLOGY_UNRESOLVED` | 10 | `W11-P1-031`, `035`, `043`, `046`, `047`, `048`, `056`, `058`, `060`, `062` |
| `SOURCE_CANDIDATE` | 2 | `W11-P1-029`, `039` |
| `NO_VIABLE_SOURCE_IDENTIFIED` | 5 | `W11-P1-030`, `042`, `049`, `053`, `057` *(plus `W11-P1-061` dual-flagged under `CONFLICT_REQUIRES_DECISION`)* |
| **Total (Part 2)** | **34** | **`W11-P1-029` through `W11-P1-062`** |
