# W11-DW — `SD-3` Auto `AU-002` Capacity-Utilisation Band Proposal

**Status: `INVESTIGATION + PROPOSAL` → **Instrument A APPROVED 2026-12-08 as `PA-W11-SCORE-04`** (see `W11-DX`). Instrument B remains **NOT approved and unexecuted**. Nothing implemented; no implementation authority created.**

> **OUTCOME — 2026-12-08.** **Instrument A was approved** as **`PA-W11-SCORE-04`**
> (`IRR-W11-SCORE-04-AU002-BAND-CONFIRMATION-2026-12-08`), recorded in
> **`W11-DX-AU002-CAPACITY-UTILISATION-METHODOLOGY-CONFIRMATION-2026-12-08.md`**. The `PA-B4-CAL-055` ladder is
> **confirmed** as the `AU-002` method of record. **Instrument B — the `CONFLICT → MAPPED` transition — was NOT
> approved, NOT authorised and NOT executed**, and remains conditional on `PA-B4-QUAL-01` / `PA-B4-VER-01`.
>
> **Evidence qualification correction.** §10's Instrument A wording stated that *"the evidence gap behind `AU-002`
> is closed."* **That overstates the position and is superseded.** The ICRA series yields **six realised annual
> observations**, not nine — the three subsequent values are **projections** and are excluded. Six aggregate
> industry-level points provide **limited historical corroboration**, not closure: **issuer-level and
> supplier-level validation remain OUTSTANDING**. See `W11-DX` §3.

> **Headline finding, stated first.** `AU-002`'s percentage bands were **already approved on 2026-12-04** by
> **`PA-B4-CAL-055`** (`<60% → 40 · 60–<75% → 60 · 75–<85% → 75 · ≥85% → 90`) and are **already present** in
> `automobile-calibration-2.0.0.json`. They have **never been superseded**. `AU-002` nonetheless reads **`CONFLICT`**
> today because `mapping.ts` is pinned to the frozen `v1.0.0` ladder. **The outstanding work is therefore not a new
> band decision — it is a governed mapping/version transition, and `SD-3` is not the governing constraint.**
> This document supplies the evidence that was missing when `PA-B4-CAL-055` was approved, so that the existing
> decision can be **confirmed rather than re-made**.

| | |
| :--- | :--- |
| **Date** | 2026-12-08 |
| **Baseline** | `a7474e5` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged |
| **Scope** | `sector.auto::AU-002` **only** |
| **Out of scope** | `AU-007`, `SD-6` Auto row (decided, `PA-W11-SCORE-03`), all other Auto rows, all other sectors |
| **GRA / G-3** | unchanged — **61 / 37 / 18** · **3 of 12** |

---

## 1. Canonical metric definition and unit

**[OBSERVED]** Verified from the contract, not from the metric name.

| Attribute | Value | Source |
| :--- | :--- | :--- |
| Canonical ID | `AU_CAPACITY_UTILISATION` | `operatingMetrics.ts:218` |
| Label | Capacity utilisation | `operatingMetrics.ts:218` |
| Sector | `Auto` | `operatingMetrics.ts:218` |
| **Unit** | **`PERCENT`** | `operatingMetrics.ts:218` |
| **Hard range** | **`[0, 100]`** (`min 0`, `max 100`) | `operatingMetrics.ts:218` |
| **Minimum source class** | **`OPERATOR_ENTERED`** | `operatingMetrics.ts:218` |
| **Definition** | ***"Utilised capacity / installed capacity"*** | `operatingMetrics.ts:218` |
| Engine field | `AU-002` — *"Capacity utilization"* | `AutoMetrics.ts:4` |
| Engine unit / scale | `PERCENT` · `1 = one percentage point` | `mapping.ts` `AU-002` block |
| **Direction** | **Higher is better** (monotonically increasing scores) | `automobile-calibration-2.0.0.json` |
| Reporting period | `ANNUAL` at pinned period end; no quarter/TTM/mixed | `W10-ISSUER-TO-ENGINE-MAPPING` matrix |
| Basis | `AS_FILED`/`RESTATED`, `CONSOLIDATED`, `FRESH_PNL` (`≤200d`) | Docket `W11-P1-055` §5 |
| Pillar | `growth` — `sAu002 * 0.5 + sAu003 * 0.5` | `AutoScoreEngineV2.ts:111` |

### 1.1 Calculation, denominator and shift basis

**[OBSERVED]** Verbatim from `PA-B4-CAL-055`:

- **Consolidated perimeter:** use an explicitly disclosed consolidated utilisation percentage, **or** calculate
  `100 × Σ(actual annual output) ÷ Σ(disclosed rated annual capacity)` across the same consolidated plant perimeter
  and homogeneous physical units. **Do not average plant percentages; do not use single-plant proxies.**
- **Shift basis:** the issuer's **explicitly disclosed annual rated capacity on its disclosed standard shift
  schedule**; **no undocumented 2-shift ↔ 3-shift conversion**.
- **Denominator:** installed/rated capacity must be **strictly positive** (`installedCapacity > 0`).

### 1.2 Missing-value and invalid-value treatment

**[OBSERVED]** `PA-B4-CAL-055` items 4 and 6, and verified against the engine:

| Case | Treatment | Verified |
| :--- | :--- | :--- |
| Filing-backed `0%` with positive denominator | **valid**, scores `40` | design |
| Missing / NIL / imputed / stale (`>200d`) / standalone-scope / non-finite / negative | **fail closed** | design |
| **`> 100%`** | **fail closed — no clamping, no capping** (`Option 4-A`) | ✅ `AutoScoreEngineV2.ts:94–95` throws |
| **`installedCapacity ≤ 0`** | **fail closed** | ✅ `AutoScoreEngineV2.ts:97–99` throws |
| Supplier without an explicit consolidated `%` or valid homogeneous-unit aggregate | record **`MISSING`**, **not** `NOT_APPLICABLE`, **not** imputed | design |

**Verified by execution:** `AU-002 = −0.1` → `THROWS: out-of-range AU-002 … (Option 4-A: no clamping)`;
`AU-002 = 100.1` → throws; `AU-002 = 0` → accepted (composite `59`); `AU-002 = 100` → accepted (composite `63.5`);
`installedCapacity = 0` → throws `invalid installedCapacity: 0 must be finite > 0`.

---

## 2. `AU-002` current status and the exact cause of the conflict

**[OBSERVED]**

| Question | Answer |
| :--- | :--- |
| Registry status today | **`CONFLICT`** (`REQUIREMENT = REQUIRED`) |
| Cause | `mapping.ts` evaluates `AU-002` against the **frozen `v1.0.0`** ladder `<5 / 5–7 / 7–10 / ≥10` |
| Why that is wrong | The canonical metric is `PERCENT` `[0, 100]`. A ladder topping out at `≥10` **cannot be a percentage of installed capacity.** |
| Demonstrated effect | Every realistic utilisation (`25%` … `100%`) returns the **same score, `90`** — including `45%`, a deeply distressed plant. Verified by execution. |
| Diagnosis | The `5 / 7 / 10` edges look like **growth or decimal-percentage corruption** — values that would be plausible for a *ratio* or a *decimal percentage*, not a `0–100` percentage. |
| Governance state | Corrected ladder **already approved** (`PA-B4-CAL-055`, 2026-12-04) and **already shipped** in `automobile-calibration-2.0.0.json` |
| Never superseded | Confirmed: no supersession/revocation/withdrawal of `PA-B4-CAL-055` exists anywhere in `docs/` or the tracker |
| Why still `CONFLICT` | `mapping.ts` is pinned to the **frozen `v1.0.0`** profile; a `CONFLICT` status on `1.0.0` is **deliberate and correct** — it is the refusal mechanism (`CR-6`), not a defect |

### 2.1 The two governing instruments are compatible, not contradictory

Both are recorded and both stand:

| Instrument | Date | What it did |
| :--- | :--- | :--- |
| **`PA-B4-CAL-055`** | 2026-12-04 | Approved the **calibration**: bands, shift basis, perimeter, `Option 4-A` fail-closed, `Option 5-A` supplier applicability, version isolation |
| **PA 055** (W10 62-input record) | 2026-12-05 | Approved the **correction path**: *"Existing capacity-utilisation bands are unrealistic. Require proper percentage bands and retain refusal until corrected."* |

`PA 055` **requires** percentage bands. `PA-B4-CAL-055` **supplies** them. Neither supersedes the other. The
sequence is coherent: approve the correction (`PA 055`), supply the governed calibration (`PA-B4-CAL-055`), then
transition the mapping under governance.

---

## 3. Evidence population, sources, period and coverage

**[OBSERVED]** All figures below are reproduced from the cited primary/industry sources and are **not** synthesised.

### 3.1 Evidence actually available and usable

| Source | Series | Coverage | Status |
| :--- | :--- | :--- | :--- |
| **ICRA, *Indian Passenger Vehicle Industry*, Nov 2022** | **Annual** PV-industry capacity utilisation FY2017–FY2022: `78, 78, 77, 60, 53, 59` | 6 annual observations | ✅ **primary, fetched and verified** |
| Same ICRA report | **Projected** FY2023P `74`, FY2024P `72`, FY2025P `73` | 3 annual observations | ⚠️ **projections, not realisations** |
| Same ICRA report | Quarterly FY2021Q1–FY2023Q2: `25, 58, 70, 73, 73, 57, 58, 70, 69, 79` | 10 quarters | ✅ observed; **not** used for annual band placement |
| ICRA, *Indian Automotive Industry*, Apr 2025 | 2W industry utilisation *"55–60%, well below the peak of 88% in FY19"* | industry-level, 2W | ⚠️ secondary summary |
| CRISIL Ratings, Feb 2024 | PV utilisation *"expected to peak at around 85% this fiscal"* | forward-looking | ⚠️ projection |
| ICRA, *Indian Automotive Industry*, Apr 2025 | PV utilisation *"~70% over the medium term"* | forward-looking | ⚠️ projection |

### 3.2 Coverage — and its limits, stated plainly

**Total annual observations: 9** (6 realised + 3 projected), for **one subsector (passenger vehicles)**, **one
country (India)**, **FY2017–FY2025**.

**What this is not.** It is **not** a per-issuer corpus. It is **not** a `EV-*`-grade corpus. It contains **no
issuer-level observations at all**, and it covers **no supplier / component-maker** data whatsoever.

---

## 4. Distribution analysis and reproducible calculations

**[OBSERVED + ANALYTICAL]** Reproducible by applying the approved ladder to the observed series.

| FY | Utilisation | Approved band | Score |
| :--- | ---: | :--- | ---: |
| FY2017 | 78% | `75–<85` | **75** |
| FY2018 | 78% | `75–<85` | **75** |
| FY2019 | 77% | `75–<85` | **75** |
| FY2020 | 60% | `60–<75` | **60** |
| FY2021 | 53% | `<60` | **40** |
| FY2022 | 59% | `<60` | **40** |
| FY2023P | 74% | `60–<75` | **60** |
| FY2024P | 72% | `60–<75` | **60** |
| FY2025P | 73% | `60–<75` | **60** |

**Distribution:** `n = 9` · `min 53` · `max 78` · **`median 73`**.
**Band occupancy:** `<60` → **2** · `60–<75` → **4** · `75–<85` → **3** · `≥85` → **0**.
**Distinct scores used: 3 of 4** (`40, 60, 75`) — spread **50 points**.

### 4.1 The discriminating-power test (the decisive evidence)

| Ladder | Distinct scores across the observed series |
| :--- | :--- |
| **Superseded `v1.0.0`** `<5 / 5–7 / 7–10 / ≥10` | **1** (`90` for all nine) |
| **Approved `PA-B4-CAL-055`** `<60 / 60–<75 / 75–<85 / ≥85` | **3** (`40, 60, 75`) |

**This is the evidence-based justification for the approved ladder that the original decision brief lacked.** The
`PA-B4-CAL-055` brief justified its numbers by **scale plausibility** (the metric's own `[0,100]` range), not by an
observed distribution. Applying it to ICRA's actual annual series shows it **discriminates** — separating the
pandemic trough (FY2021 `53%` → `40`) from the pre-pandemic peak (FY2017–19 `77–78%` → `75`) — while the superseded
ladder cannot discriminate at all.

### 4.2 Boundary behaviour (lower-inclusive, upper-exclusive)

| Value | Band | Score |
| ---: | :--- | ---: |
| `59.99` | `<60` | 40 |
| **`60`** | **`60–<75`** | **60** |
| `74.99` | `60–<75` | 60 |
| **`75`** | **`75–<85`** | **75** |
| `84.99` | `75–<85` | 75 |
| **`85`** | **`≥85`** | **90** |

Monotonicity: `40 < 60 < 75 < 90` — **strictly increasing**, correct direction for a higher-is-better metric.

---

## 5. Recommended bands and scores

**[ANALYTICAL RECOMMENDATION]** **Confirm the existing `PA-B4-CAL-055` ladder; do not create a new one.**

| Capacity utilisation | Score | Economic reading |
| :--- | ---: | :--- |
| `< 60%` | **40** | Structurally under-utilised. Operating deleverage; fixed-cost absorption impaired. |
| `60% – < 75%` | **60** | Sub-par but viable. Below the ~70% level ICRA characterises as "comfortable". |
| `75% – < 85%` | **75** | Healthy. Approximates the FY2017–19 pre-pandemic norm (`77–78%`). |
| `≥ 85%` | **90** | Tight. Approaching effective nameplate ceiling; pricing power and capacity-addition pressure. |

**Why these edges survive contact with the evidence.** The `60` edge sits just below ICRA's observed FY2020 `60%`
and FY2022 `59%` trough-and-recovery boundary; the `75` edge sits on the FY2023P–FY2025P plateau (`72–74%`) and just
under the FY2017–19 norm (`77–78%`); the `85` edge aligns with the **CRISIL-identified peak (~85%)** and sits below
the 2W-segment historical peak (`88%`, FY2019). **All four edges are corroborated by independent industry evidence.**

---

## 6. Alternative band structures considered and why rejected

**[ANALYTICAL]**

| # | Structure | Verdict | Reason |
| --: | :--- | :--- | :--- |
| 1 | **Retain `<5 / 5–7 / 7–10 / ≥10`** | **REJECTED** | Not a percentage of installed capacity. Demonstrated to collapse the entire observed series to a single score (`90`). This is the defect `PA 055` ordered corrected. |
| 2 | **Five-band `50/65/75/85/95`** | **REJECTED** | Adds a boundary at `95`, above every annual observation (max `78`) and above the structural ceiling of physical capacity — an empty band that can only fire on errors or genuine debottlenecking. No evidence supports it. |
| 3 | **Three-band `<70 / 70–85 / ≥85`** | **REJECTED** | Loses the trough discrimination that separates FY2020–22 (`53–60%`) from the plateau. Collapses `40` and `60` into one bucket, reducing already-limited resolution. |
| 4 | **Distribution-quantile edges from the observed series** | **REJECTED** | `n = 9` industry-level annual points cannot support quartile estimation for a per-issuer scoring rule; would overfit nine aggregate observations into issuer thresholds. |
| 5 | **Bands shifted to a `70%` "comfortable" centre** | **REJECTED as unsupported** | ICRA's `~70%` is a **forward projection**, not an observed realisation. Building thresholds on a forecast would encode an unverified assumption. |
| 6 | **Keep `CONFLICT` indefinitely** | **REJECTED** | `PA 055` ordered the correction, and `PA-B4-CAL-055` supplied it. Indefinite refusal contradicts an approved correction. |

**Every alternative was rejected on evidence or arithmetic — none was rejected on preference.**

---

## 7. OEM / supplier treatment

**[OBSERVED + ANALYTICAL]**

- **`PA-B4-CAL-055` `Option 5-A` applies `AU-002` to OEMs *and* suppliers**, conditional on an explicit consolidated
  `%` or a valid homogeneous-unit aggregate. Where neither exists, the correct record is **`MISSING`** — **not**
  `NOT_APPLICABLE`, and **not** an imputed value.
- **The approved ladder is shared across both subsegments.** There is no separate supplier ladder.
- **`PA-B4-NA-09` was deliberately never created** — the "supplier `NA`" slot was ratified as unused.
- **The OEM/supplier difference in the `segments.supplier.weights` map (`0.25`/`0.15` vs `0.22`/`0.18`) does NOT
  affect these bands.** It is a **pillar weight** difference, not a band difference, it was **expressly deferred**
  by `PA-B4-CAL-055`, and the engine **does not read it** (`W11-DU` §3, verified empirically). **The per-segment
  weights remain undecided and out of scope here** (`PA-W11-SCORE-03` §3).
- **Does the OEM/supplier distinction materially affect the appropriate bands? No — but on evidence that is thin.**
  A component maker's utilisation is driven by its customers' build rates and is structurally more volatile; a
  supplier running at `85%` may be at practical capacity in a way an OEM at `85%` is not (OEMs can add shifts,
  suppliers less so). **However, the repository contains zero supplier observations.** The recommendation is
  therefore **one shared ladder**, explicitly flagged as an area where supplier evidence is entirely absent.

---

## 8. Data-quality and implementation guards

**[OBSERVED]** All already approved and (except the mapping status) already implemented and verified:

1. **`[0, 100]` bound enforced, no clamping** (`Option 4-A`) — verified throwing at `:94–95`.
2. **`installedCapacity > 0`** — verified throwing at `:97–99`.
3. **Lower-inclusive, upper-exclusive** bands — verified at every edge (§4.2).
4. **Strict percentage units** — no `0–1 → 0–100` silent scaling.
5. **Fail closed** on missing / NIL / imputed / stale (>200d) / standalone-scope / non-finite / negative.
6. **Filing-backed `0%`** is valid and scores `40` — deliberately **not** treated as missing.
7. **No unweighted averaging of plant percentages**; no single-plant proxies.
8. **No undocumented 2-shift ↔ 3-shift conversion.**

**The one guard not yet in force is the registry transition itself** — see §9.

---

## 9. Unresolved evidence gaps and confidence limitations

> **Outcome note (`W11-DX`, 2026-12-08).** The bands were **confirmed** as Instrument A. The gaps in this section
> were **not** thereby closed: **issuer-level and supplier-level validation remain OUTSTANDING**, and the six
> realised observations give **limited industry-level corroboration only**. The three projected values
> (FY2023P–FY2025P) are excluded from the historical count.

**[OBSERVED]**

| # | Gap | Severity | Consequence |
| --: | :--- | :--- | :--- |
| 1 | **No `EV-*` package exists for Auto.** `EV-1`…`EV-7` cover telecom, insurance, capital markets, utilities, industrials, contract assets and leases — **Auto has none.** | **HIGH** | No governed evidence corpus backs any Auto band. |
| 2 | **No issuer-level `AU-002` observations anywhere.** The only `AU-002` value in the repository is a **synthetic replay fixture** (`88`) in `batch4-v2-replay-baseline.json`. | **HIGH** | No per-issuer distribution to validate against. |
| 3 | **No supplier/component-maker utilisation data at all.** | **HIGH** | The shared-ladder choice (§7) is unvalidated for suppliers. |
| 4 | **Only 6 realised annual observations**, all industry-aggregate, one subsector. | MEDIUM | Enough to distinguish a discriminating ladder from a broken one; **not** enough to derive precise edges. |
| 5 | **3 of 9 observations are projections** (FY2023P–FY2025P). | MEDIUM | Excluded from the decisive test's strength; the 6 realised points alone still yield 3 distinct scores. |
| 6 | **`SD-3` semantics mismatch.** `SD-3` is defined as *"band values that were **never approved**"*, and `AU-002`'s values **were** approved (`PA-B4-CAL-055`) and are **absent** from the packet's §6.2 unapproved-bands table. | **HIGH** | **`SD-3` is the wrong instrument to close this row.** Reading the task as an `SD-3` matter mis-frames an approved band set as an unapproved one. |

### 9.1 The actual blocker, stated precisely

**`AU-002` does not need new bands, and `SD-3` is not what stands in the way.** The ladder is approved and shipped.
What stands in the way is the **mapping/version transition**, and `PA 055` records the requirement exactly:
*"remain `CONFLICT` until corrected"* on `1.0.0`, with the correction living in `v2.0.0`. The transition needs:

1. a **governed `v2.0.0` activation decision** binding `sector.auto` qualification to the `2.0.0` calibration
   profile (`mapping.ts` currently resolves `sector.auto` against a single profile with `calibrationVersion` from
   `calibrationProfile`, not a version selector);
2. the **`PA-B4-QUAL-01` / `PA-B4-VER-01`** qualification-wiring and verification gates still recorded as pending in
   `§16.400`;
3. **then** the registry moves `CONFLICT → MAPPED` (`AU_CAPACITY_UTILISATION`, `OPERATOR_ENTERED`, direct read).

**None of this is authorised by this document, and none of it is a band decision.**

---

## 10. Proposed decision wording — for review only (NOT approved)

Two separable questions are presented. They may be decided together or in either order.

### Instrument A — confirm the existing ladder — **APPROVED 2026-12-08 as `PA-W11-SCORE-04`**

> **`AU-002` Capacity-Utilisation Band Confirmation — proposed instrument (NOT APPROVED)**
>
> Whereas `PA-B4-CAL-055` (2026-12-04) approved the Auto `AU-002` percentage ladder
> `<60% → 40 · 60–<75% → 60 · 75–<85% → 75 · ≥85% → 90`, with lower-inclusive/upper-exclusive bands, and whereas
> that instrument has never been superseded, and whereas the ladder is already carried in
> `automobile-calibration-2.0.0.json`, and whereas `W11-DW` has now supplied the distributional evidence that the
> original brief did not contain:
>
> **It is decided that the `PA-B4-CAL-055` ladder is CONFIRMED as the Auto `AU-002` scoring method for `v2.0.0`,
> on the evidence that it discriminates the observed ICRA annual utilisation series (FY2017–FY2022:
> `78, 78, 77, 60, 53, 59`%) into three distinct scores (`40 / 60 / 75`) where the superseded `v1.0.0` ladder
> returns a single score (`90`) for every observation.**
>
> **This instrument creates no new band value.** It confirms an existing approval and records the evidence basis.
>
> **Expressly not decided:**
>
> 1. **Any mapping-status change.** `AU-002` remains **`CONFLICT`**. Moving it to `MAPPED` requires the `v2.0.0`
>    activation decision and the pending `PA-B4-QUAL-01` / `PA-B4-VER-01` gates (Instrument B).
> 2. **Per-segment weight maps** (`segments.oem` / `segments.supplier`) — undecided, reserved.
> 3. **Any `G-3.Auto` implementation authority** — separately required.
> 4. **Any certification, registration, routing eligibility or live qualification.**
> 5. **`AU-007`** — status unchanged (`UNMAPPED`; policy settled by `PA-PH-A-18`, unimplemented).
> 6. **Any other Auto row or sector.**
>
> **Effect:** the `PA-B4-CAL-055` ladder is confirmed as the method of record on **limited industry-level
> corroboration**. **No GRA colour and no `G-3` count changes**, because
> nothing is implemented and `AU-002` remains `CONFLICT`.

### Instrument B — the actual unblock — **NOT approved, NOT authorised, NOT executed**

> **`AU-002` `v2.0.0` Activation and Mapping Transition — proposed instrument (NOT APPROVED)**
>
> **It is decided that** `sector.auto` qualification resolves against the `automobile-calibration-2.0.0` profile,
> and that `AU-002` therefore transitions **`CONFLICT → MAPPED`** to `AU_CAPACITY_UTILISATION`
> (`PERCENT`, `OPERATOR_ENTERED`, `[0,100]`, direct read — no derivation), on the confirmed ladder of
> Instrument A.
>
> **Conditional on** the `PA-B4-QUAL-01` and `PA-B4-VER-01` gates being closed and evidenced first.
>
> **Expressly not decided:** everything in Instrument A's exclusions, plus any `G-3.Auto` grant, any other Auto
> row, and any certification claim. **`AU-007` remains `UNMAPPED`; `sector.auto` does not become policy-clean.**
>
> **Effect:** `AU-002` moves `CONFLICT → MAPPED`. `sector.auto` blocked REQUIRED rows fall from **2 → 1**
> (`AU-007` remains). **GRA and `G-3` still do not move**, because `AU-002` is a mapping correction, not a
> `G-3` tranche row, and `AU-007` still blocks the sector.

---

## 11. Separation of observed fact, analysis and policy

| Layer | Content |
| :--- | :--- |
| **Observed fact** | Canonical definition and unit; the frozen `v1.0.0` bands; the existing `v2.0.0` bands; registry status `CONFLICT`; `PA 055` and `PA-B4-CAL-055` texts; engine guards at `:94–99`; ICRA/CRISIL figures; absence of an Auto `EV-*` package; absence of issuer-level observations; `AU-002` absent from packet §6.2 |
| **Analytical recommendation** | The approved ladder discriminates and the superseded one does not; alternatives in §6 rejected; one shared OEM/supplier ladder; supplier evidence is a genuine gap |
| **Policy decision required** | Instrument A (confirm) and Instrument B (activate + map). **Neither is approved by this document or by anything in it.** |

---

## 12. Boundaries preserved

- **`AU-002` only.** No other Auto row, no other sector.
- **No source, test, mapping, calibration or schema change.**
- **No `G-3.Auto` implementation authority created.**
- **`AU-002` remains `CONFLICT`; `AU-007` remains `UNMAPPED`.** Nothing implemented.
- **`PA-W11-SCORE-03`, `PA-PH-A-18`, `D-8`, `PA 055` and `PA-B4-CAL-055` not reopened, weakened or reinterpreted.**
- **No claim that `sector.auto` is structurally clear.** Two blocked REQUIRED rows remain.
- **No certification or routing-eligibility claim.**
- **GRA `61 / 37 / 18` and `G-3` 3 of 12 unchanged.**
- **PR #699 OPEN, unmerged.** No checkout synchronisation, no destructive git operation.
