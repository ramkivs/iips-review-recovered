# PA051 Decision Review Brief — `sector.telecom::TL-005` (Debt / EBITDA) (`v2.0.0` Ratified Policy Package)

- **Document ID:** `IRR-W10-PA051-DECISION-BRIEF-2026-12-04`
- **Date (UTC):** `2026-12-04`
- **Target Field & Engine:** `sector.telecom::TL-005` (`Debt / EBITDA`) · `IES-016` Telecommunications Sector Engine
- **Status:** **`APPROVED — PA-B4-CAL-051 (CANDIDATE 51-A PACKAGE, OPT-IN v2.0.0 ONLY); IMPLEMENTATION REMAINS UNAUTHORIZED`** — **Ramki (Principal / Program Authority)** ratified `PA-B4-CAL-051` on `2026-12-04` (UTC); `PA-B4-A13-01: APPROVED — OPTION A` (architecture choice only) and Batch 4 **`UNAUTHORIZED` implementation lock** remain preserved pending `PA 055`, `PA 059`, 8 `NOT_APPLICABLE` rules, formal A13 addendum file/change manifest (`PA-B4-A13-ADDENDUM-MANIFEST`), and `PA-B4-VER-01` / `PA-B4-QUAL-01`. (**0** source, test, calibration, or A13 edits made.)
- **Parent Docket:** `docs/integration/W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md` (`[PA-B4-CAL-051]`)
- **Governance Basis:** `docs/integration/W10-62-INPUT-PA-DECISION-RECORD-2026-12-05.md` (`PA 051`: `APPROVE CORRECTION IN A VERSIONED RELEASE`, `CR-1`–`CR-7`); `ies-012-utilities/FROZEN_CALIBRATION_CHANGE_POLICY.md`; `ies-016-telecom/IES-016_FREEZE_MANIFEST.json`.

---

## 1. Ratified PA Decision Summary (`PA-B4-CAL-051 — APPROVED`, `2026-12-04` UTC)

| Decision Field | Ratified PA Selection | Status |
|---|---|---|
| **Band Table (`[PA-B4-CAL-051]`)** | **Candidate `51-A`**: `< 2.0× → 90`, `2.0–<3.5× → 75`, `3.5–<5.5× → 55`, `≥ 5.5× → 30` | **APPROVED (`2026-12-04` UTC)** |
| **`TelecomDecision.leverageAlert` (`v2.0.0`)** | **Uniform `5.5×`** across `integrated`, `wireless`, and `wireline` | **APPROVED (`2026-12-04` UTC)** |
| **`v2.0.0` Alert Comparison Operator** | **`>= 5.5×`** (`debtEbitda >= 5.5` triggers `'leverage-alert'` `'Watch'` cap) | **APPROVED (`2026-12-04` UTC)** |
| **`v2.0.0` Invalid Input Validation** | **Reject non-finite (`NaN`, `±Infinity`) and negative (`< 0`) `TL-005` values** through fail-closed validation | **APPROVED (`2026-12-04` UTC)** |
| **Target Release & `v1.0.0` Isolation** | **Applies exclusively to opt-in `v2.0.0`**; existing `v1.0.0` engine behavior, calibration (`TL-005 = CONFLICT`), integration (`apiVersion: '1.0'`), and `PROGRAM_v1.1_REPLAY_BASELINE.json` remain **unchanged / byte-identical** | **APPROVED (`2026-12-04` UTC)** |

**Core Reasoning:** Candidate `51-A` with uniform `leverageAlert = 5.5×` and `>= 5.5×` comparison restores strict monotonic leverage risk scoring across telecom capital structures under W07 `GROSS_DEBT_TO_EBITDA_X` (which includes Ind AS 116 tower lease liabilities and spectrum obligations), aligns the `'Watch'` cap cleanly with the floor `30` band (`≥ 5.5×`), eliminates the `5.5` exact-equality discrepancy and negative/non-finite scoring holes (`TelecomScoreEngine.ts`), and avoids a verified segment-lookup gap in `TelecomDecision.ts` / `mapping.ts` (`TELECOM_FIELDS` has no `segment` input).

---

## 2. Inspected Evidence Baseline (`v1.0.0` Telecom Engine & W10/W11 Contracts)

1. **`iips-platform/src/sector-engines/telecom/telecommunications-calibration-1.0.0.json`:**
   - `TL-005` bands (`L104–132`): `[["lt", 2, 40], ["range", 2, 5, 60], ["range", 5, 9, 68.4], ["gte", 9, 90]]` — **direction-inverted** (higher leverage scores higher).
   - `weights` (`L177–184`) and `segments` (`L185–243`): `integrated` (`risk: 0.20`), `wireless` (`risk: 0.15`), `wireline` (`risk: 0.20`), all setting **`leverageAlert: 9`**.
2. **`iips-platform/src/sector-engines/telecom/scoring/TelecomScoreEngine.ts`:**
   - `band()` (`L30–42`): evaluates `lt` (`<`), `range` (`>= lo && < hi`), `gte` (`>=`), `gt` (`>`), `range_inc` (`>= lo && <= hi`); returns `NaN` only for `null`/`undefined`; throws `Error: no band for ${metricId} value ${value}` if no rule matches.
   - Redundant dead calls (`L48–55` `const s1..s8 = this.band(...)`) run before `m()` (`L57–60`) checks `Number.isNaN(v)`.
   - `risk` pillar (`L66`): `renorm(pair(TL-005, 0.6), pair(TL-008, 0.4))` -> `TL-005` drives **`60%` of `risk`** (`12.0%` of composite for `integrated`/`wireline`, `9.0%` for `wireless`).
   - Top-level `this.calibration.weights` short-circuits segment weights (`L74–75`).
3. **`iips-platform/src/sector-engines/telecom/decision/TelecomDecision.ts` & `TelecomEngine.ts`:**
   - `TelecomEngine.execute()` (`L74`) passes `debtEbitda: (input['TL-005'] as number | undefined) ?? (input as any).debtEbitda` and passes **no `segment`** to `decision.decide(...)`.
   - `TelecomDecision.decide()` (`L42–46`): `if (input.debtEbitda !== undefined && input.debtEbitda > alert)` caps verdict to `'Watch'` and records `'leverage-alert'`.
   - `TelecomDecision.getLeverageAlert()` (`L49–56`) ignores `segment` entirely and reads `Object.values(this.calibration.segments)[0]?.leverageAlert` (falling back to `3.5`).
4. **W10 / W11 Source Contract (`mapping.ts:L70–79,2618–2750` & `resolve.ts:L1288–1324`):**
   - `TELECOM_FIELDS` declares `TL-001`..`TL-008` + 3 boolean override flags (**no `segment` field**).
   - `TL-005` is held at `CONFLICT` on `v1.0.0`; Tier-1 internal `GROSS_DEBT_TO_EBITDA_X` (`grossDebt ÷ EBITDA`, where W07 `grossDebt` = short-term borrowings + current maturities + long-term borrowings + Ind AS 116 lease liabilities, `CONSOLIDATED`, `ANNUAL`) already computes the ratio and fails closed on missing components, mixed balance-sheet instants (`FIELD_PERIOD_MISMATCH`), `EBITDA === 0` (`FIELD_ZERO_DENOMINATOR`), and `EBITDA < 0` (`FIELD_NEGATIVE_BASE`).

---

## 3. Five-Point Technical Assessment (`Candidate 51-A` vs `Candidate 51-B`)

### 3.1 Monotonicity: Does Higher Debt/EBITDA Consistently Produce a Lower Score?

- **`v1.0.0` Baseline (Defect):** Strictly **ascending** (`<2 → 40`, `2–<5 → 60`, `5–<9 → 68.4`, `≥9 → 90`). Raising Debt/EBITDA raises both `risk` and `composite` (e.g., on golden `TL-002`, increasing `TL-005` from `1.0×` to `8.5×` raises `composite` from `77.5 Buy` to `80.9 Strong Buy`; golden `TL-003` at `TL-005 = 5.5×` gets `risk = 77.04`, outscoring `TL-001` at `68.4` and `TL-002` at `72.0`!).
- **Candidate `51-A`:** Step values `90 → 75 → 55 → 30` across `<2.0`, `[2.0, 3.5)`, `[3.5, 5.5)`, `≥5.5`. **Monotonically non-increasing** across `[0, +∞)` and strictly descending at `2.0×`, `3.5×`, and `5.5×`.
- **Candidate `51-B`:** Step values `90 → 75 → 55 → 30` across `<1.5`, `[1.5, 2.5)`, `[2.5, 3.5)`, `≥3.5`. Also **monotonically non-increasing** across `[0, +∞)` and strictly descending at `1.5×`, `2.5×`, and `3.5×`.
- **Both candidates fix the `v1.0.0` monotonicity inversion** (holding `TL-008` constant, every band transition lowers `risk` by `9–15` points and `composite` by `1.35–3.0` points, up to `-7.2` composite points from top to bottom on `integrated`/`wireline`).

### 3.2 Practical Effect of Thresholds and Alert Trigger

Because `GROSS_DEBT_TO_EBITDA_X` includes **Ind AS 116 tower lease liabilities** and deferred **spectrum/AGR obligations** alongside funded borrowings (`W11-PHASE1-PART2:L626`), Indian and global telecom operators systematically carry higher gross-debt/EBITDA multiples than asset-light or commodity-cyclical issuers:

| Profile / Candidate | Score Bands (`90 / 75 / 55 / 30`) | Alert (`Watch` Cap) | Practical Effect on Telecom Issuers (`GROSS_DEBT / EBITDA`) |
|---|---|---|---|
| **Candidate `51-B`** (`Energy` / `Consumer` / `Industrials` copy) | `<1.5` / `1.5–<2.5` / `2.5–<3.5` / `≥3.5` | `> 3.5×` | **Over-compressed & punitive:** Collapses all telecom issuers with lease-inclusive gross Debt/EBITDA `> 3.5×` to the minimum score (`30`) and caps every verdict at `'Watch'`, erasing any distinction between `3.6×` investment-grade lease-heavy carriers and `8.5×` stressed operators. Note even `IES-012 Utilities` (`<3/3–4.5/4.5–6/>6`, alert `5.0–6.0`) and `IES-010 Hospitality owned` (`<2/2–3.5/3.5–5/>5`, alert `5.0`) widen limits for capital/lease-intensive businesses. |
| **Candidate `51-A`** (Telecom-calibrated — **RATIFIED**) | `<2.0` / `2.0–<3.5` / `3.5–<5.5` / `≥5.5` | `>= 5.5×` (`v2.0.0` ratified) | **Balanced four-regime discrimination:** `<2.0×` rewards low-debt balance sheets (`90`); `2.0–<3.5×` treats prudent lease-adjusted telecom leverage favorably (`75`); `3.5–<5.5×` applies meaningful composite penalty (`55`) without prematurely hard-capping strong cash-generative carriers; `≥5.5×` applies floor score (`30`) and caps verdict at `'Watch'` (`>= 5.5×`). |

**Quantitative Impact on Frozen Golden Reference Cases (`TL-001`..`TL-004`) & `TL-002` Leverage Sweep:**

| Case (`TL-005`) | `v1.0.0` (`alert=9`, `>`) | `51-A` (`alert=5.5`, **`>=` ratified**) | `51-A` (`alert=5.0`, `>`) | `51-B` (`alert=3.5`, `>`) |
|---|---|---|---|---|
| `TL-001` (`8.5×`, baseline) | `68.4 Accumulate []` | `63.8 Watch ['leverage-alert']` | `63.8 Watch ['leverage-alert']` | `63.8 Watch ['leverage-alert']` |
| `TL-002` (`2.0×`, growth) | `79.9 Buy []` | `81.7 Strong Buy []` | `81.7 Strong Buy []` | `81.7 Strong Buy []` |
| `TL-003` (`5.5×`, stressed) | `49.9 Watch []` *(risk `77.04`)* | **`45.3 Watch ['leverage-alert']`** *(risk `54.0`)* | `45.3 Watch ['leverage-alert']` | `45.3 Watch ['leverage-alert']` |
| `TL-004` (`8.5×`, gov=true) | `68.4 Avoid ['governance']` | `63.8 Avoid ['governance','leverage-alert']` | `63.8 Avoid ['governance','leverage-alert']` | `63.8 Avoid ['governance','leverage-alert']` |
| `TL-002` @ `3.6×` (mid-leverage) | `79.9 Buy []` | **`79.3 Buy []`** (`s5=55`) | **`79.3 Buy []`** (`s5=55`) | **`76.3 Watch ['leverage-alert']`** (`s5=30`) |
| `TL-002` @ `5.1×` (upper-mid) | `80.9 Strong Buy []` | **`79.3 Buy []`** (`s5=55`) | **`79.3 Watch ['leverage-alert']`** (`s5=55`) | **`76.3 Watch ['leverage-alert']`** (`s5=30`) |
| `TL-002` @ `5.5×` (exact threshold) | `80.9 Strong Buy []` | **`76.3 Watch ['leverage-alert']`** (`s5=30`) | `76.3 Watch ['leverage-alert']` | `76.3 Watch ['leverage-alert']` |

### 3.3 Boundary Behavior (Exact Thresholds & Missing / Invalid Inputs)

1. **Exact Band Thresholds (`TelecomScoreEngine.ts:L34–38`):**
   - `TelecomScoreEngine.band()` evaluates `lt` (`<`) and `range` (`>= lo && < hi`) and `gte` (`>=`) top-to-bottom — forming a **gapless, overlap-free partition** (unlike `Energy`/`Utilities`, where `["range", lo, hi]` uses `<= hi`).
   - **Candidate `51-A` (Ratified):** `2.0 → 75`, `3.5 → 55`, `5.5 → 30`.
   - **Candidate `51-B` (Not Selected):** `1.5 → 75`, `2.5 → 55`, `3.5 → 30`.
2. **Exact Alert Threshold (`TelecomDecision.ts:L43` vs Ratified `v2.0.0` `>= 5.5×`):**
   - `v1.0.0` `TelecomDecision.ts:L43` retains strict `input.debtEbitda > alert` (`9.0`), unchanged.
   - Under the ratified **`v2.0.0` comparison rule (`>= 5.5×`)**, exact `5.5×` both drops `TL-005` into the `30` band (`>= 5.5`) and triggers `'leverage-alert'` (`Watch` cap) simultaneously (and makes golden reference `TL-003` at `TL-005 = 5.5×` emit `['leverage-alert']`, matching validation fixture `TLC-03`: `"Leverage stressed — Watch via leverage alert"`).
3. **Missing / Invalid Inputs:**
   - **Governed W10/W11 Path (`resolve.ts:L1288–1324`, `inputs.ts:L85–95`):** `TL-005` is `REQUIRED`. Missing `EBITDA` or `GROSS_DEBT` components, `FIELD_PERIOD_MISMATCH`, `EBITDA === 0` (`FIELD_ZERO_DENOMINATOR`), and `EBITDA < 0` (`FIELD_NEGATIVE_BASE`) all **fail closed** at W10 and **block W11 execution** (`isBlockingField`).
   - **Direct `TelecomScoreEngine.ts` / `TelecomEngine.ts` Behavior & Ratified `v2.0.0` Guard:**
     - In `v1.0.0` (frozen, untouched): `null`/`undefined` omit `TL-005` via `renorm()`; `NaN` throws `no band for TL-005 value NaN` at `L52`; negative values (`< 0`) silently score **`90`** via `["lt", 2.0, 90]`; `+Infinity` scores `30` and fires `leverage-alert`.
     - **Ratified `v2.0.0` Rule:** `v2.0.0` explicitly **rejects non-finite (`NaN`, `±Infinity`) and negative (`< 0`) `TL-005` values through fail-closed validation** (eliminating both the negative-leverage score-`90` leak and unguarded `NaN`/`Infinity` behavior).
     - **Key consistency (`TelecomEngine.ts:L74`):** `v1.0.0` `TelecomScoreEngine` reads `input['TL-005']` while `TelecomEngine` falls back to `input.debtEbitda` for `TelecomDecision`; `v2.0.0` validation must apply consistently before scoring/decision.

### 3.4 Alert Consistency with Score Bands & Segment Plumbing

1. **Coherence with Score Bands:**
   - **`51-A` with uniform `leverageAlert = 5.5×` and `>= 5.5×` comparison (Ratified):** **Fully consistent** — score band `30` (`≥ 5.5×`) and `'leverage-alert'` `'Watch'` cap (`>= 5.5×`) engage at the exact same threshold across `integrated`, `wireless`, and `wireline`.
   - **`51-A` with `leverageAlert = 5.0` or `integrated/wireline = 5.0, wireless = 5.5` (Not Selected):** Internally inconsistent (`Watch` cap triggers at `5.01–5.49×` inside the `55` band) and non-functional without adding a new `REQUIRED` `segment` selector to `mapping.ts` (`TELECOM_FIELDS`) and plumbing `segment` through `TelecomEngine` → `TelecomDecision.getLeverageAlert()` (`L49–56`, which reads `Object.values(segments)[0]`).
   - **`51-B` with `leverageAlert = 3.5` (Not Selected):** Numerically aligned at `3.5×`, but operationally miscalibrated for gross-debt-including-leases telecom reporting.

### 3.5 Compatibility & Versioning Implications for `v1.0.0`

1. **Zero Backward Compatibility with `v1.0.0` (`FROZEN_CALIBRATION_CHANGE_POLICY.md` §2/§4–§6):**
   - Applying **either** `51-A` or `51-B` to `1.0.0` immediately breaks `PROGRAM_v1.1_REPLAY_BASELINE.json` (`TL-001` `TL-005 = 8.5` changes from `68.4 Accumulate` to `63.8 Watch ['leverage-alert']`) and breaks `E2E-028` / `E2E-030` across all 4 frozen cases in `telecommunications-expected-outputs-1.0.0.json`.
   - Under `IES-016_FREEZE_MANIFEST.json`, `FROZEN_CALIBRATION_CHANGE_POLICY.md`, `PA-B4-A13-01: APPROVED — OPTION A`, and **`PA-B4-CAL-051 — APPROVED`**, `v1.0.0` (`telecommunications-calibration-1.0.0.json`, `Telecom*` `1.0.0` classes, `TelecomDecision` `>` comparison, `CERTIFIED_ENGINES`, `EngineApiAdapter` `apiVersion: '1.0'`, `PROGRAM_v1.1_REPLAY_BASELINE.json`, `NP-12 N4`, `E2E-025/028/030`) must remain **byte-identical**.
2. **`v2.0.0` Opt-In Implementation Scope (Still Blocked Pending Remaining PA Approvals):**
   - Requires additive `telecommunications-calibration-2.0.0.json` + additive `v2.0.0` Telecom engine/scoring/decision/fixture files + opt-in `apiVersion: '2.0'` dispatch enumerated in the future formal A13 addendum (`PA-B4-A13-ADDENDUM-MANIFEST`), plus `mapping.ts` gating `TL-005 → GROSS_DEBT_TO_EBITDA_X` strictly under `engineVersion: '2.0.0'`.
   - Note that resolving `PA 051` advances W10 coverage by `1` field (`80 → 81/115` once `v2.0.0` is authorized and built); `sector.telecom` still retains 3 other blocked `REQUIRED` fields outside Batch 4 (`TL-002` Batch 5 `PA 050`, `TL-006` Batch 5 `PA 052`, `TL-007` Batch 6 `PA 053`), so `CR-7` qualification remains closed.
   - *(Observation outside PA 051 scope: in `telecommunications-calibration-1.0.0.json`, `TL-008` capex intensity uses ascending scores `40 → 60 → 68.4 → 90` while `mapping.ts:L2743` labels it `(descending score)`; `TL-008` is `DERIVED` and outside Batch 4 `PA 051`, noted only for completeness.)*

---

## 4. Ratified Scope & Remaining Prerequisites (Implementation Remains Locked)

- **Recorded Decision (`2026-12-04` UTC):** **`PA-B4-CAL-051 — APPROVED`** (Candidate `51-A`: `<2.0× → 90`, `2.0–<3.5× → 75`, `3.5–<5.5× → 55`, `≥5.5× → 30`; uniform `TelecomDecision.leverageAlert = 5.5×` across `integrated`/`wireless`/`wireline`; `v2.0.0` alert comparison `>= 5.5×`; `v2.0.0` fail-closed rejection of non-finite and negative `TL-005` values; applies **exclusively to opt-in `v2.0.0`** with `v1.0.0` unchanged).
- **Implementation Lock:** Zero source, test, calibration, or A13 edits are permitted until the PA also ratifies `PA-B4-CAL-055`, `PA-B4-CAL-059`, `Part B` (`PA-B4-NA-01`..`08` + `PA-B4-NA-GUARD`), the formal A13 addendum file/change manifest (`PA-B4-A13-ADDENDUM-MANIFEST`), and `Part D` (`PA-B4-VER-01`, `PA-B4-QUAL-01`) in `docs/integration/W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md`.

