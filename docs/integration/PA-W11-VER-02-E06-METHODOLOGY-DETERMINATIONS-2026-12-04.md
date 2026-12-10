# PA-W11-VER-02 — `E-06` Methodology Determinations

**Status: DECISIONS RECORDED — GATE STILL NOT ENTERED. 0 of 3 engines entered, 0 verified, 0 registry-eligible, 0 routable. Nothing is certified, registered, qualified or released; no `G-3` content is in scope.**

| Field | Value |
| :--- | :--- |
| Instrument | **`PA-W11-VER-02`**, Revision **1** — determination **2026-12-04**; recorded and published **2026-12-10** |
| Work item | `W-R4` / `E-06` methodology |
| Applies to | `sector.hospitality`, `sector.consumer`, `sector.healthcare` |
| Ratifier | **Principal / Program Authority (Ramki)** — the same authority named in `PA-W11-SCORE-01` and `PA-W11-VER-01` (`R-GATE`) |
| Carries the authority | The Program Authority's written direction for work item `W-R4` / `E-06`, directing both determinations by name, recorded in this instrument and in tracker `§16.531`. Per the `W11-DD` §1 authority trail this is an **attributed written instruction plus a deterministic restatement of it**; **no signature image, wet signature or cryptographic attestation is held, and none is claimed.** |
| Supersedes | nothing. `PA-W11-VER-01` Revision 1 remains the gate; this instrument corrects two of its inputs and records the definition it never supplied |
| Amends | `PA-W11-VER-01` §5.2 (adds the **band family** definition; consumer `9 of 9` → `8 of 8`) |
| Enforced by | `iips-platform/scripts/w11-de-check.ts`, `iips-platform/scripts/lib/w11deGate.ts`, `iips-platform/tests/regression/w11-de-verification-gate.test.ts` |

---

## 0. What this instrument is, and what it is not

Two determinations were prepared for decision in the `W-R4` / `E-06` investigation:

1. **the demand-quality methodology** for Hospitality (`demandQualityMix` / `demandQualityBands`), and
2. **the definition and count of "band families"**, where the specification said hospitality `8`, consumer `9`, healthcare `4` (21 total) but the digest-pinned acceptance evidence counted `8 / 8 / 4` (20 total).

Both were authorised by the Program Authority: adopt Option C for the demand-quality methodology, define a band family as a `bandScores` metric scored through `maybeBand`, correct consumer `9` → `8`, preserve the acceptance evidence at 20, and keep the `E-06` floor at **12 governed issuer-period observations**.

**This instrument records those decisions.** It does not claim that any engine has been verified, that any observation exists, or that `E-06` has been satisfied. The gate remains **NOT ENTERED**.

**Authority basis.** Under the programme's standing authorisation, investigation and decision recording are authorised acts; the Program Authority's written direction for `W-R4` / `E-06` is the ratifying act for the two determinations below. The direction is attributable and specific — it names Option C, the preservation of Option A, the `MISSING`-versus-`NOT_APPLICABLE` rule, the `3.1.0` / `A13` Revision 11 / acceptance-re-ratification dependency chain, the `bandScores`-plus-`maybeBand` definition, the counts 8 / 8 / 4, the consumer `9 → 8` correction, and the unchanged 12-observation floor. Each is recorded below exactly as directed; nothing is inferred, and no approval is manufactured.

**Standing of this record against the house standard.** `W11-DD` §1 requires an attributable, dated owner instruction and states plainly that the programme holds *"no signature image, wet signature or cryptographic attestation … and none is claimed."* This instrument meets that standard and claims nothing beyond it. It is a determination record, not a certification.

**Dates, stated precisely.** The determinations were made on **2026-12-04**, the evidence date under which every artifact in this tranche is written (`EVIDENCE_DATE`). They were recorded and published on **2026-12-10**, after `A13` Revision 10 (`2026-12-10`) which Revision 11 supersedes. Both dates are given so that no artifact appears to predate the revision it supersedes. No qualification, verification, certification or admission state changes here.

---

## 1. Determination 1 — Hospitality demand-quality methodology

### 1.1 What was decided

**Adopt Option C.** `demandQualityMix` is retired as a scored input. The Hospitality `demandRevpar` pillar is re-based to **RevPAR weight 1.0** for every business model.

**Option A (room-night segment mix) is preserved** as a possible future methodology, to be adopted only if a standardised disclosure basis emerges. It is not adopted now.

**Missing demand-quality data is never `NOT_APPLICABLE`.** It is `MISSING` with a reason, per the IID-0 vocabulary at `src/qualification/observations/extraction.ts:38–40`.

The change is a **calibration change at version `3.1.0`**, with `A13` Revision 11 and acceptance re-ratification as dependencies.

### 1.2 Why

The registry entry (`src/investment/qualification/mapping.ts:1787–1800`) already concedes the problem in its own words:

- `status: 'UNMAPPED'`
- `source: none('no canonical demand-quality metric')`
- `calibration: 'Weight 0.3 of the demand/RevPAR pillar. No canonical metric exists.'`

The extraction layer records the gap rather than inventing a number (`extraction.ts:237–249`):

> *"The calibration scores a single reported mix percentage; there is no arithmetic connecting two printed figures to it that would not be an invention. Recording the gap is cheaper than defending a formula nobody can check."*

That refusal is correct and is preserved. What was never decided is the **consequence**: the pillar carried a `0.3` weight on an input that no issuer in the target universe discloses, so `demandRevpar` silently renormalised to RevPAR at `1.0` at runtime for every observation ever produced. The calibration described a computation the engine could not perform and never performed.

This determination makes the calibration say what the engine does.

### 1.3 Evidence that no issuer disclosure closes the gap

| Candidate disclosure | Where searched | Result |
| :--- | :--- | :--- |
| Quantified corporate / negotiated / long-stay mix | IHCL FY2025-26 AR, all **348** extracted pages | **0** quantified occurrences |
| Room-night segment split | same | **0** |
| Demand-quality percentage of any kind | IHCL AR (348 pp) + BRSR (49 pp) | **0** |
| BRSR principle `Q19(c)` customer types | BRSR | *qualitative prose list, no quantity* (`§16.458`) |

**A candidate examined and rejected, recorded so it is not re-proposed.** IHCL FY2025-26 AR printed p.64 discloses `Operating Profit Margin 42.43 %` with footnote (c) defining it as Profit before D&A, Interest, Tax and Exceptional Items **less Other Income**, over Revenue from Operations. This is **not** `gopMargin`. The registry requires *"Disclosed **hotel-level** gross operating profit as a share of hotel operating revenue"* and states *"consolidated EBITDA margin is never substituted"* (`mapping.ts:1742, 1748`). Footnote (c) is a company-level Ind AS statutory derivation, not USALI departmental GOP. **It must not be used, under any reading, to satisfy `gopMargin`.**

### 1.4 Option A — preserved, not adopted

> `DQ = (corporate + negotiated + long-stay room-nights) ÷ total occupied room-nights × 100`

Defensible arithmetically. Not adoptable now because it is almost never disclosed by Indian listed issuers, and §5.1 disqualified vendor-derived inputs — so the only admissible sources would leave the field permanently `MISSING`. Adopting it today would convert a *methodology* gap into a permanent *evidence* gap and make `V-04` structurally untestable with a complete record.

A revenue-weighted variant was also rejected: corporate demand typically carries lower ADR, so a revenue basis can rank a stronger-mix hotel lower — directionally wrong for a "quality" metric.

**Re-adoption condition.** Option A may be adopted if and only if (i) a disclosure standard requiring the room-night split is adopted by issuers in the target universe, and (ii) a Program Authority act records the formula, the evidence requirements and the band ladder.

### 1.5 NA representation — the distinction this decision must preserve

| State | Code | Meaning | Example |
| :--- | :--- | :--- | :--- |
| Missing evidence | `MISSING` + reason | The issuer should report it; the record lacks it | IHCL `gopMargin` → `NOT_REPORTED` |
| Genuine non-applicability | `NOT_APPLICABLE` + reason | The metric is **undefined** for this business model | a non-RevPAR model |
| Disclosed nil | `NIL_BY_DISCLOSURE` + source wording | Issuer explicitly states zero | filed zero fee income |

`demandQualityMix` was recorded as `MISSING` / `DERIVATION_NOT_SUPPORTED`, which was correct. It was **never** NA: `businessModels` carries a non-zero demand weight for every model (`0.20` owned / leased / franchised / asset-light, `0.25` managed), so no Hospitality business model makes the pillar structurally inapplicable. **Retiring the input does not create an NA case**, and no observation may be labelled `NOT_APPLICABLE` on this account.

### 1.6 Required changes after the decision

| Artefact | Change |
| :--- | :--- |
| `hospitality-calibration-3.1.0.json` | New file. `demandQualityBands` removed; `demandRevpar` re-based to RevPAR `1.0`; version `3.1.0` |
| `hospitality-calibration-3.0.0.json` | **Unmodified.** Frozen history |
| `HospitalityScoreEngineV3.ts` | `demandQuality()` and the `demandMix` read removed; `demandRevpar = sRev` |
| `HospitalityCalibrationV3.ts` | `demandQualityBands` no longer required; refuses a 3.1.0 file that reinstates it |
| `extraction.ts` `DERIVATION_GAPS` | Field retired from the required set; kept in the vocabulary so the sealed v3.0.0 record still parses |
| `A13` manifest | **Revision 11** published — the Hospitality calibration is a pinned path |
| Acceptance evidence | Re-ratified at **Revision 6** |

**Implication for the 12-observation floor: none.** The floor counts governed observation records, not inputs.

---

## 2. Determination 2 — Definition and count of band families

### 2.1 What was decided

> **A "band family" is a metric declared in `bandScores` and scored through `maybeBand`.**

Resulting counts: **Hospitality 8, Consumer 8, Healthcare 4 — 20 total.**

The Consumer minimum is corrected from `9` to `8` in both the specification and the machine-readable gate. **The digest-pinned acceptance evidence already counts 20 and is preserved unchanged.**

### 2.2 Why a definition was needed at all

`PA-W11-VER-01` §5.2 imposed a rule — *"every band family must be exercised on both sides of at least one threshold"* — on a term **it never defines**. It uses the phrase at L139 and L145 and again at L186 (`CM-R1`), and nowhere states what a band family is.

### 2.3 The discrepancy, measured

| Source | Hospitality | Consumer | Healthcare | Total |
| :--- | ---: | ---: | ---: | ---: |
| Gate spec §5.2 prose | 8 | **9** | 4 | 21 |
| `verification-gate.json` `observationFloors` | 8 | **9** | 4 | 21 |
| Acceptance evidence `counts.families` | 8 | **8** | 4 | **20** |
| Calibration `bandScores` key count | 8 | 8 | 4 | 20 |
| Engine families actually scored | 8 | 8 | 4 | 20 |

### 2.4 Consumer's ninth family does not exist

The candidate was `demandDurabilityRisk` in `consumer-calibration-3.0.0.json`:

```json
{"staples": 0.8, "luxury": 1.0, "discretionary": 1.2, "retailer": 1.0, "restaurant": 1.0, "dtc": 1.0}
```

This is a **segment → multiplier map**. It has no percentage input, no thresholds and no scores, and an exhaustive repository search returns only its type declarations — **no code path reads it**.

**This is a latent gate defect, disclosed rather than repaired silently.** Consumer's `minimumBandFamiliesExercised: 9` **could never have been satisfied**: there is no ninth family to exercise, so a complete, flawless Consumer observation set would still have failed a coverage rule that counted a map nothing reads.

**Prior-record correction.** An earlier investigation turn recorded that Consumer's `9 of 9` counted its demand ladder. That was wrong and is corrected here.

### 2.5 Why this definition, and not the alternative

The alternative reading — *"any thresholded percentage ladder the engine scores"* — would count Hospitality's `demandQualityBands` as a ninth family and leave Consumer at 8.

It was rejected for four reasons:

1. **It is the only definition a machine artefact already implements.** The digest-pinned acceptance evidence counts 20 by exactly this rule.
2. **It matches the engines.** Every `HM-*` / `CM-*` family is a `maybeBand` call.
3. **It makes the two sectors consistent.** The old text gave Hospitality its `bandScores` count but Consumer `bandScores + 1` — one instrument, two rules.
4. **It keeps Determination 1 in Determination 1.** Under Determination 1 the alternative is moot for Hospitality anyway: `demandQualityBands` is retired at `3.1.0`.

### 2.6 Required changes after the decision

| Artefact | Change |
| :--- | :--- |
| `PA-W11-VER-01` §5.2 | Adds the band-family definition; consumer `9 of 9` → `8 of 8` |
| `verification-gate.json` | Consumer `minimumBandFamiliesExercised: 9` → `8`; `digest` re-derived |
| `w11deGate.ts` `OBSERVATION_FLOORS` | Consumer `9` → `8` |
| Acceptance evidence | **Unchanged** — already 20 |

---

## 3. The enforcement gap this instrument also closes

`E-06` enforced **only** two things: `count >= floor` and a non-empty `datasetDigest`. The following were **declared and never read**:

| Declared requirement | State field | Was enforced |
| :--- | :--- | :--- |
| `minimumBandFamiliesExercised` | `bandFamiliesExercised` | **No** |
| `minimumFiscalYears` | `fiscalYears` | **No** |
| ≥ 2 business models | — | **No** |
| ≥ 1 genuine NA observation | — | **No** |
| zero estimated observations | `estimatedObservations` | **No** |
| audit sample ≥ 20 % | `auditSamplePercent` | **No** |
| audit agreement = 100 % | `auditAgreementPercent` | **No** |

**A set of 12 records covering a single band family, containing estimates, with no audit, would have passed `E-06`.** This instrument requires that to be closed.

This work is **enabling, not relaxing**: every check added makes the gate harder to pass. The `E-06` floor remains **12 governed issuer-period observations** and is not reinterpreted.

---

## 4. Standing restatements

- **The floor is 12 observations, not 12 issuers.** Four independent sources agree: the §5.2 column header *"Minimum real-issuer observations"*, `verification-gate.json` `minimumRealIssuerObservations`, `w11deGate.ts`, and tracker `§16.455`. **No minimum distinct-issuer count is introduced**, because none is established by the evidence.
- **No observation is fabricated, estimated or inferred by this instrument.**
- **No protected or frozen artefact is rewritten.** Revisions 5, 9 and 10 of the `A13` manifest, the Revision 5 validation evidence, and every prior acceptance-evidence revision remain byte-for-byte as published. `hospitality-calibration-3.0.0.json` and `consumer-calibration-3.0.0.json` are **not modified**.
- **No fabrication of digests.** Every digest published under this instrument is computed from the artefact it names, using the repository's canonical `stableStringify`.

---

## 5. Consequences for `E-06` status

**`E-06` remains NOT SATISFIED and the gate remains NOT ENTERED.**

| Engine | Observations | Floor | Status |
| :--- | ---: | ---: | :--- |
| `sector.hospitality` | 1 sealed, `PARTIAL`, contributing **0** | 12 | **NOT SATISFIED** |
| `sector.consumer` | 0 | 12 | **NOT SATISFIED** |
| `sector.healthcare` | 0 | 8 | **NOT SATISFIED** |

**The archived corpus supports at most 4 admissible observations from 2 companies. That evidence gap is untouched and remains the binding constraint.**

**Correction — no issuer count is a gate requirement (`PA-W11-VER-02` review, 2026-12-10).** Revision 1 of this instrument stated that *"12 observations require ≥ 6 issuers × 2 fiscal years"* and presented that figure among the requirements. **It is not a requirement, and it has been removed from the requirement set.** The gate imposes exactly four universal rules and two sector-specific ones:

| Rule | Authority | Value |
| :--- | :--- | :--- |
| Governed observations | §5.2 column *"Minimum real-issuer observations"*; `verification-gate.json` `minimumRealIssuerObservations`; `e06Shortfalls` | **12** (hospitality), 12 (consumer), 8 (healthcare) |
| Fiscal years | §5.2; `minimumFiscalYears` | **2** |
| Band-family coverage | §5.2; `minimumBandFamiliesExercised` | **8 of 8**, both sides of ≥1 threshold |
| Business models (hospitality) | §5.2 sector-specific; `e06Shortfalls` | **≥ 2** |
| Genuine NA observation (hospitality) | §5.2 sector-specific; `e06Shortfalls` | **≥ 1** |

There is **no distinct-issuer field in `verification-gate.json`, no issuer-count check in `e06Shortfalls`, and `OBSERVATION_RULES` states explicitly that no minimum distinct-issuer count is imposed.** The `≥ 6` figure is an **arithmetic consequence of the current 2-period admissible window**, not an independent rule: `intake-candidates.json` admits exactly two period ends (`2025-03-31`, `2026-03-31`), and the one-observation-per-issuer-period rule caps any single issuer at 2 observations, so `ceil(12 ÷ 2) = 6`. Widen the window to three periods and the same 12 observations need only 4 issuers. The dependency is the **window**, not an issuer floor.

**It is also not forced by the ≥ 2 business-model requirement.** That rule binds only *one* observation to a second model, so the minimum construction is **2 issuers**: one supplying 6 observations for model A across both years, and a second supplying a single observation for model B. Treating 6 as mandatory would have been a silent strengthening of a ratified floor.

The figure may be used as a **planning target** — labelled as such, and derived from the window — but never as a gate requirement.

---

## 6. What this instrument does not decide

- It does not adopt Option A.
- It does not certify, register, route, qualify or release anything.
- It does not adjudicate any `V-01`…`V-13` criterion.
- It does not decide whether Consumer needs a ninth band family. It decides that Consumer has **eight**.
- It does not alter the `E-06` observation floor.

---

## 7. Record

| Determination | Decision | Recorded |
| :--- | :--- | :--- |
| Demand-quality methodology | **Option C** — retire `demandQualityMix`, re-base `demandRevpar` to RevPAR `1.0`; Option A preserved; missing data stays `MISSING`, never `NA`; change is `3.1.0` with `A13` Revision 11 and acceptance re-ratification | determined 2026-12-04 · recorded 2026-12-10 |
| Band-family definition and count | **`bandScores` + `maybeBand`**; Hospitality 8, Consumer 8, Healthcare 4; Consumer minimum `9` → `8`; acceptance evidence 20 preserved | determined 2026-12-04 · recorded 2026-12-10 |

Ratifier of record: **Principal / Program Authority (Ramki)**.

**Review record (2026-12-10).** Revision 1 was reviewed against the `W11-DD` §1 authority trail and the `E-06` implementation. Two documentary defects were found and corrected, and no determination was altered: (i) the authority basis named the direction without attributing it to a work item or stating the no-signature position — now stated explicitly; (ii) §5 presented the `≥ 6 issuers` figure as a requirement, which no specification, gate field or check supports — now withdrawn as a requirement and retained only as a window-derived planning target. The determinations themselves stand as recorded.
