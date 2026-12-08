# W11-DX — `PA-W11-SCORE-04`: `AU-002` Capacity-Utilisation Band Confirmation

**This records a methodology CONFIRMATION. It creates no new band value, grants no implementation authority, and changes no mapping status.**

| | |
| :--- | :--- |
| **Authority action ID** | `IRR-W11-SCORE-04-AU002-BAND-CONFIRMATION-2026-12-08` |
| **Instrument** | `PA-W11-SCORE-04` |
| **Deciding authority** | **Ramki** — sole owner, sole user, Principal / Program Authority |
| **Date (UTC)** | 2026-12-08 |
| **Decision class** | **Methodology confirmation + evidence qualification** — no calibration, mapping or runtime change |
| **Field in scope** | `sector.auto::AU-002` (`AU_CAPACITY_UTILISATION`) **only** |
| **Supersedes** | **nothing.** `PA-B4-CAL-055` is the instrument that supplies the bands and **remains the operative authority for them** |
| **Confirms** | `PA-B4-CAL-055` (2026-12-04) band values; `PA 055` (2026-12-05) correction requirement |
| **Builds on** | `W11-DW-SD3-AUTO-AU002-CAPACITY-UTILISATION-BAND-PROPOSAL-2026-12-08.md` (investigation, `f39df9b`) |

---

## 1. The decision, verbatim

The Program Authority **confirms** that the existing approval **`PA-B4-CAL-055` (2026-12-04)** supplies the
authoritative `AU-002` capacity-utilisation score bands:

| Capacity utilisation | Score |
| :--- | ---: |
| `< 60%` | **40** |
| `60% – < 75%` | **60** |
| `75% – < 85%` | **75** |
| `≥ 85%` | **90** |

**Boundary semantics: lower-inclusive, upper-exclusive.** `60%` scores **60**; `75%` scores **75**; `85%` scores
**90**; `59.99%` scores **40**.

**Metric:** `AU_CAPACITY_UTILISATION` · unit **`PERCENT`** · range **`[0, 100]`** · definition
***"Utilised capacity / installed capacity"*** (`operatingMetrics.ts:218`).

## 2. What this instrument is, and is not

**This is a confirmation, not a new approval of numbers.**

1. **No new bands are approved by this instrument.** The four bands above are the `PA-B4-CAL-055` values, and they
   are **already carried** in `automobile-calibration-2.0.0.json`. `PA-B4-CAL-055` **remains the operative authority**
   for them.
2. **`PA 055` required realistic percentage bands but did not itself specify numeric thresholds.** Its verbatim
   text: *"Existing capacity-utilisation bands are unrealistic. Require proper percentage bands and retain refusal
   until corrected."* It supplies the **requirement**; `PA-B4-CAL-055` supplies the **thresholds**.
3. **The two approvals are compatible.** `PA 055` orders the correction; `PA-B4-CAL-055` implements it. Neither
   supersedes or contradicts the other. **Neither was reopened by this instrument.**
4. **What this instrument adds is the evidence record** — the distributional basis that `PA-B4-CAL-055`'s own brief
   did not contain (its brief justified the numbers by scale plausibility, not an observed distribution), together
   with an explicit qualification of the strength of that evidence (§3).

---

## 3. Evidence qualification — stated accurately, and deliberately limited

**The corroboration is real but narrow. This instrument states its limits as prominently as its support.**

### 3.1 What was observed

**[OBSERVED]** ICRA, *Indian Passenger Vehicle Industry* (November 2022), publishes an annual PV-industry capacity
utilisation series. **Six realised annual observations:**

| FY | Capacity utilisation |
| :--- | ---: |
| FY2017 | 78% |
| FY2018 | 78% |
| FY2019 | 77% |
| FY2020 | 60% |
| FY2021 | 53% |
| FY2022 | 59% |

### 3.2 What must **not** be counted as historical observation

The same source carries three **projections** — FY2023P `74%`, FY2024P `72%`, FY2025P `73%`. **These are forecasts,
not realised observations, and are expressly excluded from the historical count.** The historical evidence base is
**six observations, not nine**.

### 3.3 What the six observations do and do not establish

| They **do** establish | They **do not** establish |
| :--- | :--- |
| The ladder **discriminates** where the superseded `v1.0.0` ladder does not — three distinct scores (`40 / 60 / 75`) across the six realised points versus a single score (`90`) for all of them | Any **issuer-level** validation — the series is industry-aggregate |
| The band edges sit on **plausible industry turning points** — the `60` edge near the FY2020 `60%` / FY2022 `59%` trough boundary; the `75` edge near the FY2017–19 norm (`77–78%`) | Any **supplier-level** validation — the corpus contains **no** supplier observations |
| The `≥85` edge is corroborated by independent industry evidence (CRISIL peak `~85%`; ICRA 2W peak `88%`, FY2019) | Precision of the edges — six aggregate points cannot locate a threshold to the percentage point |

**Stated plainly: the six realised observations provide _limited historical, industry-level corroboration_ for the
ladder. That is the whole of the claim.**

### 3.4 Outstanding validation — recorded as outstanding

| # | Outstanding | Status |
| --: | :--- | :--- |
| 1 | **Issuer-level `AU-002` validation** | **OUTSTANDING** — no issuer-level observation exists in the repository |
| 2 | **Supplier-level `AU-002` validation** | **OUTSTANDING** — no supplier observations exist at all |
| 3 | Auto `EV-*` evidence corpus | **DOES NOT EXIST** — `EV-1`…`EV-7` cover other sectors |

**The `AU-002` evidence position is _partially_ corroborated, not closed.** Any statement that the `AU-002` evidence
gap is closed is inaccurate and is corrected by this instrument.

---

## 4. What is explicitly NOT authorised or changed

- **`AU-002` mapping status is unchanged: `CONFLICT`.** No transition to `MAPPED` occurs or is authorised here.
- **No change to mapping, metric implementation, calibration files, engine code or runtime behaviour.**
- **No implementation authority.** This is a methodology confirmation, not a build authorisation.
- **`PA-B4-QUAL-01` and `PA-B4-VER-01` are NOT waived or bypassed — and neither is "pending".** **Correction
  (`W11-DY`, 2026-12-08):** `PA-B4-VER-01` is **`PASS`** (PA signed off 2026-12-04) and `PA-B4-QUAL-01` was
  **decided** as **Option Q-1 `NOT PASSED`** on 2026-12-04 (`§16.413`). Both are **closed**. Instrument B is blocked
  by `PA-B4-QUAL-01`'s **decided refusal** (`Q-GAP-1`…`Q-GAP-6`), not by an awaiting queue. See `W11-DY` §1.
- **No segment-map treatment change.** `segments.oem` / `segments.supplier` remain undecided and reserved
  (`PA-W11-SCORE-03` §3); the ladder is shared across both, per `PA-B4-CAL-055 Option 5-A`.
- **No `G-3.Auto` authority.**
- **No certification, registration, qualification, routability or live-qualification claim.** Auto is **not**
  certified, **not** routing-eligible, and **not** policy-clean.
- **`AU-007` unchanged: `UNMAPPED`.**
- **No other Auto row, no other sector.**

---

## 5. Instrument B remains separate and unexecuted

Any later `AU-002` **`CONFLICT` → `MAPPED`** transition is a **separate action**, requiring:

1. its **own applicable authority** — it is **not** conferred by this instrument;
2. the **`PA-B4-QUAL-01`** gate to be **re-decided** — it is already decided `NOT PASSED` (Option Q-1), so this now
   means reversing a recorded decision, not awaiting one (`W11-DY` §1.2); `PA-B4-VER-01` is already `PASS`;
3. the governed `v2.0.0` **activation decision** binding `sector.auto` qualification to the `2.0.0` profile
   (`mapping.ts` resolves `sector.auto` against a single profile via `calibrationVersion: entry.calibrationProfile`,
   with no version selector — see `W11-DW` §9.1).

**It is not executed, authorised or pre-approved here.**

---

## 6. Effect

| Dimension | Before | After this instrument |
| :--- | :--- | :--- |
| `AU-002` **bands** | approved (`PA-B4-CAL-055`), already in calibration | **confirmed — unchanged values** |
| `AU-002` **evidence basis** | asserted on scale plausibility only | **limited industry-level corroboration recorded; issuer/supplier validation still outstanding** |
| `AU-002` **mapping status** | `CONFLICT` | **`CONFLICT` — unchanged** |
| `AU-007` | `UNMAPPED` | **`UNMAPPED` — unchanged** |
| **Auto blocked REQUIRED inputs** | **2** | **2 — unchanged** |
| `PA-B4-QUAL-01` / `PA-B4-VER-01` | pending | **pending — unchanged** |
| Certification / routing | none | **none — unchanged** |
| **G-3** | 3 of 12 | **3 of 12 — unchanged** |
| **GRA** | `61 / 37 / 18` | **`61 / 37 / 18` — unchanged** |

**This instrument moves no count and no colour.** It records a confirmation and qualifies its evidence.

---

## 7. Boundaries preserved

- `AU-002` only · no other Auto row · no other sector.
- `PA-B4-CAL-055`, `PA 055`, `PA-W11-SCORE-03`, `PA-PH-A-18`, `D-8` — **not reopened, weakened or reinterpreted**.
- No source, test, calibration, schema or mapping change.
- **No claim that Auto is structurally clear, policy-clean or routing-eligible.**
- No certification or routability claim.
- PR #699 stays OPEN and unmerged.

---

**Recorded:** this instrument confirms the `PA-B4-CAL-055` bands as the `AU-002` method of record and records the
qualified evidence basis. It creates no band value and no authority beyond that confirmation. Any transition of
`AU-002` to `MAPPED` must cite its own instrument and must satisfy `PA-B4-QUAL-01` / `PA-B4-VER-01` first.
