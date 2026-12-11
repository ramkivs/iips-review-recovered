# PA055 Decision Review Brief — `sector.auto::AU-002` (Capacity Utilisation) (`v2.0.0` Ratified Policy Package)

- **Document ID:** `IRR-W10-PA055-DECISION-BRIEF-2026-12-04`
- **Date (UTC):** `2026-12-04`
- **Target Field & Engine:** `sector.auto::AU-002` (`Capacity utilisation`) · `IES-017` Automobile Sector Engine (`automobile-calibration`)
- **Status:** **`APPROVED — PA-B4-CAL-055 (CANDIDATE 55-A PACKAGE, OPT-IN v2.0.0 ONLY); IMPLEMENTATION REMAINS UNAUTHORIZED`** — **Ramki (Principal / Program Authority)** ratified `PA-B4-CAL-055` on `2026-12-04` (UTC); `PA-B4-A13-01: APPROVED — OPTION A`, `PA-B4-CAL-051: APPROVED`, and the Batch 4 **`UNAUTHORIZED` implementation lock** remain preserved pending `PA-B4-CAL-059`, `Part B` (`PA-B4-NA-01`..`08` + `PA-B4-NA-GUARD`), formal A13 addendum file/change manifest (`PA-B4-A13-ADDENDUM-MANIFEST`), and `Part D` (`PA-B4-VER-01`, `PA-B4-QUAL-01`). (**0** source, test, calibration, or A13 edits made.)
- **Parent Docket:** `docs/integration/W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md` (`§2.2`, `[PA-B4-CAL-055]`)
- **Governance Basis:** `docs/integration/W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md` (`PA 055`, `CR-1`–`CR-7`); `docs/integration/W11-PHASE1-62-INPUT-EVIDENCE-DOSSIERS-PART2-IES013-IES020-2026-12-04.md` (`W11-P1-055`); `ies-017-auto/IES-017_FREEZE_MANIFEST.json`; `ies-012-utilities/FROZEN_CALIBRATION_CHANGE_POLICY.md`.

---

## 1. Ratified PA055 Decision Summary (`PA-B4-CAL-055 — APPROVED`, `2026-12-04` UTC)

| Decision Field (`[PA-B4-CAL-055]`) | Ratified PA Selection | Status |
|---|---|---|
| **1. Calibration (`Candidate 55-A`)** | `<60% → 40`, `60–<75% → 60`, `75–<85% → 75`, `≥85% → 90` | **APPROVED (`2026-12-04` UTC)** |
| **2. Shift Basis** | Use the issuer's **explicitly disclosed annual rated capacity on its disclosed standard shift schedule**; **no undocumented 2-shift/3-shift conversion** | **APPROVED (`2026-12-04` UTC)** |
| **3. Consolidated Perimeter** | Use an **explicitly disclosed consolidated utilisation `%`** OR calculate **`100 × Σ(actual annual output) ÷ Σ(disclosed rated annual capacity)`** across the **same consolidated plant perimeter and homogeneous physical units**; **do not average plant percentages or use single-plant proxies** | **APPROVED (`2026-12-04` UTC)** |
| **4. Above-`100%` Handling (`Option 4-A`)** | Enforce the canonical **`[0, 100]`** bound; **values above `100%` fail closed**; **do not clamp or cap them** | **APPROVED (`2026-12-04` UTC)** |
| **5. Supplier Applicability (`Option 5-A`)** | `AU-002` remains **applicable to OEMs and suppliers** where an **explicit consolidated `%` or valid homogeneous-unit aggregate** is available; otherwise record **`MISSING`** (not `NOT_APPLICABLE` or an imputed value); **do not create `PA-B4-NA-09`** | **APPROVED (`2026-12-04` UTC)** |
| **6. Validation & Boundaries** | **Lower-inclusive, upper-exclusive** bands (`[a, b)`); **strict percentage units** (`1 = 1 pp`, no implicit `0–1 → 0–100` scaling); **finite values within `[0, 100]`**; **strictly positive installed-capacity denominator** (`installedCapacity > 0`). Filing-backed **`0%`** with a positive denominator is valid and scores **`40`**. Missing, NIL, imputed, stale, standalone-scope, non-finite, negative, over-100, or invalid-denominator inputs **fail closed**. Omission requires the applicable W10 `NOT_APPLICABLE` authorization | **APPROVED (`2026-12-04` UTC)** |
| **7. Versioning (`v1.0.0` Isolation)** | Apply approved calibration **exclusively to opt-in `v2.0.0`**; preserve `v1.0.0` engine behavior, calibration (`AU-002 = CONFLICT`), API `v1.0`, and replay artifacts (`PROGRAM_v1.1_REPLAY_BASELINE.json`, `NP-12 N4`, `E2E-025/028/030`, Option-A `for`-loop) **unchanged / byte-identical** | **APPROVED (`2026-12-04` UTC)** |
| **8. Associated Structural Scope** | Retain `AU-002` in the existing **`growth` pillar allocation** (`0.50` weight alongside `AU-003`) for this Batch 4 change; **defer** separate OEM/supplier weight activation and segment-specific leverage-alert plumbing (`PA055` does not authorize those structural changes); `PA055` approval **does not resolve the separate `AU-007` live-qualification limitation** | **APPROVED (`2026-12-04` UTC)** |

---

## 2. Inspected Evidence Baseline (`v1.0.0` Auto Engine, W10/W11 Contracts & Peer Engines)

1. **`iips-platform/src/sector-engines/auto/automobile-calibration-1.0.0.json`:**
   - `AU-002` bands (`L9`): `[["lt", 5, 40], ["range", 5, 7, 60], ["range", 7, 10, 71.6], ["gte", 10, 90]]` — calibrated on growth-rate / unscaled inputs (`8.2 / 6 / 3 / 8.2` in `automobile-golden-reference-1.0.0.json`), not capacity utilisation percentages.
   - Positive `v1.0.0` Auto bands (`AU-001`..`AU-007`, `L8–14`) encode `71.6` as the third tier (`40 / 60 / 71.6 / 90`) to force the Option-A replay composite `71.6 Buy`, whereas `AU-008` (`L15`) and standard IIPS peer engines (`Industrials`, `Healthcare`, `Hospitality`, `PA-B4-CAL-051`) use **`75`** (`40 / 60 / 75 / 90`).
   - Top-level `weights` (`L17–23`): `{ quality: 0.22, growth: 0.18, risk: 0.20, profitability: 0.20, capitalEfficiency: 0.10, valuation: 0.10 }`.
   - `segments` (`L24–27`): defines `oem` (`growth: 0.18`, `leverageAlert: 3.5`) and `supplier` (`quality: 0.25, growth: 0.15`, `leverageAlert: 3.0`).
2. **`iips-platform/src/sector-engines/auto/scoring/AutoScoreEngine.ts` & `AutoDecision.ts` & `AutoEngine.ts`:**
   - `band()` (`L34–46`): evaluates `lt` (`<`), `gte` (`>=`), `gt` (`>`), `range` (`>= lo && < hi`), `range_inc` (`>= lo && <= hi`); returns `NaN` for `null`/`undefined` and throws `Error: no band for ${metricId} value ${value}` if unmatched.
   - `growth` pillar (`L59`): `renorm(pair(m('AU-002', input['AU-002']), 0.5), pair(m('AU-003', input['AU-003']), 0.5))` — `AU-002` carries **`50%` of `growth`** (`9.0%` of composite under `weights.growth = 0.18`).
   - Composite summation (`L77–80`): uses the frozen **Option-A explicit left-to-right `for`-loop** (`IES-017` oracle triple `44ba` / `ea22` / `c8ed`).
   - **Deferred structural plumbing (`PA055` does not alter):** `AutoScoreEngine.ts:L69–75` prefers top-level `this.calibration.weights` over `segments`, leaving `segments.supplier.weights` unused unless `weights` is omitted and `input.segment` is passed; `AutoDecision.ts:L49–55` ignores `segment` and reads only `Object.values(segments)[0]` (`oem` `3.5`).
   - `AutoEngine.ts:L85` writes `{ 'AU-001': input['AU-001'] ?? 0 }` to `runtime.recordSnapshot`; `ScreenProducerAdapter.ts:L194` extracts `['AU-002', 'AU-003']` for `v1.0.0` `NP-12 N4` (`np12-n4-screen-producer.test.ts:L642`).
3. **W10 / W11 Contracts (`operatingMetrics.ts`, `builder.ts`, `mapping.ts`, `resolve.ts`, `inputs.ts`, `methodMatrix.ts`):**
   - `operatingMetrics.ts:L206`: `AU_CAPACITY_UTILISATION` is canonical **`PERCENT`**, hard range **`[0, 100]`**, minimum source class **`OPERATOR_ENTERED`**, definition `'Utilised capacity / installed capacity'`.
   - `validateMetricValue()` (`operatingMetrics.ts:L302–320`) & `builder.ts:L534` & `resolve.ts:L443`: enforce `unit === 'PERCENT'` (`UNIT_MISMATCH`), `Number.isFinite` (`MISSING_VALUE`), and `0 ≤ value ≤ 100` (`OUT_OF_RANGE` → `UNVALIDATED` / `FIELD_OUT_OF_RANGE`).
   - **`mapping.ts:L466–480` (`AUTO_FIELDS::AU-002`):** `status: 'CONFLICT'`, `requirement: 'REQUIRED'`, `applicability: ALL` (whereas `AU-001` at `L453–458` sets `SUBSECTOR` `['oem']` vs `['supplier', 'auto-component', 'auto-components', 'components', 'tier-1', 'tier-2']`). Note `mapping.ts:L476` prose says *"the consumer multiplies by 100 only if it is handed a 0–1 ratio"*, **which has zero implementation** in `resolve.ts` or `AutoScoreEngine.ts`.
   - `methodMatrix.ts:L85`: `EV_REVENUE` cross-check relies on `AU_CAPACITY_UTILISATION` alongside `AU_MARKET_SHARE`.
4. **Peer IIPS Occupancy Benchmarks (`healthcare-calibration-1.0.0.json:L11–18`, `hospitality-calibration-1.0.0.json:L7`):**
   - `HC-001` (Bed Occupancy): `<60% → 40`, `60–<70% → 60`, `70–<80% → 75`, `≥80% → 90`.
   - `HM-005-occupancy` (Hotel Occupancy): `<60% → 35`, `60–<70% → 60`, `70–<80% → 75`, `>80% → 90`.

---

## 3. Seven-Point Technical Assessment (`PA-B4-CAL-055 — APPROVED`, `2026-12-04` UTC)

### 3.1 Band Profile Rationale (`Candidate 55-A` Ratified vs `Candidate 55-B` Not Selected)

- **Standardizing `40 / 60 / 75 / 90`:** Candidate `55-A` replaces the `v1.0.0` `5 / 7 / 10` scale error and the Option-A `71.6` third-tier constant with the IIPS standard **`40 / 60 / 75 / 90`** progression used across `Industrials`, `Healthcare`, and ratified `PA-B4-CAL-051`.
- **Economic & Calibration Comparison:**

| Score | **Candidate `55-A` (`APPROVED 2026-12-04`)** | **Candidate `55-B` *(Not Selected)*** | Automotive Economics & Peer Calibration Alignment |
|---|---|---|---|
| **`40`** | `< 60%` (`["lt", 60, 40]`) | `< 55%` (`["lt", 55, 40]`) | In capital-intensive auto stamping/assembly/machining, utilisation below `60%` creates heavy fixed-overhead and tooling-amortization drag; matches IIPS `<60%` weak floor in `HC-001` (`40`) and `HM-005` (`35`). `55-B` prematurely awards `60` to weak `55–59.9%` plants. |
| **`60`** | `60% – < 75%` (`["range", 60, 75, 60]`) | `55% – < 70%` (`["range", 55, 70, 60]`) | Captures mid-cycle demand or new-model ramp-up where cash break-even holds but asset turns remain sub-optimal. |
| **`75`** | `75% – < 85%` (`["range", 75, 85, 75]`) | `70% – < 85%` (`["range", 70, 85, 75]`) | Captures healthy scheduled manufacturing operating leverage while leaving normal headroom (`15–25%`) for model changeovers, die maintenance, and EV re-tooling. `55-B` compresses `70–74.9%` (30% idle capacity) into the same `75` bucket as `84%`. |
| **`90`** | `≥ 85%` (`["gte", 85, 90]`) | `≥ 85%` (`["gte", 85, 90]`) | Tight/peak capacity supporting pricing discipline, full fixed-cost absorption, and brownfield expansion visibility (slightly above 365-day service-bed `80%` threshold in `HC-001`/`HM-005` because scheduled auto lines target `80–90%`). |

- **Quantitative Impact (`AutoScoreEngine` Option-A math on `AU-001` baseline with `AU-003 = 22% → 71.6`):**

| Utilisation (`AU-002`) | `v1.0.0` (`s2`, `growth`, `comp`) | `55-A` (`s2`, `growth`, `comp` — **Ratified**) | `55-B` (`s2`, `growth`, `comp` — Not Selected) | Divergence (`55-B` vs `55-A`) |
|---|---|---|---|---|
| `45%` | `90` / `80.8` / `73.3` | `40` / `55.8` / `68.8 Hold` | `40` / `55.8` / `68.8 Hold` | Identical (`40`) |
| **`55% – < 60%`** *(e.g. `58%`)* | `90` / `80.8` / `73.3` | **`40` / `55.8` / `68.8 Hold`** | **`60` / `65.8` / `70.6 Buy`** | `55-B` upgrades `<60%` weak plant to `Buy` (`+20` band pts, `+1.8` comp) |
| `60% – < 70%` *(e.g. `68%`)* | `90` / `80.8` / `73.3` | `60` / `65.8` / `70.6 Buy` | `60` / `65.8` / `70.6 Buy` | Identical (`60`) |
| **`70% – < 75%`** *(e.g. `72%`)* | `90` / `80.8` / `73.3` | **`60` / `65.8` / `70.6 Buy`** | **`75` / `73.3` / `71.9 Buy`** | `55-B` awards `Good (75)` at `70%` (`-15` band pts separation vs `75–84%`) |
| `75% – < 85%` *(e.g. `80%`)* | `90` / `80.8` / `73.3` | `75` / `73.3` / `71.9 Buy` | `75` / `73.3` / `71.9 Buy` | Identical (`75`) |
| `≥ 85%` *(e.g. `90%`)* | `90` / `80.8` / `73.3` | `90` / `80.8` / `73.3 Buy` | `90` / `80.8` / `73.3 Buy` | Identical (`90`) |

### 3.2 Shift-Basis Invariance (`APPROVED`: Disclosed Standard Shift Schedule Only)

- **Ratified Rule:** Measure `AU_CAPACITY_UTILISATION` strictly against the **issuer's explicitly disclosed annual rated capacity on its disclosed standard shift schedule** (`2-shift` assembly vs `3-shift` continuous forging/casting/foundry).
- **Strict Prohibitions (`CR-1` / `CR-2` Non-Imputation):**
  1. **No undocumented shift conversion:** Never multiply a disclosed 2-shift rated capacity by `1.5` (`3/2`), never divide a 3-shift capacity by `1.5`, and never adjust working days/hours unless the **issuer itself publishes** the converted rated annual capacity in its filing (`resolve.ts:L66–70` refuses `IMPUTED` rows with `FIELD_IMPUTED_NOT_PERMITTED`).
  2. **Consistent numerator/denominator shift basis:** Where an issuer discloses raw output and capacity rather than a headline `%`, both numerator and denominator must come from the same filing/period/perimeter on the issuer's disclosed standard basis.
  3. **Disclosed shift-redefinition guard:** If an issuer alters its disclosed standard shift basis across a restatement without reconciling the rated denominator on the consolidated perimeter, treat the unverified figure as **`UNVALIDATED`** until reconciled.

### 3.3 Consolidated Multi-Plant Capacity Utilisation (`APPROVED`: Consolidated Weighted Perimeter Only)

- **Ratified Rule:** Enforce strict `CONSOLIDATED` scope (`resolve.ts:L359–368` refuses `STANDALONE` with `FIELD_SCOPE_MISMATCH`) using **only**:
  1. **Explicitly disclosed consolidated utilisation `%`** in Annual Reports / SEBI LODR Reg 30 filings; **OR**
  2. **Capacity-weighted aggregate ratio:** `100 × Σ(actual annual output) ÷ Σ(disclosed rated annual capacity)` across the **same consolidated plant perimeter and homogeneous physical units** (e.g., vehicle units or metric tonnes) on the issuer's disclosed standard shift schedule.
- **Strictly Prohibited:**
  - **Never average plant percentages** (e.g., `90%` on `50k` capacity + `50%` on `250k` capacity averages `70%` unweighted `→ 60` vs true weighted `170k / 300k = 56.7% → 40`).
  - **Never use single-plant or standalone-parent proxies** when consolidated subsidiaries operate manufacturing plants (`FIELD_SCOPE_MISMATCH` / `MISSING`).
  - **Never sum heterogeneous physical units** (`units + tonnes + hours`); multi-division issuers lacking both a group `%` and a common physical denominator remain **`MISSING`** (`NOT_COMPUTABLE`).

### 3.4 Values Above `100%` (`APPROVED — Option 4-A`: Hard `[0, 100]` Bound, Fail Closed)

- **Ratified Decision (`Option 4-A`):** Enforce the canonical **`[0, 100]`** bound (`operatingMetrics.ts:L206`, `validateMetricValue()` at `L302–320`). Values above `100%` **fail closed** (`OUT_OF_RANGE` → `UNVALIDATED` / `FIELD_OUT_OF_RANGE`, and rejected in `AutoScoreEngineV2`); **do not clamp or cap them** (`Math.min(v, 100)` rejected because silent clamping mutates filed evidence downstream of `inputLineage` and masks inverted `Capacity ÷ Output` or raw-count unit errors).
- *Rejected alternative:* `Option 4-B` (raising canonical `max` above `100%` for overtime above 2-shift nameplate) was not selected.

### 3.5 Supplier Applicability (`APPROVED — Option 5-A`: Conditional Admission; No `PA-B4-NA-09`)

- **Ratified Decision (`Option 5-A`):** `AU-002` remains **applicable to both OEMs and suppliers** where an **explicit consolidated `%` or valid homogeneous-unit aggregate** (`100 × Σ actual output ÷ Σ rated capacity`) is available. Otherwise record **`MISSING`** (`FIELD_METRIC_ABSENT`), **not `NOT_APPLICABLE` and not an imputed value** (e.g., never guess consolidated utilisation from one product line of a diversified multi-SKU supplier).
- **Explicit Exclusion:** **Do not create `PA-B4-NA-09`.** *(Alternative `Option 5-B`, making `AU-002` `oem`-only / `supplier = NOT_APPLICABLE`, was not selected.)*

### 3.6 Exact Band Boundaries, Validation Rules, Ratio-vs-Percent & Denominators (`APPROVED`)

1. **Exact Band Boundaries (`AutoScoreEngine.ts:L37–41`, lower-inclusive / upper-exclusive `[a, b)`):**
   - `0.00 ≤ u < 60.00 → 40` (`59.9999 → 40`; legitimate filing-backed **`0%`** with `installedCapacity > 0` is valid and scores **`40`**)
   - `60.00 ≤ u < 75.00 → 60` (`60.0 → 60`, `74.9999 → 60`)
   - `75.00 ≤ u < 85.00 → 75` (`75.0 → 75`, `84.9999 → 75`)
   - `85.00 ≤ u ≤ 100.00 → 90` (`85.0 → 90`, `100.0 → 90`)
2. **Strict Percentage Units & Ratio Discrepancy Fix:**
   - Enforce strict **`PERCENT`** (`1 = 1 pp`, rejecting `'RATIO'` with `UNIT_MISMATCH`); prohibit implicit `0–1 → 0–100` auto-scaling (during future authorized `v2.0.0` implementation, remove the unimplemented `mapping.ts:L476` ratio-multiplier prose).
3. **Fail-Closed Input & Denominator Validation (`W10` / `W11` & `AutoScoreEngineV2`):**
   - **Fail closed** on missing (`FIELD_METRIC_ABSENT` / `FIELD_OBSERVATION_MISSING`), `NIL_BY_DISCLOSURE` (`FIELD_NIL_NOT_ZERO`), `IMPUTED` (`FIELD_IMPUTED_NOT_PERMITTED`), stale (`>200d`), standalone-scope (`FIELD_SCOPE_MISMATCH`), weak source class (`< OPERATOR_ENTERED`), non-finite (`NaN`, `±Infinity`), negative (`< 0`), over-`100` (`> 100`), or invalid-denominator inputs.
   - **Strictly positive installed-capacity denominator (`installedCapacity > 0`):** Zero, negative, missing, non-finite, or mismatched-unit/shift installed capacity refuses fail-closed (`NOT_COMPUTABLE` / `UNVALIDATED`, equivalent to `FIELD_ZERO_DENOMINATOR` / `FIELD_NEGATIVE_BASE`).
   - **Omission rule (`PA-B4-NA-GUARD`):** Omission of `AU-002` requires the applicable W10 `NOT_APPLICABLE` authorization (none applies to `AU-002` under Option `5-A`); `AutoScoreEngineV2` fails closed if `AU-002` is omitted without W10 `NOT_APPLICABLE` authorization rather than silently renormalising `growth`.

### 3.7 `v1.0.0` Compatibility, Opt-In `v2.0.0` Isolation & Structural Scope (`APPROVED`)

- **Total Breaking Change vs `v1.0.0` (`FROZEN_CALIBRATION_CHANGE_POLICY.md` §2, §4–6):** On `automobile-golden-reference-1.0.0.json`, all four golden cases encode legacy unscaled `AU-002` (`8.2, 6, 3, 8.2`), so applying `55-A` to `1.0.0` drops golden `AU-001` (`PROGRAM_v1.1_REPLAY_BASELINE.json`) from **`71.6 Buy` → `68.8 Hold`** and `AU-002` from **`62.0 Accumulate` → `60.2 Accumulate`**, breaking `E2E-028` / `E2E-030` byte-identity.
- **`v1.0.0` Isolation Guarantee (`APPROVED`):** Approved calibration applies **exclusively to opt-in `v2.0.0`**. Frozen `Auto*` `1.0.0`, `automobile-*-1.0.0.json`, `IES-017_FREEZE_MANIFEST.json`, `PROGRAM_v1.1_REPLAY_BASELINE.json`, `CERTIFIED_ENGINES`, `EngineApiAdapter` `apiVersion: '1.0'`, `ScreenProducerAdapter.ts` (`NP-12 N4`), `E2E-025/028/030`, Option-A `for`-loop composite summation, and `v1.0.0` `mapping.ts` (`AU-002 = CONFLICT`) remain **unchanged / byte-identical**.
- **`v2.0.0` Implementation Scope (Still Locked Until Remaining Batch 4 Gates Pass):** When authorized, `v2.0.0` delivers additive `automobile-calibration-2.0.0.json`, parallel `2.0.0` golden/expected/validation/replay datasets, additive `Auto*V2` runtime (preserving Option-A `for`-loop summation, `[0, 100]` finite validation, `PA-B4-NA-01`, `PA-B4-NA-GUARD`), `apiVersion: '2.0'` dispatch enumerated in `PA-B4-A13-ADDENDUM-MANIFEST`, and `mapping.ts` gating `AU-002 → MAPPED (AU_CAPACITY_UTILISATION)` exclusively under `engineVersion: '2.0.0'`.

---

## 4. Ratified Structural Scope & Explicit Deferrals (`PA-B4-CAL-055`)

1. **Retain `AU-002` in `growth`:** Retain `AU-002` in the existing **`growth` pillar allocation (`0.50` weight alongside `AU-003`)** for this Batch 4 change (no pillar relocation).
2. **Defer segment weight activation & segment leverage-alert plumbing:** **Defer** separate OEM/supplier weight activation (`segments.supplier.weights`) and segment-specific leverage-alert plumbing (`AutoDecision.getLeverageAlert()`); **`PA055` does not authorize those structural changes**.
3. **`AU-007` live-qualification limitation preserved:** **`PA055` approval does not resolve the separate `AU-007` (`Dealer network`, Batch 6 `REJECT`, `PA 057`) live-qualification limitation** — `sector.auto` remains blocked from end-to-end live issuer `QUALIFIED` readiness under `CR-7` until `AU-007` is resolved separately.

---

## 5. Ratified Scope & Remaining Prerequisites (Implementation Remains Locked)

- **Recorded Decision (`2026-12-04` UTC):** **`PA-B4-CAL-055 — APPROVED`** (`Candidate 55-A` `<60% → 40 / 60–<75% → 60 / 75–<85% → 75 / ≥85% → 90`; explicitly disclosed standard shift schedule with no undocumented `2↔3` shift conversion; consolidated `%` or homogeneous-unit `100 × Σ output ÷ Σ rated capacity` with no unweighted plant-percentage averaging or single-plant proxies; **Option `4-A`** `[0, 100]` fail closed above `100%` without clamping/capping; **Option `5-A`** OEM + supplier conditional on explicit consolidated `%` or homogeneous-unit aggregate else `MISSING`, no `PA-B4-NA-09`; lower-inclusive/upper-exclusive bands, strict `%`, `[0, 100]` finite, `installedCapacity > 0`, filing-backed `0% → 40`, fail closed on missing/NIL/imputed/stale/standalone/non-finite/negative/`>100`/invalid denominator, omission governed by W10 `NOT_APPLICABLE` authorization; opt-in `v2.0.0` only with `v1.0.0` untouched; `AU-002` retained in `growth`; OEM/supplier weight activation & segment leverage-alert plumbing deferred; `AU-007` live-qualification limitation unchanged).
- **Implementation Lock:** Zero source, test, calibration, or A13 edits are permitted until the PA also ratifies `PA-B4-CAL-059`, `Part B` (`PA-B4-NA-01`..`08` + `PA-B4-NA-GUARD`), the formal A13 addendum file/change manifest (`PA-B4-A13-ADDENDUM-MANIFEST`), and `Part D` (`PA-B4-VER-01`, `PA-B4-QUAL-01`) in `docs/integration/W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md`.
