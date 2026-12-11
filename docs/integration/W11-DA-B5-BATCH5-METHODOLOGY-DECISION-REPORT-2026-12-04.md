# W11-DA — Batch 5 Methodology Decision Report

**Work item `W11-DA-B5`. Status: DECISION PREPARATION ONLY — NO IMPLEMENTATION AUTHORITY GRANTED, NO CODE, MAPPING, CALIBRATION, PIN OR CERTIFICATION STATE CHANGED.**

> **Update 2026-12-04 — IMPLEMENTED.** The owner approved all eight recommendations and `Q1`–`Q9`. `W11-DB` (tracker §16.443) implemented them; see `W11-DB-BATCH5-IMPLEMENTATION-2026-12-04.md` for the record, the reconciliation counts (`29 → 21` blocked) and the seven remaining open items. This document is left as the decision record it was, not rewritten to match what was later built.

Prepared 2026-12-04 at branch `arena/04f25b84-iips-review-recovered`, commit **`73a5ab42`** (PR #699, open, unmerged). Governed by `PA-PH-A-00: Option A1` (the `v3.0.0` / `IIPS_INVESTMENT_FUNDAMENTALS_V6` track), the `W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md` dispositions, `CR-1`–`CR-7`, and the frozen-calibration policy.

---

## 0. Result, and one correction to the work item's premise

| Question | Answer |
| :--- | :--- |
| How many Batch 5 `HOLD` inputs have **no approved methodology**? | **Eight**, not nine (§0.1) |
| Are all eight accounted for below? | Yes — one subsection each, plus a consolidated decision table (§2) |
| Does this report approve anything? | **No.** It recommends; the Principal Authority decides |
| Would approval alone make any input GREEN? | **No.** Approval is policy; implementation and calibration scores remain separately unauthorised (`CR-7`) |
| Is implementation authorised? | **No.** Six of the eight need `v3.0.0` work under the `PA-PH-A-00` charter |

### 0.1 Why eight, not nine

The work item inherits the figure **nine** from the reconciliation published as `73a5ab42`. That document's §3.3 grouped the 29 red inputs by blocker and has since been corrected:

| Item | Reconciliation as first published | Corrected | Evidence |
| :--- | :--- | :--- | :--- |
| `sector.materials::MM-004` (PA 060) | "no approved method" | **approved, unimplemented** | `PA-PH-A-06 §12.1(2)` binds `060` to `ROCE_CLOSING_PCT` |
| `sector.materials::MM-008` (PA 062) | "no approved method" | **approved, unimplemented** | `PA-PH-A-06 §12.1(1)` binds `062` to `EV_TO_TRAILING_EBITDA_X` |
| consumer `roic` (PA 034) | "approved under A-06" | **no approved method** | `PA-PH-A-06 §12.1(4)`: *"this ruling addresses the four Batch 5 `HOLD` inputs — `020`, `023`, `060`, `062`"* |

Net: 9 − 2 + 1 = **8**. The arithmetic behind the corrected partition: of **25** `HOLD` items, **17** carry a Phase A ruling, **8** do not — and of those 25, five are already authorised (`025`, `026`, `040`, `041`, `045`), leaving **20 red `HOLD`** rows of which **12** are approved-and-unimplemented and **8** are this report's subject.

| The eight | Sector | PA | Registry status | Defect / gap class |
| :--- | :--- | :--- | :--- | :--- |
| `HC-007` | Healthcare `IES-009` | 008 `HOLD` | `CONFLICT` | Opposing monotonicity: one field, two band directions |
| `HC-012` | Healthcare `IES-009` | 009 `HOLD` | `UNMAPPED` | No statutory disclosure; cross-subsector definition |
| `ebitdaMargin` | Hospitality `IES-010` | 014 `HOLD` | `CONFLICT` | Frozen engine `× 2` + wrong band family (Class C1) |
| `roic` | Hospitality `IES-010` | 017 `HOLD` | `CONFLICT` | Frozen engine `× 2` + RevPAR band family + undefined ROIC |
| `priceContribution` | Consumer `IES-013` | 029 `HOLD` | `UNMAPPED` | Price/volume split is not a statement item |
| `marginResilience` | Consumer `IES-013` | 031 `HOLD` | `UNMAPPED` | Unitless index with no closed formula |
| `roic` | Consumer `IES-013` | 034 `HOLD` | `CONFLICT` | Wrong band family + shared undefined ROIC |
| `evRevenue` | Technology `IES-015` | 044 `HOLD` | `UNMAPPED` | Interface permits two multiple families, undecided |

`MM-004` and `MM-008` are **not** in this report. They are already approved by `PA-PH-A-06` and sit in the implementation queue (§5.3), not the methodology queue.

---

## 1. The frame every recommendation is written against

1. **`PA-PH-A-00: Option A1`** — `v1.0.0` stays byte-identical; any change to engine behaviour lands in a governed `v3.0.0` track with additive `V6`. A defect that lives in a frozen engine **cannot** be fixed by a mapping or a dataset (§3.3, §3.4, §3.7).
2. **`CR-7`** — approval is not qualification. A ruling that fixes a definition does not make the input resolve, test or qualify.
3. **`CR-4` / `CR-5`** — missing disclosure stays missing; structurally inapplicable subsegments get an explicit `NOT_APPLICABLE`, never a neutral score.
4. **`CR-3`** — no vendor panel (NielsenIQ, Kantar, IQVIA, STR/CoStar) enters a derivation.
5. **The Phase A ruling pattern** (`PA-PH-A-03` → `-06`) — the ruling fixes the **exact formula**, the **denominator convention**, the **refusal behaviour**, and the **band structure**; it explicitly **infers no numeric scores**. Band scores require separate authorisation. Every recommendation below follows that shape.
6. **Closing balances** — `ROCE_CLOSING_PCT` (`mapping.ts:148`) is the template: closing period-end denominator, `policyGate: 'CLOSING_BALANCE_DENOMINATOR'`, default `allowClosingBalanceRatioDerivations: false` (`types.ts:316`), with the deviation declared.

---

## 2. Consolidated decision table

| # | Input | Sector | PA | Recommended methodology | Engine change? | Calibration change? | Decision requested |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `HC-007` receivables | Healthcare | 008 | Split: `RECEIVABLE_DAYS` derivation, **efficiency pillar only**; remove the revenue-quality fallback; subsector DSO bands | **Yes — `v3.0.0`** | `v3.0.0` DSO bands (hospital vs pharma) | Adopt split; approve formula + refusal; scores later |
| 2 | `HC-012` recurring revenue | Healthcare | 009 | `HC_RECURRING_REVENUE_PCT` with a closed-rule subsector applicability set (`NOT_APPLICABLE` for acute hospitals), audited disclosure only | **Yes — `v3.0.0`** (needs `NOT_APPLICABLE` renormalisation) | none on `v1.0.0`; `v3.0.0` weights | Adopt scoped metric; confirm NA set |
| 3 | hospitality `ebitdaMargin` | Hospitality | 014 | Remove `× 2`; new `HM-011` EBITDA-margin band family; bind existing `EBITDA_MARGIN_PCT` | **Yes — `v3.0.0`** | `v3.0.0` `HM-011` | Adopt; scores later |
| 4 | hospitality `roic` | Hospitality | 017 | Shared `ROIC_PCT` derivation + `HM-012` ROIC bands; remove `× 2` and the RevPAR band family | **Yes — `v3.0.0`** | `v3.0.0` `HM-012` | Adopt shared definition; scores later |
| 5 | consumer `priceContribution` | Consumer | 029 | `CM_PRICE_CONTRIBUTION_PCT` from issuer-disclosed UVG/price growth; negative preserved; refuse when volume is undisclosed | No | none | Approve formula + obsolescence origin/visibility rule |
| 6 | consumer `marginResilience` | Consumer | 031 | `MARGIN_RESILIENCE_INDEX = clamp(1 − popSD ÷ mean, 0, 1)`, 5-year preferred, 3-year minimum | No | none (INDEX bands unchanged) | Approve formula, lookback, refusal |
| 7 | consumer `roic` | Consumer | 034 | Shared `ROIC_PCT` + `CM-005-roic` bands; stop banding with revenue-growth thresholds | **Yes — `v3.0.0`** | `v3.0.0` `CM-005-roic` | Adopt; scores later |
| 8 | technology `evRevenue` | Technology | 044 | Declare the multiple per subsegment: `it-services` → `EV_TO_TRAILING_EBITDA_X` now; other subsegments refuse until their multiple is declared | **No** for `it-services` | none | Approve subsegment→multiple table |

**What approval of all eight would and would not achieve.** It would clear the *methodology* objection on eight rows. It would not make any of them GREEN: six still need `v3.0.0` engine/calibration work, and all eight still need the numeric band scores that this report deliberately does not propose, plus evidence.

---

## 3. Detailed reasoning

### 3.1 `HC-007` — Working capital / receivables (payer-mix proxy) · Healthcare · PA 008 `HOLD`

**What it is meant to measure.** A payer-mix quality signal: a hospital's receivables position read as a proxy for how much of its revenue is collectible from institutional payers (insurance, government schemes) versus self-pay, and simultaneously a working-capital efficiency signal (days sales outstanding).

**Why the current methodology is not approved.** One field is read twice, in opposite directions (`mapping.ts` `calibrationImplication`): `bandRevenueQuality` scores `≥70 → 90 / ≥50 → 70 / <50 → 40` (higher is better, `%` payer quality, 20 % of the composite), while `bandEff` scores `<30 → 90 / <40 → 75 / <50 → 60 / ≥50 → 35` (lower is better, days, 15 %). A value of `60` scores `70` on quality and `35` on efficiency; a value of `25` scores `40` and `90`. No single observation satisfies both, so no mapping can be authorised. The same field is also the fallback that *substitutes for* `HC-012` when recurring revenue is absent — so a DSO number currently masquerades as revenue quality.

**Options.**

| Option | What it does | Implication |
| :--- | :--- | :--- |
| **A. Keep `CONFLICT`** | Refuses the input on `v1.0.0` | Honest, and free — but forfeits 15 % of the composite for every hospital issuer, permanently |
| **B. Split and restrict** | New closed derivation `RECEIVABLE_DAYS = 365 × TRADE_RECEIVABLES ÷ REVENUE_FROM_OPERATIONS`; `HC-007` becomes a **days** input read only by the efficiency pillar; the revenue-quality fallback is deleted so `HC-012` (or `NOT_APPLICABLE`) owns that pillar | Needs a `v3.0.0` engine edit; the derivation uses only `V1` line items already governed; the ambiguity disappears because one field has one direction |
| **C. Keep one number, fix only the bands** | Re-band both readings around one convention | Impossible without deciding which of two opposite conventions the number is in — the defect is the double reading, not the thresholds |

**Recommendation — Option B.** The field is a genuine efficiency measure and the payer-mix job belongs to `HC-012`; splitting removes the silent substitution that no other approved ruling permits. The derivation matches the closing-balance discipline of `ROCE_CLOSING_PCT` (RT1), refuses revenue `≤ 0` (`FIELD_ZERO_DENOMINATOR`), and needs no external source — `TRADE_RECEIVABLES` and `REVENUE_FROM_OPERATIONS` are governed `V1` line items.

**Work after approval.** Add `RECEIVABLE_DAYS` to `DerivationId` (`types.ts`), `DERIVATIONS` (`mapping.ts`) and `resolve.ts` with `policyGate: 'CLOSING_BALANCE_DENOMINATOR'`; flip `HC-007` to `DERIVED`, unit `DAYS`; ship `HealthcareScoreEngine` `v3.0.0` that stops reading `HC-007` in `bandRevenueQuality`; add `v3.0.0` DSO bands for hospital/diagnostics versus pharma; regenerate `mappingDigest`, the W10 matrix and the golden/replay baselines; extend the A13 pin ledger additively. Tests: derivation arithmetic, zero-revenue refusal, closing-balance gate default-refusal and opt-in, "no fallback" assertion on the revenue-quality pillar, qualification routing per subsector, W11 refusal while unqualified.

### 3.2 `HC-012` — Recurring revenue share · Healthcare · PA 009 `HOLD`

**What it is meant to measure.** The share of revenue that repeats by contract or therapy rather than being won afresh each year — chronic-therapy prescriptions in branded pharma, long-term supply agreements in API/CDMO, subscription panels in diagnostics.

**Why the current methodology is not approved.** There is no statutory disclosure duty: Ind AS 108/115 disaggregate by geography or segment, never by recurring versus non-recurring. The field drives 100 % of the 20 % revenue-quality pillar with bands `≥70 / 50–70 / <50`, and the only canonical recurring-revenue metric (`TM_RECURRING_REVENUE_PCT`) is Technology-bound — reusing it would import another sector's definition. The available third-party route (IQVIA-derived chronic-share in investor decks) is barred by `CR-3`.

**Options.**

| Option | What it does | Implication |
| :--- | :--- | :--- |
| **A. Decommission in `v3.0.0`** | Drop the input; re-weight revenue quality onto other observables | Simple and honest, but discards the one quality signal that distinguishes a chronic-therapy franchise from an acute-care one |
| **B. Define and scope** | `HC_RECURRING_REVENUE_PCT` (`PERCENT`, `[0,100]`, `OPERATOR_ENTERED`) restricted by a `SubsectorApplicabilityRule`: applicable to `pharma-branded`, `api-cdmo`, `diagnostics`; `NOT_APPLICABLE` to acute `hospitals` | Uses the closed-rule machinery already built in Block 1A; the engine must honour `NOT_APPLICABLE` and renormalise, which is the Batch 4 Part B architecture (approved, unimplemented) |
| **C. Borrow the technology metric** | Map to `TM_RECURRING_REVENUE_PCT` | Forbidden by the existing row's own deviation note and by the "never substitute another issuer's/sector's metric" discipline; rejected |

**Recommendation — Option B.** It keeps the signal where it exists, refuses it where it does not (`CR-4`), and gives acute hospitals an explicit `NOT_APPLICABLE` rather than a silent zero (`CR-5`). It is also the only option that removes the `HC-007` substitution honestly, because the pillar then has a defined owner or an explicit NA.

**Work after approval.** Add `HC_RECURRING_REVENUE_PCT` to `V6` `OPERATING_METRICS` (`PERCENT`, floor `OPERATOR_ENTERED`); add the subsector applicability rule; map `HC-012`; `v3.0.0` healthcare engine and calibration to honour NA renormalisation; regenerate digests, matrix and baselines. Tests: NA routing per subsector, refusal when applicable-but-undisclosed, no zero-fill, digest/matrix assertions, W11 refusal.

### 3.3 Hospitality `ebitdaMargin` — PA 014 `HOLD`

**What it is meant to measure.** EBITDA as a share of revenue — the operating profitability of the hotel portfolio.

**Why the current methodology is not approved.** The frozen engine computes `band('HM-008-gop', ebitdaMargin * 2)` (`HospitalityScoreEngine.ts:38`). A `20 %` EBITDA margin is evaluated as `40 %` and scores the ceiling `90`; differentiation between operators collapses, and the bands are a **GOP-margin** family applied to an **EBITDA** input. The defect is in frozen code, so no mapping or dataset can fix it.

**Options.**

| Option | What it does | Implication |
| :--- | :--- | :--- |
| **A. Keep `CONFLICT`** | Refuses on `v1.0.0` | Loses 40 % of the profitability pillar for every hotel issuer |
| **B. `v3.0.0` correction** | Remove `× 2`; add a dedicated `HM-011-ebitda-margin` band family (`<15 / 15–25 / 25–35 / >35 %`); bind the existing `EBITDA_MARGIN_PCT` derivation | Costs an engine version; restores a defensible reading; the derivation already exists and is verified over `V1` line items |

**Recommendation — Option B.** There is no source problem and no definition problem here — only a scaling and band-family defect. `EBITDA_MARGIN_PCT` is already a closed derivation (`mapping.ts:52`) so the only work is the governed engine correction. The alternative (mapping the input to `half` the true margin to defeat the `× 2`) is rejected outright: it would encode a compensating error and corrupt every downstream consumer.

**Work after approval.** `HospitalityScoreEngine` `v3.0.0` (remove the multiplier, read `HM-011`), `hospitality-calibration-3.0.0.json` with the band family, mapping row `CONFLICT → DERIVED`, golden/replay baselines per the frozen-calibration policy, additive A13 ledger extension, matrix and digest regeneration. Tests: `20 %` scores mid-band not ceiling; monotonicity across `10/20/30/40 %`; parity rejection for the old `× 2` path; baseline replay; A13 pin parity.

### 3.4 Hospitality `roic` — PA 017 `HOLD`

**What it is meant to measure.** Return on invested capital — what the hotel operator earns on the capital tied up in owned and leased assets.

**Why the current methodology is not approved.** Two independent defects: the engine evaluates `band('HM-009-revpar-growth', roic * 2)` (`HospitalityScoreEngine.ts:42`), so an `8 %` ROIC is doubled to `16 %` and compared against RevPAR-growth thresholds (`3 / 8 / 15`) that are in a different unit family entirely and score `90`. Separately, ROIC has no closed definition in the programme: the invested-capital base, the tax treatment of NOPAT, and whether `CURRENT_INVESTMENTS` is deducted are all undecided — and `CURRENT_INVESTMENTS` is itself a field with known `W07` `L-039` blocking (`sector.businessModel`-independent; the capital-structure builder refuses when it is missing).

**Options.**

| Option | What it does | Implication |
| :--- | :--- | :--- |
| **A. Keep `CONFLICT`** | Refuses on `v1.0.0` | Loses 30 % of the capital-risk pillar |
| **B. Shared `ROIC_PCT` + `v3.0.0` hospitality fix** | One closed derivation used by both hospitality (`017`) and consumer (`034`); engine removes `× 2` and reads a true `HM-012` ROIC family | One definition, one implementation, two sectors unblocked; costs a `v3.0.0` engine and an owner ruling on the invested-capital base |
| **C. Sector-specific ROIC for hospitality only** | Define ROIC twice, once per sector | Duplicates a formula and guarantees the two sectors drift; rejected |

**Recommendation — Option B**, with the exact definition:

```
ROIC_PCT = 100 × NOPAT ÷ (TOTAL_EQUITY + GROSS_DEBT − CASH_AND_CASH_EQUIVALENTS)
NOPAT    = EBIT × (1 − effective_tax_rate),  EBIT = PROFIT_BEFORE_TAX + FINANCE_COSTS
```

closing balances at the pinned period end, `policyGate: 'CLOSING_BALANCE_DENOMINATOR'`, refusing when PBT `≤ 0`, when the effective rate falls outside `[0, 1]`, when the denominator is `≤ 0`, or when `GROSS_DEBT` is unavailable from `W07`. **`CURRENT_INVESTMENTS` is deliberately not deducted**: including it would make the derivation depend on a field that `W07` already refuses when missing, turning a valuation input into a data-availability lottery. That choice is a declared deviation and is **Question `Q3`** for the owner.

**Work after approval.** `ROIC_PCT` in `types.ts` / `mapping.ts` / `resolve.ts` with the policy gate and the four refusals; `v3.0.0` hospitality engine (remove `× 2`, read `HM-012`), calibration bands (proposal only: `<6 / 6–10 / 10–15 / ≥15 %`); baselines, A13 ledger, matrix, digest. Tests: formula against hand-computed values, PBT `≤ 0` refusal, unusual tax-rate refusal, negative-base refusal, W07-missing refusal, band monotonicity, replay.

### 3.5 Consumer `priceContribution` — PA 029 `HOLD`

**What it is meant to measure.** How much of revenue growth came from price rather than volume — the pricing-power signal, 40 % of the consumer quality pillar with bands `<30 / 30–50 / 50–70 / >70`.

**Why the current methodology is not approved.** The price/volume split is not a financial-statement item and has no canonical metric. `Ind AS 115` disaggregation does not carry it. It is disclosed only voluntarily — and unevenly: FMCG issuers publish underlying volume growth (UVG) or price growth in results releases and MD&A, while conglomerates (`ITC`, `HUL`, `Titan`) disclose at a level that does not map to the consolidated entity. The residual `(g_rev − g_vol) ÷ g_rev` is also **price plus mix**, not pure price, and its behaviour when `g_rev ≤ 0` or `g_vol > g_rev` is undefined.

**Options.**

| Option | What it does | Implication |
| :--- | :--- | :--- |
| **A. Define `CM_PRICE_CONTRIBUTION_PCT`** | Closed formula from the issuer's own disclosed volume growth, with explicit refusals and a declared "price + mix" deviation | Restores 40 % of the quality pillar for the issuers that do disclose; refuses the rest honestly; no vendor data |
| **B. Replace in `v3.0.0`** | Substitute a statement-observable quality metric | Universal coverage, but abandons pricing power — the defining consumer quality attribute — and requires a `v3.0.0` calibration |
| **C. Keep `UNMAPPED`** | Nothing changes | 40 % of consumer quality stays dark |

**Recommendation — Option A.** The consumer sector already has an admitted real issuer (`Marico`) whose results release states domestic UVG; a rubric that consumes exactly that disclosure turns an existing, permitted source into a governed input. The formula:

```
CM_PRICE_CONTRIBUTION_PCT = 100 × (g_rev − g_vol) ÷ g_rev,  only when g_rev > 0
```

with `g_rev` and `g_vol` taken from the **same** consolidated period and **same** scope; refuse when volume growth is not disclosed, when the disclosed basis is India-only while the mapping demands `CONSOLIDATED`, or when `g_rev ≤ 0`. **Negative contributions are preserved** (a volume-led year is a real observation and scores in the `<30` band) — consistent with `PA-PH-A-03`, which refuses to floor negative cash flow. The declared deviation is that the residual is price **plus mix**, because no issuer separates the two.

**Work after approval.** `CM_PRICE_CONTRIBUTION_PCT` in `V6` `OPERATING_METRICS` (`PERCENT`, range `[−100, 100]`, floor `OPERATOR_ENTERED`); mapping row `UNMAPPED → MAPPED`; no engine change; digest, matrix and tests. Tests: arithmetic, `g_rev = 0` refusal, undisclosed-volume refusal, scope-mismatch refusal, negative preservation, band placement of a negative value.

### 3.6 Consumer `marginResilience` — PA 031 `HOLD`

**What it is meant to measure.** Whether margins hold through an input-cost cycle — a stability index over the EBITDA-margin history, 30 % of the quality pillar, bands `0.4 / 0.6 / 0.8` on a unitless index.

**Why the current methodology is not approved.** The calibration expects an index in `[0, 1]`; no metric exists, no derivation defines one, and the formula, the lookback and the negative-mean behaviour are all undecided. Nothing about the *source* is missing — the inputs are governed `V1` line items — so this is a pure definition gap.

**Options.**

| Option | What it does | Implication |
| :--- | :--- | :--- |
| **A. `1 − CV`, 5-year** | `clamp(1 − popSD ÷ mean, 0, 1)` over five consecutive annual periods | Most discriminating; excludes recently listed issuers |
| **B. `1 − CV`, 3-year minimum** | Same formula, five periods preferred, three accepted | Keeps recent listings in scope at some cost in stability measurement |
| **C. `1 − range ÷ mean`** | Uses only the extremes | Sensitive to a single bad year; discards the shape of the series; rejected |

**Recommendation — Option B.** The formula is deterministic, uses population standard deviation (not sample, so the result does not depend on a statistical convention), divides by the mean margin and refuses rather than imputes when `mean ≤ 0` (`FIELD_NEGATIVE_BASE`) or when fewer than three consecutive annual consolidated periods exist (`FIELD_LOOKBACK_INSUFFICIENT`). Three years is the pragmatic floor: a five-year-only rule would exclude every issuer listed after 2021 from 30 % of the quality pillar. The engine needs no change — the `INDEX` bands stay exactly as frozen.

**Work after approval.** New `MARGIN_RESILIENCE_INDEX` derivation and, because `resolve.ts` currently resolves derivations from a single period, a **multi-period series check** (the one genuinely new piece of machinery in this report); mapping row `UNMAPPED → DERIVED`; digest, matrix, tests. Tests: known series → known index; `mean ≤ 0` refusal; 2-period refusal; 3-period acceptance; 5-period preference; window ordering (no arbitrary period skipping); band placement at `0.39 / 0.6 / 0.81`.

### 3.7 Consumer `roic` — PA 034 `HOLD`

**What it is meant to measure.** Return on invested capital for a consumer franchise — 30 % of the profitability pillar.

**Why the current methodology is not approved.** The frozen engine bands `roic` with `CM-002-revenue-growth` thresholds (`2 / 5 / 10`, `ConsumerScoreEngine.ts:44`). A `12 %` ROIC and a `45 %` ROIC both score `90`; the measure is indistinguishable from growth. And, as in §3.4, ROIC has no closed definition.

**Options.**

| Option | What it does | Implication |
| :--- | :--- | :--- |
| **A. Keep `CONFLICT`** | Refuses | 30 % of profitability stays dark |
| **B. Shared `ROIC_PCT` + `CM-005-roic` bands in `v3.0.0`** | Same derivation as §3.4; new band family (proposal: `<8 / 8–14 / 14–22 / ≥22 %`) | Consistent with §3.4, one formula; costs a `v3.0.0` engine change |

**Recommendation — Option B**, explicitly **paired with §3.4**: one derivation, two sectors, one owner ruling on the invested-capital base (`Q3`). Defining ROIC twice would guarantee drift and is rejected.

**Work after approval.** Shared derivation (as §3.4); `ConsumerScoreEngine` `v3.0.0` reading `CM-005-roic` instead of `CM-002-revenue-growth`; calibration, baselines, A13 ledger, matrix, digest. Tests: `12 %` and `45 %` no longer collapse to the same score; band monotonicity; the refusals of §3.4.

### 3.8 Technology `evRevenue` — PA 044 `HOLD`

**What it is meant to measure.** The valuation multiple — enterprise value over revenue, **or** over EBITDA depending on subsegment — 100 % of the technology valuation pillar, bands `<8 / 8–12 / 12–16 / ≥16` scored descending.

**Why the current methodology is not approved.** The engine interface permits either multiple per subsegment and the calibration never says which. The frozen bands (`8 / 12 / 16`) are an **EBITDA**-multiple family; applied to `EV/Revenue` for an Indian IT-services firm (typically `4–6×` revenue) every issuer scores the `90` ceiling. The engine also applies subsegment band overrides for `TM-006/007/008/011` but **not** for `TM-004`, so nothing in the calibration disambiguates. Enterprise value additionally needs a share count (`SHARES_OUTSTANDING`, `V4`) and a `W07`-guarded net-debt bridge.

**Options.**

| Option | What it does | Implication |
| :--- | :--- | :--- |
| **A. Declare the multiple per subsegment, `it-services` first** | `it-services` → `EV_TO_TRAILING_EBITDA_X` (existing derivation); other subsegments refuse until their family is declared | Implementable **without** an engine change for the one subsegment that has an admitted issuer (`Infosys`); honest refusal elsewhere |
| **B. Declare `EV/EBITDA` for everything** | One metric, all subsegments | Simple, but misprices SaaS/platform businesses where revenue multiples are the convention — a declared-wrong measure |
| **C. Declare `EV/Revenue` for everything** | One metric, all subsegments | The `8/12/16` bands then score every IT-services issuer at the ceiling — the defect this input already has |

**Recommendation — Option A.** Bind `it-services` to `EV_TO_TRAILING_EBITDA_X` (already a closed derivation, `mapping.ts:185`), require `SHARES_OUTSTANDING` only (no diluted fallback, consistent with `PA-PH-A-05`), build EV as `R6 price × shares + W07 net debt + minority interest + preference capital`, and refuse when EBITDA `≤ 0`. For the remaining subsegments (`software-saas`, `digital-platforms`, `internet-consumer-tech`, `semiconductors`, `electronics-hardware`) the row stays refused, with the subsegment→multiple table left to `v3.0.0` — that table is **Question `Q9`**.

**Work after approval.** Mapping row `UNMAPPED → DERIVED` with subsegment dispatch in the resolver; no engine change for `it-services`; digest, matrix, tests. Tests: `it-services` resolves `EV/EBITDA` and a `14×` issuer lands mid-band not at the ceiling; refusal for undeclared subsegments; non-positive EBITDA refusal; net-debt-missing refusal; share-count-only rule.

---

## 4. Consistency with approved policy

| Recommendation element | Existing precedent it reuses |
| :--- | :--- |
| Exact formula + refusal behaviour + "no inferred scores" | `PA-PH-A-05` (PE ratio), `PA-PH-A-06` (EV/EBITDA, ROCE) |
| Closing-balance denominators with a policy gate | `ROCE_CLOSING_PCT` (`mapping.ts:148`), Batch 1B (`§16.500`) |
| Signed negative values preserved, never floored | `PA-PH-A-03` (negative FCF) |
| Share count only, no diluted fallback | `PA-PH-A-05 §11.1(3)` |
| Closed-rule `NOT_APPLICABLE` for subsectors | Block 1A `SubsectorApplicabilityRule`; Batch 4 Part B |
| Engine defect → governed `v3.0.0`, never an in-place fix | `PA-PH-A-00: Option A1`; `FROZEN_CALIBRATION_CHANGE_POLICY.md` |
| One derivation, many sectors | `PA-PH-A-06` (shared ROCE), `PA-PH-A-03` (shared FCF yield) |
| No vendor panel | `CR-3` |

Where a recommendation departs from a precedent it says so in the row: `CURRENT_INVESTMENTS` is **not** deducted from ROIC (§3.4, `Q3`), and price contribution is a **price + mix** residual (§3.5).

---

## 5. Implementation and testing work after approval

### 5.1 Shared changes

| Change | Files | Note |
| :--- | :--- | :--- |
| New derivations `RECEIVABLE_DAYS`, `ROIC_PCT`, `MARGIN_RESILIENCE_INDEX`, `CM_PRICE_CONTRIBUTION_PCT` | `qualification/types.ts`, `mapping.ts`, `resolve.ts` | Four new `DerivationId` members; registry currently holds **20** |
| Multi-period series resolution | `resolve.ts` | New capability; only `MARGIN_RESILIENCE_INDEX` needs it |
| New `V6` metrics | `contracts/operatingMetrics.ts` | `HC_RECURRING_REVENUE_PCT`, `CM_PRICE_CONTRIBUTION_PCT` (`V6` is the additive schema per `PA-PH-A-21`) |
| Subsector applicability rules | `mapping.ts` | `HC-012`, and `HC-007` after the split |
| `v3.0.0` engines and calibrations | `sector-engines/{healthcare,hospitality,consumer}/**` | Six of the eight rows; additive only, `v1.0.0` untouched |
| Baselines, matrix, digest | `W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md`, golden/replay fixtures | Regenerated, never hand-edited |
| A13 addendum ledger | pin ledger (`np12-n4`) | Additive extension; the protected-surface rule rejects new `*V3*` files without it |

### 5.2 Tests every row must carry

1. **Derivation arithmetic** against hand-computed values, including a negative and a boundary case.
2. **Every refusal**: zero denominator, negative base, missing component, insufficient lookback, undeclared subsegment, scope mismatch.
3. **Band placement**: the value that used to hit a ceiling must land mid-band; monotonicity across the range.
4. **Digest and matrix**: `mappingDigest` recomputed; W10 matrix regenerated and asserted.
5. **W11 execution refusal** while the input remains unqualified — no defaulting, no neutral fill.
6. **Pins**: `70/70` Stage-2 values unchanged; `8/8` `CERTIFIED_ENGINES_V2` still `PENDING_VERIFICATION`.
7. **Sector acceptance suite** run for the affected engine.

### 5.3 Not in this report

`MM-004` (PA 060) and `MM-008` (PA 062) are already approved by `PA-PH-A-06` — binding to `ROCE_CLOSING_PCT` and `EV_TO_TRAILING_EBITDA_X` with materials bands — and belong to the implementation queue, not here. They are recorded so the count reconciles: 8 (this report) + 12 (approved, unimplemented) + 3 (Batch 4) + 6 (Batch 6) = 29 red inputs.

---

## 6. Unresolved questions for the owner

| # | Question | Blocks |
| ---: | :--- | :--- |
| `Q1` | Confirm the work item is **eight** inputs, not nine (§0.1), and that `MM-004`/`MM-008` stay in the implementation queue | Scope of `W11-DA-B5` |
| `Q2` | `ROIC_PCT` tax convention when `PBT ≤ 0` — refuse, or use the statutory rate? | §3.4, §3.7 |
| `Q3` | Is `CURRENT_INVESTMENTS` deducted from invested capital? (Recommendation: no, to avoid coupling to a `W07`-refused field) | §3.4, §3.7 |
| `Q4` | Margin-resilience lookback: 3-year minimum (recommended) or 5-year-only | §3.6 |
| `Q5` | `HC-012`: scoped `NOT_APPLICABLE` metric (recommended) or decommission | §3.2 |
| `Q6` | Is a **negative** price contribution admissible (recommended) or should a volume-led year refuse | §3.5 |
| `Q7` | Band **scores** — none are proposed here, by design. Who approves them, and in which ruling | All eight |
| `Q8` | Implementation authority: `v3.0.0` track grant for the six engine-dependent rows | §3.1, §3.2, §3.3, §3.4, §3.7 |
| `Q9` | Technology subsegment→multiple table for the five non-`it-services` subsegments | §3.8 |

---

## 7. What this report does not do

- It grants **no** implementation authority — every recommendation is policy text awaiting a ruling.
- It proposes **no** numeric band scores, consistent with `PA-PH-A-05 §11.1(5)` and `PA-PH-A-06 §12.1(5)`.
- It changes nothing in `PA-PH-A-00..21`, the 62-item decision record, the reconciliation's colours, any engine, calibration, mapping, pin or certification state.
- It is not a qualification statement: approving all eight would leave all eight inputs **RED**, because `CR-7` separates approval from resolution.

---

## 8. Validation performed

| # | Check | Command | Result |
| ---: | :--- | :--- | :--- |
| 1 | The report's eight inputs are exactly the uncovered Batch 5 `HOLD` set, and each is `REQUIRED` and blocked in the registry | `npx tsx scripts/w11-da-b5-check.ts` | **PASS** |
| 2 | Every input has its six required elements and a decision-table row | same script | **PASS** |
| 3 | The corrected reconciliation still passes its own checker | `npx tsx scripts/w10-reconciliation-check.ts` | **PASS** — 116 rows, G 58 / A 29 / R 29 |
| 4 | TypeScript | `npm run typecheck` | clean |
| 5 | Suite | `npm test` | **684 / 684** |

---

## 9. Status

**`W11-DA-B5` — REPORT COMPLETE, READY FOR OWNER DECISION.** Eight inputs identified and reasoned; nine questions raised; no implementation begun. The next act belongs to the Principal Authority: a ruling per input (or a single consolidated ruling) in the `PA-PH-A` series, which would then authorise the implementation work of §5.
