# W11-EA — Eicher Operator-Capture Readiness, and the Next `G-3` Tranche

**Status: `INVESTIGATION ONLY`. No observation created. No rights status changed. `Q-GAP-4` NOT reduced. No authority assumed.**

| | |
| :--- | :--- |
| **Date** | 2026-12-08 |
| **Baseline** | `ab5077c` · branch `arena/04f25b84-iips-review-recovered` · PR #699 OPEN, unmerged |
| **Tasks** | (A) Eicher operator-capture readiness · (B) next `G-3` tranche |
| **GRA / G-3** | unchanged — **61 / 37 / 18** · **3 of 12** |

**No source document was retrieved, downloaded or committed for this record.** The Eicher report was **not** re-fetched; every statement below about its contents is quoted from the `W11-DZ` survey or flagged as unverified.

---

# PART A — Eicher operator-capture readiness

## A1. Does the primary annual report directly contain a consolidated capacity-utilisation percentage?

**UNRESOLVED — and this is the load-bearing question.**

| What is known | Source | Confidence |
| :--- | :--- | :--- |
| Eicher states capacity of roughly **1.46 million** units p.a. across its plants | filing text, `W11-DZ` survey | **stated** |
| Eicher reports **12,41,256** motorcycles produced in FY2025-26 | filing text, `W11-DZ` survey | **stated** |
| A **~90%** utilisation figure exists | **third-party aggregator summary only** | **UNVERIFIED** |
| The ~90% appears as a *disclosed* percentage in the filing itself | **not established** | **UNVERIFIED** |

## A2. Is the ~90% supported by the primary filing?

**No — not on the evidence held.** The requirement was explicit: *"Do not rely on aggregator statements."* The ~90%
appears **only** in aggregator summaries. It was **not** located in the filing text this environment could read
(`W11-DZ` §2.2). **Until an operator verifies the page, the ~90% must be treated as unsupported.**

**A second, independent problem applies even if it is found.** A directly disclosed ~90% would still have to survive
the **same-perimeter check** in A4 — and that check cannot pass on the numbers currently in hand.

## A3. Exact page/section and period requirements an operator must verify

| # | Requirement | Why |
| --: | :--- | :--- |
| 1 | **`ANNUAL_REPORT`** document kind, FY **1 Apr 2025 – 31 Mar 2026**, **12 months**, consistent with its own `FY` label | `intake.ts` refuses a period that is not exactly 12 months or that disagrees with its label |
| 2 | **Primary bytes** — the original PDF, **not** a text extraction, HTML render or screenshot | *"a text extraction, an HTML render or a screenshot is refused, because hashing a derivative proves nothing about the document it was derived from"* |
| 3 | **Page/section locator** for **both** the capacity figure **and** the production figure **and** the utilisation percentage, if it exists | The locator must let a reviewer find the figure without reading the whole document |
| 4 | **`publishedAt`** and **`retrievedAt`**, with retrieval **after** publication and **before** the declaration | `intake.ts` requires the chronology to be possible |
| 5 | **Declared shift basis** for the rated capacity | `PA-B4-CAL-055` item 2 — the issuer's own disclosed standard shift schedule, **no undocumented 2↔3-shift conversion** |
| 6 | **Consolidated perimeter** — the same consolidated plant set for numerator and denominator | `PA-B4-CAL-055` item 3 |

## A4. Does the disclosed value satisfy the same-perimeter rule in `PA-B4-CAL-055`?

**Cannot be established, and on the current evidence it likely fails.** `PA-B4-CAL-055` requires an explicitly
disclosed **consolidated** utilisation percentage, or `100 × Σ(actual output) ÷ Σ(rated capacity)` across the
**same consolidated perimeter** and homogeneous units, with **no averaging of plant percentages** and **no
single-plant proxies**.

The evidence in hand gives a **group capacity (~1.46 mn)** and a **group production figure (12,41,256)**. Whether
those two are **perimeter-identical** is exactly what has not been verified. Two live risks:

1. **Perimeter mismatch** — production may include units (e.g. CKD assemblies, or a plant commissioned mid-year)
   outside the rated-capacity figure, or vice versa.
2. **The Maruti failure mode, restated.** In `W11-DZ` Maruti's capacity was dated **four months after year-end**.
   Eicher's capacity figure carries **no verified as-of date** in the material held. If it post-dates the period or
   includes later commissioning, a derived ratio would be **wrong in the same way**.

**Verdict: the same-perimeter rule is not demonstrated. It may well be satisfiable — but not from what is known.**

## A5. Exact W05 fields and validation steps for an operator-supplied original filing

**[OBSERVED]** The governing mechanism is `src/qualification/observations/intake.ts` (`W11-DH`, *"governed intake of
operator-supplied issuer documents"*). Required fields:

| Field | Requirement |
| :--- | :--- |
| `docId` | stable identifier |
| `kind` | `ANNUAL_REPORT` |
| `title`, `publisher` | non-empty |
| `publishedAt`, `retrievedAt` | ISO; `retrievedAt` after `publishedAt`, both before the declaration |
| **`archivePath`** | repository-relative, **inside `evidence/real-issuer/`** — `ARCHIVE_PATH_OUTSIDE_EVIDENCE_ROOT` otherwise |
| **`sha256`** | computed **from bytes on disk on every run**, so a later edit is caught |
| `bytes` | must be **≥ `MIN_PRIMARY_BYTES` (2048)** |

**Provenance gate:** `IntakeProvenance` ∈ `ISSUER_PRIMARY` | `REGULATOR_ARCHIVE` | `THIRD_PARTY_MIRROR`, and
`ADMISSIBLE_INTAKE_PROVENANCE` = **`['ISSUER_PRIMARY', 'REGULATOR_ARCHIVE']` only**. A **third-party mirror is
refused** without a Gate Owner chain-of-custody attestation. An NSE archive copy is `REGULATOR_ARCHIVE` and is
admissible; an aggregator copy is not.

## A6. Can an `ADMITTED` source-rights declaration be established? Do the rules permit it?

**Yes — the rules permit it, subject to one honest qualification.**

`SOURCE_RIGHTS_STATES` = `SYNTHETIC` | **`OPERATOR_ASSERTED`** | `UNKNOWN`. A filing cannot be `SYNTHETIC`, and
`UNKNOWN` fails closed. **`OPERATOR_ASSERTED` is the correct state for a filing read by the operator**, and
`assertSourceRights` requires only that it **state its basis** — *"an empty basis is not a statement of rights."*

Optionally it may cite **`AuthorizationReference`** records (`decision`, `decisionDate`, `record`,
`recordSha256`, `operativeText`, `instrument: 'OPERATOR_DECLARATION'`,
`independentSourceRightsVerification: 'NOT_CLAIMED'`, `redistribution: 'NOT_AUTHORISED'`, `restrictions`,
`inputDigests`), in which case `basis` must state **exactly** those records.

**The qualification, stated plainly:** an operator declaration is *"accountability, not authentication"* —
`intake.ts`'s own words. It records that a named person states these bytes are what the publisher issued. **It is
not a licence and not a legal opinion.** `independentSourceRightsVerification` is permanently `NOT_CLAIMED` and
`redistribution` permanently `NOT_AUTHORISED`. **That is the strongest position these rules allow, and it is
adequate for local personal use — nothing more.**

## A7. Can the operator keep the filing outside the repository while retaining SHA-256, page locator, provenance and rights record?

**YES on SHA-256, page locator, provenance and the rights record. NO on "outside the repository".** This is the one
requirement that the existing rules do **not** support, and it is decisive.

`intake.ts` is explicit: **`EVIDENCE_ROOT = 'evidence/real-issuer/'`**, and *"Anything outside this root is not
governed evidence."* `SourceDocument.archivePath` refuses anything else with
`ARCHIVE_PATH_OUTSIDE_EVIDENCE_ROOT`. The hash is **recomputed from the archived bytes on every run** — which is the
whole integrity guarantee, and it is unreachable if the bytes are not in the governed root.

**[OBSERVED]** Confirmed by `git check-ignore`: **`evidence/real-issuer/` is NOT git-ignored.** A PDF placed there
would be **committed**, which conflicts directly with the standing rule *"No source documents or filing text may be
committed to the repository."*

**The conflict is real and has no in-rule resolution:**

| Requirement | Source | Verdict |
| :--- | :--- | :--- |
| Archived copy must be under `evidence/real-issuer/` | `intake.ts` `EVIDENCE_ROOT` | **hard rule** |
| The filing must stay outside the repository | standing instruction | **hard rule** |
| PDFs under that path are not ignored | `git check-ignore` | **they would be committed** |

**Therefore the operator-capture instruction cannot be issued as fully supported.** The blocker is not the
operator's diligence — it is that **the governed archive path and the no-commit rule are in direct conflict.**

## A8. Additional blocker specific to Auto — the intake schema is hospitality-only

**[OBSERVED]** After (A7) there is a further, independent obstacle:

- `DOCUMENT_INTAKE_SCHEMA = 'HOSP-DOC-INTAKE-V1'`; `HOSPITALITY_OBSERVATION_SCHEMA = 'HOSP-OBS-V1'`; engine
  version pinned to **hospitality `3.0.0`**.
- `intake.ts` L508 rejects with **`SECTOR_NOT_HOSPITALITY`**: *"the hospitality corpus accepts hospitality issuers"*.
- `validation.ts` L66/L84 reject any `engineId` that is not `HOSPITALITY_ENGINE_ID`, and any issuer sector that is
  not hospitality.
- **There is no Auto observation schema, no `OPERATING_METRIC` observation pipeline, and no v3 Auto engine.**
  `src/qualification/observations/` contains only hospitality artefacts.

**So the governed operator-supplied document path, as built, cannot admit an Auto observation at all.** A separate
governed instrument would be needed to extend the intake surface to `sector.auto` — a **methodology/implementation
authority**, not an operator task.

## A9. What remains unresolved — stated exactly

| # | Unresolved | Type |
| --: | :--- | :--- |
| 1 | Whether the filing **directly discloses** a consolidated utilisation percentage | verification |
| 2 | Whether **~90%** is filing-supported rather than aggregator-supplied | verification |
| 3 | Whether capacity and production are **perimeter-identical**, and capacity's **as-of date** | verification |
| 4 | **Archive-path vs no-commit conflict** (A7) | **rule conflict — needs a PA ruling** |
| 5 | **No Auto intake/observation schema** (A8) | **authority gap** |

**No operator-capture instruction is issued**, because admission requirements are **not** all supported by existing
rules. Items 1–3 are work an operator can do; **items 4 and 5 are not operator tasks and cannot be resolved by one.**

**Nothing was created, no rights status changed, `Q-GAP-4` NOT reduced.**

---

# PART B — Next `G-3` tranche

## B1. The remaining roster (10 of 12 open)

| # | Sector | Input | Bands approved? | Blocks |
| --: | :--- | :--- | :--- | :--- |
| 1 | insurance | `IM-007` | ❌ not enumerated | `EV-2` + new bands |
| 3 | energy | `roce` | ❌ not enumerated | `EM-ROCE` bands |
| 4 | energy | `fcfYield` | ❌ not enumerated | `EM-FCF-YIELD` bands |
| 5 | energy | `evEbitda` | ❌ not enumerated | energy bands |
| **6** | **utilities** | **`peRatio`** | ✅ **APPROVED** (`PA-PH-A-05`: `<12 / 12–18 / 18–25 / >25 x`) | **v3 engine only** |
| 7 | consumer | `fcfYield` | ❌ not approved | bands + v3 rows |
| 8 | consumer | `peRatio` | ❌ not approved | bands + v3 rows |
| 9 | telecom | `TL-002` | ❌ values not approved | `EV-1` **0 of 9** |
| **10** | **telecom** | **`TL-006`** | ✅ **APPROVED** (`PA-PH-A-04`: `<0 / 0–3 / 3–6 / ≥6 %`) | **v3 engine only** |

**Only two items have their band values already approved: #6 utilities `peRatio` and #10 telecom `TL-006`.** Every
other open item needs a **new band-value decision** (`SD-3`) plus, in the energy/insurance cases, an evidence
corpus.

## B2. Which is smallest?

**#6 `sector.utilities::peRatio`.**

| Dependency | #6 utilities `peRatio` | #10 telecom `TL-006` |
| :--- | :--- | :--- |
| Canonical metric exists | ✅ `PE_RATIO_X` | ✅ `TELECOM_FCF_YIELD_MCAP_PCT` |
| Formula approved | ✅ `(R6_Price × SHARES_OUTSTANDING) ÷ NET_PROFIT_ATTRIBUTABLE_TO_OWNERS`; refuse `≤ 0` earnings | ✅ |
| **Band values approved** | ✅ **`UM-PE-RATIO`** `<12 / 12–18 / 18–25 / >25x` | ✅ `<0 / 0–3 / 3–6 / ≥6 %` |
| New methodology decision needed | **none** | **none** |
| Evidence corpus (`EV-*`) needed | **none for the bands** | **none for the bands** |
| Blocking structural gap | ❌ **no `UtilitiesEngineV3` exists** | ❌ **no `TelecomEngineV3` exists** |
| `EV-1` dependency | — | **`TL-002` only — but telecom's tranche pairs `TL-002`+`TL-006`** |

**#6 wins on one decisive point: telecom's `G-3` row 10 cannot be taken alone.** Row 9 (`TL-002`) sits in the same
sector and needs **`EV-1` nine subscriber observations, of which 0 of 9 are assembled**. A telecom tranche that
touched `TL-006` while `TL-002` remains blocked would still leave the sector structurally blocked — the same
half-measure that `W11-DP` warned against for Capital Markets. **Utilities carries a single blocking row (#6) with
approved bands and no evidence corpus requirement.**

## B3. What it still needs — and it is not nothing

**`G-3` permits `v3.0.0` per-sector only (`PA-PH-A-13`).** There is **no `UtilitiesEngineV3` and no
utilities-calibration `3.0.0`** — verified: the five existing v3 engines are Capital Markets, Consumer, Healthcare,
Hospitality, Materials. So the tranche requires:

1. a **`G-3.Utilities` implementation grant** — **not granted**, and not conferrable by this record;
2. a `UtilitiesScoreEngineV3` + utilities `v3.0.0` calibration carrying **`UM-PE-RATIO`**;
3. the `peRatio` mapping flip `CONFLICT → MAPPED` to `PE_RATIO_X`;
4. targeted tests, A13 pin, reconciliation.

**Separate caveat, recorded but out of scope:** utilities also carries `Part B §5.2(2)` unresolved `segment`
selectors (`regulated-electric` vs `discom`/`generation`/`power-transmission`, `Q-GAP-3`). That is a **sector-level**
issue that would need addressing in any utilities implementation — but it is **not a band-value question** and does
not change the ranking.

## B4. Recommendation — smallest valid next action

> **Request a `G-3.Utilities` implementation grant scoped to exactly one row: `sector.utilities::peRatio`, with
> `UM-PE-RATIO` bands `<12 / 12–18 / 18–25 / >25 x` already approved under `PA-PH-A-05`.**

**It is a grant request, not an implementation.** Nothing may be built until it is granted; this record does not
grant it, does not imply it, and does not assume it. **No completed work is reopened** — Materials and Capital
Markets are untouched.

**If the PA prefers a different sector, the ranking is: #6 utilities, then #10 telecom (**dependent on `TL-002`
/ `EV-1`**), then #1 insurance / #3–5 energy (all needing new band decisions).**

---

## C. State preserved

- `AU-002` **`CONFLICT`** · `AU-007` **`UNMAPPED`** · **2 blocked REQUIRED inputs** · Auto `PENDING_VERIFICATION`.
- **No observation created. No rights status changed. `Q-GAP-4` NOT reduced.**
- **No source document retrieved, downloaded or committed.**
- **No `PA-B4-QUAL-01` Option Q-1 reversal or reinterpretation.**
- **No new authority assumed**, no grant issued, no completed `G-3` work reopened.
- **IRR only; no IPD write.**
- **GRA `61 / 37 / 18`; `G-3` 3 of 12 — unchanged.** Routing unchanged.
- **PR #699 OPEN, unmerged.**
