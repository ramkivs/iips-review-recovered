# PA059 Decision Review Brief — `sector.materials::MM-002` (Production Volume) (`v2.0.0` Policy Review)

- **Document ID:** `IRR-W10-PA059-DECISION-BRIEF-2026-12-04`
- **Date (UTC):** `2026-12-04`
- **Target Field & Engine:** `sector.materials::MM-002` (`Production volume`) · `IES-020` Materials & Metals Sector Engine (`materials-metals-calibration`)
- **Status:** **`APPROVED — PA-B4-CAL-059 (CANDIDATE 59-SCALE-A + OPTION 59-DIV-1 + OPTION 59-PILLAR-1 PACKAGE, OPT-IN v2.0.0 ONLY); IMPLEMENTATION REMAINS UNAUTHORIZED`** — **Ramki (Principal / Program Authority)** ratified `PA-B4-CAL-059` on `2026-12-04` (UTC); **`PA-B4-A13-01: APPROVED — OPTION A`**, **`PA-B4-CAL-051: APPROVED`**, **`PA-B4-CAL-055: APPROVED`**, `v1.0.0` immutability, and the Batch 4 **`UNAUTHORIZED` implementation lock** remain preserved pending `Part B` (`PA-B4-NA-01`..`08`, `PA-B4-NA-10` [diversified Materials `MM-002`; `PA-B4-NA-09` unused per `PA055`], and `PA-B4-NA-GUARD`), formal A13 addendum file/change manifest (`PA-B4-A13-ADDENDUM-MANIFEST`), and `Part D` (`PA-B4-VER-01`, `PA-B4-QUAL-01`). (**0** source, test, calibration, or A13 edits made.)
- **Parent Docket:** `docs/integration/W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md` (`§2.3`, `§3.2`, `§6 [PA-B4-CAL-059]` & `[PA-B4-NA-10]`)
- **Governance Basis:** `docs/integration/W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md` (`PA 059`, `APPROVE WITH RESTRICTIONS`, `CR-1`–`CR-7`); `docs/integration/W11-PHASE1-62-INPUT-EVIDENCE-DOSSIERS-PART2-IES013-IES020-2026-12-04.md` (`W11-P1-059`); `ies-020-materials/IES-020_FREEZE_MANIFEST.json`; `ies-012-utilities/FROZEN_CALIBRATION_CHANGE_POLICY.md`.

---

## 1. Approved PA059 Decision Package (`PA-B4-CAL-059: APPROVED` — `2026-12-04` UTC)

| Decision Field (`[PA-B4-CAL-059]`) | Approved Disposition (`v2.0.0` Opt-In Only) | Status |
|---|---|---|
| **1. Commodity-Specific Scales (`Candidate 59-Scale-A`)** | Standardized `40 / 60 / 75 / 90` tiers (`[a, b)`) over canonical `V5` `*_KT` metrics:<br>• **`steel`** (`MM_STEEL_PRODUCTION_KT`): `<2,000 kt → 40`; `2,000–<5,000 → 60`; `5,000–<12,000 → 75`; `≥12,000 → 90`<br>• **`cement`** (`MM_CEMENT_PRODUCTION_KT`): `<5,000 kt → 40`; `5,000–<15,000 → 60`; `15,000–<35,000 → 75`; `≥35,000 → 90`<br>• **`aluminium`** (`MM_ALUMINIUM_PRODUCTION_KT`): `<400 kt → 40`; `400–<1,000 → 60`; `1,000–<1,800 → 75`; `≥1,800 → 90`<br>*(Alt `59-Scale-B` YoY `%` growth not selected)* | **APPROVED (`2026-12-04` UTC)** |
| **2. Diversified Issuers (`Option 59-Div-1`)** | For `subsegment === 'diversified'`, **`MM-002` is `NOT_APPLICABLE`**; renormalize the active `growth` pillar (`MM-003` at `1.00`). Explicitly added to **`Part B`** pending `NOT_APPLICABLE` register as **`PA-B4-NA-10`** (`PA-B4-NA-09` intentionally not created per `PA055` Option `5-A`). *(Alt `59-Div-2` weighted basket not selected)* | **APPROVED (`2026-12-04` UTC)**; **`PA-B4-NA-10` pending in `Part B`** |
| **3. Pillar Placement (`Option 59-Pillar-1`)** | Retain `MM-002` in **`growth`** at the existing **`0.50`** allocation alongside `MM-003` (`0.50`); when `MM-002` is `NOT_APPLICABLE`, renormalize to **`MM-003` at `1.00`**. **Remove `MM-002` from `valuation`**; `valuation` uses **`MM-008` at `1.00`**. *(Alts `59-Pillar-1B` & `59-Pillar-2` not selected)* | **APPROVED (`2026-12-04` UTC)** |
| **4. Consolidation & Physical-Stage Rules** | Use the **consolidated issuer perimeter**, aggregate subsidiaries, and **eliminate intra-group transfers**. Apply approved **crude-steel / saleable-steel fallback** (never sum both), **grey-cement non-duplication** (no clinker + cement or mixed white-cement/RMC), and **primary-aluminium non-duplication** (no alumina/downstream duplication); **never aggregate unlike commodities** or substitute installed nameplate capacity | **APPROVED (`2026-12-04` UTC)** |
| **5. Production-Volume Range & Plausibility Review** | Retain **`[0, +∞)`** (`max: null`) as the contractual range. Values **above `500,000 kt`** trigger a **plausibility warning and review**, **not automatic rejection or silent capping** | **APPROVED (`2026-12-04` UTC)** |
| **6. Validation & Source / Scope / Unit Guards** | Preserve **`sourceClass` (`≥ OPERATOR_ENTERED`)**, **`ANNUAL` period matching**, **`CONSOLIDATED` scope**, and **canonical `COUNT` (`1 = 1 kt`) unit** requirements; lower-inclusive / upper-exclusive bands (`[a, b)`); filing-backed `0 kt` (`PRESENT`) scores `40`; **fail closed** for missing, `NIL`, imputed, stale, invalid, negative, or non-finite inputs and unsupported commodity types (`PA-B4-NA-GUARD` enforces explicit omission authorization) | **APPROVED (`2026-12-04` UTC)** |
| **7. Exclusive `v2.0.0` Versioning** | Apply approved changes **exclusively to opt-in `v2.0.0`**. Preserve all `v1.0.0` engine behavior (`Materials*` `1.0.0`, `MM-002 = CONFLICT`), calibration (`materials-metals-calibration-1.0.0.json`), frozen fixtures, replay artifacts (`PROGRAM_v1.1_REPLAY_BASELINE.json`, `MM-001 = 74.9 Buy`, `MM-002 = 90.9 Strong Buy`, `NP-12 N4`, `E2E-025/028/030`), and **`API v1.0`** unchanged / byte-identical | **APPROVED (`2026-12-04` UTC)** |

---

## 2. Inspected Evidence Baseline (`v1.0.0` Materials Engine, W10/W11 Contracts & Replay)

1. **`iips-platform/src/sector-engines/materials/materials-metals-calibration-1.0.0.json`:**
   - `MM-002` bands (`L32–58`): `[["lt", 1000, 40], ["range", 1000, 2500, 60], ["range", 2500, 4000, 74.9], ["gte", 4000, 90]]` — one unnormalised universal band table across all commodities, using `74.9` as the third tier (`40 / 60 / 74.9 / 90`) to force the replay composite `74.9 Buy` on `MM-001` (`MM-002 = 3200`).
   - `segments` (`L201–246`): closed 4-segment map: `steel` (`growth: 0.15, valuation: 0.10`), `cement` (`growth: 0.10, valuation: 0.10`), `aluminium` (`growth: 0.15, valuation: 0.10`), `diversified` (`L235`, `quality: 0.22, growth: 0.15, risk: 0.20, profitability: 0.20, capitalEfficiency: 0.13, valuation: 0.10`); all `leverageAlert: 9`.
   - `archetypeRisk` (`L247–252`): `integrated: 1, producer: 1.1, processor: 1, hybrid: 1`.
2. **`MaterialsScoreEngine.ts` & `MaterialsEngine.ts` & `MaterialsDecision.ts` & `ScreenProducerAdapter.ts`:**
   - `band()` (`L40–50`): evaluates `lt` (`<`), `gte` (`>=`), `gt` (`>`), `range` (`>= lo && < hi`), `range_inc` (`>= lo && <= hi`); returns `NaN` for `null`/`undefined` and throws if unmatched (note: `< 0` matches `lt → 40` and `+Infinity` matches `gte → 90`).
   - Pillar wiring (`L62–67`): `MM-002` drives **`0.50` of `growth`** (`0.5*MM-002 + 0.5*MM-003`) **AND `0.40` of `valuation`** (`0.6*MM-008 + 0.4*MM-002`), totalling `9.0%` (`cement`) to `11.5%` (`steel/aluminium/diversified`) of composite.
   - `L75–79`: `w.risk = w.risk * archetypeRisk` (`1.1` for `producer` without renormalizing `Σw`, producing `90.9 Strong Buy` on golden `MM-002` in `materials-metals-expected-outputs-1.0.0.json:L26–30`).
   - `MaterialsEngine.ts:L75–81`: writes `{ 'MM-001': (input['MM-001'] as number) ?? 0 }` to `runtime.recordSnapshot`; `ScreenProducerAdapter.ts:L195` extracts `['MM-002', 'MM-003']` (`np12-n4-screen-producer.test.ts:L652–668` tests `MM-002` alone → `'74.9'` on `v1.0.0`).
3. **W10 / W11 Contracts (`operatingMetrics.ts`, `types.ts`, `mapping.ts`, `resolve.ts`, `dataset-schema-v5.test.ts`):**
   - `operatingMetrics.ts:L209–211,239–241`: `V5` already introduces `MM_STEEL_PRODUCTION_KT`, `MM_CEMENT_PRODUCTION_KT`, and `MM_ALUMINIUM_PRODUCTION_KT`, each `COUNT`, `[0, null]`, `OPERATOR_ENTERED`.
   - `mapping.ts:L2149–2165`: `MM-002` is `REQUIRED`, held at **`CONFLICT`** (`FIELD_SEMANTIC_CONFLICT`); `L2262–2279` enforces `subsegment` against `['steel', 'cement', 'aluminium', 'diversified']`; `archetype` (`L2281–2293`) is `CONDITIONAL` `UNMAPPED`.
   - `fundamentals/types.ts:L75` & `resolve.ts:L526–595` (`PA 058`): `IssuerRecord.commodityBasketWeights` is already schema-validated for `diversified` `MM_COMMODITY_PRICE_INDEX` (`V5` only, `>= 2` keys, finite `> 0`, sum `100 ± 0.5%`, `CR-3` rejecting `CRU/Platts/Fastmarkets/WoodMac`). Note: `commodityBasketWeights` keys are free-form commodity names (`steel`, `zinc`, `copper`, etc.), and `FieldMapping.source` currently supports **one** fixed `MetricId` per field (`types.ts`/`mapping.ts`).

---

## 3. Seven-Point Technical Assessment (`PA-B4-CAL-059: APPROVED` — Opt-In `v2.0.0` Only)

### 3.1 Commodity-Specific `kt` Scales (`APPROVED — Candidate 59-Scale-A`; Alt `59-Scale-B` Not Selected)

- **Why `v1.0.0` Breaks Across All Three Commodities:** Under `v1.0.0` (`<1,000 / 1,000–2,500 / 2,500–4,000 / ≥4,000 kt` with `74.9`), a regional `4,500 kt` (`4.5 MTPA`) cement plant scores `90` identically to a `110,000 kt` (`110 MTPA`) market leader, whereas a major `2,200 kt` (`2.2 MTPA`) primary aluminium smelter scores only `60` and an `800 kt` smelter scores the floor `40`.
- **Approved `Candidate 59-Scale-A` (Standardized `40 / 60 / 75 / 90` Tiers over `V5` `*_KT` Metrics):**

| Commodity Subsegment | Canonical `V5` Metric | **`40` (Sub-Scale)** | **`60` (Mid-Tier)** | **`75` (National Scale)** | **`90` (Tier-1 Leader)** |
|---|---|---|---|---|---|
| **`steel`** | `MM_STEEL_PRODUCTION_KT` | `< 2,000 kt` (`<2 MTPA`) | `2,000 – < 5,000 kt` (`2–5 MTPA`) | `5,000 – < 12,000 kt` (`5–12 MTPA`) | `≥ 12,000 kt` (`≥12 MTPA`) |
| **`cement`** | `MM_CEMENT_PRODUCTION_KT` | `< 5,000 kt` (`<5 MTPA`) | `5,000 – < 15,000 kt` (`5–15 MTPA`) | `15,000 – < 35,000 kt` (`15–35 MTPA`) | `≥ 35,000 kt` (`≥35 MTPA`) |
| **`aluminium`** | `MM_ALUMINIUM_PRODUCTION_KT` | `< 400 kt` (`<0.4 MTPA`) | `400 – < 1,000 kt` (`0.4–1.0 MTPA`) | `1,000 – < 1,800 kt` (`1.0–1.8 MTPA`) | `≥ 1,800 kt` (`≥1.8 MTPA`) |

- **Economic & Operational Comparability:**
  1. **`steel` (`2 / 5 / 12 MTPA`):** Below `2 MTPA` captures small EAF/induction re-rollers lacking blast-furnace/coking-coal procurement scale; `2–<5 MTPA` captures mid-size alloy/longs makers; `5–<12 MTPA` captures multi-site integrated mills; `≥12 MTPA` captures top integrated leaders (`Tata Steel`, `JSW Steel`, `SAIL`).
  2. **`cement` (`5 / 15 / 35 MTPA`):** Lower value-to-weight density (~₹5k–6k/t) demands larger regional grinding footprints to absorb freight and limestone lease costs (`<5 MTPA` = single-cluster regional, `5–<15` = sub-regional, `15–<35` = national challenger, `≥35` = pan-India leader).
  3. **`aluminium` (`0.4 / 1.0 / 1.8 MTPA`):** High electrolysis energy intensity (~`13.5–14.5 MWh/t`), captive smelter/alumina refinery capex, and `~4–5×` higher unit realization than steel mean `1.8 MTPA` primary aluminium matches the capital/revenue scale of `~12 MTPA` steel or `~35 MTPA` cement.
  4. **Cross-commodity comparability:** Mapping commodity `kt` onto identical `40 / 60 / 75 / 90` score tiers produces dimensionless scale comparability without ever equating raw tonnes across commodities.
- **Alternative Not Selected (`59-Scale-B`):**
  - **`59-Scale-B` (Volume Growth YoY `%` instead of static `kt`):** Not selected (`Candidate 59-Scale-A` ratified using the existing `V5` `MM_*_PRODUCTION_KT` metrics).
- **Uncalibrated Commodities Note:** Metals/minerals outside `{steel, cement, aluminium}` (copper, zinc, lead, iron ore, coal, ferro-alloys) have **no** `V5` `*_KT` metric and **no** scale table in `59-Scale-A`; unsupported commodity types and issuers outside `{steel, cement, aluminium, diversified}` fail closed (`FIELD_SELECTOR_UNRESOLVED` / unsupported-commodity refusal).

### 3.2 Diversified Materials Companies (`APPROVED — Option 59-Div-1`; Alt `59-Div-2` Not Selected)

Because `diversified` conglomerates frequently span uncalibrated commodities (zinc, copper, iron ore, coal, oil/gas — e.g., `Vedanta`), **`Option 59-Div-1` is ratified**:

1. **Option `59-Div-1` (`APPROVED` — Explicit `NOT_APPLICABLE` for `diversified`):**
   - When `subsegment === 'diversified'`, `MM-002` resolves strictly to **`NOT_APPLICABLE`** (`SUBSECTOR` rule); `MaterialsScoreEngineV2` renormalizes the active **`growth`** pillar to **`MM-003` at `1.00`**. Single-commodity scales apply **only** when the issuer's governed `subSegment` is `'steel' | 'cement' | 'aluminium'`.
   - **Part B Addition (`PA-B4-NA-10`):** This explicit `NOT_APPLICABLE` rule (`sector.materials::MM-002` for `diversified`) is added to Batch 4 **`Part B`'s pending `NOT_APPLICABLE` decision set** as **`PA-B4-NA-10`** (`PA-B4-NA-09` remains intentionally unused/not created per `PA055` Option `5-A`).
2. **Option `59-Div-2` (`Not Selected` — Conditional Score-Space Weighted Basket Across Calibrated Commodities Only):**
   - Not selected (would have required `100%` `commodityBasketWeights` coverage inside `{steel, cement, aluminium}` plus multi-metric resolution in `resolve.ts`). Under `Option 59-Div-1`, `diversified` always routes `MM-002` cleanly to `NOT_APPLICABLE`.

### 3.3 Pillar Placement (`APPROVED — Option 59-Pillar-1`; Alts `59-Pillar-1B` / `59-Pillar-2` Not Selected)

In `v1.0.0`, `MM-002` carries **`0.50` of `growth`** (`5.0%–7.5%` composite) **AND `0.40` of `valuation`** (`4.0%` composite), totalling `9.0%–11.5%` of composite, while `ScreenProducerAdapter.ts:L195` uses `['MM-002', 'MM-003']` for `v1.0.0` `NP-12 N4`. **`Option 59-Pillar-1` is ratified for opt-in `v2.0.0`**:

| Option | `growth` Formula | `valuation` Formula | `quality` Formula | Disposition |
|---|---|---|---|---|
| **Option `59-Pillar-1`** | `0.50 * MM-002 + 0.50 * MM-003` *(renormalized to **`1.00 * MM-003`** when `MM-002` is `NOT_APPLICABLE`)* | **`1.00 * MM-008`** *(static volume removed)* | `0.60 * MM-001 + 0.40 * MM-007` *(unchanged)* | **`APPROVED (2026-12-04 UTC)`** |
| **Option `59-Pillar-1B`** | `1.00 * MM-003` | `1.00 * MM-008` | Incorporate `MM-002` with `MM-001` & `MM-007` | *Not Selected* |
| **Option `59-Pillar-2`** | `0.50 * MM-002 + 0.50 * MM-003` | `0.60 * MM-008 + 0.40 * MM-002` | `0.60 * MM-001 + 0.40 * MM-007` | *Not Selected* |

*(Separate `v1.0.0` structural quirk noted outside `PA 059`: `MaterialsScoreEngine.ts:L75–79` multiplies `w.risk = w.risk * archetypeRisk` [`producer: 1.1`] without renormalizing `Σw`, leaving `Σw = 1.02`.)*

### 3.4 Consolidation, Perimeter, Unit Normalization & Invalid Aggregation (`APPROVED`)

1. **Preserved Contractual Requirements (`resolve.ts`, `builder.ts`, `operatingMetrics.ts`):**
   - `statementScope = CONSOLIDATED` (`STANDALONE` refused with `FIELD_SCOPE_MISMATCH`), `periodType = ANNUAL` matching `periodEnd`, `sourceClass ≥ OPERATOR_ENTERED`, `unit = COUNT` (`1 = 1 kt = 1,000 metric tonnes/year`; note `parseOperatingMetricsCsv` applies zero `SCALE_FACTOR`).
2. **Approved Physical-Stage & Perimeter Rules (`PA-B4-CAL-059: APPROVED`):**
   - **Unit normalization at W05/ingestion into `kt`:** `Million Tonnes (MTPA) × 1,000 → kt`; `Metric Tonnes (t) ÷ 1,000 → kt`. Prohibit short tons, volume `m³`, or unfiled revenue proxies.
   - **Consolidated group elimination:** Use the **consolidated issuer perimeter**, **aggregate subsidiaries**, and **eliminate intra-group transfers**; never substitute standalone-parent plant volume for a consolidated group (`FIELD_SCOPE_MISMATCH`), and never substitute **installed nameplate capacity** for actual production output.
   - **Anti-double-counting per commodity stage:**
     - `steel`: consolidated **crude steel** (`kt`); use **saleable steel** *only* when crude steel is undisclosed — **never** sum `crude + saleable` or add intermediate pig-iron/DRI/pellet tonnage.
     - `cement`: consolidated **grey cement / cementitious volume** (`kt`) — **never** add intermediate `clinker + cement` or mix unrelated white-cement/RMC cubic meters.
     - `aluminium`: consolidated **primary aluminium metal** (`kt`) — **never** add `bauxite/alumina + primary metal + downstream rolled/extruded` duplication.
   - **Invalid multi-commodity aggregation:** **Never aggregate unlike commodities** (`steel kt + cement kt`, `aluminium kt + zinc kt`, etc.).

### 3.5 Validation, Contractual Range & Boundaries (`v2.0.0` — `APPROVED`)

1. **Exact Band Boundaries (`MaterialsScoreEngine.ts:L42–45`, lower-inclusive / upper-exclusive `[a, b)`):**
   - `steel`: `[0, 2000) → 40`, `[2000, 5000) → 60`, `[5000, 12000) → 75`, `[12000, +∞) → 90` (`2000.0 → 60`, `5000.0 → 75`, `12000.0 → 90`).
   - `cement`: `[0, 5000) → 40`, `[5000, 15000) → 60`, `[15000, 35000) → 75`, `[35000, +∞) → 90` (`5000.0 → 60`, `15000.0 → 75`, `35000.0 → 90`).
   - `aluminium`: `[0, 400) → 40`, `[400, 1000) → 60`, `[1000, 1800) → 75`, `[1800, +∞) → 90` (`400.0 → 60`, `1000.0 → 75`, `1800.0 → 90`).
2. **Missing, `NIL`, Imputed, Stale, Schema & Unsupported-Commodity Gates (`resolve.ts`, `operatingMetrics.ts`):**
   - Missing (`FIELD_METRIC_ABSENT`, `FIELD_OBSERVATION_MISSING`), `NIL_BY_DISCLOSURE` (`FIELD_NIL_NOT_ZERO`), `IMPUTED` (`FIELD_IMPUTED_NOT_PERMITTED`), `CONFLICT`/`UNVALIDATED`/`AMBIGUOUS`, `STANDALONE` (`FIELD_SCOPE_MISMATCH`), `periodEnd` mismatch (`FIELD_PERIOD_MISMATCH`), weak source class (`< OPERATOR_ENTERED`), stale (`>200d` P&L window or `observedAt > asOf`), `V1–V4` datasets (`METRIC_REQUIRES_DATASET_SCHEMA_V5`), and unsupported commodity types all **fail closed** (`NOT_QUALIFIED`).
   - **`PA-B4-NA-GUARD` in `MaterialsScoreEngineV2`:** Omitting `MM-002` fails closed unless W10 explicitly passes `NOT_APPLICABLE` (valid for `diversified` only upon `Part B` `[PA-B4-NA-10]` ratification; `v1.0.0` silently drops `null`/`undefined` via `renorm()`).
3. **Contractual `[0, +∞)` Range, `>500,000 kt` Plausibility Warning, Zero, Negative & Non-Finite Handling:**
   - **Filing-backed `0 kt` (`PRESENT`):** Admitted by canonical `[0, +∞)` (`operatingMetrics.ts:L209–211`) and scores **`40`** (e.g., documented full-year plant shutdown; blank/`NIL` never becomes `0`).
   - **Negative (`< 0`) & Non-Finite (`NaN`, `±Infinity`):** Rejected fail closed by `validateMetricValue()` (`OUT_OF_RANGE` / `MISSING_VALUE`) and **must also be rejected fail closed inside `MaterialsScoreEngineV2`** before `band()` (fixing `v1.0.0`'s `< 0 → 40` and `+Infinity → 90` gaps).
   - **Contractual `[0, +∞)` Range & `> 500,000 kt` Plausibility Review (`APPROVED`):** Retain **`[0, +∞)`** (`max: null`) as the contractual range in `operatingMetrics.ts` and `MaterialsScoreEngineV2`. Values **above `500,000 kt`** trigger a **plausibility warning and review** (for example, to catch `1,000×` metric-tonne unit errors at W05/ingestion), **not automatic rejection or silent capping**.
   - **Conversion / unit denominators:** Any W05 `t → kt` (`÷ 1,000`) normalization operates solely on finite non-negative numeric disclosures (`≤ 0` denominator prohibited).

### 3.6 Versioning: Preserved `v1.0.0` vs Opt-In `v2.0.0`

- **Exact `v1.0.0` Artifacts & Replay Dependencies That MUST Remain Byte-Identical (`IES-020_FREEZE_MANIFEST.json`, `PROGRAM_v1.1_REPLAY_BASELINE.json`, `FROZEN_CALIBRATION_CHANGE_POLICY.md` §2/§4–6):**
  - Applying `59-Scale-A` (`75` third tier + commodity `kt` scales) + `59-Pillar-1` breaks frozen replay outputs immediately:
    - Golden **`MM-001`** (`steel`, `MM-002 = 3200`): `v1.0.0` composite **`74.9 Buy`** (`s2 = 74.9`) drops to **`73.8 Buy`** under `59-Scale-A + 59-Pillar-1` (`73.2` under `59-Pillar-2`), breaking `PROGRAM_v1.1_REPLAY_BASELINE.json` (`9d920fa9` / `56a6ad19`) and `E2E-028` / `E2E-030`.
    - Golden **`MM-002`** (`cement`, `MM-002 = 4000`): `v1.0.0` **`90.9 Strong Buy`** (`s2 = 90`) drops to **`87.8 Strong Buy`** under `59-Pillar-1` (`86.4` under `59-Pillar-2`).
  - Therefore `Materials*.ts` (`1.0.0`), `materials-metals-*-1.0.0.json`, `IES-020_FREEZE_MANIFEST.json`, `PROGRAM_v1.1_REPLAY_BASELINE.json`, `EngineRegistry.CERTIFIED_ENGINES`, `EngineApiAdapter` `apiVersion: '1.0'`, `ScreenProducerAdapter.ts:L195` (`NP-12 N4` `74.9` growth test), `mapping.ts` (`v1.0.0` `MM-002 = CONFLICT`, `dataset-schema-v5.test.ts:L1009`), and `E2E-025/028/030` remain **unchanged / byte-identical**.
- **Required Opt-In `v2.0.0` Behavior:** Executes strictly under explicit `engineVersion: '2.0.0'` / `apiVersion: '2.0'`, routing `MM-002` by `subsegment` to `MM_{STEEL,CEMENT,ALUMINIUM}_PRODUCTION_KT` (`Option 59-Div-1` for `diversified` upon `Part B [PA-B4-NA-10]` approval, `Option 59-Pillar-1` `growth`-only placement with `valuation = 1.00 * MM-008`), enforcing `[0, +∞)` finite validation (`>500,000 kt` plausibility warning/review without rejection or silent capping) + `PA-B4-NA-GUARD`, and preserving `r1h2e` deterministic composite scoring.

### 3.7 Likely `v2.0.0` Implementation Implications (Still Strictly Locked Pending Remaining Batch 4 Gates)

When Batch 4 implementation is formally authorized after `Part B`, `PA-B4-A13-ADDENDUM-MANIFEST`, and `Part D` pass, `PA 059` touches:
1. **Engine & Calibration (`iips-platform/src/sector-engines/materials/`, additive under `PA-B4-A13-ADDENDUM-MANIFEST`):** `materials-metals-calibration-2.0.0.json` (subsegment-keyed `MM-002` bands), `materials-metals-{golden-reference,expected-outputs,validation-fixtures,replay-dataset}-2.0.0.json`, and additive `Materials*V2.ts` classes preserving `1.0.0` files untouched (`Option 59-Pillar-1` `valuation = 1.00 * MM-008`, `growth = 0.50 * MM-002 + 0.50 * MM-003` or `1.00 * MM-003` when `diversified` `NOT_APPLICABLE`).
2. **Integration & A13 Policy:** `EngineRegistry.ts` (`CERTIFIED_ENGINES_V2`), `EngineApiAdapter.ts` (`apiVersion: '2.0'`), and `np12-n4-screen-producer.test.ts` (`A13_POLICY` addendum strictly enumerating `v2.0.0` files while keeping `A13_BASELINE` `5ca181c7` invariant).
3. **Qualification / Mapping (`iips-platform/src/investment/`):** Versioned `2.0.0` profile in `mapping.ts` (`MATERIALS_FIELDS::MM-002` transitioning from `CONFLICT` on `1.0.0` to subsector-routed `MAPPED` / `NOT_APPLICABLE` on `2.0.0`), dynamic subsector-to-metric selector in `resolve.ts`/`types.ts` (`steel → MM_STEEL_PRODUCTION_KT`, `cement → MM_CEMENT_PRODUCTION_KT`, `aluminium → MM_ALUMINIUM_PRODUCTION_KT`, `diversified → NOT_APPLICABLE`), `notApplicableFields` forwarding (`inputs.ts`/`execute.ts`), plus W05/ingestion plausibility warning for values `> 500,000 kt` without failing or capping.
4. **Schema (`operatingMetrics.ts`, `types.ts`):** Zero schema additions or upper-bound edits needed — `[0, null]` and all three `V5` `MM_*_PRODUCTION_KT` metrics already exist in `operatingMetrics.ts:L209–211,239–241`.
5. **Tests & `CR-7` Truth Check:** Preserve existing `v1.0.0` assertions (`MM-002 === 'CONFLICT'` on `1.0.0`) and add `v2.0.0` tests; note `PA 059` increases W10 coverage by `1` field (`+1/115` post-`v2.0.0` build) **but does NOT unlock `sector.materials` live qualification (`CR-7`)** because `MM-004` (`Batch 5 HOLD`), `MM-007` (`Batch 6 REJECT`), and `MM-008` (`Batch 5 HOLD`) remain blocked.

---

## 4. Recorded PA059 Disposition (`PA-B4-CAL-059: APPROVED`) & Remaining Batch 4 Gate Lock

- **Recorded Decision (`2026-12-04` UTC — Ramki, Principal / Program Authority):** **`PA-B4-CAL-059 — APPROVED`** (`Candidate 59-Scale-A` `steel <2k/2k–<5k/5k–<12k/≥12k`, `cement <5k/5k–<15k/15k–<35k/≥35k`, `aluminium <400/400–<1k/1k–<1.8k/≥1.8k` → `40/60/75/90`; **`Option 59-Div-1`** `diversified = NOT_APPLICABLE`, active `growth` pillar renormalized to `1.00 * MM-003`, explicitly added to `Part B`'s pending `NOT_APPLICABLE` set as **`PA-B4-NA-10`** with `PA-B4-NA-09` unused per `PA055`; **`Option 59-Pillar-1`** `MM-002` retained at `0.50` of `growth` alongside `MM-003`, `MM-002` removed from `valuation` so `valuation = 1.00 * MM-008`; consolidated issuer perimeter aggregating subsidiaries and eliminating intra-group transfers with crude-steel/saleable-steel fallback, grey-cement non-duplication, primary-aluminium non-duplication, and strict ban on aggregating unlike commodities; contractual `[0, +∞)` range with `>500,000 kt` plausibility warning and review without automatic rejection or silent capping; preserved `sourceClass`, annual period matching, consolidated-scope, and canonical `kt` unit requirements failing closed on missing/NIL/imputed/stale/invalid/negative/non-finite inputs and unsupported commodity types; exclusive opt-in `v2.0.0` applicability preserving all `v1.0.0` behavior, calibration, frozen fixtures, replay artifacts, and `API v1.0` unchanged). *(Not selected: `59-Scale-B`, `Option 59-Div-2`, `Option 59-Pillar-1B`, `Option 59-Pillar-2`.)*
- **Implementation Lock (`IMPLEMENTATION UNAUTHORIZED`):** Zero source, test, calibration, schema, or A13 edits are permitted until the PA also ratifies `Part B` (`PA-B4-NA-01`..`08`, `PA-B4-NA-10`, and `PA-B4-NA-GUARD`; no `PA-B4-NA-09`), the formal narrowly scoped A13 addendum file/change manifest (`PA-B4-A13-ADDENDUM-MANIFEST`), and `Part D` (`PA-B4-VER-01`, `PA-B4-QUAL-01`) in `docs/integration/W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md`. (`PA-B4-A13-01: APPROVED — OPTION A`, `PA-B4-CAL-051: APPROVED`, and `PA-B4-CAL-055: APPROVED` remain preserved untouched.)
