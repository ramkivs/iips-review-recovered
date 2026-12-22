# W10-62 Technology final approvals — consolidated PA acceptance check (archetype · rdIntensity · grossMargin) — 2026-12-21

**Status:** PHASE-0 GOVERNANCE ONLY. `archetype` and `rdIntensity` restated as accepted; `grossMargin` accepted **conditionally on the issuer proof check**. No code, no v3 design, no corpus in this act.
**Parents:** [W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md](W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md) §4.9 items `043`, `046`, `047` · docket Section 4.9 · reconciliation rows `sector.technology::archetype`, `::grossMargin`, `::rdIntensity`.
**Operator sign-off:** 2026-12-21 — **Decision 4:** consolidated final-approvals artifact, restating `043` and `047` as `APPROVE`, and accepting `046` on the proof-check condition with the issuer path decided below.

## 1. `PA 043` — `sector.technology::archetype` — **APPROVE** (restated, discharged)

- **PA verbatim (2026-12-05):** *"Classify IT services, software/platform or hybrid using disclosed revenue composition. Do not guess hybrid classification."*
- **Discharge evidence:** `archetype` is `AUTHORIZED · IMPLEMENTED · TESTED` (`mapping.ts:2487` family + `fundamentals/types.ts` `archetype` typing — the record's blocker, *"IssuerRecord lacks `archetype`"*, is discharged by the Batch-3 addition); the *"Do not guess hybrid"* limb is implemented as the `hybridDominantSource` composition guard (`FIELD_SELECTOR_UNRESOLVED` refusal — never a silent `risk 1.0` fallback); covered by `technology-acceptance`/`w11qual` suites; `field-reconciliation.csv` records `accepted · PA 043 · Batch 3`, `A → G`.
- **Disposition: `APPROVE` restated — closed.**

## 2. `PA 047` — `sector.technology::rdIntensity` — **APPROVE** (restated, discharged)

- **PA verbatim (2026-12-05):** *"Consolidated R&D including expensed and qualifying capitalised development. Refuse standalone-only data."*
- **Discharge evidence:** `rdIntensity` is `AUTHORIZED · IMPLEMENTED · TESTED` via `DERIVATIONS.RD_INTENSITY_PCT` (`RD_EXPENSE` + capitalised development split in `derivation-engine`, Batch 3; `mapping.ts:2242`); *"Refuse standalone-only"* is the derivation-input refusal; covered by `technology-acceptance`/`w11exec` suites; `field-reconciliation.csv` records `accepted · PA 047 · Batch 3`, `A → G`.
- **Carried observation (non-blocking):** `technology-calibration-1.0.0` `TM-009` (`<5 / 5-10 / ≥10 %`) floors typical 1–4 % Indian IT R&D intensity at `40` — noted for a future calibration act under `CR-6`; it does not affect PA acceptance.
- **Disposition: `APPROVE` restated — closed.**

## 3. `PA 046` — `sector.technology::grossMargin` — **APPROVE on condition: the issuer proof check**

- **PA verbatim (2026-12-05):** *"Use explicitly disclosed, comparable cost-of-sales gross margin. Do not derive it from unrelated Schedule III expenses."*
- **Condition (unchanged from the parent record):** acceptance requires an issuer whose statement of profit and loss discloses comparable `COST_OF_REVENUE`/`COST_OF_SERVICES` (`mapping.ts:2511` `LINE_ITEMS` blocker, which today lacks both keys — `lineItems.ts:25-77`) with the currency (INR-vs-USD-20-F) and presentation-basis differences handled.

### 3.1 Proof specification (both paths)

| Check | `NA / withheld path` (satisfied for Infosys) | `Value path` (required for a full numeric observation) |
|---|---|---|
| Unit/`pct` guard | none (no value) | unit must be `PERCENT` (or an explicit conversion), else refused |
| NA/withheld disposition | allowed **only** with a written rationale + provenance chain | not applicable |
| Provenance chain | `source_class` → `source_ref` → `observed_at` present in the observation | same |
| Content | rationale must name the disclosed-absence basis | the number must be the **explicitly disclosed cost-of-sales margin** — never a Schedule III derivation |

### 3.2 Issuer path decided

- **`NA / withheld path` — `Infosys` (assigned 2026-12-21):** satisfied by disclosed-absence with the documented rationale: `REL-1 dataset-v1/operatingMetrics.json` = `[]`, `ingest-input/periods.csv` carries no `COST_OF_REVENUE`/`COST_OF_SERVICES` in any period, presentation in **INR** — i.e. the issuer cannot produce a comparable disclosed cost-of-sales margin at all, so the field is withheld by disclosure shape, not by pipeline refusal. (The restriction's *"Do not derive it from unrelated Schedule III expenses"* makes derivation the forbidden move here — the NA/withheld disposition is the compliant one.)
- **`Value path` — `FLAG: a staged issuer is required` (investigated 2026-12-21, negative result):** **no staged technology issuer carries a disclosed gross-margin observation.** Evidence: the staged corpus contains exactly one issuer (`Infosys`) across five bundles (`D2-NIL`, `D3-RISK`, `WI3`, `WI5`, `HEAD-REVALIDATION`) — every other staged issuer belongs to industrials, consumer, healthcare, hospitality, energy, materials, financials, utilities, telecom, transport or healthcare-biotech. Infosys itself cannot take the value path (no `COST_OF_REVENUE`/`COST_OF_SERVICES` anywhere in `periods.csv`). **Consequence:** completing PA 046's condition end-to-end requires **staging a technology issuer whose filing discloses a comparable cost-of-sales gross margin**; staging is a data act, **not performed in this phase**.

**Nominated proof issuer (operator, 2026-12-21): `Persistent Systems Ltd`** (BSE `533179` / NSE `PERSISTENT`) — publishes clear gross profit / revenue figures (FY26 gross margin ~31.0%), to test the **value path** alongside Infosys on the **NA/withheld path**. **Backup nominee:** `HCL Technologies Ltd` (NSE `HCLTECH`), which also breaks out software/services revenue and direct profitability. **Filing-format caveat (to settle at staging):** confirm whether Persistent's Ind AS statement of profit and loss discloses a comparable `COST_OF_REVENUE`/`COST_OF_SERVICES` line directly, or presents only a gross-profit line — in the latter case a documented derivation rule (revenue − disclosed gross profit, **never** unrelated Schedule III expense lines, per the PA 046 restriction) plus the INR currency handling must be settled **before** the proof run.

### 3.3 Disposition

`PA 046` acceptance = **CONDITIONAL, PROOF-PENDING**: the NA/withheld path is satisfied for Infosys; the value path is blocked on issuer staging. `field-reconciliation.csv` row `grossMargin` keeps colour **`A`** (decision final, acceptance proof-pending) with its `remaining_action` narrowed to the staged-issuer proof check above; it closes (`A → G`) only when a proof record exists.

## 4. Reconciliation effect of this act (all rows in `field-reconciliation.csv`)

| Row | Before | After | Basis |
|---|---|---|---|
| `archetype` | `A` | **`G`** | PA 043 final acceptance restated — `implemented · tested` |
| `rdIntensity` | `A` | **`G`** | PA 047 final acceptance restated — `implemented · tested` |
| `grossMargin` | `A` | **`A`** (unchanged) | PA 046 acceptance **conditional** — proof-pending, §3 |
| `usageGrowth` | `R` | **`A`** | PA 049 Option A — [addendum](W10-62-INPUT-PA-DECISION-ADDENDUM-PA049-USAGEGROWTH-2026-12-21.md) |
| `evRevenue` | `A` | **`A`** (unchanged) | Q9 family decision — [W11-Q9 table](W11-Q9-TECHNOLOGY-SUBSEGMENT-MULTIPLE-TABLE-DECISION-2026-12-21.md) |
| `subsegment` | `G` | **`G`** (unchanged) | selector-vocabulary fix recorded as remaining action |
| `recurringRevenuePct`, `nrr` | `G` | **`G`** (unchanged) | B1 NA ruling recorded as remaining action — [intake-IT decision](W11-TECHNOLOGY-INTAKE-IT-PHASE0-AUTHORITY-DECISION-2026-12-21.md) |

**Not done here:** no `mapping.ts`/`qualify.ts` edit, no calibration change, no issuer staging, no corpus, no v3 design, no change to the frozen 2026-12-05 decision record.

## 5. Ruling executed — PA 046 Option A, grossMargin A → G (2026-12-22)

The §3 condition was answered two ways on 2026-12-22 and the operator then ruled **Option A**:

1. **Answer received (absence path):** Persistent (and backup HCLTECH) present expenses by nature —
   neither `grossProfit` nor `COST_OF_REVENUE`/`COST_OF_SERVICES` exists to transcribe
   (`PA046-PERSISTENT-GROSSMARGIN-2026-12-22/`, `ANSWERED_ABSENT`). Infosys likewise discloses no
   FY26 Ind AS gross profit; its IFRS figure is staged only as the D1 refresh metric
   `TM_GROSS_MARGIN_PCT` 30.18 @ 2026-03-31 (computed from reported lines, PA 046 value path).
2. **Option A ruling (2026-12-22):** by-nature filers with no disclosed
   `grossProfit`/`COST_OF_REVENUE`/`COST_OF_SERVICES` now resolve **`NOT_APPLICABLE`**
   (`FIELD_METRIC_NOT_REPORTED`) through a metric-scoped `METRIC_ABSENT` applicability rule —
   the B1 `naOnlyWhenAbsent` precedent at metric scope. Probe-only-on-absence means every other
   refusal keeps its own code; a disclosed value resolves with the **PERCENT unit, provenance and
   range guards strictly active**; never derived, never a zero, never a Schedule III substitution.
   Omission safety `SAFE_RENORM_OR_IGNORED` (technology v1.0.0 renorms the quality/profitability
   pillars — TE-008).
3. **Proof check (the §3 condition):** unit PERCENT guard · NA/withheld rationale ·
   `source_class`/`source_ref`/`observed_at` chain · never a Schedule III derivation — satisfied by
   `tests/investment/w10-pa046-grossmargin.test.ts` (6 cases), the D1 harness (32/32: NA at fresh
   clocks, STALE before the probe at S4-R6, disclosed 31.07 RESOLVED at capture, PIT refusal at the
   earlier clock) and the real Infosys V1 dataset (refusal set 10 → 9; NA does not block).

**§4 table correction:** the `grossMargin` row above reads `A → A` (unchanged) as of its 2026-12-21
authoring; the operative state is **`A → G`** — `field-reconciliation.csv` row 87 and the
reconciliation matrix now publish GREEN with totals **115 | 71 | 33 | 11** (§4.10 technology
**13 | 12 | 1 | 0 | 0**), dc-check pins re-cut (96 PASS), mapping doc regenerated. Recorded in
tracker §16.612. The Persistent value-path nomination stands for future disclosing filers.

**Still not done by this act:** no `technology-calibration-*` change, no v3/corpus work, no
Schedule III inference, no backdating; rdIntensity remains blocked until
`RD_DEVELOPMENT_CAPITALISED` is established (AR Annexure 7 is standalone-R&D-only, never a
consolidated nil).
