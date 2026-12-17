# `sector.hospitality` (`IES-010`) — Spec/Metadata Reconciliation & `V-08`–`V-12` Dispositions

- **Date (UTC):** 2026-12-16
- **Baseline commit:** `main` @ `d0c9b4ed4fe151684fc3777572a3fb67a7267883` (PR `#842` merge commit, `2026-12-16T20:15:36Z`; CI `49894630692` `success`)
- **Prior adjudication merge:** PR `#841` @ `46897a741515bfe993d1a6b56c5b41df7dede852` (`2026-12-16T19:49:35Z`; CI `49889196303` `success`)
- **Gate of record:** `PA-W11-VER-01` Revision 3 (`docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json`, canonical digest `5d151a220f39fe1857a642b0d7d6c351a77ce385226fe55b4b4129cdb477b27a`)
- **Verification record of record (unmodified):** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-16.json` (candidate SHA `22ddf9a872231960f6c67aacd18d60e0e4c77649`, canonical digest `712bf9bb8e00b503fb3c3156ade0d858fa28cc1f70aea6478c6d7e052f5ff62e`)
- **Replay evidence:** [`hospitality-verification-replay-2026-12-16.json`](hospitality-verification-replay-2026-12-16.json) (`sha256=f696be8a991981affa6ce5f2e78a50f8d6874f9d558322c63d60d43417b7f341`, `93,012` bytes) and [`VERIFICATION-TRANSCRIPT-2026-12-16.txt`](VERIFICATION-TRANSCRIPT-2026-12-16.txt) (captured `2026-12-16T20:30:34Z`)

---

## 0. Authority, scope, and non-claims

1. **Verdict unchanged:** `sector.hospitality` remains **`NOT VERIFIED`** (`registryEligible: false`, `certified: false`, `routingEligible: false`, `liveQualificationAllowed: false`, `verifier.independenceAttested: false` per `W11-DM`).
2. **Exit-criterion adjudication ≠ certification/routing:** Even if every `PA-W11-VER-01` exit criterion later passed, certification and live routing require separate downstream `W-R2` / `W-R5` Program Authority acts.
3. **No mutation in this pass:** This document and its sibling transcript/JSON artifacts are strictly additive. No frozen dataset (`e06-frozen-dataset.json`, `consumer-e06-frozen-dataset.json`), gate state (`verification-state.json`), gate specification (`verification-gate*.json`), verification record (`verification-record-hospitality-2026-12-16.json`), calibration, engine, `EngineRegistry.ts`, `w11deGate.ts`, `mapping.ts`, or `sector.healthcare` file was modified. All 13 protected files match their `d0c9b4ed` SHA-256 baseline (`13/13 OK`, transcript §11).
4. **No silent waivers or fabricated data:** Every `V-08`–`V-12` real-data/cohort gap remains **explicitly unwaived**. Synthetic machinery replays and golden-reference diagnostics are labelled as such and are **never** counted as real-issuer evidence.
5. **Local environment limits disclosed:**
   - **No Python PDF parser installed locally** (`pypdf`, `PyPDF2`, `fitz`, `pdfplumber`, `pdfminer` all absent). This pass re-verified raw SHA-256 and byte length of all 12/12 archived PDFs on disk and re-verified exact arithmetic from published printed figures in `W11-EV-INDEPENDENT-AUDIT-2026-12-12.md` §7.2/§7.4(a), but did **not** perform fresh PDF text extraction of the 8/12 non-sampled filings (nor re-open EIH Note 31 p.179).
   - **Shallow clone:** Baseline commit `5ca181c7564a063a01265efdfdc5996563888d49` is absent locally, so the two git-history tests inside `w11-dc-v3-engine-acceptance.test.ts` and `np12-n4-screen-producer.test.ts` cannot run locally; full-history (`fetch-depth: 0`) CI verified them on `d0c9b4ed` in run `49894630692` (`success`, 16/16 steps). Meanwhile `git hash-object iips-platform/src/integration/EngineRegistry.ts` was verified directly against `np12-n4-screen-producer.test.ts:1174` (`469576677a4a9ecf514f7f24ad6ee4dea9718734`, match).

---

## 1. Three-class disposition taxonomy

To keep governance decisions unambiguous, every item is placed in exactly one class:

| Class | Meaning | Can be closed by this pass? |
| :--- | :--- | :--- |
| **Class A — Verified / Closed / Contract-Scope Resolution** | Mechanically proven by read-only execution on `main@d0c9b4ed`, or closed by merged Tier A (`PR #842`), or resolved by an existing signed PA act (`PA-W11-VER-02`, `W11-DM`, `PA-W11-DK-01 D-2`). | **Yes** (documented here; updating the VR file itself awaits a superseded VR v2 commit) |
| **Class B — Spec, Metadata, or Pin-Manifest Drift Reconciliation** | Documentary, schema, hardcoded-constant, or A13-pinned metadata mismatch where runtime safety already holds. Requires a separate authorized mutation pass (e.g., Gate Rev 4, A13 Manifest Rev 13, `EngineRegistry.ts` blob re-pin, or VR v2). | **Reconciled on paper only** — file edits intentionally deferred |
| **Class C — Open Real-Data or Cohort Coverage Item** | Genuine empirical gap in the 12-record frozen dataset `9c8d3610…` against a `PA-W11-VER-01` exit criterion. Closable **only** by (i) acquiring/sealing new audited real-issuer filings and re-freezing `E-06`, or (ii) a formal written Program Authority determination/waiver amending the gate criterion. | **No — remains open & unwaived** |

---

## 2. Full `V-01`–`V-13` status & delta matrix (on `main@d0c9b4ed`)

| ID | Committed VR status (`22ddf9a8`) | Progress since PR `#841` (`#842` + this pass) | Remaining open items (by class) |
| :-: | :--- | :--- | :--- |
| **V-01** | `PARTIAL / BLOCKED` | **Transcript gap closed (Class A):** deterministic 2-process replay archived (`--determinism-only` `499351738f…`, full JSON `f696be8a99…`); `25/25` A13 Rev 12 pins match; `12/12` real records match sealed outputs & `3.0.0` calibration (`0` diff). | **Class B:** refresh `candidate.sha` from pre-merge `22ddf9a8` to a clean post-merge `main` SHA in VR v2 (`SM-10`). |
| **V-02** | `SATISFIED` | Re-verified & archived: `72/72` boundary probes (`24` cuts, `±1e-6` and exact); `7/7` rungs reachable in calibration `3.1.0`. | None (holds). |
| **V-03** | `SATISFIED` | Re-verified & archived: `0` monotonicity violations; `8/8` middle cuts have inclusive overlap resolving deterministically by first-match-wins to `75` (hit on real data by `LEMON-TREE-FY2024-OBSERVATION-03` `occupancy=70` and `IHCL-FY2026-OBSERVATION-01` `revparGrowth=8`). | Optional **Class B** wording note if half-open ranges are ever preferred (`SM-12`, non-blocking). |
| **V-04** | `SATISFIED` | Re-verified & archived: `12/12` match sealed composites/pillars/NA arrays (`0` diff); Chalet `FY2025`/`FY2026` emit `notApplicable: ["earnings-quality"]`. | None (holds). |
| **V-05** | `PARTIAL / BLOCKED` | Runtime safety re-verified (`PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `certified: false`, `routingEligible: false`, `isCertifiedV3Engine('sector.hospitality') === false`). | **Class B:** `SM-01` (Rev 3 `V-05` literal text vs `PA-W11-DK-01 D-2` `CERTIFIED_ENGINES_V3`), `SM-02` (`EngineRegistry.ts:512-541` stale `3.0.0` / Rev 3 / `NOT ENTERED`, A13-pinned blob `46957667…`). |
| **V-06** | `SATISFIED` | Re-verified: `5/5` business-model weight profiles sum to `1.0` (`\|sum - 1\| ≤ 1e-12`). Real-data distribution: `owned` 7, `managed` 3, `asset-light` 2, `leased` 0, `franchised` 0. | None (caveat: `leased`/`franchised` 0/12). |
| **V-07** | `SATISFIED` | Re-verified & archived: PA 014 (`ebitdaMargin × 2`) and PA 017 (`roic × 2`) closed — see §3 below (`3/12` EBITDA drops, `10/12` ROIC drops, `0/12` inflated). | None (holds). |
| **V-08** | `PARTIAL / BLOCKED` | Full `96`-cell (`12 × 8`) matrix and rung distribution archived. | **Class C (`RD-01`, unwaived):** `5/7` rungs emitted on real data; missing `30` and `35`. (Also `SM-03` if PA clarifies `V-08` set equality vs calibration reachability.) |
| **V-09** | `PARTIAL / BLOCKED` | `12/12` PDF SHA-256 & byte length, `12/12` `observation.json` digests, and exact Note 31 sensitivity arithmetic archived (correcting audit §7.4(a) `~0.06 pt` estimate to **`+0.0468 pp`**). | **Class C (unwaived):** `RD-02` (`HM-010-fee-mix` single-sided `7/12 < 15%`), `RD-03` (`HM-008-gop` `0/12`, Rev-2 waiver scoped to `E-06` only). **Class B (frozen-record metadata):** `SM-04` (`eih-fy2025` Note 31 locator), `SM-05` (IHCL empty `issuerLei`), `SM-06` (3 duplicate `workItem` labels), `SM-07` (`ihcl-fy2025` stale `perimeter.note`), `SM-08` (`protocol: 3.0.0` string on 12 observations). |
| **V-10** | `INSUFFICIENT_DATA` | **Tier A2 closed (Class A):** `w11-ev-na-machinery-check.ts` passes (`4/4` cases). **Synthetic `resolve.ts` replay archived (Class A — machinery only):** all 14 synthetic `ROIC_PCT` / `feeMix` / `NIL_BY_DISCLOSURE` cases + `executeMixed` `422`. | **Class C (`RD-04`, unwaived):** `0/12` real observations trigger `PBT ≤ 0` / ROIC refusal (all `roic` `3.68%–15.63%`) or structured `NIL_BY_DISCLOSURE`. Also **Class B** note `SM-13` (`resolve.ts:2722` emits `FIELD_DERIVATION_INPUT_MISSING` rather than `FIELD_IMPUTED_NOT_PERMITTED` on imputed PBT). |
| **V-11** | `PARTIAL / BLOCKED` | **Code & residual closed (Class A):** `HM-R2` is `CLOSED @ bound: 0` (structural zero); verified `0.000` shift across all `20` grid cells (`5` models × `2` RevPAR states × `3.0.0/3.1.0`) and `12/12` real records (`60` runs). | **Class B (`SM-09`):** `verification-gate.json` Rev 3 `residualTreatments[HM-R2]` & `V-11` prose still reflect pre-retirement two-path & pre-`W11-DM` countersignature wording (requires Gate Rev 4). |
| **V-12** | `PARTIAL / BLOCKED` | `v1.0.0` score set `===` ratified ladder (`7/7`); `66/66` populated real band cells satisfy `v3 ≤ v1` (`13` lower, `53` equal, `0` inflated); `12/12` real composites match exact-rational `r1h2e`. All `12/12` raw `v1.0.0` composite throws captured verbatim. | **Class C (`RD-05`, unwaived):** `0/12` real records complete a paired `v1.0.0` composite run (`12/12` throw on `gopMargin`/`occupancy` `undefined` + retired `demandQualityMix`). Also **Class B** diagnostic `SM-14` (`HP-003` `+0.5` Option C retirement & `HP-008` `+0.1` IEEE-754 `weightSum` tie-break on synthetic golden fixtures — `0/12` impact on real records). |
| **V-13** | `PARTIAL / BLOCKED` | **Tier A `A1`–`A3` closed (Class A)** via PR `#842` (`d0c9b4ed`); **standalone reproducible transcripts & replay JSON archived (Class A)**; `163/163` targeted tests, `0` tsc baseline, `23/23` rosters, `7/7` canonical digests, `12/12` PDFs verified. | **Class B:** `SM-10` (superseded VR v2 on post-merge SHA), `SM-11` (`w11deGate.ts:1784-1789` hardcoded `NOT ADJUDICATED`), `SM-15` (`v3-acceptance-evidence-rev7.json` / `w11dcEvidence.ts:652` `calibrationFile: 3.0.0.json`), `SM-16` (minor script/doc hygiene items). |

---

## 3. `V-07` confirmation — PA 014 (`ebitdaMargin × 2`) & PA 017 (`roic × 2`)

In frozen `v1.0.0` (`iips-platform/src/sector-engines/hospitality/scoring/HospitalityScoreEngine.ts:38,42`):
- `sEbitda = this.band('HM-008-gop', input.ebitdaMargin * 2)` — a `> 17.5%` EBITDA margin scored the `90` ceiling.
- `sRoic = this.band('HM-009-revpar-growth', input.roic * 2)` — a `> 7.5%` ROIC scored the `90` ceiling.

In `v3.1.0` (`HospitalityScoreEngineV3.ts:69,74`), both inputs are banded **once, undoubled**, through dedicated ratified families (`HM-011-ebitda-margin` at `15 / 25 / 35`; `HM-012-roic` at `6 / 10 / 15`).

- **Synthetic base observation (`HOSPITALITY_BASE`, `ebitdaMargin=20`, `roic=9` — *not real-issuer evidence*):**
  - EBITDA band: `90 → 60` (`profitability` pillar: `81 → 69`).
  - ROIC band: `90 → 60` (`capitalRisk` pillar: `79.5 → 70.5`).
  - Composite: `74.6 → 70.9`.
- **All 12 real-issuer observations (`e06-frozen-dataset.json`):**

| Record | `ebitdaMargin` (%) | `v1` (`×2` on GOP) | `v3` (`HM-011`) | `Δ` | `roic` (%) | `v1` (`×2` on RevPAR-g) | `v3` (`HM-012`) | `Δ` |
| :--- | --: | --: | --: | --: | --: | --: | --: | --: |
| `CHALET-FY2025-OBSERVATION-02` | `44.0214` | `90` | `90` | `0` | `3.6764` | `60` | `40` | **`-20`** |
| `CHALET-FY2026-OBSERVATION-01` | `43.7372` | `90` | `90` | `0` | `11.0538` | `90` | `75` | **`-15`** |
| `EIH-FY2024-OBSERVATION-03` | `39.6659` | `90` | `90` | `0` | `15.6251` | `90` | `90` | `0` |
| `EIH-FY2025-OBSERVATION-02` | `40.0552` | `90` | `90` | `0` | `15.4016` | `90` | `90` | `0` |
| `EIH-FY2026-OBSERVATION-01` | `38.3118` | `90` | `90` | `0` | `13.0165` | `90` | `75` | **`-15`** |
| `IHCL-FY2025-OBSERVATION-01` | `35.0238` | `90` | `90` | `0` | `12.6207` | `90` | `75` | **`-15`** |
| `IHCL-FY2026-OBSERVATION-01` | `34.8682` | `90` | `75` | **`-15`** | `12.6449` | `90` | `75` | **`-15`** |
| `LEMON-TREE-FY2024-OBSERVATION-03` | `49.1177` | `90` | `90` | `0` | `9.7034` | `90` | `60` | **`-30`** |
| `LEMON-TREE-FY2025-OBSERVATION-02` | `49.3986` | `90` | `90` | `0` | `10.8581` | `90` | `75` | **`-15`** |
| `LEMON-TREE-FY2026-OBSERVATION-01` | `48.1411` | `90` | `90` | `0` | `10.0585` | `90` | `75` | **`-15`** |
| `ROYAL-ORCHID-FY2025-OBSERVATION-01` | `28.2006` | `90` | `75` | **`-15`** | `12.5807` | `90` | `75` | **`-15`** |
| `ROYAL-ORCHID-FY2026-OBSERVATION-01` | `27.2190` | `90` | `75` | **`-15`** | `7.8962` | `90` | `60` | **`-30`** |

**Result:** **EBITDA `×2` is closed** (`3/12` lowered, `9/12` equal at `90` because their true margin is `> 35%`, `0/12` inflated). **ROIC `×2` is closed** (`10/12` lowered, `2/12` equal at `90` because their true ROIC is `> 15%`, `0/12` inflated). Note that `v1.0.0` `HospitalityScoreEngine.ts` retains the original formulas intentionally because `v1.0.0` is frozen history.

---

## 4. Detailed `V-08`–`V-12` dispositions

### 4.1 `V-08` — Ratified-ladder conformance on real data (`PARTIAL / BLOCKED`, unwaived)

- **Class A (verified):**
  - Ratified ladder (`PA-W11-SCORE-01`): `[30, 35, 40, 55, 60, 75, 90]`.
  - Across all `96` cells (`12` records × `8` families), `66` cells are `PRESENT` (`28` `MISSING`, `2` genuine `NOT_APPLICABLE`).
  - **`0 / 66`** emitted scores lie outside the ratified ladder.
  - Calibration-wide reachability across `72/72` boundary probes is **`7 / 7`** (`AC-11` passes in Rev 7).
  - Real-data rung histogram:

| Rung | `30` | `35` | `40` | `55` | `60` | `75` | `90` | Total |
| :--- | --: | --: | --: | --: | --: | --: | --: | --: |
| Count (real) | **`0`** | **`0`** | `8` | `1` | `6` | `27` | `24` | `66` |

- **Class C — `RD-01` (OPEN, unwaived):** The literal `V-08` pass condition states *"the ladder and the emitted set are equal as sets."* The real-data emitted set is `[40, 55, 60, 75, 90]` (**`5 / 7`**):
  - Missing **`30`**: triggered exclusively by `HM-003-leverage` with `debtEbitda > 5`. Max observed in the 12-record set is **`3.5339`** (`LEMON-TREE-FY2024-OBSERVATION-03`, scoring `55`).
  - Missing **`35`**: triggered exclusively by `HM-005-occupancy` with `occupancy < 60`. Min observed in the 12-record set is **`67.2%`** (`CHALET-FY2026-OBSERVATION-01`, scoring `60`).
- **Resolution options (PA decision required):**
  1. **Real-data expansion:** Acquire & audit at least one admissible real-issuer period with `debtEbitda > 5` (e.g. a leveraged/turnaround hotel filing inside `PA-WR4-063` FY2022–23 to FY2025–26, such as an earlier leveraged period) and one with `occupancy < 60%`, then re-freeze `E-06`.
  2. **Gate Rev 4 contract clarification (`SM-03`):** If the PA determines that `V-08` on a healthy-cycle sample requires `emitted ⊆ ratified` (with `7/7` set equality proved at calibration/boundary level via `V-02`/`AC-11`), record that formally as a numbered Gate Rev 4 amendment — not an informal waiver.

### 4.2 `V-09` — `W-R4` observation audit & band-family coverage (`PARTIAL / BLOCKED`, unwaived)

- **Class A (verified):**
  - `E-06` floors pass (`12 ≥ 12` observations, `3 ≥ 2` fiscal years `2024/2025/2026`, `3 ≥ 2` models `owned/managed/asset-light`, `2 ≥ 1` genuine `NOT_APPLICABLE`, `0` estimated/synthetic).
  - `12 / 12` archived PDFs exist on disk and match recorded SHA-256 and exact byte counts (`12` distinct PDFs, `12` distinct `recordDigest`s, `0` unverified quotes).
  - `12 / 12` `observation.json` files reproduce their recorded insertion-order SHA-256 `digest` and match `e06-frozen-dataset.json` rows.
  - Prior independent audit (`W11-EV-INDEPENDENT-AUDIT-2026-12-12.md`): `4 / 12 = 33.3%` (`≥ 20%`), `23 / 23 = 100%` post-repair metric agreement.
  - Exact 8-family coverage on `e06-frozen-dataset.json`:

| Band family | Field | Pop | Miss | NA | Min | Max | Cuts | `< / = / >` per cut | Emitted scores | Two-sided? |
| :--- | :--- | --: | --: | --: | --: | --: | :--- | :--- | :--- | :-: |
| `HM-005-occupancy` | `occupancy` | `8` | `4` | `0` | `67.2` | `78` | `60 / 70 / 80` | `0/0/8` · **`1/1/6`** · `8/0/0` | `[60, 75]` | **Yes** (at `70`) |
| `HM-007-revpar` | `revpar` | `8` | `4` | `0` | `4,103` | `17,390` | `3k / 5k / 8k` | `0/0/8` · **`2/0/6`** · **`3/0/5`** | `[60, 75, 90]` | **Yes** (at `5k, 8k`) |
| `HM-008-gop` | `gopMargin` | **`0`** | `12` | `0` | — | — | `15 / 25 / 35` | `0/0/0` · `0/0/0` · `0/0/0` | `[]` | **No (`RD-03`)** |
| `HM-011-ebitda-margin` | `ebitdaMargin` | `12` | `0` | `0` | `27.22` | `49.40` | `15 / 25 / 35` | `0/0/12` · `0/0/12` · **`3/0/9`** | `[75, 90]` | **Yes** (at `35`) |
| `HM-009-revpar-growth` | `revparGrowth` | `7` | `5` | `0` | `5.10` | `12.92` | `3 / 8 / 15` | `0/0/7` · **`1/1/5`** · `7/0/0` | `[60, 75]` | **Yes** (at `8`) |
| `HM-012-roic` | `roic` | `12` | `0` | `0` | `3.68` | `15.63` | `6 / 10 / 15` | **`1/0/11`** · **`3/0/9`** · **`10/0/2`** | `[40, 60, 75, 90]` | **Yes** (all 3) |
| `HM-010-fee-mix` | `feeMix` | `7` | `3` | `2` | `3.02` | `9.47` | `15 / 30 / 50` | `7/0/0` · `7/0/0` · `7/0/0` | **`[40]`** | **No (`RD-02`)** |
| `HM-003-leverage` | `debtEbitda` | `12` | `0` | `0` | `-0.79` | `3.53` | `2 / 3.5 / 5` | **`8/0/4`** · **`11/0/1`** · `12/0/0` | `[55, 75, 90]` | **Yes** (at `2, 3.5`) |

- **Class C — `RD-02` (OPEN, unwaived): `HM-010-fee-mix` is single-sided (`7/12`, all `< 15%`).**
  - Observed values: `ROYAL-ORCHID-FY2025` `3.0150%`, `LEMON-TREE-FY2024` `4.6750%`, `LEMON-TREE-FY2025` `4.6859%`, `IHCL-FY2025` `6.7477%`, `LEMON-TREE-FY2026` `6.8217%`, `IHCL-FY2026` `7.0725%`, `ROYAL-ORCHID-FY2026` `9.4669%` (all score `40`). `EIH` ×3 are `MISSING / NOT_REPORTED`; `CHALET` ×2 are genuine `NOT_APPLICABLE / SECTOR_METHOD_NOT_APPLICABLE` (Chalet pays management fees rather than earning them).
  - **Resolution:** Either add an audited real-issuer period with `feeMix ≥ 15%` (re-freeze `E-06`) or record a formal PA waiver/Gate Rev 4 determination explaining Indian listed hotel fee-mix disclosure structure.
- **Class C — `RD-03` (OPEN, unwaived at `V-09`): `HM-008-gop` is `0/12`.**
  - Ratified Revision-2 waiver (`f3e9c9cc…`) explicitly exempts `E-06` `minimumBandFamiliesExercised (8 → 7)` when `HM-008-gop` is the sole unpopulated family, because no Indian hotel filing in the corpus prints a numeric USALI GOP. It does **not** explicitly name or exempt `V-09` exit criterion's *"every band family exercised on both sides of at least one threshold."*
  - **Resolution:** Because no filing prints numeric USALI GOP (and substituting company-level EBITDA/operating profit is barred by `PA-W11-VER-02` §1.3), `RD-03` is resolved either by extending the `HM-008` waiver explicitly to `V-09` in Gate Rev 4 or by acquiring a filing disclosing hotel-level USALI GOP (or formally decommissioning `HM-008-gop` in a future `PA-W11-VER-02`-style PA act).
- **Class B (frozen-record metadata items — no silent mutation):**
  - **`SM-04` (`eih-fy2025` / `EIH-FY2026-OBSERVATION-01` Note 31 locator delta):** Logged in `W11-EV-INDEPENDENT-AUDIT-2026-12-12.md` §7.4(a). Sealed locator sums finance income as `811.40 + 38.20 + 0.12 + 288.85 = 1,138.57` INR m, whereas audit §7.4(a) cites Note 31 (p.179) FY2026 column as `811.40 + 2.62 + 0.08 + 288.85 = 1,102.95` INR m (difference **`35.62` INR m**). Exact arithmetic check from published audit §7.2 inputs (`avgIc = 55,550.635`, `taxRate = 0.2696386258`):
    - Sealed: `EBIT = 9,900.23`, `NOPAT = 7,230.745588`, `ROIC = 13.0164949291%` (matches artifact `13.016494929089218%`).
    - Note 31: `EBIT = 9,935.85`, `NOPAT = 7,256.761060`, `ROIC = 13.0633269269%`.
    - Exact delta: **`+0.0468319978` percentage points** (note: audit §7.4(a) estimated `~0.06 pt`, which is the pre-tax `35.62 / 55,550.635 = 0.0641 pt` before applying `1 − taxRate`). Both values stay squarely inside `HM-012-roic` `10–15% → 75` (**zero band, pillar, or composite change**). *Note: fresh PDF inspection of p.179 was not performed locally because `pypdf` is absent.* Should be corrected if/when `e06-frozen-dataset.json` is re-frozen.
  - **`SM-05` (IHCL empty `issuerLei`):** `IHCL-FY2025-OBSERVATION-01` and `IHCL-FY2026-OBSERVATION-01` carry `issuerLei: ""` in `e06-frozen-dataset.json` because those two `observation.json` files omit a top-level `identity` block (`w11deGate.ts:1202` reads `artifact.identity?.lei ?? ''`). IHCL's authoritative verified identity is recorded at `docs/integration/artifacts/w11-dj-identity-02-2026-12-04/identity-verification.json` (`sha256=0884a378…`, canonical digest `b6743aee695b701b8dd886d09fe025ab84c410fb2e56993d65f56bf7e16fd7cd`): `legalName: "The Indian Hotels Company Limited"`, `lei: "33580076CH5SBY5HWA22"`, `cin: "L74999MH1902PLC000183"`, `isin: "INE053A01029"`.
  - **`SM-06` (3 duplicate `workItem` labels):** Three consecutive-FY pairs share a `workItem` string in `observation.json` and `e06-frozen-dataset.json` (each pair has distinct `recordId`, distinct `periodEnd`, distinct PDF SHA-256, and distinct `recordDigest` — cosmetic label copy-paste, not duplicate data):
    - `W11-EV-OBSERVATION-CHALET-FY2025` → `CHALET-FY2025-OBSERVATION-02` and `CHALET-FY2026-OBSERVATION-01`
    - `W11-EV-OBSERVATION-EIH-FY2024` → `EIH-FY2024-OBSERVATION-03` and `EIH-FY2025-OBSERVATION-02`
    - `W11-EV-OBSERVATION-LEMON-TREE-FY2024` → `LEMON-TREE-FY2024-OBSERVATION-03` and `LEMON-TREE-FY2025-OBSERVATION-02`
  - **`SM-07` (`ihcl-fy2025` stale `perimeter.note`):** `w11-ev-observation-ihcl-fy2025-2026-12-12/observation.json` `perimeter.note` reads *"unlike the FY2026 record whose feeMix is standalone,"* whereas `ihcl-fy2026` was subsequently updated to `CONSOLIDATED (Management & Operating fees 685.27 / revenue from operations 9,689.22)` (Note 34, p.291). Prose-only discrepancy; zero numeric effect.
  - **`SM-08` (`protocol` version string):** Sealed `observation.json` artifacts record `protocol: "... calibration 3.0.0, engine 3.0.0"`. Replay confirms `HospitalityScoreEngineV3` with `3.1.0` matches `3.0.0` and sealed `outputs` across **`12 / 12`** records (`0` diff).

### 4.3 `V-10` — Refusal and NIL behaviour exercised on real data (`INSUFFICIENT_DATA`, unwaived)

- **Class A — Real-data partial exercise:** `28` `MISSING` cells (e.g. `NOT_REPORTED`) and `2` genuine `NOT_APPLICABLE` cells (`CHALET` `FY2025`/`FY2026` `feeMix`).
- **Class A — Tier A2 closure:** `iips-platform/scripts/w11-ev-na-machinery-check.ts` (fixed in PR `#842`) now passes `4 / 4` scenarios (`SYNTHETIC_RECORD` rejected, synthetic flag removed `admissible=true`, missing reason `DECISION_CODE_UNKNOWN`, `NOT_APPLICABLE → MISSING` `OUTPUT_MISMATCH`; transcript §5).
- **Class A — Synthetic machinery replay (*NOT real-issuer evidence*):** Replayed via `qualifyIssuerToEngines` (`sector.hospitality`, `IIPS_INVESTMENT_FUNDAMENTALS_V6`) on `resolve.ts` (full details in replay JSON `v10.syntheticRefusals`):

| Case (synthetic) | Field | Outcome | Codes | Value |
| :--- | :--- | :--- | :--- | --: |
| Positive baseline (`PBT=1000`, `CLOSING`) | `roic` | `RESOLVED` | `[]` | `34.090909` |
| `PBT = 0` (`CLOSING`) | `roic` | `DERIVATION_BLOCKED` | `["FIELD_ZERO_DENOMINATOR"]` | `null` |
| `PBT = -500` (`CLOSING`) | `roic` | `DERIVATION_BLOCKED` | `["FIELD_NEGATIVE_BASE"]` | `null` |
| `TAX_EXPENSE = 1500` (`effRate = 1.5 > 1`) | `roic` | `INVALID` | `["FIELD_OUT_OF_RANGE"]` | `null` |
| `TAX_EXPENSE = -100` (`effRate = -0.1 < 0`) | `roic` | `INVALID` | `["FIELD_OUT_OF_RANGE"]` | `null` |
| Missing `TAX_EXPENSE` | `roic` | `DERIVATION_BLOCKED` | `["FIELD_DERIVATION_INPUT_MISSING"]` | `null` |
| Imputed `PBT = 1000` (see `SM-13`) | `roic` | `DERIVATION_BLOCKED` | `["FIELD_DERIVATION_INPUT_MISSING"]` | `null` |
| `investedCapital = 0` | `roic` | `DERIVATION_BLOCKED` | `["FIELD_ZERO_DENOMINATOR"]` | `null` |
| `investedCapital = -200` | `roic` | `DERIVATION_BLOCKED` | `["FIELD_NEGATIVE_BASE"]` | `null` |
| Policy gate closed (`allowClosingBalanceRatioDerivations` unset) | `roic` | `DERIVATION_NOT_PERMITTED` | `["FIELD_DERIVATION_NOT_PERMITTED"]` | `null` |
| Missing fee revenue | `feeMix` | `DERIVATION_BLOCKED` | `["FIELD_DERIVATION_INPUT_MISSING"]` | `null` |
| Unbound `NIL_BY_DISCLOSURE` (V6) | `feeMix` | `NIL_NOT_ZERO` | `["FIELD_NIL_NOT_ZERO"]` | `null` |
| Wrong-class `NIL_BY_DISCLOSURE` (`BS/BORROWINGS`, V6) | `feeMix` | `NIL_NOT_ZERO` | `["FIELD_NIL_NOT_ZERO"]` | `null` |
| Bound `NIL_BY_DISCLOSURE` (`PNL/INCOME`, V6) | `feeMix` | `RESOLVED` | `[]` | `0` |

  Additionally, `EngineApiAdapter.executeMixed` (`LIVE_QUALIFICATION` scope) throws `live-qualification-blocked: BATCH4_V2_MIXED dispatch is restricted to TEST_HARNESS_VERIFICATION while PA-B4-VER-01/PA-B4-QUAL-01 remain unpassed`, and `isCertifiedV3Engine('sector.hospitality') === false`.
- **Class B — `SM-13` (minor diagnostic code ordering):** For `IMPUTED` `PROFIT_BEFORE_TAX`, `resolve.ts:2722` rejects safely (`DERIVATION_BLOCKED`, no silent value), but emits `FIELD_DERIVATION_INPUT_MISSING` rather than `FIELD_IMPUTED_NOT_PERMITTED` because `usable()` returns `false` before `observationRefusal()` is inspected. Non-silent, fail-closed; note for future `resolve.ts` polish if desired.
- **Class C — `RD-04` (OPEN, unwaived):** **`0 / 12`** real hospitality observations exercise a `PBT ≤ 0` or out-of-range effective-tax-rate `ROIC_PCT` refusal (all 12 real `roic` values are positive: `3.6764%` to `15.6251%`), and **`0 / 12`** carry a structured `NIL_BY_DISCLOSURE` hospitality input (`EIH`'s `"borrowings NIL"` note sits inside a narrative locator on a component line rather than a structured `NIL_BY_DISCLOSURE` observation record passed through `resolve.ts`).
- **Resolution options:** Acquire/audit a loss-making or `PBT ≤ 0` real hospitality filing (and an explicit `NIL_BY_DISCLOSURE` filing) inside `PA-WR4-063`, **or** issue a Gate Rev 4 PA determination accepting the `resolve.ts` synthetic/regression proof where no loss-making period occurs in the audited sample.

### 4.4 `V-11` — Residual dispositions verified as bounded (`PARTIAL / BLOCKED` — code closed, spec text open)

- **Class A (verified & closed):**
  - `sector.hospitality` carries **one** residual requirement: **`HM-R2`** (`demandQualityMix`).
  - Under `PA-W11-VER-02` (Option C), `demandQualityMix` was retired from `HospitalityScoreEngineV3.ts` and `hospitality-calibration-3.1.0.json` (`demandRevpar = RevPAR` at weight `1.0`; `HospitalityCalibrationV3.ts` refuses any `3.1.0` profile reintroducing `demandQualityBands`).
  - On `2026-12-16` (PR `#841`), `HM-R2` was recorded in `verification-state.json` as **`CLOSED`**, `bound: 0` (structural zero), `signed: true`, `acceptedBy: "Principal / Program Authority (Ramki)"`, superseding the unsigned `PA-W11-DK-01 D-6` `BOUNDED @ 12.5` proposal — matching the `CM-R3` (`brandLoyalty`) precedent established under `PA-W11-DW-01`.
  - **Replayed on `d0c9b4ed`:**
    - Verbatim `HM-R2.reproduction` command (transcript §4): `maxDelta = 0.000` across all `5` business models × `2` RevPAR states (`4000`, `undefined`) × `6` `demandQualityMix` values (`0, 39, 40, 60, 80, 100`).
    - Extended grid in replay JSON (`3.1.0` **and** `3.0.0` calibrations): `gridMaxDelta = 0` across all `20` cells.
    - All `12` real observations swept over `[0, 40, 60, 80, 100]`: `realMaxDelta = 0` across all `60` runs.
    - Frozen `v1.0.0` `mapping.ts` row remains unchanged: `requirement: "REQUIRED"`, `status: "UNMAPPED"` (W10 GRA unchanged at `67 G / 37 A / 12 R`).
- **Class B — `SM-09` (OPEN — Gate Rev 4 spec-text reconciliation):** `verification-gate.json` (Rev 3) was updated for `CM-R3` (`PA-W11-DW-01`) but not yet for `HM-R2`:
  - `residualTreatments[HM-R2].verificationTreatment` still reads: *"Verify both legal paths on real data: a caller that supplies the input, and a caller that does not..."* (pre-retirement wording).
  - `residualTreatments[HM-R2].acceptableDisposition` and `V-11` `evidenceRequired`/`passCondition` still reference *"Gate Owner accepts"* / *"Gate Owner's countersignature,"* whereas `W11-DM` (2026-12-08) retired the separate countersignature requirement in favour of a reproducible computed numeric bound.
  - **No real-data gap remains on `V-11`.** Archiving Rev 3 and issuing Gate Rev 4 to align `HM-R2` with the `CM-R3` wording (provably out of the scored path; `CLOSED` only) and `W11-DM` closes `V-11` completely.

### 4.5 `V-12` — No score inflation against `v1.0.0` (`PARTIAL / BLOCKED`, unwaived)

- **Class A (verified):**
  - `v1.0.0` published score set (`bandScores` ∪ `demandQualityBands`) = **`[30, 35, 40, 55, 60, 75, 90]`**, strictly equal as a set to the ratified `v3.1.0` ladder (`laddersEqualAsSets: true`).
  - Across all **`66 / 66`** populated real-issuer band cells, per-family paired comparison (`v1.0.0` vs `v3.1.0`, holding inputs constant with zero substitution) yields **`13` strictly lower** (`3` EBITDA `×2` + `10` ROIC `×2`), **`53` equal**, and **`0` inflated** (`v3 ≤ v1` on `100%` of populated cells).
  - Exact-rational (`BigInt`) round-half-to-even verification on all **`12 / 12`** real-issuer composites matches `HospitalityScoreEngineV3` (`realExactRationalAllMatch: true`, zero IEEE-754 drift on any real record).
- **Class C — `RD-05` (OPEN, unwaived): `12 / 12` raw paired `v1.0.0` composite runs throw.**
  - `HospitalityScoreEngine.score()` (`v1.0.0`, frozen) throws when any scored band field is `undefined` (and `gopMargin` is `MISSING` on `12/12`, `occupancy` is `MISSING` on `4/12`, plus `demandQualityMix` is retired/absent on `12/12`):
    - **8 records** throw `no band for HM-008-gop value undefined` (`CHALET` ×2, `EIH-FY2026`, `IHCL` ×2, `LEMON-TREE` ×3).
    - **4 records** throw `no band for HM-005-occupancy value undefined` (`EIH-FY2024`, `EIH-FY2025`, `ROYAL-ORCHID` ×2).
  - Because `PA-W11-VER-01` §5.1 prohibits synthetic/substituted values, a raw paired composite table on the 12 real records **cannot** be produced without substituting `gopMargin` and `demandQualityMix`.
- **Class B — `SM-14` (diagnostic finding on synthetic golden fixtures — *NOT real-issuer evidence*):**
  - Running `hospitality-golden-reference-1.0.0.json` (`HP-001`–`HP-009`, all 9 inputs complete) surfaced two subtle positive deltas (`v3.1.0 − v1.0.0 > 0`):
    1. **`HP-003` (`owned`, `76.0 → 76.5`, `+0.5`):** Expected consequence of `PA-W11-VER-02` Option C retiring `demandQualityMix`. On `HP-003`, `revpar = 10,500` scores `90` while synthetic `demandQualityMix = 55` scores `60`, dragging `v1.0.0` `demandRevpar` to `0.7×90 + 0.3×60 = 81.0` vs `v3.1.0` `90.0` (`+1.8` composite at `0.20` weight), partly offset by `-1.3` from PA 017 (`roic=9`: `90 → 60`). With `demandQualityMix` aligned to the `RevPAR` band, `HP-003` is **`77.8 → 76.5` (`-1.3`)**.
    2. **`HP-008` (`franchised`, `73.0 → 73.1`, `+0.1`):** All 6 pillars are **identical** (`60, 60, 60, 81, 90, 79.5`), exact mathematical composite is `73.05`, and exact half-to-even rounds to **`73.0`**. In `HospitalityScoreEngineV3.ts:132`, dividing by IEEE-754 `weightSum = 0.1 + 0.2 + 0.2 + 0.1 + 0.3 + 0.1 = 0.99999999999999988898` yields `(73.05 / weightSum) * 10 = 730.50000000000011369` (`frac !== 0.5`), triggering `Math.round` → **`73.1`**. (On `v1.0.0`, no division occurs, so `sum * 10 = 730.5` rounds to even `73.0`.) **Verified `0 / 12` impact on real-issuer observations** (all 12 real composites match exact-rational `r1h2e`). Do **not** touch `HospitalityScoreEngineV3.ts` without an authorized A13 Manifest Rev 13 pass (skipping division when `Math.abs(weightSum - 1) <= 1e-12`, or epsilon-tolerant `r1h2e`, would eliminate this if `franchised` ever hits an exact `.x5` tie).
- **Resolution options for `V-12`:** Issue a Gate Rev 4 PA determination specifying that when `v1.0.0` rejects `MISSING`/retired fields (e.g. `gopMargin`, `demandQualityMix`), `V-12` is evaluated via the populated-cell paired band proof (`66/66`, `v3 ≤ v1`) plus a documented note on Option C (`demandQualityMix` retirement) and `SM-14` (`HP-008` `r1h2e` tie-break).

---

## 5. Complete spec, metadata & pin-manifest drift register (Class B)

Every discrepancy found during this audit (none mutated in this pass):

| ID | Artifact & line | Current state | Target / expected state | Authority required |
| :-: | :--- | :--- | :--- | :--- |
| **`SM-01`** | `verification-gate.json` (`V-05`) | Requires *"no `EngineRegistryEntryV3` and no `CERTIFIED_ENGINES_V3` entry"* | Align with `PA-W11-DK-01 D-2` (entries may exist only as non-certified `PENDING_VERIFICATION`, `routingEligible: false`, `liveQualificationAllowed: false`) | Gate Rev 4 |
| **`SM-02`** | `iips-platform/src/integration/EngineRegistry.ts:512-541` | `interface` pins `calibrationVersion: '3.0.0'`; hospitality entry shows `hospitality-calibration-3.0.0`, `freezeManifest: Revision 3`, `readinessCertificate: gate NOT ENTERED` (blob `46957667…` pinned in `np12-n4-screen-producer.test.ts:1174`) | Update interface/entry for `3.1.0`, live manifest rev, and current entered/`NOT VERIFIED` posture (keeping `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `routingEligible: false`) | A13 Manifest Rev 13 + `np12-n4` `approvedBlob` re-pin |
| **`SM-03`** | `verification-gate.json` (`V-08`) | Literal *"ladder and the emitted set are equal as sets"* on real data | Either satisfy with new filings (`RD-01`) or clarify `emitted ⊆ ratified` + calibration-wide `7/7` (`V-02`) | Gate Rev 4 (if PA chooses) |
| **`SM-04`** | `w11-ev-observation-eih-fy2025-2026-12-12/observation.json` & `scripts/w11-ev-observation-eih-fy2025.ts:209-210` | Locator finance income `1,138.57` vs audit §7.4(a) Note 31 `1,102.95` (`Δ = 35.62` INR m; exact ROIC **`+0.0468 pp`**, band unchanged `75`) | Re-extract Note 31 p.179 with PDF parser and align locator/NOPAT on next authorized `E-06` re-freeze (note: also corrects audit §7.4(a) `~0.06 pt` estimate) | Authorized `E-06` re-freeze + fresh audit |
| **`SM-05`** | `e06-frozen-dataset.json` (`IHCL` ×2) & `w11deGate.ts:1202` | `issuerLei: ""` (IHCL `observation.json` lacks top-level `identity`) | Cross-reference or backfill `33580076CH5SBY5HWA22` from `w11-dj-identity-02-2026-12-04/identity-verification.json` | Authorized `E-06` re-freeze (or document cross-ref only) |
| **`SM-06`** | `observation.json` & `e06-frozen-dataset.json` (6 rows) | 3 duplicate `workItem` strings (`CHALET-FY2025`, `EIH-FY2024`, `LEMON-TREE-FY2024`) | Distinct `workItem` per record on any re-freeze (cosmetic; distinct `recordId`/PDF/`recordDigest`) | Authorized `E-06` re-freeze (optional) |
| **`SM-07`** | `w11-ev-observation-ihcl-fy2025-2026-12-12/observation.json` `perimeter.note` | Claims FY2026 `feeMix` is standalone (stale; FY2026 uses consolidated Note 34) | Update prose only on any re-freeze | Authorized `E-06` re-freeze (optional) |
| **`SM-08`** | 12 `w11-ev-observation-*-2026-12-12/observation.json` `protocol` | Reads `calibration 3.0.0, engine 3.0.0` | Verified `0` diff against `3.1.0` (`12/12`); keep frozen as seal-time history | Documentary reconciliation only |
| **`SM-09`** | `verification-gate.json` (`residualTreatments[HM-R2]`, `V-11`) | Pre-retirement two-path wording & pre-`W11-DM` countersignature wording | Mirror `CM-R3` (`CLOSED` only, provably out of scored path) + `W11-DM` numeric-bound rule | Gate Rev 4 |
| **`SM-10`** | `verification-record-hospitality-2026-12-16.json` | Pinned to pre-merge `22ddf9a8`; cites `w11-de-e06-freeze.ts:154` (actual line `156`); describes pre-`#842` Tier A gaps as held off | Issue superseded `verification-record-hospitality-*.json` v2 on post-merge `main` SHA citing this handoff & post-`#842` state (keep `2026-12-16` record intact as history) | Separate VR v2 PR |
| **`SM-11`** | `iips-platform/scripts/lib/w11deGate.ts:1784-1789` | `buildVerificationGate()` hardcodes `status: entered ? 'NOT ADJUDICATED' : 'NOT REACHED'` even after a VR exists | Read published VR summary (or document strictly as live-gate default with VR as adjudication record of record) | Gate Rev 4 / code PR |
| **`SM-12`** | `hospitality-calibration-3.1.0.json` `bandScores` | All 8 middle cuts appear in two adjacent inclusive `range` rules (deterministic first-match-wins → `75`) | Non-blocking; document explicitly in Gate Rev 4 (do not alter cuts without ratification) | Documentary only |
| **`SM-13`** | `iips-platform/src/investment/qualification/resolve.ts:2722` | `IMPUTED` `PBT` returns `DERIVATION_BLOCKED / FIELD_DERIVATION_INPUT_MISSING` rather than `FIELD_IMPUTED_NOT_PERMITTED` | Fail-closed already; check `observationRefusal()` before `usable()` if finer diagnostic code is desired | Optional code PR |
| **`SM-14`** | `iips-platform/src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3.ts:132` | Synthetic `HP-008` (`franchised`) rounds `73.05` → `73.1` (`+0.1` vs `v1.0.0` `73.0`) because `weightSum = 0.9999999999999999` in IEEE-754 (`0/12` impact on real records) | Only if fixing: guard `weightSum` near `1` or apply epsilon-aware half-to-even in an A13-re-pinned release | Optional A13 Manifest Rev 13 |
| **`SM-15`** | `iips-platform/scripts/lib/w11dcEvidence.ts:652` & `v3-acceptance-evidence-rev7.json` | Hardcodes `calibrationFile: ".../hospitality-calibration-3.0.0.json"` alongside `calibrationVersion: "3.1.0"` | Update string to `hospitality-calibration-3.1.0.json` when acceptance evidence Rev 8 is next issued (do not edit frozen Rev 7 in place) | Next acceptance Rev 8 + Gate Rev 4 |
| **`SM-16`** | Script/doc hygiene (non-blocking) | (a) `w11-ev-na-machinery-check.ts:9` imports `type HospitalityCalibrationProfileV3` from `hospitalityObservation` (pre-existing `TS2305` under standalone `tsc`, erased by `tsx`); (b) `w11-de-rev2-check.ts` L7/L140 say `E-06 remains NOT ENTERED` (dry-run note); (c) `w11-de-e06-freeze.ts` would overwrite Consumer `E-06`/`HM-R2` state if re-run (**do not run**); (d) `w11-wr4-readiness-check.ts` prints stale static text `0 of 32 observations accepted, E-06 NOT SATISFIED`; (e) `PA-W11-VER-01` markdown header retains historical `ec76ff6` / Rev 1 status text; (f) `w11-ev-observation-ihcl-fy2026.ts:32` comment says `ihcl-fy2025.ts`; (g) `iips-platform/qualification/hospitality-batch-1/intake-candidates.json` lists 12 slots at `NOT OBTAINED` (pre-`W11-EV` planning snapshot) | Clean up in a dedicated authorized housekeeping pass | Separate PR |

---

## 6. Ordered closure roadmap (for Program Authority authorization)

1. **Commit/PR this handoff package** (when requested) — gives `V-01` and `V-13` permanent, reproducible, deterministic transcripts & JSON evidence on `main`.
2. **PA decision on Class C real-data gaps (`RD-01`–`RD-05`):** For each of `V-08` (rungs `30`/`35`), `V-09` (`HM-010-fee-mix ≥ 15%` and `HM-008-gop` waiver extension to `V-09`), `V-10` (real `PBT ≤ 0` & `NIL_BY_DISCLOSURE`), and `V-12` (paired `v1.0.0` composite on partial/retired inputs), choose either **(i) acquire & audit additional filings + re-freeze `E-06`** (also repairing `SM-04`/`SM-05`/`SM-06`/`SM-07`) or **(ii) record a formal written Gate Rev 4 amendment/waiver**.
3. **Authorized Gate Rev 4 + A13 Manifest Rev 13 pass (Class B):**
   - Archive `verification-gate.json` Rev 3 (`5d151a22…`) byte-for-byte; publish Rev 4 resolving `SM-01` (`V-05`), `SM-09` (`HM-R2` / `V-11`), `SM-11`, and any PA-chosen `RD-01`–`RD-05` rule updates.
   - Update `EngineRegistry.ts` (`SM-02`) and re-pin `approvedBlob` in `np12-n4-screen-producer.test.ts:1174` + issue acceptance Rev 8 (`SM-15`) & A13 Manifest Rev 13 (and optionally `SM-14`).
4. **Publish superseded Verification Record v2 (`SM-10`):** Pin `candidate.sha` to the clean post-merge `main` commit, re-run `hospitality-verification-replay.ts` in 2 processes, and record the resulting `PA-W11-VER-01` verdict (`VERIFIED`, `VERIFIED WITH LIMITATIONS`, or `NOT VERIFIED`). Keep `W-R2` certification and `W-R5` routing as separate downstream acts.
