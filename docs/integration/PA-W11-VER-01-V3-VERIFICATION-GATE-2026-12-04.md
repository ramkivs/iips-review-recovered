# PA-W11-VER-01 — V3 Verification Gate

**Status: GATE AUTHORED AND PUBLISHED — NOT ENTERED. 0 of 3 engines entered, 0 verified, 0 registry-eligible, 0 routable. Nothing is certified, registered, qualified or released; no `G-3` content is in scope.**

| Field | Value |
| :--- | :--- |
| Instrument | **`PA-W11-VER-01`**, Revision **1**, dated **2026-12-04** |
| Work item | `W11-DE` (authoring and publication) |
| Applies to | `sector.hospitality`, `sector.consumer`, `sector.healthcare`, `sector.insurance`, `sector.utilities`, `sector.capital-markets`, `sector.energy`, `sector.materials`, `sector.auto`, `sector.telecom`, `sector.industrials`, `sector.technology` at calibration `v3.0.0` — twelve engines (the Wave-3 four admitted at Gate Revision 7, 2026-12-21, materials at Revision 12, 2026-12-22, auto at Revision 14 and telecom at Revision 15, 2026-12-23, industrials at Revision 19, 2026-12-24 by PR #902 resolution, and technology at Revision 21, 2026-12-24; see those sections) |
| Candidate basis | `ec76ff6` (`W11-DL`); the candidate is recorded as a commit whose four artifact digests reproduce (`E-04`, amended by `W11-DM`) |
| Source material | `W11-DC` certification-readiness record; `W11-DD` consolidated ratification; `PA-W11-SCORE-01`; `PA-W11-A13-V3-MANIFEST` Revision 2; acceptance evidence Revision 2 |
| **Revision note (2026-12-07)** | `W11-DL` / `PA-W11-DK-01` D-2 re-issued the acceptance basis at **Revision 3** (`docs/integration/artifacts/w11-dl-2026-12-07/`). `E-01`/`E-02`/`E-03` now measure the Revision 3 generation, because an entry criterion must measure the candidate a verifier will freeze, not a superseded snapshot. The Revision 2 artifacts remain frozen on disk as history. **No criterion, floor, role or disposition rule changed** — only the artifact generation the criteria read, which is why this remains Revision 1 of the gate. |
| Machine-readable specification | `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — digest `4dd07b300b2a779f2f7892415d68e646789ec3f4c3072ba02e8137de73368702` (Gate Revision 16, 2026-12-23; supersedes archived Revision 15 `a395d72c…`) (reissued on the Revision 10 basis by PR #699, 2026-12-10; superseded `5c5822e9…`, `56b58304…`, `26cd6e49…`, and `dc12ba7e…`). Revision 10 moves exactly one pinned blob — `UtilitiesScoreEngineV3.ts` `47240e31` → `88289904` — because the Revision 6 admission did not compile (TS2552: `UtilitiesInput` was never imported). The restored line is a type-only import, so emitted JavaScript and scoring behaviour are unchanged. No criterion, role, residual treatment or posture moved: the gate still reports NOT ENTERED, 0 of 3 engines, nothing certified. **Amended by `PA-W11-VER-02` (2026-12-04): the consumer band-family minimum is corrected `9` → `8` in both this document (§5.2) and the machine-readable specification, and §5.2 gains the band-family definition. No floor, criterion, role or posture changes; the gate still reports NOT ENTERED. Review correction (2026-12-11): E-01–E-03 now point to the frozen Revision 5 artifacts in `w11-ds-2026-12-08/`; the digest records this pointer-only repair.** |
| Verification record template | `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — digest `3e7d837ac17e1e7a4b3930f3e18a40998e917d8bce34692f4d2d2b87222987a3` (Gate Revision 17) |
| State of record | `docs/integration/artifacts/w11-de-2026-12-04/verification-state.json` — **empty by design** (see §4.3) |
| Enforced by | `iips-platform/scripts/w11-de-check.ts` and `iips-platform/tests/regression/w11-de-verification-gate.test.ts` |

---

## 1. Why a gate separate from acceptance evidence

`W11-DC` and `W11-DD` closed the question *"is the engine implemented as ratified"*. They did not touch the different question *"would anyone independent stake a name on the output"*. Those are not the same question, and the programme has a five-layer chain:

| Layer | Question answered | Evidence | State today |
| :--- | :--- | :--- | :--- |
| **Approved** | Is the methodology allowed? | Owner grant + `Q1`–`Q9` + tracker `§16.443` | ✅ |
| **Implemented** | Does the code do it? | `627b84f`, `fab7d31` | ✅ |
| **Tested** | Does it do what the calibration says? | Acceptance evidence Revision 2, 33/33 | ✅ |
| **Ratified** | Whose numbers are these? | `PA-W11-SCORE-01`, Revision 2 manifest | ✅ |
| **Verified** | Would an independent verifier sign it, on real data? | **This gate** | ❌ not entered |
| **Certified** | May it be used for a live decision? | Registry event `W-R2` | ❌ out of scope |

The distinction is load-bearing, not ceremonial. Acceptance evidence is authored by the implementer and measures conformance to a calibration that the implementer also wrote. A verification gate is adjudicated by someone who authored none of it, from a frozen candidate, against real-issuer observations that the implementer cannot fabricate. Collapsing the two is how a programme convinces itself that a green suite is a qualified engine.

**Definitions used throughout.**

- **Verification** — an independent, evidence-based adjudication that the engine's behaviour is fit for the intended use on real observations, recorded and signed.
- **Verifier** — the person who adjudicates `V-01`…`V-13`; must not have authored the engine, its calibration, its acceptance tests or this gate.
- **Approval** — the Gate Owner's acceptance of a verified outcome *and* of every bounded limitation attached to it.
- **Certification** — the registry event that makes an engine usable for live decisions. **It is not this gate's decision**, and this gate cannot produce it (§8).

---

## 2. Scope

In scope: the three `v3.0.0` engines and their calibrations, their acceptance evidence, their ratified ladders, and the real-issuer observations used to verify them.

Out of scope, explicitly:

- **`G-3` (Telecom/Energy)** — ungranted at any revision; no `G-3` engine may be admitted to this gate.
- **Certification, live qualification, registry entries, routing activation, release** — downstream layers, §8.
- **`v1.0.0` / `v2.0.0` engines** — unchanged, already governed by their own records.
- **Methodology changes.** The gate verifies the ratified methodology. It cannot approve a change to it; a band change means a Revision 3 manifest and a fresh gate.

---

## 3. Named responsibilities

Verification is only as independent as its roles. The gate names four slots. **`W11-DM` amended this section:** the application is single-user, so three of the four roles are recorded **`NOT_APPLICABLE`** rather than unfilled, and `E-05` no longer turns on role occupancy (see §5 entry criteria).

| Slot | Responsibility | Holder of record | May not |
| :--- | :--- | :--- | :--- |
| **`R-GATE` — Gate Owner** | Accepts or rejects each engine's outcome; accepts every bounded limitation **in writing**; countersigns the record | **`Principal / Program Authority (Ramki)`** — the same authority as the score ratifier under `PA-W11-SCORE-01` | Adjudicate an exit criterion; be the sole source of any verification evidence; approve an outcome no verifier signed |
| **`R-VERIFY` — Independent Verifier** | Re-derives thresholds, adjudicates `V-01`…`V-13`, audits the observation set, signs the record, states every limitation found | **`NOT_APPLICABLE`** — no second party exists; the mechanical checks it would have performed are retained as `V-01`…`V-13` | n/a |
| **`R-DATA` — Data Steward** | Assembles and freezes the `W-R4` observation set; archives source documents with hashes; proves no observation is estimated | **`NOT_APPLICABLE`** — the guarantees are enforced by `E-06` and the observation rules in `stateViolations` | n/a |
| **`R-SECTOR` — Sector Reviewer** | Attests domain plausibility of scored outputs; advises on tolerability of bounded limitations | **`NOT_APPLICABLE`** — replaced by a measured statement: each bound carries its computed effect and reproduction | n/a |

Rules that bind all four:

1. **Segregation of duties.** No one adjudicates work they authored. The implementer may be present to explain code; they may not sign.
2. **One verifier per engine, one record per engine per candidate.** Combined or blanket records are refused.
3. **A slip invalidates the engine's adjudication.** If any of the four candidate digests changes mid-verification, that engine restarts at `V-01`.
4. **Silence is a FAIL.** An unimplemented field in the record is a failing field, never a blank that passes.
5. **A bound is a number that reproduces, or it is not a bound.** *(`W11-DM` retired the countersignature half of this rule.)* A limitation with no computed, reproducible effect blocks `E-07` and therefore entry to the *next* engine's verification as well, because the limitation table is shared.

---

## 4. Entry criteria

### 4.1 The eight entry criteria

| ID | Scope | Criterion | Evidence required |
| :--- | :--- | :--- | :--- |
| `E-01` | common | Acceptance evidence Revision 2 rebuilds to its published digest from the candidate and reports **33 criteria, 0 OPEN, 0 FAIL** | evidence artifact + rebuild log |
| `E-02` | common | `PA-W11-A13-V3-MANIFEST` Revision 2 rebuilds to its digest, carries **9 entries, 0 barrels**, and every content hash and blob matches tree, index and A13 guard | manifest artifact + guard run |
| `E-03` | per engine | The calibration records **`PA-W11-SCORE-01`** with the recorded ratifier and date, and the ratified ladder equals the emitted set | ratified-score-ladder artifact |
| `E-04` | common | The **candidate is a recorded commit whose four artifact digests reproduce** *(`W11-DM`: verifier-signing retired)* | `candidate` block of the state of record |
| `E-05` | common | **The version union resolves safely and fails loudly** *(`W11-DM`: replaced "all four roles filled")* — every declared version resolves to its own entry; an unrecognised version throws | live registry probe in the gate builder |
| `E-06` | per engine | The **`W-R4` observation set meets the floor**: issuers, fiscal-year span, band coverage, provenance, dataset digest | `observations` block + archived documents |
| `E-07` | per engine | **Every residual carries a disposition with a computed, reproducible bound** *(`W11-DM`: countersignature retired)* | `residualDispositions` block |
| `E-08` | common | This gate's document, specification and template are published and reproducible | this file + two artifacts |

### 4.2 Status at publication

| Engine | Entry criteria satisfied | Blocking | Outcome |
| :--- | :--- | :--- | :--- |
| `sector.hospitality` | **7 / 8** | `E-06` (0 of 12 real-issuer observations) | **NOT ENTERED** |
| `sector.consumer` | **7 / 8** | `E-06` (0 of 12 real-issuer observations) | **NOT ENTERED** |
| `sector.healthcare` | **7 / 8** | `E-06` (0 of 8 real-issuer observations) | **NOT ENTERED** |

Satisfied today: `E-01` (digest `41fedd6f…` reproduces; 33/33 PASS, 0 OPEN, 0 FAIL), `E-02` (digest `78b83cdb…` reproduces; 9 entries, 0 barrels, every content hash matches), `E-03` (one instrument, ladder equals the emitted set on all three).

**Satisfied (7 of 8):** `E-01`, `E-02`, `E-03`, `E-04` (candidate `ec76ff6`, digests reproduce), `E-05` (29 version resolutions correct; unrecognised versions throw), `E-07` (6 of 6 residuals carry computed, reproducible bounds), `E-08` (this document, the specification and the template are published together).

**Not satisfied (1 of 8):** `E-06` only — `operatingMetricRecords` is **0** on the installed dataset (`IID-S4-R6-OPERATING-METRICS-2026-11-18.md`) against floors of 12 / 12 / 8 issuers.

> **`W11-DM` (2026-12-08).** Before this amendment the gate reported `4 / 8` and named four blockers. Three
> of those (`E-04`, `E-05`, `E-07`) were organisational: an unavailable verifier, unfillable roles, and a
> countersignature nobody could supply. Retiring them moved the gate to `7 / 8` **without changing a single
> number in any engine and without acquiring a single observation.** That is the correct outcome and it is
> also the point: those three criteria were never measuring the engines. The remaining blocker is the only
> one that ever measured anything real — the application has not looked at any actual issuers.

### 4.3 Why the state of record is a separate file

`verification-gate.json` is the **specification** — criteria, roles, floors, treatments. It is regenerated from code on every run, so the document and the machine-readable gate cannot drift. `verification-state.json` is the **state** — who is named, what is frozen, how many observations exist, which dispositions are signed. It is written once and edited only by the verifier and the Gate Owner.

The split exists so that a gate cannot be quietly redefined to match what was achieved. `scripts/w11-de-check.ts` fails if the state claims an outcome the evidence cannot support: a `VERIFIED` verdict with `E-04`–`E-07` unsatisfied is a check failure, not a record.

---

## 5. Real-issuer observation requirements (`W-R4`)

### 5.1 What counts as an observation

A **real-issuer observation** is one governed record containing: issuer identity (LEI or equivalent), fiscal period, source documents with SHA-256 hashes, mapper version, engine version, the inputs as mapped, the outputs as scored, and every refusal or `NOT_APPLICABLE` decision taken. Anything short of that is a scenario, and scenarios do not count toward a floor.

Disqualifying content, any single instance of which voids the whole set until removed and re-audited:

- estimated, interpolated, extrapolated or filled-forward values;
- synthetic or modelled figures presented as issuer data;
- vendor- or aggregator-derived values with no primary document behind them;
- TRI/vendor data of the `G-3` kind — `G-3` remains ungranted;
- duplicate issuer-period pairs counted twice (a restatement supersedes, it does not add);
- the programme's own base observations or worked examples, which may illustrate behaviour but never populate a floor.

### 5.2 Floors

| Engine | Minimum real-issuer observations | Minimum fiscal years | Band families exercised | Sector-specific requirements |
| :--- | ---: | ---: | ---: | :--- |
| `sector.hospitality` | **12** | 2 | 8 of 8 | ≥ 2 business models represented; ≥ 1 observation reporting NA for a legitimately absent model input |
| `sector.consumer` | **12** | 2 | 8 of 8 | ≥ 4 of 6 segments; ≥ 1 observation exercising `MARGIN_RESILIENCE_INDEX` end to end from archived statements |
| `sector.healthcare` | **8** | 2 | 4 of 4 | ≥ 2 clinical standings genuinely observed (not defaulted); ≥ 1 exercising the `HC-007` payroll-to-recurring-revenue path and ≥ 1 the `HC-012` NA path |

Coverage rule for all three: **every band family must be exercised on both sides of at least one threshold.** A family that is only ever seen on one side has not been verified — it has been visited.

**Band family — definition (`PA-W11-VER-02`, 2026-12-04).** A **band family** is *a metric declared in the engine's `bandScores` and scored through `maybeBand`*. The count for an engine is therefore the number of `bandScores` keys that the engine bands, which is machine-checkable from the calibration and the engine source; it is not a prose count.

| Engine | Band families | Metric identifiers |
| :--- | ---: | :--- |
| `sector.hospitality` | **8** | `HM-005`, `HM-007`, `HM-008`, `HM-011`, `HM-009`, `HM-012`, `HM-010`, `HM-003` |
| `sector.consumer` | **8** | `CM-001`, `CM-002`, `CM-003`, `CM-005`, `CM-006`, `CM-007`, `CM-008`, `CM-009` |
| `sector.healthcare` | **4** | as declared in `healthcare-calibration-3.0.0.json` |

Total **20**, which is the count the digest-pinned acceptance evidence has always recorded.

**Correction, disclosed.** Before `PA-W11-VER-02` this table said consumer `9 of 9` (21 total). That was wrong and could never have been satisfied: consumer declares **8** `bandScores`, and `ConsumerScoreEngineV3` scores exactly those 8. The supposed ninth family, `demandDurabilityRisk`, is a segment→multiplier map (`{staples:0.8, luxury:1.0, discretionary:1.2, retailer:1.0, restaurant:1.0, dtc:1.0}`) with no percentage input, no thresholds and no scores, which **no code path reads**. It was never a band family under any definition. The earlier figure was an arithmetic error in the specification, not a coverage requirement. `CM-010`/`CM-011`/`CM-012` are declared inputs but are **not scored**, so they are not band families either.

Why these numbers: the floors are set by coverage, not by statistical power. **Twelve governed observations** across two fiscal years with every family exercised on both sides is the smallest set in which a threshold that sits in the wrong place is *visible*; fewer observations let a misplaced threshold hide behind a narrow input range.

**Correction (`PA-W11-VER-02` review, 2026-12-10).** This paragraph previously read *"Twelve issuers across two fiscal years"*, which is the origin of a recurring misreading. **The floor is a count of observations, not of issuers**, exactly as the §5.2 column header states. No distinct-issuer minimum is imposed anywhere: `verification-gate.json` has no issuer-count field, `e06Shortfalls` performs no issuer-count check, and `OBSERVATION_RULES` says so explicitly. How many issuers a compliant set needs is a consequence of the *admissible period window* and the one-observation-per-issuer-period rule — with the current two-period window, 12 observations imply at least 6 issuers — but that is an arithmetic property of the window, not a gate requirement, and it changes if the window widens. Healthcare's floor is lower because the listed issuer universe that supplies the payroll and occupancy inputs is smaller — and the requirement is stated openly rather than quietly met by padding with estimates.

### 5.3 Freeze and audit

The set is frozen under a **dataset digest** before adjudication (`E-06`). The verifier independently re-derives **at least 20 %** of the mapped inputs from archived documents (`V-09`); agreement below 100 % on the re-derived sample fails the criterion. Adding observations after the freeze restarts `V-09` for that engine — a set that grows while being audited is not a frozen set.

---

## 6. Exit criteria

Thirteen criteria per engine. Each is adjudicated `PASS` / `FAIL` with a named verifier and a cited evidence path; nothing is adjudicated by the implementer.

| ID | Criterion | Pass condition (abridged) | Consumes |
| :--- | :--- | :--- | :--- |
| `V-01` | Contract and determinism re-demonstrated from the frozen candidate | finite, in `[0,100]`, two processes byte-identical, calibration hash equals the pinned value | `AC-01`, `AC-07` |
| `V-02` | Thresholds re-derived independently | every declared threshold rediscovered within 1e-6 by the verifier's own bisection; every band reachable; no undeclared switch point | `AC-02`, `AC-03` |
| `V-03` | Boundary adjudication at every threshold | at `−1e-6` / exact / `+1e-6`, the rung changes on the declared side only; no rung outside the ratified ladder | `AC-03`, `AC-04`, `AC-05` |
| `V-04` | `NOT_APPLICABLE` and renormalisation on real data | NA explicit, no zero-substitution, weights renormalise to 1, composite matches the hand computation to 1e-9 | `AC-06` |
| `V-05` | Posture verified at adjudication time | `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `certified: false`, no `EngineRegistryEntryV3`, no `CERTIFIED_ENGINES_V3` entry | `AC-08` |
| `V-06` | Weight and segment tables verified | every selectable profile sums to 1 within 1e-9; every declared model/segment reachable | `AC-09` |
| `V-07` | Defect closure re-measured on real observations | the `W11-DA`/`W11-DB` corrections hold, and no scenario recovers the pre-correction (higher) score by another path | `AC-10` |
| `V-08` | Ratified-ladder conformance on real data | no emitted score outside the ladder; ladder and emitted set equal as sets | `AC-11` |
| `V-09` | `W-R4` observation audit | floors met, band coverage met, ≥ 20 % re-derived at 100 % agreement, zero estimated observations | — |
| `V-10` | Refusal and NIL behaviour on real data | `ROIC_PCT` with `PBT ≤ 0` returns three distinct refusal codes and no statutory fallback; unavailable input and NIL period refuse loudly; nothing imputed | `AC-01`, `AC-06` |
| `V-11` | Residual dispositions verified as bounded | each disposition matches the code; the maximum score effect is recomputed and equals the Gate Owner's accepted bound | `AC-05`, `AC-10` |
| `V-12` | No score inflation against `v1.0.0` | ladder identical to the `v1.0.0` value set; no observation scores higher under `v3.0.0` than under `v1.0.0` | `AC-05` |
| `V-13` | Evidence bundle complete and reproducible | every cited command re-runs from the frozen candidate; every hash reproduces; the statement names what was and was not examined | — |

**Coverage of the existing acceptance evidence: complete.** All 11 acceptance criteria per engine (33 in total) are consumed by at least one exit criterion. `V-09` and `V-13` deliberately consume none — they are the criteria that acceptance evidence structurally *cannot* satisfy, which is the point of having a gate.

---

## 7. Treatment of the open residual requirements

Six requirements remain open after ratification. The gate does not pretend they are closed; it defines exactly what a verifier may and may not accept, and it blocks entry until each has a signed disposition (`E-07`).

| Requirement | Engine | Kind | What verification must establish | Acceptable disposition |
| :--- | :--- | :--- | :--- | :--- |
| `HM-R2` | hospitality | ungoverned input (`demandQualityMix`, RED) | both legal paths on real data — supplied, and absent with the pillar NA and weights renormalised — plus the maximum movement the metric can cause | **CLOSED** (governed source admitted) or **BOUNDED** (NA path proven on real data, bound computed, Gate Owner accepts) |
| `CM-R1` | consumer | unbanded metric (`fcfYield`) | that the metric **never enters the scored path** in `v3.0.0`; if any code path scores it, the gate fails | **CLOSED** (ratified band family, Revision 3) or **BOUNDED** (provably out of the scored path) |
| `CM-R2` | consumer | known distortion (`peRatio`: P/E < 1.5× scores 90) | the distortion demonstrated on ≥ 1 real observation and its maximum effect on the composite computed; the record must state plainly that "cheap because broken" scores best | **CLOSED** (band revised and re-ratified) or **BOUNDED** (distortion reproduced, bound computed, accepted for the intended use) |
| `CM-R3` | consumer | ungoverned input (`brandLoyalty`, RED) | as `HM-R2` | **CLOSED** or **BOUNDED**, NA path on real data |
| `HC-R1` | healthcare | ungoverned input + caller migration (clinical standing, tri-state `qualityFail`) | the present / absent / failed tri-state proven on real records; a missing standing never scores 0 silently; every caller passes the tri-state | **CLOSED** (governed clinical-standing source) or **BOUNDED** (tri-state proven, absence never scores, bound computed) |
| `HC-R2` | healthcare | dataset dependence (closing receivables) | the input present for every counted observation, or the NA path exercised on real data with the usable set capped | **CLOSED** (input available for the frozen set) or **BOUNDED** (NA path proven, cap recorded) |

**What "bounded" means, precisely.** A limitation is bounded only when all three hold: (a) the inputs it depends on are enumerated; (b) the maximum movement it can cause in the engine's composite is **computed and recorded as a number, with the command that reproduces it**; (c) it is surfaced to the caller. A limitation that is merely acknowledged is not bounded, and `V-11` fails it.

> **Amendment — `W11-DM`, 2026-12-08 (supersedes clause (c) of this section as originally issued).**
> The original definition required a fourth element: *the Gate Owner accepts it in writing for a stated
> intended use.* That requirement is **retired**. In a single-user, non-production application the Gate
> Owner and the author are the same person, so the signature attested nothing about the bound and
> everything about the org chart it was imitating. It also created a hard deadlock: a bound could never
> be recorded as bounded, because the only available counter-party declined to countersign itself.
> Requirement (b) is strengthened to compensate, and is now the real test: the bound must be a number
> **and** reproduce from a stated command. A number that cannot be reproduced fails exactly as a bound
> that was never computed. See `docs/integration/W11-DM-APPLICATION-SCOPE-DECISION-2026-12-08.md` §3–4.

**What the gate will not do.** It will not close a requirement by declaring it unimportant, by re-scoping the engine to avoid it, by deleting the metric from the validation matrix while leaving it reachable in code, or by recording a bound whose arithmetic cannot be reproduced. `CM-R2` in particular cannot be waved away: a P/E below 1.5× scoring 90 is a real distortion and the record must say so in those words.

---

## 8. Verification, registry eligibility and opt-in routing

The three layers are strictly ordered:

```
gate outcome (PA-W11-VER-01)   →   registry eligibility (W-R2)   →   opt-in routing (W-R5)
   "does the evidence hold"         "is it recorded as certified"        "may a caller be sent to it"
```

> **Amendment — `W11-DM`, 2026-12-08.** These were previously described as three *governance events with
> three different owners*. There is one operator, so the ownership distinction is retired. The ordering
> is retained in full because it is a genuine provenance property, not a delegation: a gate outcome must
> not by itself change what the registry records, and the registry must not by itself make an engine
> routable. Each transition is a separate, checkable state change with its own artifact — that is what
> makes a silent promotion detectable, and it does not depend on two people performing it.

Rules:

1. **No layer may be skipped and no layer substitutes for another.** A gate PASS makes an engine *eligible to be considered* for a registry entry. It does not create one.
2. **A gate PASS is not a certification.** Until `W-R2` records an entry, the calibration keeps `PENDING_VERIFICATION`, `liveQualificationAllowed: false` and `certified: false`. `V-05` re-checks exactly this at adjudication time.
3. **Routing consults the registry, never the gate.** An engine with a gate PASS but no registry entry must not be routable. A router that reads the gate is a defect, not an optimisation.
4. **Routing is opt-in only, with no silent fallback.** A failed, unavailable or withdrawn `v3` route must surface an explicit refusal to the caller. A quieter answer from `v1` is a silent downgrade and is prohibited.
5. **Revocation propagates forwards, never backwards silently.** If a verified engine is later shown wrong, the registry entry is withdrawn first, routing is disabled loudly, and the gate outcome is re-opened at Revision *n+1*. The old outcome stays in the record as history.
6. **`G-3` never enters the chain.** Telecom/Energy remain ungranted; there is no gate, no registry slot and no route for them.

**Claims that do not satisfy this gate.**

| Claim | Why it fails |
| :--- | :--- |
| "Acceptance is 33/33, so the engine is verified." | Acceptance is authored by the implementer and measures conformance. It is entry criterion `E-01`. |
| "The scores are ratified under one instrument, so the engine is verified." | Ratification answers *whose numbers*, not *are they right on real data*. It is `E-03`. |
| "The Gate Owner approves, so the engine is verified." | The Gate Owner approves an outcome an independent verifier produced; they may not adjudicate. |
| "One real issuer scored plausibly, so the engine is verified." | One observation meets no floor and no coverage rule; `V-09` requires an audit. |
| "The gate is passed, so the engine is certified." | Certification is `W-R2`. The gate only makes an engine eligible to be considered. |
| "The engine is frozen in the manifest, so it is verified." | A pin proves the bytes did not change. It says nothing about whether they are right. |

---

## 9. Evidence structure, reproducibility and outcomes

### 9.1 The verification record

One record per engine per candidate, from `verification-record-template.json`: candidate block (SHA + four digests + who froze it), verifier block (name, independence attestation, "authored nothing under test"), entry results with evidence paths, exit adjudications with findings, observation summary (dataset digest, counts, rejected observations, audit sample and agreement), limitations with computed bounds and acceptance, outcome (verdict, rationale, `approvedBy`), and the signed attestation.

A record is **rejected** — not merely marked down — if any of these hold: the candidate digests do not match the frozen values; the verifier also authored the code; an exit criterion is `PASS` with no evidence path; the observation set contains an estimated record; a limitation has a bound but no countersignature; the verdict is `VERIFIED` while any exit criterion is `FAIL` or `NOT ADJUDICATED`; the observation count is below the floor; the audit agreement is below 100 % on the sample.

### 9.2 Reproducibility commands

Every claim in a record must be re-runnable by a third party from the frozen candidate:

```bash
# from iips-platform/
npx tsx scripts/w11-dd-evidence.ts                    # acceptance 41fedd6f, manifest 78b83cdb, ladder ff00abf2, validation 32e79cef
npx tsx scripts/w11-dd-check.ts                       # 111 checks — ratification intact
npx tsx scripts/w11-de-gate.ts                        # this gate: spec digest reproduces
npx tsx scripts/w11-de-check.ts                       # gate ↔ document ↔ state consistency
npx tsx --test tests/regression/w11-dc-v3-engine-acceptance.test.ts
npx tsx --test tests/regression/w11-de-verification-gate.test.ts
```

Negative controls are part of the gate's own evidence, not an afterthought: marking a criterion `PASS` without an evidence path, or claiming `VERIFIED` with entry criteria unmet, must make `w11-de-check.ts` fail. A checker that only ever says PASS proves nothing.

### 9.3 Outcomes

| Verdict | Meaning | What it licenses |
| :--- | :--- | :--- |
| `NOT ENTERED` | Entry criteria unmet; no adjudication occurred | Nothing |
| `NOT VERIFIED` | Adjudication occurred; at least one exit criterion failed | Nothing; the engine may be re-submitted after correction |
| `VERIFIED WITH LIMITATIONS` | All exit criteria pass; named bounded limitations accepted in writing | Eligibility for `W-R2` consideration, with the limitations carried forward |
| `VERIFIED` | All exit criteria pass; no limitation | Eligibility for `W-R2` consideration only |

Current outcomes: **`sector.hospitality` NOT ENTERED · `sector.consumer` NOT ENTERED · `sector.healthcare` NOT ENTERED**; gate outcome `NOT PASSED — GATE NOT ENTERED`; engines entered 0 of 3; verified 0; registry-eligible 0; routable 0.

---

## 10. What this gate does not do

It does not verify itself into existence: publishing criteria is not satisfying them, and the state of record is empty on purpose.

It does not certify, register, route, qualify live or release anything. It does not move `PENDING_VERIFICATION`, does not set `liveQualificationAllowed: true`, does not add an `EngineRegistryEntryV3`, does not touch `CERTIFIED_ENGINES_V3`, and does not touch `EngineRegistry.ts`.

It does not resolve any residual requirement. `HM-R2`, `CM-R1`, `CM-R2`, `CM-R3`, `HC-R1` and `HC-R2` are open, and the gate's job is to make that fact expensive to ignore rather than easy to round off.

It does not supply observations. `operatingMetricRecords` is 0; `W-R4` is not closed by a document, only by real records.

---

## 11. Publication record

| Item | Value |
| :--- | :--- |
| Gate document | this file |
| Specification digest | `ee15b76ee5fe23a5556ce60e9c8e005552032476df79cf0c347036d26a287908` (`verification-gate.json`) |
| Template digest | `501886c70ada752de1903a3698ba53e6746af7c2808f0fc45c98342fafee2dce` (`verification-record-template.json`) |
| State of record | `verification-state.json` — status `SPECIFICATION ONLY — GATE NOT ENTERED`; 1 of 4 roles holding, 0 attested; 0 observations; 0 of 6 dispositions signed |
| Entry criteria | 8 (3 common + 5 engine-scoped evaluations per engine) |
| Exit criteria | 13 per engine, covering all 11 acceptance criteria (33/33) |
| Checker | `scripts/w11-de-check.ts` |
| Regression suite | `tests/regression/w11-de-verification-gate.test.ts` |
| Revision policy | A new revision is required if any entry or exit criterion, role, floor or residual treatment changes; a ratified band change requires a new revision **and** a Revision 3 manifest; the gate never revises silently |
| Current revision | **Revision 5** (`e826bf06…`), superseding Revision 4 (`cc895e26…`, archived) and Revision 3 (`5d151a22…`, archived). Revision 1 (`1c4d3be5…`, archived) remains the parent of Revision 2 (`f3e9c9cc…`), the hospitality `HM-008` band-family waiver, carried forward unchanged |

### Sign-off

| Role | Name | Signature |
| :--- | :--- | :--- |
| Gate Owner (`R-GATE`) | Principal / Program Authority (Ramki) | **approval pending** — no outcome exists to approve |
| Independent Verifier (`R-VERIFY`) | — | **unfilled** |
| Data Steward (`R-DATA`) | — | **unfilled** |
| Sector Reviewer, hospitality (`R-SECTOR`) | — | **unfilled** |
| Sector Reviewer, consumer (`R-SECTOR`) | — | **unfilled** |
| Sector Reviewer, healthcare (`R-SECTOR`) | — | **unfilled** |

Authorised for publication by the `W11-DE` work order, `2026-12-04`. Publication is not approval of an outcome, and no outcome exists.

---

## Amendment — 2026-12-12 (`W11-EV`): digest scope narrowed; `E-06` entered

**Superseding specification digest:** `1c4d3be5082479a2866397b03ece7a51dfd81b32545f8dea61f49a168b834322`
**Archived predecessor (unchanged, still reproducible):** `ee15b76ee5fe23a5556ce60e9c8e005552032476df79cf0c347036d26a287908`

### What changed, and what did not

`buildVerificationGate()` computes its digest over the artifact body, and that body included the
**live evaluation** of the state of record — `entryStatus`, `engines`, `gateOutcome`, the counts, and
`certified`. Because `evaluateEntryCriteria()` reads `verification-state.json`, those fields move
whenever the state moves. That made entering `E-06` impossible without silently changing the
specification digest, which is the one thing the split between specification and state exists to
prevent. Verified with isolation tests: setting `observations[0].datasetDigest` alone moved the
built digest from `ee15b76e…` to `4f2a9092…`.

The digest scope is now the **specification only**. The eight live-evaluation fields are excluded
(`SPECIFICATION_DIGEST_SCOPE_EXCLUDED`) and are carried in the artifact for information, not hashed.

**No criterion, floor, role, residual treatment, posture or threshold changed.** All sixteen
specification fields were compared canonically against the archived predecessor and are identical —
`basis`, `roles`, `entryCriteria`, `exitCriteria`, `observationFloors`, `observationRules`,
`residualTreatments`, `downstream` and the rest. Only the hashing scope moved.

The predecessor artifact is archived byte-for-byte at
`docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev1-ee15b76e.json` and still
reproduces `ee15b76e…`, so every historical gate run and audit digest remains verifiable.

### `E-06` entered

`sector.hospitality` is now **ENTERED** under the **Revision-2 waiver**
(`f3e9c9ccd46735637483f51711d38b967389771634f160a0b53869050ade05ec`):

- 12 distinct `(issuer, periodEnd)` observations, frozen at
  `datasetDigest 9c8d36105ec72d8c121554b6fd9bde082a1f29e9b9a7861568ebbebfcb2679da`
- genuine `NOT_APPLICABLE` = 2 (Chalet `feeMix`, p.324 / p.203)
- `HM-008` `gopMargin` = **`MISSING` on all 12**, waived from the 8/8 band-family floor
- independent audit 4/12 = 33.3 % at 100 % agreement

`sector.consumer` and `sector.healthcare` are **unchanged and remain unentered**. Nothing is
certified, registered, qualified or released. **Exit criteria remain NOT ADJUDICATED.**

---

## Revision 3 — 2026-12-04 (`W11-DW`, `PA-W11-DW-01`): Consumer floor 8 → 7

> **This is a numbered gate revision, not an in-place amendment.** The revision policy in the control
> table requires a new revision when any floor or residual treatment changes; this revision moves both.
> It supersedes **Revision 1** and **carries Revision 2 forward unchanged** — Revision 2 is not a gate
> revision but the hospitality `HM-008` band-family waiver, which is preserved byte-identically at
> `f3e9c9ccd46735637483f51711d38b967389771634f160a0b53869050ade05ec` against its own parent of record,
> the archived Revision-1 gate.

**Superseding specification digest:** `5d151a220f39fe1857a642b0d7d6c351a77ce385226fe55b4b4129cdb477b27a`
**Superseded Revision-1 specification (archived, still reproducible):** `1c4d3be5082479a2866397b03ece7a51dfd81b32545f8dea61f49a168b834322`
— archived byte-for-byte at `verification-gate-rev1-1c4d3be5.json`
**Record template digest:** `78d58f0cb5565a3dce50b75bef597bec93b3241d5052c76fd4f0e0479b88ac4e` (the template carries the live `gateRevision`, so it moves with every numbered revision)

### What changed

| Item | Before | After |
| :--- | :--- | :--- |
| `sector.consumer` `minimumBandFamiliesExercised` | **8** | **7** |
| Band-family definition, consumer count | consumer 8, total 20 | consumer **7**, total **19** |
| `CM-R3` verification treatment | supplied vs absent paths proven on real data | metric must be provably **out of the scored path**; the BOUNDED path is superseded |
| `CM-R3` acceptable disposition | `CLOSED` or `BOUNDED` | **`CLOSED`** (decommissioned) |
| Gate revision | 1 | **3** |
| Revision-2 waiver | rides on Revision 1 | **unchanged, byte-identical** `f3e9c9cc…` |
| Live acceptance basis | `v3-acceptance-evidence-rev6.json` | `v3-acceptance-evidence-rev7.json` |
| Live pin manifest | `PA-W11-A13-V3-MANIFEST` Revision 11 | **Revision 12** |

### Why a floor may move at all

`PA-W11-DW-01` decommissions `CM-007-brand-loyalty` from Consumer `v3.0.0`. The metric is removed from
the scored path and from `bandScores` in the same act, so Consumer declares **seven** band families.
A declared count and its floor are one fact stated twice: `e06Shortfalls` rejects `families < floor`
before it can reject `families > declared`, so leaving the floor at 8 would have made a lawful seven
fail as a shortfall. The floor therefore moves with the declaration in the same act.

This is a **real floor amendment**, not a waiver. The Revision-2 waiver is scoped to
`sector.hospitality` and `HM-008` alone and explicitly prohibits application to any other engine or
family; it is not used, extended or reinterpreted here.

### Revision policy, satisfied

The revision policy in the control table requires a new revision when any entry or exit criterion, role,
floor or residual treatment changes. An earlier draft of this change was issued at Revision 1 as an
in-place amendment; that was wrong on the policy's own terms and has been corrected here. **Revision 3
is the substantive revision.** It supersedes Revision 1, preserves it byte-for-byte, and leaves
Revision 2 untouched because Revision 2 is the hospitality waiver rather than a gate revision.

Revision numbering past Revision 1 therefore means two different things in this document, and the
distinction is deliberate: **Revision 2 is a waiver** riding alongside the gate, and **Revision 3 is a
gate revision**. The waiver's parent of record stays Revision 1 (`1c4d3be5…`), the revision it was
ratified against; it does not re-parent onto a specification published after it was signed.

### What did not change

No entry criterion, exit criterion, role, observation count, fiscal-year floor, other engine's floor,
or other residual took a different value. `sector.hospitality` remains `ENTERED` (8 / 8).
`sector.consumer` now blocks on **`E-06` alone** — evidence, not structure: it still has zero real
issuer observations. `sector.healthcare` is unchanged. Nothing is certified, registered, qualified or
released, and exit criteria remain `NOT ADJUDICATED`.

---

## Revision 4 — 2026-12-17 (`W11-DE`, `PA-W11-VER-01` Rev 4 / Manifest Rev 13): Class B spec, registry-metadata & pin-manifest reconciliation

> **This is a numbered gate revision, not an in-place amendment.** The revision policy in the control
> table requires a new revision whenever any entry criterion, exit criterion or residual treatment
> changes. **Scope is strictly Class B** (following
> `handoff/hospitality-e06-2026-12-16/HOSPITALITY-SPEC-METADATA-AND-V08-V12-DISPOSITIONS-2026-12-16.md`):
> no real-data or cohort gap (`V-08`–`V-12` / `RD-01`–`RD-05`) is waived or relaxed, and no A13-pinned
> engine or calibration file is modified (`SM-14` `HospitalityScoreEngineV3.ts` is untouched).
> Revision 3 is preserved byte-for-byte at `verification-gate-rev3-5d151a22.json`. Revision 2 is the
> hospitality `HM-008` waiver; it remains parented to archived Revision 1 (`1c4d3be5…`) and is carried
> forward unchanged and byte-identical (`f3e9c9ccd46735637483f51711d38b967389771634f160a0b53869050ade05ec`).

- **Superseding specification digest:** `cc895e265b433032b2605e95fb81e76462fdb1916a1170c634b36e78eef001ed`
- **Superseded Revision-3 specification (archived, byte-for-byte):** `5d151a220f39fe1857a642b0d7d6c351a77ce385226fe55b4b4129cdb477b27a` — archived at `verification-gate-rev3-5d151a22.json` (raw SHA-256 `ec72aeb8cb2b235eb3cc516b7df40bb67afb6ddda7beaca0b9e19318fba2b33c`)
- **Archived Revision-1 specification (waiver parent, unchanged):** `1c4d3be5082479a2866397b03ece7a51dfd81b32545f8dea61f49a168b834322` (`verification-gate-rev1-1c4d3be5.json`)
- **Revision-2 hospitality waiver (unchanged, not re-parented):** `f3e9c9ccd46735637483f51711d38b967389771634f160a0b53869050ade05ec` (`verification-gate-rev2-waiver.json`)
- **Record template digest (`gateRevision: 4`):** `96b2a42a633dcec302f190a56bef62455dc70c38a660ccf654e363233cfca73e`
- **Live acceptance evidence (Revision 8):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/v3-acceptance-evidence-rev8.json` — digest `737ae2a207b153487d401c8c3db09d28feac3bbe263323e15fa18469447c647a` (`33/33 PASS`)
- **Live pin manifest (Revision 13):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/v3-a13-pin-manifest-rev13.json` — digest `4e34de0a55a8b9b1e6f05d261904322f51c77a9b12d4d8e72803320c43b153af` (25 entries, 0 moved blobs/hashes; supersedes frozen Revision 12 `daf9528f…`)
- **Live score ladder (Revision 8):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/ratified-score-ladder-rev8.json` — digest `12b98fc7141a5d7a1a6c0472a0301bf4e7e859ca595fe7141de15dd70617f21e` (byte-identical to Revision 7)
- **Live validation evidence (Revision 8):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/validation-evidence-rev8.json` — digest `06ea4cf81c2ff747734eaacadeac195f775263294249dfc0068c6e800f3521eb` (byte-identical to Revision 7)
- **`EngineRegistry.ts` Git blob (`SM-02`):** `8bdf67b712834f3c17c203546d68d3447ca8fff1` (was `469576677a4a9ecf514f7f24ad6ee4dea9718734`), re-pinned in `iips-platform/tests/regression/np12-n4-screen-producer.test.ts` (`A13_B4_INTEGRATION_UPDATES`)

### What changed (Class B only)

| ID | Item | Before (Rev 3) | After (Rev 4) |
| :-: | :--- | :--- | :--- |
| `SM-01` | `V-05` `passCondition` | Required no `EngineRegistryEntryV3` and no `CERTIFIED_ENGINES_V3` entry | Aligned with `PA-W11-DK-01` D-2: authorised entries may exist only as `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `routingEligible: false`, on `PA-W11-VER-01`, with `calibrationProfile`/`calibrationVersion` matching the active calibration (zero `CERTIFIED` entries) |
| `SM-09` | `HM-R2` residual treatment | Pre-retirement two-path wording (`supplied` vs `absent`) and `CLOSED` or `BOUNDED` with Gate Owner acceptance | Mirrors `CM-R3` (`PA-W11-DW-01`): `CLOSED` only (retired from `v3.1.0` under `PA-W11-VER-02` Option C; closure ratified 2026-12-16 at structural zero, superseding `PA-W11-DK-01` D-6); `entryTreatment` stays `bound-only` |
| `SM-09` | `V-11` `passCondition` & `evidenceRequired` | Required Gate Owner written acceptance / countersignature | Aligned with `W11-DM` (reproducible numeric bound replaces retired separate countersignature) and covers structural-zero closure of retired/decommissioned metrics |
| — | `E-01` / `E-02` / `E-03` `evidenceRequired` | `w11-ds-2026-12-08/*rev5.json` (`E-01`, `E-03`) and `w11-dw-2026-12-04/v3-a13-pin-manifest-rev12.json` (`E-02`) | `w11-de-pa-w11-ver-01-rev4-2026-12-17/` (`v3-acceptance-evidence-rev8.json`, `v3-a13-pin-manifest-rev13.json`, `ratified-score-ladder-rev8.json`) |
| `SM-15` | `w11dcEvidence.ts` hospitality header `calibrationFile` | `hospitality-calibration-3.0.0.json` alongside `calibrationVersion: "3.1.0"` | `hospitality-calibration-3.1.0.json` (in Acceptance Evidence Revision 8; Revision 7 stays frozen) |
| `SM-02` | `EngineRegistry.ts` hospitality v3 metadata | `calibrationVersion: '3.0.0'`, `hospitality-calibration-3.0.0`, Manifest Rev 3, `gate NOT ENTERED` | `EngineRegistryEntryV3.calibrationVersion` widened to `'3.0.0' \| '3.1.0'`; `sector.hospitality` updated to `hospitality-calibration-3.1.0` / `3.1.0`, Manifest Rev 13, `PENDING PA-W11-VER-01 — ENTERED, NOT VERIFIED` (`engineVersion: '3.0.0'`, `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `routingEligible: false` unchanged) |
| — | Gate revision & template | Revision 3 (`5d151a22…`), template `78d58f0c…` | **Revision 4** (`cc895e26…`), template `96b2a42a…` |

### Documentary clarifications (`SM-11`, `SM-12`)

- **Live-gate default vs verification record (`SM-11`):** `buildVerificationGate()` deliberately emits `status: entered ? 'NOT ADJUDICATED' : 'NOT REACHED'` for every engine's `exitCriteria` (enforced by `w11-de-check.ts` and `w11-de-verification-gate.test.ts`). Per-engine exit adjudications live exclusively in the published `verification-record-*.json` artifact (currently `verification-record-hospitality-2026-12-17.json`, `NOT VERIFIED`, superseding `verification-record-hospitality-2026-12-16.json`).
- **Overlapping inclusive middle cuts (`SM-12`):** In `hospitality-calibration-3.1.0.json` `bandScores`, the eight middle threshold values appear at the inclusive boundary of two adjacent `range` rules. `HospitalityScoreEngineV3` evaluates rules deterministically **first-match-wins** (producing `75` at those cuts, verified in the `72/72` boundary replay); no cut is altered by this revision.

### What did not change (explicitly unwaived & frozen)

- **`V-08`, `V-09`, `V-10`, and `V-12` (`RD-01`–`RD-05`):** Byte-identical to Revision 1 and **strictly unwaived** (`V-08` missing rungs `30`/`35`; `V-09` `HM-010-fee-mix` single-sided `7/12 < 15%` and `HM-008-gop` `0/12`; `V-10` `0/12` real `PBT ≤ 0` and `NIL_BY_DISCLOSURE`; `V-12` `12/12` raw `v1.0.0` composites throw on missing/retired fields).
- **25 A13-pinned v3 files (`SM-14`):** Byte-identical to Revision 12 (`0` moved blobs). `HospitalityScoreEngineV3.ts` (including line 132) was **not** modified.
- **Frozen datasets, records & generations:** `e06-frozen-dataset.json` (`9c8d3610…`), `consumer-e06-frozen-dataset.json` (`c6189de0…`), `verification-gate-rev1-1c4d3be5.json`, `verification-gate-rev1-ee15b76e.json`, `verification-gate-rev2-waiver.json` (`f3e9c9cc…`), `w11-dw-2026-12-04/` (Rev 7 / Manifest Rev 12), `verification-record-hospitality-2026-12-16.json`, `EngineApiAdapter.ts`, `mapping.ts`, and `resolve.ts` are untouched.
- **Verification Record v2 (`SM-10`) & frozen record metadata (`SM-04`–`SM-08`):** Frozen record metadata (`SM-04`–`SM-08`) remains deferred to a future re-freeze act; `SM-10` (Verification Record v2) was issued post-merge on 2026-12-17 (see below).
- **Posture:** `sector.hospitality` remains **`NOT VERIFIED`** (`ENTERED`, `8/8`); `sector.consumer` remains `ENTERED` (`8/8`); `sector.healthcare` remains **`NOT ENTERED`** (`7/8`, blocking `E-06`). Nothing is certified, registered, qualified or routable (`0` `CERTIFIED`, `0` `routingEligible`).

### Verification Record v2 (2026-12-17 — `SM-10`)

Following merge of PR `#844` onto `main` at **`ad6310dd76083edc9cb29c1104cbf971b4a5abee`** (green post-merge CI runs `49978707688` [`iips-platform`, `fetch-depth: 0`] and `49978707585` [`cap03-revision7-irr-static`]), the superseding hospitality verification record was published at:

- **`docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-17.json`** — `gateRevision: 4`, candidate `ad6310dd76083edc9cb29c1104cbf971b4a5abee`, Acceptance Rev 8 / Manifest Rev 13 / Ladder Rev 8 digests, canonical digest **`864dcd871e7bf1f65fe23b2dc771ecffdef38d79fbb47b640aa4474939129b9f`**.
- **Supersedes:** `verification-record-hospitality-2026-12-16.json` (`712bf9bb8e00b503fb3c3156ade0d858fa28cc1f70aea6478c6d7e052f5ff62e`), which remains preserved byte-identical as history.
- **Companion transcript & replay:** `handoff/hospitality-e06-2026-12-17/` (`VERIFICATION-TRANSCRIPT-2026-12-17.txt`, `hospitality-verification-replay-2026-12-17.json`, `SHA256SUMS.txt`); two-process `--determinism-only` replay on unmodified `ad6310dd` matched byte-for-byte (`5b24d28a…`, `determinismDigest` `61fac188…`).
- **Outcome:** **`NOT VERIFIED`** (`registryEligible: false`). Exit criteria: **`9` `SATISFIED`** (`V-01, V-02, V-03, V-04, V-05, V-06, V-07, V-11, V-13`; `+4` from v1), **`3` `PARTIAL / BLOCKED`** (`V-08, V-09, V-12`), **`1` `INSUFFICIENT_DATA`** (`V-10`). All Class C gaps (`RD-01`–`RD-05`) remain unwaived. Gate specification digest remains unchanged (`cc895e265b433032b2605e95fb81e76462fdb1916a1170c634b36e78eef001ed`).

---

## Revision 5 — 2026-12-17 (Structural-Only Amendments `RD-03` & `RD-05`, `SM-14`, Manifest Rev 14)

> **PA-directed structural revision.** Supersedes archived Revision 4 (`cc895e265b433032b2605e95fb81e76462fdb1916a1170c634b36e78eef001ed`, preserved byte-for-byte at `verification-gate-rev4-cc895e26.json`). Amends **only** the two structurally impossible exit-criterion rules (`RD-03` on `V-09` and `RD-05` on `V-12`) and advances the live basis to Acceptance Revision 9 / Manifest Revision 14 following the PA-approved `SM-14` `weightSum` guard in `HospitalityScoreEngineV3.ts`. **Non-structural real-data/cohort gaps (`RD-01` `V-08`, `RD-02` `V-09` `HM-010-fee-mix`, `RD-04` `V-10`) remain strictly unwaived.** Revision 2 (`f3e9c9cc…`) remains parented to archived Revision 1 (`1c4d3be5…`) and unchanged.

- **Superseding specification digest:** `e826bf06140e4929ae94fc93d55ec1da24da85b234a584be6afafa59f0b08b26`
- **Superseded Revision-4 specification (archived, byte-for-byte):** `cc895e265b433032b2605e95fb81e76462fdb1916a1170c634b36e78eef001ed` — `verification-gate-rev4-cc895e26.json` (raw SHA-256 `ff89bac8681f67c90ffec0d6eb6078840095efb29bbbba81de7c0ca4cad701bc`)
- **Record template digest (`gateRevision: 5`):** `b94996f34587ea82e79bb735d70d1ed9654d9697d898dec19482bd66b78e12fe`
- **Live acceptance evidence (Revision 9):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/v3-acceptance-evidence-rev9.json` — digest `737ae2a207b153487d401c8c3db09d28feac3bbe263323e15fa18469447c647a` (`33/33 PASS`, byte-identical to Rev 8)
- **Live pin manifest (Revision 14):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/v3-a13-pin-manifest-rev14.json` — digest `ff818db094bc62291ac3b9f888cc3ea4a725156c3120d5aa19c98b9e155252f0` (`25` entries, `0` barrels; exactly **1** blob moved: `HospitalityScoreEngineV3.ts` `f25a38b0` → `5557e6b7`, SHA-256 `cb54e57798167f544b9d0cd7422c63a616e0b025377057989281e442f93d90ea`; supersedes frozen Rev 13 `4e34de0a…`)
- **Live score ladder (Revision 9):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/ratified-score-ladder-rev9.json` — digest `12b98fc7141a5d7a1a6c0472a0301bf4e7e859ca595fe7141de15dd70617f21e`
- **Live validation evidence (Revision 9):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/validation-evidence-rev9.json` — digest `06ea4cf81c2ff747734eaacadeac195f775263294249dfc0068c6e800f3521eb`

### Summary of Revision 5 changes (vs Revision 4)

| ID | Item | Change |
| :-: | :--- | :--- |
| `RD-03` | `V-09` `passCondition` | Extends the `PA-W11-VER-01` Revision-2 hospitality waiver excluding `HM-008 gopMargin` (universally undisclosed in Indian hotel filings) to `V-09`. `HM-010 feeMix` (`RD-02`) and all other band families remain strictly unwaived. |
| `RD-05` | `V-12` `procedure`, `passCondition`, `evidenceRequired` | Where legacy `v1.0.0` throws on missing or retired inputs (applies to Hospitality and Consumer), evaluates every populated, non-retired metric cell through its paired `v1.0.0` vs active `v3` band scorer on the identical input (`0` inflated cells), recording full-engine throws and the exact rational round-half-to-even composite check. |
| `SM-14` | `HospitalityScoreEngineV3.ts` | Skips dividing by `weightSum` when `|weightSum - 1| <= 1e-12` (franchised weights sum to `0.9999999999999999` in IEEE-754), fixing synthetic `HP-008` `73.05 → 73.0` half-to-even tie-break with `0/12` change on real-issuer observations. Re-pinned in Manifest Rev 14 and `np12-n4-screen-producer.test.ts` (`5557e6b7…`). |
| — | `EngineRegistry.ts` | Updated v3 metadata for `sector.hospitality` (Rev 14 / Rev 5 / VR v2 ref), `sector.consumer` (Rev 14 / Rev 5 / `ENTERED, ADJUDICATION PENDING`), and `sector.healthcare` (Rev 14 / `gate NOT ENTERED`). Re-pinned at `756fb93c…`. All three remain `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `routingEligible: false`. |
| — | `E-01` / `E-02` / `E-03` `evidenceRequired` | Advanced from `w11-de-pa-w11-ver-01-rev4-2026-12-17/*` to `w11-de-pa-w11-ver-01-rev5-2026-12-17/*` (Rev 9 / Manifest Rev 14). |
| — | `residualTreatments` | Byte-identical to Revision 4. |

- **Posture:** `sector.hospitality` remains `ENTERED` (`8/8`, `NOT VERIFIED`, VR v2 pinned to `ad6310dd` / Rev 4; VR v3 follows merge); `sector.consumer` remains `ENTERED` (`8/8`, `ADJUDICATION PENDING`; VR v1 follows merge); `sector.healthcare` remains **`NOT ENTERED`** (`7/8`, blocking `E-06`). Nothing is certified, registered, qualified or routable (`0` `CERTIFIED`, `0` `routingEligible`).

### Verification Records — Hospitality v3 & Consumer v1 (2026-12-17, post-merge `6e3b43bd`)

Following merge of PR `#846` onto `main` at **`6e3b43bd9cf51cd9f3ca723662173fbb69e85e9d`** (`2026-12-17T05:57:19Z`; green post-merge CI runs `49987835041` [`iips-platform`, `fetch-depth: 0`] and `49987835112` [`CAP-03 Revision 7 IRR-only static checks`]), two verification records pinned to unmodified `main@6e3b43bd` (Acceptance Rev 9 / Manifest Rev 14 / Ladder Rev 9) were published:

- **Hospitality VR v3 (live):** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-17-v3.json` — canonical digest **`cc199ded464c8bbd2488e7ce929cb13261620a45ed058df96d30c6c05f266aad`** (`gateRevision: 5`). Supersedes VR v2 (`864dcd87…`) and VR v1 (`712bf9bb…`), both preserved byte-identical. Companion bundle: `handoff/hospitality-e06-2026-12-17-v3/`. Outcome: **`NOT VERIFIED`** — **`10` `SATISFIED`** (`V-01..V-07, V-11, V-12, V-13`; `+1` vs v2: `V-12` satisfied under `RD-05` with `0/66` populated cells inflated and `SM-14` fixing synthetic `HP-008` `73.05 → 73.0`), **`2` `PARTIAL / BLOCKED`** (`V-08` `RD-01`, `V-09` `RD-02` `HM-010-fee-mix`), **`1` `INSUFFICIENT_DATA`** (`V-10` `RD-04`).
- **Consumer VR v1 (live):** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-consumer-2026-12-17.json` — canonical digest **`9163f47953ac7ca1cf26689628f5171144ac2c74c8960091337ce10aa5200d83`** (`gateRevision: 5`). Cross-references PR `#843` (`af04e2c`) adjudication docs under `handoff/consumer-e06-2026-12-13/`. Companion bundle: `handoff/consumer-e06-2026-12-17/`. Outcome: **`NOT VERIFIED`** — **`8` `SATISFIED`** (`V-01..V-07, V-11`), **`4` `PARTIAL / BLOCKED`** (`V-08`, `V-09`, `V-12` conservatively held on the single `+10` HUL FY25 `peRatio` cell `30 → 40` from `PA-W11-DK-01 D-4`, `V-13` conservatively held for external-branch PDFs and partial clean candidate-era replay), **`1` `INSUFFICIENT_DATA`** (`V-10`). Carries all `11` frozen dataset qualifications/limitations.
- **Gate specification digest unchanged:** `e826bf06140e4929ae94fc93d55ec1da24da85b234a584be6afafa59f0b08b26` (only live `entryStatus[E-04].reason` refreshed to `candidate 6e3b43b recorded`). `0` certified, `0` registry-eligible, `0` routable.

---

## Revision 6 (2026-12-17 — Path 1 Bounded `RD-02` Waiver, 14-Observation `E-06` Re-Freeze & Hospitality VR v4)

- **Authority:** Principal / Program Authority (Ramki) written instruction authorising **Path 1** (`2026-12-17`).
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`168a741b38dc10068314eb4c07839889a9e4f61e215a4cb6fd7688767317808a`** (`revision: 6`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`3ff5b3f612f1b71935eacf638b72f083bd7bf74a0f8002100bdb6cb9945dff04`** (`gateRevision: 6`).
- **Superseded Revision 5 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev5-e826bf06.json` — canonical digest **`e826bf06140e4929ae94fc93d55ec1da24da85b234a584be6afafa59f0b08b26`** (raw SHA-256 `e4b3eeadd394ec2e54f99b6c66083e24b84336b1f50e3ff5427f4ee4390d131d`). Revision 4 (`cc895e26…`), Revision 3 (`5d151a22…`), Revision 1 (`1c4d3be5…` / `ee15b76e…`), and Revision-2 waiver (`f3e9c9cc…`) remain immutable and byte-identical.
- **Unchanged basis:** Acceptance Rev 9 (`737ae2a2…`), Manifest Rev 14 (`ff818db0…`, 25/25 pins), Ladder Rev 9 (`12b98fc7…`), Validation Rev 9 (`06ea4cf8…`), `iips-platform/src/` (0 bytes changed vs `6e3b43bd` / `289d7b19`), `EngineRegistry.ts` (`756fb93c…`), `entryCriteria`, `observationFloors`, `observationRules`, `residualTreatments`, `V-08` (`RD-01`), `V-10` (`RD-04`), and `V-12` (`RD-05`) are all **byte-identical to Revision 5**.

### Summary of Revision 6 change (vs Revision 5)

| ID | Item | Change |
| :-: | :--- | :--- |
| `RD-02` | `V-09` `passCondition` (sole specification diff vs Rev 5) | Authorises a bounded `RD-02` waiver for `sector.hospitality` `HM-010-fee-mix`: `HM-010` stays scored on strictly **`CONSOLIDATED`** inputs (`resolve.ts` continues to refuse `STANDALONE` parent-only ratios with `SCOPE_MISMATCH` / `FIELD_SCOPE_MISMATCH`), while the unexercised `> 15 %` consolidated fee-mix region (`15–30 / 30–50 / > 50 %`; max full-coverage composite effect `0.30 × (90 − 40) = 15.0` pts on `franchised`, `12.5` `asset-light`, `7.5` `managed`, `2.5` `owned`/`leased`, `50.0` degenerate single-pillar, `0.0` realized on the 14-record cohort) is carried forward as explicit limitation **`LIM-RD02-HM010`** yielding `VERIFIED WITH LIMITATIONS` rather than unconditional `VERIFIED` until a qualifying audited consolidated filing `> 15 %` is admitted. Also records the targeted 72-month historical-stress window (`asOf: 2026-12-17`, `windowStart: 2020-04-01`) governing `LTHL FY2020-21` strictly for `E-06` / `V-08`–`V-10` (no live valuation freshness) and the `OBSERVATION_RULES[0]` `"LEI or equivalent"` CIN/exchange binding for `Sinclairs Hotels Limited` (`CIN L55101WB1971PLC028152`, `0` GLEIF matches on `2026-12-17`). |

### `sector.hospitality` `E-06` Re-Freeze (14 Observations) & Verification Record v4

- **Frozen dataset v2 (live, 14 observations):** `docs/integration/artifacts/w11-de-2026-12-04/e06-frozen-dataset.json` — `datasetDigest` **`9f219e065e45d2ca20945e473a26c074021fca096948c6d57f2a721db47d69c8`** (superseding archived 12-observation v1 `9c8d36105ec72d8c121554b6fd9bde082a1f29e9b9a7861568ebbebfcb2679da` at `e06-frozen-dataset-v1-9c8d3610.json`). Adds `LEMON-TREE-FY2021-OBSERVATION-04` (PR `#849`, merge `d01ca54a`) and `SINCLAIRS-FY2026-OBSERVATION-01` (PR `#850`, merge `289d7b19`). Counts: `14` observations, `6` distinct issuers, `4` fiscal years (`2021, 2024, 2025, 2026`), `3` business models (`owned` 8, `managed` 4, `asset-light` 2), `7/8` band families populated (`HM-008-gop` waived), `3` genuine `NOT_APPLICABLE` (`2` Chalet + `1` Sinclairs `feeMix`), `1` structured `NIL_BY_DISCLOSURE` (Sinclairs `debtEbitda` borrowings), `0` estimated. Incremental audit: `docs/integration/W11-EV-INDEPENDENT-AUDIT-2026-12-17.md` (combined `6/14 = 42.9 %` at `100 %` agreement).
- **Hospitality VR v4 (live):** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-17-v4.json` — canonical digest **`8f98a77751aa7f9b8d0c89f77db5627bf9b4d234a3f537cc1f7c726deac55eb4`** (`gateRevision: 6`, candidate `main@289d7b19e90895a816a3ece372ae1b127efb0e47`). Supersedes VR v3 (`cc199ded…`), VR v2 (`864dcd87…`), and VR v1 (`712bf9bb…`), all preserved byte-identical. Companion bundle: `handoff/hospitality-e06-2026-12-17-v4/`. Outcome: **`VERIFIED WITH LIMITATIONS`** (`registryEligible: true` for `W-R2` consideration only, carrying `LIM-RD02-HM010` bound `15`; **not** certified, **not** registered, **not** routable). Entry `8/8` `SATISFIED`; Exit **`13/13` `SATISFIED`** (`V-08` `7/7` ratified rungs on real data; `V-09` `6/6` unwaived two-sided + Rev 2/5 `RD-03` + Rev 6 bounded `RD-02`; `V-10` real `PBT < 0` `FIELD_NEGATIVE_BASE` + real `NIL_BY_DISCLOSURE` borrowings + synthetic boundary edge checks; `V-12` `0/72` inflated).
- **Posture:** `sector.hospitality` is `ENTERED` and `VERIFIED WITH LIMITATIONS` (VR v4, `W-R2` eligible on merge + green CI; `EngineRegistry.ts` untouched at `PENDING_VERIFICATION` / `routingEligible: false` / `certified: false`); `sector.consumer` stays `ENTERED`, `NOT VERIFIED` (VR v1, Rev 5); `sector.healthcare` stays **`NOT ENTERED`** (`7/8`, blocking `E-06`). Gate artifact keeps `registryEligible: 0`, `routingEligible: 0`, `certified: 0` (`SM-11`).

---

## Revision 7 (2026-12-21 — Phase 0: Gate Generalisation to the Wave-3 Engines)

- **Authority:** user-approved Phase 0 plan (`full_phase0_industrials`, 2026-12-21): generalise the `W11-DC`/`W11-DE` gate machinery to every enrolled `v3.0.0` engine before any Wave-3 corpus work. No engine is certified, verified or promoted by this revision.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`41fad3cfaf7dda4823ff4bc57311db958727704f653e6ef8f48a9eb541c47261`** (`revision: 7`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`b55cee74f266b9d783d5a34bb0594b46a7d20426d1d955a7d0cfd97afcf85951`** (`gateRevision: 7`).
- **Superseded Revision 6 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev6-168a741b.json` — canonical digest **`168a741b38dc10068314eb4c07839889a9e4f61e215a4cb6fd7688767317808a`**. Revision 5 (`e826bf06…`), Revision 4 (`cc895e26…`), Revision 3 (`5d151a22…`), Revision 1 (`1c4d3be5…` / `ee15b76e…`), and the Revision-2 waiver (`f3e9c9cc…`, still parented to Revision 1) remain immutable and byte-identical.
- **Live acceptance evidence (Revision 10):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21/v3-acceptance-evidence-rev10.json` — digest `57b5c1aa0ea86404c2251fd75ac183c998f88e4096952767331a19115e2c359c` (`77/77 PASS` = 11 criteria × 7 engines; `46` band families; `22` NOT_APPLICABLE paths).
- **Live score ladder (Revision 10):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21/ratified-score-ladder-rev10.json` — digest `2e5125649cec4fe47d6158788fc2dfcc20dab5d7129a7d361d33389a93bbf7e5`.
- **Live validation evidence (Revision 10):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21/validation-evidence-rev10.json` — digest `71789c1dc394d6cacfea4667aa1434425c4dc0705915149b9383a8d456997491`.
- **Pin manifest unchanged:** Revision 14 (`ff818db094bc62291ac3b9f888cc3ea4a725156c3120d5aa19c98b9e155252f0`, 25 entries, `0` barrels) in the Rev5 directory — its builder and digest are untouched; the Wave-3 paths were admitted to `PIN_ROLES` there. Revision 9 artifacts (`737ae2a2…` / `12b98fc7…` / `06ea4cf8…`) and all earlier generations remain frozen.
- **State re-point:** `verification-state.json` advances `revision: 6 → 7` with the candidate freeze (`289d7b19`) and every observation/disposition block unchanged. The Wave-3 engines carry no observations and no dispositions yet.

### Summary of Revision 7 changes (vs Revision 6)

| ID | Item | Change |
| :-: | :--- | :--- |
| — | Engines admitted | The four Wave-3 (`G-3`) `v3.0.0` generations — Insurance (`IES-007`), Capital Markets (`IES-008`), Energy (`IES-011`), Utilities (`IES-012`) — join `PA-W11-VER-01` as `PENDING_VERIFICATION`. Admission is not verification: each fails `E-06` (no frozen corpus) and `E-07` (no dispositions) until its evidence exists. The stale `G-3` exclusion sentences in `OBSERVATION_RULES` and `DOWNSTREAM_RULES` are rewritten accordingly; sectors with no enrolled `v3.0.0` generation remain outside this gate. |
| `E-01` | Acceptance count | Criterion count derived from the rebuilt evidence (`pass === criteria`, `0` OPEN/FAIL) instead of a typed `33`; basis advances to Acceptance Revision 10. |
| `E-03` | Score authority | Per-engine since Revision 7: original three cite `PA-W11-SCORE-01` ratification blocks; Wave-3 cite `PA-W11-SCORE-02` (Capital Markets), `PA-W11-SCORE-04` (Utilities), `PA-W11-SCORE-05` (Energy), `PA-W11-SCORE-07` (Insurance) in `governance.authority`. Ladder equality with the emitted set unchanged. |
| — | Observation floors | Declared for the four new engines (observations / band families, `2` fiscal years each): insurance `8`/`6`, utilities `12`/`7`, capital-markets `8`/`5`, energy `12`/`9` — total `46` families. Each floor carries its sector-coverage executor (`insurance-line-coverage`, `utilities-segment-coverage`, `capital-markets-subsegment-coverage`, `energy-segment-coverage`) plus `genuine-not-applicable`. Original three floors byte-identical. |
| `IN-R1` | Insurance residual (new) | `IM-006`/`IM-008` — no governed band in any generation; unscored inputs. `bound-only`. |
| `IN-R2` | Insurance residual (new) | Profitability reads a constant ROE (`bandRoe(9)`) inherited from `v2.0.0`; `IM-008` never reaches a pillar. `KNOWN_DISTORTION`, `bound-only`. |
| `UT-R1` | Utilities residual (new) | Segment selectors unresolved (Q-GAP-3) — selector-dependent NA fails closed (`FIELD_SELECTOR_UNRESOLVED`). `bound-only`. |
| `CMK-R1` | Capital Markets residual (new) | `CM-001` NOT_APPLICABLE for non-AMC sub-segments (`PA-B4-NA-02`); franchise renormalises to the `CM-006` read alone. `bound-only`. |
| `EN-R1` | Energy residual (new) | `EM-FCF-YIELD` scores enumerated by `PA-PH-A-03 §9.1(7)` itself, not a separate score decision; authority-form residual (`AUTHORITY_FORM`). `bound-only`. |

- **Posture:** `sector.hospitality` and `sector.consumer` remain `ENTERED` (unchanged blocks); `sector.healthcare` remains **`NOT ENTERED`** (blocking `E-06` only); each Wave-3 engine is **`NOT ENTERED`**, blocked by **`E-06`, `E-07`** — evidence acquisition and nothing else. Gate outcome stays `IN PROGRESS`; `enginesEntered: 2`, `enginesVerified: 0`, `registryEligible: 0`, `routingEligible: 0`, `certified: 0`. Nothing in this revision certifies, registers, qualifies or routes any engine; `E-06` corpora for the Wave-3 engines remain to be assembled from real filings (see `iips-platform/qualification/wave3-e06-corpus-spec.json`, still `NOT_ASSEMBLED`).

## Revision 8 (2026-12-22 — Capital Markets E-06 Entry)

- **Authority:** the PA-W11-VER-01 capital-markets gate-entry sequence (tracker §16.600–§16.610): energy replay first (failed 0/9), EV-3 top-up extraction (yield 0 canonical CM-006), screened fresh captures under the PA stated-basis ruling (§16.605) and CM-002 computed-from-printed-levels extension (§16.607), custody addendum (§16.608), corpus frozen (§16.609). This revision admits the first Wave-3 engine; no engine is certified or routed by it.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`12ef09b098088c72f8e555165429dfa3ba4e84c579cf0f7a6b0578ac4b9e31b8`** (`revision: 8`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`a9e73a497b913e2f668ecb6d9b178460bb0e25178e78a1e2696bb7ac5665418c`** (`gateRevision: 8`). Filled records of earlier revisions are preserved byte-identical as history.
- **Superseded Revision 7 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev7-41fad3cf.json` — canonical digest **`41fad3cfaf7dda4823ff4bc57311db958727704f653e6ef8f48a9eb541c47261`** (`revision: 7`). Revision 6 (`168a741b…`), Revision 5 (`e826bf06…`), Revision 4 (`cc895e26…`), Revision 3 (`5d151a22…`), Revision 1 (`1c4d3be5…` / `ee15b76e…`), and the Revision-2 waiver (`f3e9c9cc…`, still parented to Revision 1) remain immutable and byte-identical.
- **Basis unchanged:** Acceptance Revision 10 (`57b5c1aa…`, 77/77), Ladder Revision 10 (`2e512564…`), Manifest Revision 14 (`ff818db0…`, 25 paths) — byte-identical to Revision 7.
- **State re-point:** `verification-state.json` advances `revision: 7 → 8`: the `sector.capital-markets` observation row (8 observations / 3 fiscal years / 5 band families, dataset `7be288aa…`, 2 sub-segments, genuine NOT_APPLICABLE on MOTILALOFS FY26), `CMK-R1` signed `BOUNDED` at `3.0`, and the `capitalMarketsE06Entry` block. Insurance, utilities and energy still carry no observations and no dispositions.

### Summary of Revision 8 changes (vs Revision 7)

| ID | Item | Change |
| :-: | :--- | :--- |
| `E-06` | `sector.capital-markets` | **Entered.** 8 sealed real-issuer observations (HDFCAMC FY25/FY26, MOTILALOFS FY26, NIPPONINDIA FY24–FY26, ABSLAMC FY25/FY26) frozen under dataset digest `7be288aa…` (FROZEN_WITH_QUALIFICATIONS); 8/8 entry criteria satisfied. |
| `CMK-R1` | Capital Markets residual | **Signed BOUNDED at 3.0.** NA path proven on the sole non-AMC record (franchise == CM-006 band); bound = \|90 − 60\|/2 × 0.20, formula == empirical rescore delta, reproduced by the corpus generator. |
| — | Specification | `GATE_REVISION 7 → 8`; supersedes chain re-pointed to the archived Revision 7 artifact (read from bytes). Floors, entry/exit criteria, residual treatments and role slots are byte-identical to Revision 7. |

- **Posture:** `sector.hospitality`, `sector.consumer` and `sector.healthcare` remain `ENTERED` (unchanged blocks); `sector.capital-markets` is **`ENTERED`** and adjudicated `VERIFIED WITH LIMITATIONS` under `verification-record-capital-markets-2026-12-22.json` (CMK-R1 bound 3.0 and LIM-V09-SINGLE-SIDED bound 1 carried; ABSLAMC FY24 rejected fail-closed and recorded). `sector.insurance`, `sector.utilities` and `sector.energy` remain **`NOT ENTERED`**, blocked by **`E-06`, `E-07`** — evidence acquisition and nothing else. Gate outcome stays `IN PROGRESS`; `enginesEntered: 4`, `enginesVerified: 0`, `registryEligible: 0`, `routingEligible: 0`, `certified: 0` at gate level (registry eligibility is the separate W-R2 event). Nothing in this revision certifies, qualifies or routes any engine.

## Revision 10 (2026-12-22 — Insurance E-06 Entry)

- **Authority:** the PA insurance NA-governance act (tracker §16.637 audit/probes → §16.638 execution): R1 life `IM-001` NOT_APPLICABLE (underwriting reads the expense band alone), R2 non-life `IM-005` NOT_APPLICABLE with paired `IM-003`/`IM-004` (persistency omitted; profitability reads `bandRoe(9)` alone; composite over 0.65), R3 IN-R1 BOUNDED 0 / IN-R2 BOUNDED 5.4, R4 FY23 comparatives admitted from the custodied FY24 books. This revision admits the third Wave-3 engine; no engine is certified or routed by it.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`4db369a956085803296108e53d998dd528e805077eba62455f82d5db5d5f0f2e`** (`revision: 10`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`6e86cc737a3ce2f54b4d7acc794505e515c075fee110889d8cc8989f019c47f2`** (`gateRevision: 10`). Filled records of earlier revisions are preserved byte-identical as history.
- **Superseded Revision 9 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev9-12ef09b0.json` — canonical digest **`12ef09b098088c72f8e555165429dfa3ba4e84c579cf0f7a6b0578ac4b9e31b8`** (`revision: 9`). Revision 8 (`915c2eee…`), Revision 7 (`41fad3cf…`), Revision 6 (`168a741b…`), Revision 5 (`e826bf06…`), Revision 4 (`cc895e26…`), Revision 3 (`5d151a22…`), Revision 1 (`1c4d3be5…` / `ee15b76e…`), and the Revision-2 waiver (`f3e9c9cc…`, still parented to Revision 1) remain immutable and byte-identical.
- **Live acceptance evidence (Revision 11):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev10-2026-12-22/v3-acceptance-evidence-rev11.json` — digest `d0b153a3e0b0818fd6fcdda38ab8bd4b3d7fc57b88ef31e113b783e2e8d10665` (`77/77 PASS` = 11 criteria × 7 engines; `46` band families; `24` NOT_APPLICABLE paths — the insurance R1/R2 governed cases added, scored content unchanged: pair-only NA composite still `75.6`).
- **Live pin manifest (Revision 15):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev10-2026-12-22/v3-a13-pin-manifest-rev15.json` — digest `38d82cfa9d468d7a18f60fbda9755b5ac6342da8b8bcd1b0719d6b8b8442b082` (`25` entries, `0` barrels; exactly **1** blob moved: `InsuranceScoreEngineV3.ts` `7bdd795b` → `019c03cd`, SHA-256 `019c03cd010a035afa2956293c2dee120718fe7bc1914a1d31ab1bbc9c5c89dd`; supersedes frozen Rev 14 `ff818db0…`).
- **Live score ladder (Revision 10):** unchanged — `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21/ratified-score-ladder-rev10.json`, digest `2e5125649cec4fe47d6158788fc2dfcc20dab5d7129a7d361d33389a93bbf7e5`. The R1/R2 guard extension touches no calibration, threshold or score value.
- **Live validation evidence (Revision 11):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev10-2026-12-22/validation-evidence-rev11.json` — digest `27b186619a96a7fd54da021cad16ab2536b381962a9aa1ed00b3f79cdc564e41`.
- **State re-point:** `verification-state.json` advances `revision: 9 → 10`: the `sector.insurance` observation row (8 observations / 4 fiscal years / 6 band families, dataset `aa3cedcd91d16327d43cb2f41489ab4f68e943797620e9f77efd3b5e6e600198`, life + general line coverage, genuine NOT_APPLICABLE on all 8 records / 16 field instances), `IN-R1`/`IN-R2` signed `BOUNDED` at `0`/`5.4`, new `IN-R3`/`IN-R4` signed `BOUNDED` at `13.5`/`7.6`, and the `insuranceE06Entry` block. Utilities still carries no observations and no dispositions.

### Summary of Revision 10 changes (vs Revision 9)

| ID | Item | Change |
| :-: | :--- | :--- |
| `E-06` | `sector.insurance` | **Entered.** 8 sealed real-issuer observations (LICI FY23–FY26 life; ICICIGI FY23–FY26 general) frozen under dataset digest `aa3cedcd…`; FY23 records read from the comparative columns of the custodied FY24 books (R4 — no new custody, no operator push); 8/8 entry criteria satisfied. |
| `IN-R1` | Insurance residual | **Signed BOUNDED at 0.** Structural zero recomputed over the frozen set (72 scorings varying `IM-006`/`IM-008`; SS16.637 probes 18 combos, max delta 0). |
| `IN-R2` | Insurance residual | **Signed BOUNDED at 5.4.** Treatment formula `0.6 × 60 × 0.15` (empirical-vs-constant maximum 2.7); every profitability read is partly the constant `bandRoe(9)`. |
| `IN-R3` | Insurance residual (new) | **Signed BOUNDED at 13.5.** R1 life `IM-001` renormalisation (underwriting = expense band alone); empirical max == structural max over the LIC expense prints (rungs 75/75/90/90). `bound-only`. |
| `IN-R4` | Insurance residual (new) | **Signed BOUNDED at 7.6.** R2 non-life `IM-005` renormalisation (persistency omitted; profitability = `bandRoe(9)`; composite over 0.65) over 16 record × persistency-rung cells. `bound-only`. |
| — | Engine guard | `InsuranceScoreEngineV3.ts` admits exactly `[]`, `[IM-001]`, `[IM-003, IM-004]`, `[IM-003, IM-004, IM-005]`; every other combination fails closed (`ungoverned-na-shape`, half-pair, NA-with-value). Scored paths are value-identical to Manifest Rev 14 content. |
| — | Specification | `GATE_REVISION 9 → 10`; supersedes chain re-pointed to the archived Revision 9 artifact (read from bytes); basis advances to Acceptance Revision 11 / Manifest Revision 15 / Validation Revision 11; ladder unchanged. Entry/exit criteria, floors and role slots are byte-identical to Revision 9. |

- **Posture:** `sector.hospitality`, `sector.consumer`, `sector.healthcare`, `sector.capital-markets` and `sector.energy` remain `ENTERED` (unchanged blocks); `sector.insurance` is **`ENTERED`** and adjudicated `VERIFIED WITH LIMITATIONS` under `verification-record-insurance-2026-12-22.json` (IN-R1 bound 0, IN-R2 bound 5.4, IN-R3 bound 13.5, IN-R4 bound 7.6 and the LIM-V09 single-rung families carried; NIACL/Star/GIC quarantined zero slots excluded; NL-30 form absence carried fail-closed). `sector.utilities` remains **`NOT ENTERED`**, blocked by **`E-06`, `E-07`** — evidence acquisition and nothing else. Gate outcome stays `IN PROGRESS`; `enginesEntered: 6`, `enginesVerified: 0`, `registryEligible: 0`, `routingEligible: 0`, `certified: 0` at gate level (registry eligibility is the separate W-R2 event). Nothing in this revision certifies, qualifies or routes any engine.

## Revision 11 (2026-12-22 — Utilities E-06 Entry)

- **Authority:** the PA utilities NA-governance act (tracker §16.639 audit/probes → ratified R1–R6 → §16.640 execution): R1 `omEfficiency` NOT_APPLICABLE all segments (quality renormalises over the surviving reads), R2 `saidi` NOT_APPLICABLE regulated-electric (NOT_DISCLOSED lock; existing NA quality formula admitted by guard), R3 `rateBaseGrowth` NOT_APPLICABLE regulated-electric (growth pillar omitted, Candidate 24-B pattern), R4 `peRatio` NOT_APPLICABLE all segments (valuation pillar omitted; no Ind AS filing prints a P/E), R5 FY23 comparatives admitted from the custodied FY24 books (12 records), R6 UT-R1 BOUNDED by enumeration. This revision admits the fourth Wave-3 engine — and the last unentered one; no engine is certified or routed by it.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`848b416c39a5def68ff334b3e5a48b7108a47dcc62a9424a30dcdd48ec7a44b3`** (`revision: 11`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`8db3e98447867664c210c9d45db934abdf9ca8bbcb4ace46835a43cd65eb9bc3`** (`gateRevision: 11`). Filled records of earlier revisions are preserved byte-identical as history.
- **Superseded Revision 10 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev10-4db369a9.json` — canonical digest **`4db369a956085803296108e53d998dd528e805077eba62455f82d5db5d5f0f2e`** (`revision: 10`). Revision 9 (`12ef09b0…`), Revision 8 (`915c2eee…`), Revision 7 (`41fad3cf…`), Revision 6 (`168a741b…`), Revision 5 (`e826bf06…`), Revision 4 (`cc895e26…`), Revision 3 (`5d151a22…`), Revision 1 (`1c4d3be5…` / `ee15b76e…`), and the Revision-2 waiver (`f3e9c9cc…`, still parented to Revision 1) remain immutable and byte-identical.
- **Live acceptance evidence (Revision 12):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22/v3-acceptance-evidence-rev12.json` — digest `b60d599acf4052718736168ff183feb3623ed8cc1fbf39ca9116d402fa6d31b6` (`77/77 PASS` = 11 criteria × 7 engines; `46` band families; `27` NOT_APPLICABLE paths — the utilities R1–R4 governed cases added, scored content unchanged: the legacy ipp-merchant full-read composite is identical).
- **Live pin manifest (Revision 16):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22/v3-a13-pin-manifest-rev16.json` — digest `a7eb347bb71d7b3c847b5a00d5845e5669dc512c6ae4c633a2a08272a73e98b1` (`25` entries, `0` barrels; exactly **1** blob moved: `UtilitiesScoreEngineV3.ts` `88289904` → `ffd33a4c`, SHA-256 `90ba4faa2749cb7c00fc7b5f8eaa58326a4d3a640e85c3d6484fff89cc02708a`; supersedes frozen Rev 15 `38d82cfa…`).
- **Live score ladder (Revision 10):** unchanged — `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21/ratified-score-ladder-rev10.json`, digest `2e5125649cec4fe47d6158788fc2dfcc20dab5d7129a7d361d33389a93bbf7e5`. The R1–R4 guard extension touches no calibration, threshold or score value.
- **Live validation evidence (Revision 12):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22/validation-evidence-rev12.json` — digest `bd2d2df54f8db1dbe62970ce0a38a847a1106922adec6403fa61a1a957655efc`.
- **State re-point:** `verification-state.json` advances `revision: 10 → 11`: the `sector.utilities` observation row (12 observations / 4 fiscal years / 7 band families, dataset `ecb66d06ec83a3538705ed302cf92950f06c6d80a1732cce8aeccbb5d55524ce`, regulated-electric + ipp-merchant segments, genuine NOT_APPLICABLE on all 12 records / 48 field instances), `UT-R1` signed `BOUNDED` at `4.6`, new `UT-R2`/`UT-R3`/`UT-R4`/`UT-R5` signed `BOUNDED` at `7.7`/`4.5`/`8.3`/`3.3`, and the `utilitiesE06Entry` block. All seven engines are now entered.

### Summary of Revision 11 changes (vs Revision 10)

| ID | Item | Change |
| :-: | :--- | :--- |
| `E-06` | `sector.utilities` | **Entered.** 12 sealed real-issuer observations (TOR regulated-electric ×4 FY23–FY26; CES regulated-electric ×4 FY23–FY26; JSW ipp-merchant ×4 FY23–FY26) frozen under dataset digest `ecb66d06…`; FY23 records read from the comparative columns of the custodied FY24 books (R5); JSW-FY23 finance-costs-paid and gross-debt components supplied by the operator comparative append (`utl-jsw-fy23-append.json`, source book hash matched to custody). 8/8 entry criteria satisfied. Composites: TOR 85.2 ×4, CES 63 ×4, JSW 40.9 / 51.8 / 42.9 / 42.9. |
| `UT-R1` | Utilities residual | **Signed BOUNDED at 4.6 by enumeration.** Every segment × NA-field combination the frozen set cannot lawfully declare is enumerated: multi-utility `saidi` NOT_APPLICABLE refuses `FIELD_SELECTOR_UNRESOLVED` (V6 `hasElectricDistribution` attribute not implemented) — fail-closed, never defaulted; gas/water/ipp `saidi` NA lawful; regulated-electric NA claims admitted only under R2/R3. Bound is the corpus-grid maximum over the 12 frozen shapes × UM-011 representatives (9-shape probe-grid maximum 3.7 recorded in the dataset; signed = max(probe, corpus)). The corpus declares no multi-utility records. |
| `UT-R2` | Utilities residual (new) | **Signed BOUNDED at 7.7.** R1 `omEfficiency` NOT_APPLICABLE renormalisation (all segments; quality over surviving reads, `sFfo` alone when saidi also omitted) over the 12 frozen observations × UM-009 representatives {40,60,75,90}; probe-grid and corpus-grid maxima coincide. No O&M-efficiency percentage is manufactured from filings. `bound-only`. |
| `UT-R3` | Utilities residual (new) | **Signed BOUNDED at 4.5.** R2 regulated-electric `saidi` NOT_APPLICABLE renormalisation (`(0.40·sOm + 0.30·sFfo)/0.70`) over the 8 regulated-electric observations × UM-011 representatives {40,60,75,90}; maxima coincide. SAIDI is qualitative-only in every attached discom vintage (UT-001 lock); tariff-order actuals unfetched (404 slots). `bound-only`. |
| `UT-R4` | Utilities residual (new) | **Signed BOUNDED at 8.3.** R3 regulated-electric `rateBaseGrowth` NOT_APPLICABLE renormalisation (growth pillar omitted, Candidate 24-B pattern) over the 8 regulated-electric observations × UM-006 representatives {40,60,75,90}; maxima coincide. No RAB levels are printed in any attached vintage (UT-003 lock); capital-employed proxies forbidden. `bound-only`. |
| `UT-R5` | Utilities residual (new) | **Signed BOUNDED at 3.3.** R4 `peRatio` NOT_APPLICABLE renormalisation (all segments; valuation pillar omitted, composite ÷ `(1 − w.valuation)`) over the 12 frozen observations × UM-PE-RATIO representatives {30,55,75,90}; corpus-grid maximum (9-shape probe-grid 3.1 recorded). Combined all-NA worst case 21.5 carried in the dataset residuals. `bound-only`. |
| — | Engine guard | `UtilitiesScoreEngineV3.ts` admits the governed NA shapes R1–R4 on top of the merchant-IPP shapes (omEfficiency/peRatio NA all segments; saidi/rateBaseGrowth NA regulated-electric + merchant designs); every ungoverned combination fails closed, and NA-with-value is refused. Scored paths are value-identical to Manifest Rev 15 content (legacy full-read composite unchanged). |
| — | Specification | `GATE_REVISION 10 → 11`; supersedes chain re-pointed to the archived Revision 10 artifact (read from bytes); basis advances to Acceptance Revision 12 / Manifest Revision 16 / Validation Revision 12; ladder unchanged (not re-emitted). Entry/exit criteria, floors and role slots are byte-identical to Revision 10. |

- **Posture:** `sector.hospitality`, `sector.consumer`, `sector.healthcare`, `sector.capital-markets`, `sector.energy` and `sector.insurance` remain `ENTERED` (unchanged blocks); `sector.utilities` is **`ENTERED`** and adjudicated `VERIFIED WITH LIMITATIONS` under `verification-record-utilities-2026-12-22.json` (UT-R1 bound 4.6, UT-R2 bound 7.7, UT-R3 bound 4.5, UT-R4 bound 8.3, UT-R5 bound 3.3 and the combined all-NA 21.5 carried; the verifier states plainly that no utilities quality read on this set carries an O&M-efficiency or SAIDI leg, no regulated-electric composite carries a rate-base growth leg, and no composite carries a market-valuation leg). **All seven engines are entered.** Gate outcome stays `IN PROGRESS`; `enginesEntered: 7`, `enginesVerified: 0`, `registryEligible: 0`, `routingEligible: 0`, `certified: 0` at gate level (registry eligibility is the separate W-R2 event, already effected per-engine by VR). Nothing in this revision certifies, qualifies or routes any engine.

## Revision 12 (2026-12-22 — Materials Enrolment)

- **Authority:** `PA-W11-SCORE-08` (`W11-EW`), applying `PA-PH-A-19`, with the Materials v3 plan decisions D3, D5, D6 and D7 (tracker §16.641). This revision enrols the eighth engine. It enters, certifies and routes nothing.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`257e8a11eb2fe10b203f4e71407959745bb94054e1dce718a1382044a4967acd`** (`revision: 12`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`0cd4aa97f77ca0d7b068c68da60e388e22d16f3086f13f10e578168a35b474be`** (`gateRevision: 12`). Filled records of earlier revisions are preserved byte-identical as history.
- **Superseded Revision 11 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev11-848b416c.json` — canonical digest **`848b416c39a5def68ff334b3e5a48b7108a47dcc62a9424a30dcdd48ec7a44b3`** (`revision: 11`). Earlier revisions and the Revision-2 waiver remain immutable.
- **Live acceptance evidence (Revision 13):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/v3-acceptance-evidence-rev13.json` — digest `b1e49550c4da85a286acf0b918879eb6b33b87917c9f9c9192cc664bec0c1d8d` (`88/88 PASS` = 11 criteria × 8 engines; `53` band families; `28` NOT_APPLICABLE paths). The seven earlier engine blocks are identical to Revision 12.
- **Live pin manifest (Revision 17):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/v3-a13-pin-manifest-rev17.json` — digest `5537d5ee0ee28d4fe7df05403a43ddbfedef126929459c40589607778bcd7fbf` (`25` entries, `0` barrels; exactly **3** blobs moved: `MaterialsScoreEngineV3.ts` `bd4e1a78` → `7d976732`, `MaterialsCalibrationV3.ts` `d6be625d` → `ffe69e11`, `materials-metals-calibration-3.0.0.json` `b5d0b779` → `cfd8aefc`; supersedes frozen Revision 16 `a7eb347b…`).
- **Live score ladder (Revision 11):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/ratified-score-ladder-rev11.json` — digest `0695bc591d7e09ed88ca819d95866374ca58ef1ddfc491bd509e1ef23cf40772`. Adds `sector.materials`; the seven earlier engine ladders are identical to Revision 10.
- **Live validation evidence (Revision 13):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/validation-evidence-rev13.json` — digest `736c8bf6f06fdfaaf0783a86ec53cb755e1ea5c254f645fc9347294dd45861aa`.
- **State re-point:** `verification-state.json` advances `revision: 11 → 12` with one note sentence. No observation, disposition, role or entry block changed.

### Summary of Revision 12 changes (vs Revision 11)

| ID | Item | Change |
| :-: | :--- | :--- |
| — | `sector.materials` | **Enrolled, NOT ENTERED.** Blocked by `E-06` alone. Registry entry `PENDING_VERIFICATION`; dispatched only on `apiVersion '3.0'`. |
| `E-01`–`E-03` | Entry criteria | Re-pointed to Acceptance Revision 13, Manifest Revision 17 and Ladder Revision 11. `E-03` reads `PA-W11-SCORE-08` for materials. |
| — | Observation floor | `sector.materials`: 12 observations, 2 fiscal years, 7 band families; at least three subsegments including `diversified` (new rule `materials-subsegment-coverage`); one genuine NOT_APPLICABLE. The seven earlier floors are unchanged. |
| — | Observation and downstream rules | The band-family rule (total `46 → 53`) and the admission rule name materials; one downstream sentence does the same. |
| — | Residuals | None declared for materials. The table of 17 is unchanged. |
| — | Specification | `GATE_REVISION 11 → 12`; supersedes chain re-pointed to the archived Revision 11 artifact (read from bytes). Exit criteria and role slots are unchanged. |

`D4` (how `V-12` applies to Materials) is **not** part of this revision. It must be applied before the Materials `E-06` corpus is assembled.

- **Posture:** the seven entered engines are unchanged. `sector.materials` (`E-06`) is **`NOT ENTERED`**. Gate outcome stays `IN PROGRESS`; `enginesEntered: 7`, `enginesVerified: 0`, `registryEligible: 0`, `routingEligible: 0`, `certified: 0`. Enrolment is not verification and not a certification; registry eligibility (`W-R2`) and routing (`W-R5`) are unaffected.

## Revision 13 (2026-12-23 — Materials `V-12`, plan decision D4)

- **Authority:** plan decision D4, approved with D1–D7 on 2026-12-22 (`PA-W11-SCORE-08` §5) and applied on the PA's Phase 3 instruction (tracker §16.642). It changes how `V-12` is judged for `sector.materials`. It enters, verifies, certifies and routes nothing.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`2d6134837e61777da17358261c4feda05b69aa56a976b082736b70af3c1599ef`** (`revision: 13`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`3d8291bb5d9fe9e870a15a2db701a135695b9b9f1dbb93a9328ec73245a545cc`** (`gateRevision: 13`). Filled records of earlier revisions are preserved byte-identical as history.
- **Superseded Revision 12 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev12-257e8a11.json` — canonical digest **`257e8a11eb2fe10b203f4e71407959745bb94054e1dce718a1382044a4967acd`** (`revision: 12`). Earlier revisions and the Revision-2 waiver remain immutable.
- **Basis:** unchanged from Revision 12. No acceptance, validation, ladder or manifest artifact is re-emitted and no file under `iips-platform/src/` changes.
- **State re-point:** `verification-state.json` advances `revision: 12 → 13` with one note sentence. No observation, disposition, role or entry block changed.

### `V-12` for `sector.materials`

The common rule is unchanged for the seven other engines. For materials, "no observation scores higher" is replaced by the following, run by `iips-platform/scripts/lib/w11deMaterialsV12.ts`:

1. No `v3.0.0` cell is higher than its `v1.0.0` cell on `MM-001`, `MM-003`, `MM-005` or `MM-006`. Each of these ladders is probed at every boundary, not only at the observed values.
2. Each observation's composite difference is attributed to the changes below, applied cumulatively in this order. The `v1.0.0` engine must equal the starting point, and the `v3.0.0` engine must equal the end point cell by cell, pillar by pillar and at the composite.

| Step | Change | Instrument | May raise |
| :-: | :--- | :--- | :-: |
| 1 | `MM-007` removed | `PA-PH-A-19`, `PA-W11-SCORE-08` §2 | yes |
| 2 | `MM-002` subsegment volume ladders | `PA-B4-CAL-059`, `PA-W11-SCORE-08` §4 | yes |
| 3 | `MM-004` ROCE ladder | `PA-PH-A-06` §12.1(2) boundaries, `PA-W11-SCORE-01` scores | yes |
| 4 | `MM-005` ladder `3/8/9` → `3/5/9` | `PA-W11-SCORE-08` §4 | no |
| 5 | `MM-008` subsegment EV/EBITDA ladders | `PA-PH-A-06` §12.1(1) binding, `PA-W11-SCORE-06` values | yes |
| 6 | Valuation = 100% `MM-008` | `PA-B4-CAL-059` (`59-Pillar-1`) | yes |
| 7 | Pillar renormalisation | plan decision D4 | yes |

3. If an observation's composite rose, these steps must account for the whole rise. A `v3.0.0` refusal is listed with its error and has no score to compare; `V-12` also needs at least one scored observation.

Two differences are **not** on D4's list:

- **`MM-005`.** `v1.0.0` breaks at 3, 8 and 9, `v3.0.0` at 3, 5 and 9. The change only lowers scores. It is attributed as its own step, so its reduction cannot absorb an unexplained rise. `PA-W11-SCORE-08` §4 ratifies the `v3.0.0` ladder that contains it and records it as carried from `v2.0.0`; no earlier instrument approving the change was located.
- **Per-pillar rounding.** `v3.0.0` rounds each pillar before the composite; `v1.0.0` rounds only the composite. This moves a composite by at most 0.1. It is reported separately and is not a ratified change, so a rise that depends on it fails. On one set of hypothetical steel inputs the composite goes 64.9 → 65.8, and 0.1 of that is rounding.

**What this rule does not bound.** Renormalisation is on the list, so an observation with missing inputs can rise a long way and still pass: with only `MM-001` = 80, a cement producer scores 22.5 under `v1.0.0` and 90 under `v3.0.0`. No minimum coverage is set (`PA-W11-SCORE-08` §6).

## Revision 14 (2026-12-23 — Auto Enrolment)

- **Authority:** `PA-W11-SCORE-09` (`W11-EY`), rulings D1–D12, applying `PA-PH-A-18` and `PA-B4-CAL-055` (tracker §16.643). This revision enrols the ninth engine. It enters, certifies and routes nothing.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`71e8b9aa866952794c52c73b85feb04d4baf002e6e2314e8347a3c8b472f29a6`** (`revision: 14`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`bb4eeb19ef54e933744cd1f28cfe309e39bc71829d7d1bebb89261d16c6349ad`** (`gateRevision: 14`).
- **Superseded Revision 13 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev13-2d613483.json` — canonical digest **`2d6134837e61777da17358261c4feda05b69aa56a976b082736b70af3c1599ef`**. Earlier revisions and the Revision-2 waiver remain immutable.
- **Live acceptance evidence (Revision 14):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/v3-acceptance-evidence-rev14.json` — digest `6c921aeb55ecbd250a112779ab1efba357dcf593aab4d7deaa87ef274c3cd79d` (`99/99 PASS` = 11 criteria × 9 engines; `60` band families; `29` NOT_APPLICABLE paths).
- **Live pin manifest (Revision 18):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/v3-a13-pin-manifest-rev18.json` — digest `27410f403a42aafef46f399ca93d568466e3715be62097144c825a0251dd4885` (`28` entries, `0` barrels). Adds `AutoScoreEngineV3.ts`, `AutoCalibrationV3.ts` and `automobile-calibration-3.0.0.json`; no existing pin moved. Supersedes frozen Revision 17 `5537d5ee…`.
- **Live score ladder (Revision 12):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/ratified-score-ladder-rev12.json` — digest `1d750af61cd37e4e7fd08b29581a1e6c9e7d905c43bf624a3d82b70d35dceafd`. Adds `sector.auto`.
- **Live validation evidence (Revision 14):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/validation-evidence-rev14.json` — digest `ea91169d2361797de637d8e76f1e065ed5ad109ed15855fc0606e97315dc8e97`.
- **State re-point:** `verification-state.json` advances `revision: 13 → 14` with one note sentence. No observation, disposition, role or entry block changed.
- **Numbering:** this enrolment was first built as Revision 13 on `bdecf7a`. PR #891 (Materials `V-12`) merged first and took that number, so this was renumbered and every artifact regenerated on the merged source.

### Summary of Revision 14 changes (vs Revision 13)

| ID | Item | Change |
| :-: | :--- | :--- |
| — | `sector.auto` | **Enrolled, NOT ENTERED.** Blocked by `E-06` alone. Registry entry `PENDING_VERIFICATION`; dispatched only on `apiVersion '3.0'`. |
| `E-01`–`E-03` | Entry criteria | Re-pointed to Acceptance Revision 14, Manifest Revision 18 and Ladder Revision 12. `E-03` reads `PA-W11-SCORE-09` for auto. |
| `V-12` | Exit criterion | One clause appended for `sector.auto` (D5): the test is applied per field, and composite changes are reported with their cause. The ratified text and the Revision 13 `sector.materials` clause are carried verbatim; the auto clause applies to auto only. |
| — | Observation floor | `sector.auto`: 12 observations, 2 fiscal years, 7 band families; **carmakers only** (new rule `auto-oem-only-first-freeze`: every observation is `oem`, a `supplier` is refused). No genuine NOT_APPLICABLE is required, because an `oem` cannot have one. Basis: `W11-EY` §6.3. The eight earlier floors are unchanged. |
| — | Observation and downstream rules | The band-family rule (total `53 → 60`) and the admission rules name auto. |
| `V-04` | Exit criterion | One clause appended for `sector.auto` (PA ruling, 2026-12-23; `W11-EY` §6.4): for the carmakers-only first freeze it is judged on `oem` observations alone, with no real NOT_APPLICABLE. The record must state that supplier scoring is **unverified**. Every other engine, and any auto set containing a supplier, stays under the common rule. |
| — | Residuals | None declared for auto. The table of 17 is unchanged. |

Open before the Auto `E-06` corpus is frozen (`W11-EY` §7): 12 carmaker company-years over 2 fiscal years; a Tata Motors year, or an `AU-006` waiver under `V-09`.

- **Posture:** the seven entered engines are unchanged. `sector.materials` and `sector.auto` are **`NOT ENTERED`** (`E-06`). Gate outcome stays `IN PROGRESS`; `enginesEntered: 7`, `enginesVerified: 0`, `registryEligible: 0`, `routingEligible: 0`, `certified: 0`. Enrolment is not verification and not a certification.

## Revision 15 (2026-12-23 — Telecom Enrolment)

- **Authority:** user decision — defaults approved 2026-12-23 (Telecom `v3.0.0` local build; tracker §16.645). This revision enrols the tenth engine. It enters, certifies and routes nothing.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`a395d72cd4befb32d2a9b428a11523945504e61dae62c0d2a7b830c35d1cc96e`** (`revision: 15`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`28f2b6f4ca34e96cee201628c21d459496d75299831f1c53279bdf8b14836810`** (`gateRevision: 15`).
- **Superseded Revision 14 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev14-71e8b9aa.json` — canonical digest **`71e8b9aa866952794c52c73b85feb04d4baf002e6e2314e8347a3c8b472f29a6`**. Earlier revisions and the Revision-2 waiver remain immutable.
- **Live acceptance evidence (Revision 15):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23/v3-acceptance-evidence-rev15.json` — digest `194fc37fdf3544a5a94c163882c8daab53a3b5ed3f93ca3f8a1224abd4d1b394` (`110/110 PASS` = 11 criteria × 10 engines; `67` band families; `29` NOT_APPLICABLE paths).
- **Live pin manifest (Revision 19):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23/v3-a13-pin-manifest-rev19.json` — digest `93808781011bc0578039d20e9bea3d9661bdefa61d6892baa3b7dfbf4a9dd54e` (`31` entries, `0` barrels). Adds `TelecomScoreEngineV3.ts`, `TelecomCalibrationV3.ts` and `telecommunications-calibration-3.0.0.json`; no existing pin moved. Supersedes frozen Revision 18 `27410f40…`.
- **Live score ladder (Revision 13):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23/ratified-score-ladder-rev13.json` — digest `84918c81b2a52571a8a42b817468ec2635efc8c5da12138635967e46da3c64da`. Adds `sector.telecom`.
- **Live validation evidence (Revision 15):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23/validation-evidence-rev15.json` — digest `06f3598d6dc6d7b3153cc3d2f4652fdf8d26946827bcb86e9ae93a8ad89165b0`.
- **State re-point:** `verification-state.json` advances `revision: 14 → 15` with one note sentence. No observation, disposition, role or entry block changed.

### Summary of Revision 15 changes (vs Revision 14)

| ID | Item | Change |
| :-: | :--- | :--- |
| — | `sector.telecom` | **Enrolled, NOT ENTERED.** Blocked by `E-06` alone. Registry entry `PENDING_VERIFICATION`; dispatched only on `apiVersion '3.0'`. |
| `E-01`–`E-03` | Entry criteria | Re-pointed to Acceptance Revision 15, Manifest Revision 19 and Ladder Revision 13. `E-03` reads the `governance.authority` user-decision citation for telecom; the zero-`NOT_APPLICABLE` rules are probed as a refusal under `AC-06`. |
| — | Observation floor | `sector.telecom`: 12 observations, 2 fiscal years, 7 band families. No genuine `NOT_APPLICABLE` is required, because the engine's zero-NA guard refuses every declaration. The nine earlier floors are unchanged. |
| — | Downstream rules | The band-family rule (total `60 → 67`) and the admission rules name telecom. |
| — | Residuals | None declared for telecom. The table of 17 is unchanged. |

- **Posture:** the seven entered engines are unchanged. `sector.materials`, `sector.auto` and `sector.telecom` are **`NOT ENTERED`** (`E-06`). Gate outcome stays `IN PROGRESS`; `enginesEntered: 7`, `enginesVerified: 0`, `registryEligible: 0`, `routingEligible: 0`, `certified: 0`. Enrolment is not verification and not a certification.

## Revision 16 (2026-12-23 — Telecom E-06 Entry)

- **Authority:** user decision — defaults approved 2026-12-23 (Telecom `v3.0.0` local build; tracker §16.645/§16.646). This revision enters `sector.telecom` E-06. It certifies and routes nothing.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`4dd07b300b2a779f2f7892415d68e646789ec3f4c3072ba02e8137de73368702`** (`revision: 16`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`1ccf2bd223c51dd8e27fa6f3cb0df80cc71fec1fb5bfaca5cd976683e60d3228`** (`gateRevision: 16`).
- **Superseded Revision 15 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev15-a395d72c.json` — canonical digest **`a395d72cd4befb32d2a9b428a11523945504e61dae62c0d2a7b830c35d1cc96e`**. Earlier revisions and the Revision-2 waiver remain immutable.
- **Basis (unchanged):** Acceptance Revision 15 `194fc37fdf3544a5a94c163882c8daab53a3b5ed3f93ca3f8a1224abd4d1b394` (110/110), re-emitted under `w11-de-pa-w11-ver-01-rev16-2026-12-23/`; score ladder Revision 13 `84918c81b2a52571a8a42b817468ec2635efc8c5da12138635967e46da3c64da`; validation Revision 15 `06f3598d6dc6d7b3153cc3d2f4652fdf8d26946827bcb86e9ae93a8ad89165b0`. Pin manifest reissued as Revision 20 `a62eaa4143a44cd316f0f9007037f5152f5edd368a5e67936aa1e08ebea44f03` (31 entries, 0 barrels, no blob moved) only so the live generation resolves unambiguously.
- **Frozen dataset:** `docs/integration/artifacts/w11-de-2026-12-04/telecom-e06-staged-dataset.json` — digest `96493662d639926d509b80e668f47b1016c8237b53f2a45cb002df0deffb2dfe` (13 observations: BHARTIARTL FY22–FY26, IDEA FY23–FY26, TATACOMM FY23–FY26; 6 scored, 7 refused fail-closed on MISSING inputs; zero `NOT_APPLICABLE`; TL-005 spans both sides of 5.5×; audit 100/100).
- **State re-point:** `verification-state.json` advances `revision: 15 → 16` and carries the `sector.telecom` observation block and `telecomE06Entry`.

### Summary of Revision 16 changes (vs Revision 15)

| ID | Item | Change |
| :-: | :--- | :--- |
| — | `sector.telecom` | **ENTERED.** 13 frozen observations under dataset `96493662…`. No residual is declared (E-07 discharges vacuously). |
| `V-04` | Exit criterion | One clause appended for `sector.telecom`: judged on the zero-NA guard — a scored observation with all seven inputs, refusal on any removal or `NOT_APPLICABLE` declaration, weights summing to 1, composite equal to the hand computation. The record must state that the seven refused observations are unscored. |
| `V-12` | Exit criterion | One clause appended for `sector.telecom`: no v1 pair is claimed for TL-002 (the v1.0.0 scale was never declared); TL-001/TL-003/TL-004/TL-008 ladders are byte-identical; TL-005 deltas come from the v2.0.0 51-A ladder carried verbatim, TL-006 deltas from the v3.0.0 ladder, and every composite delta from those plus the pillar redefinitions. |
| — | Posture | Eight engines entered. `sector.materials` and `sector.auto` remain **`NOT ENTERED`** (`E-06`). Gate outcome stays `IN PROGRESS`; `enginesEntered: 8`, `enginesVerified: 0`, `registryEligible: 0`, `routingEligible: 0`, `certified: 0`. Entry is not verification and not a certification. |

### State update under Revision 15 (2026-12-23 — Auto entry and verification)

The specification is unchanged, so this is not a new revision. `sector.auto` is **`ENTERED`** with 12 carmaker observations (dataset `886f50b00cf2cae7cb9b5e00ebf553ca9aa6ff78b4da0cfd64578c08a874fa84`) and is **`VERIFIED WITH LIMITATIONS`** under `verification-record-auto-2026-12-23.json`. Supplier scoring is unverified. `enginesEntered: 8` at that state; `sector.materials` and `sector.telecom` remained **`NOT ENTERED`** (`E-06`). Nothing is certified, live or routable (tracker §16.649).

## Revision 17 (2026-12-23 — Telecom and Auto E-06 entries admitted)

- **Authority:** user decision — defaults approved 2026-12-23 (Telecom `v3.0.0` local build; tracker §16.650/§16.651). This revision admits both outstanding E-06 entries on the merged tree: `sector.telecom` (dataset `96493662…`, entered under Revision 16 on this branch) and `sector.auto` (dataset `886f50b0…`, entered on `main` under Revision 15, SS16.649). It certifies and routes nothing.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`1a2a8dd8c8468a7609f7ac8324a326980b955629654a239d97b370148bad86e9`** (`revision: 17`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`3e7d837ac17e1e7a4b3930f3e18a40998e917d8bce34692f4d2d2b87222987a3`** (`gateRevision: 17`).
- **Superseded Revision 16 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev16-4dd07b30.json` — canonical digest **`4dd07b300b2a779f2f7892415d68e646789ec3f4c3072ba02e8137de73368702`**. Earlier revisions and the Revision-2 waiver remain immutable.
- **Basis (unchanged):** Acceptance Revision 15 `194fc37fdf3544a5a94c163882c8daab53a3b5ed3f93ca3f8a1224abd4d1b394` (110/110), re-emitted under `w11-de-pa-w11-ver-01-rev17-2026-12-23/`; score ladder Revision 13 `84918c81b2a52571a8a42b817468ec2635efc8c5da12138635967e46da3c64da`; validation Revision 15 `06f3598d6dc6d7b3153cc3d2f4652fdf8d26946827bcb86e9ae93a8ad89165b0`. Pin manifest reissued as Revision 21 `07a633214c6a1411f228b78193d027046d6720b96d1ce7ecd56f219c01b27bf2` (31 entries, 0 barrels, no blob moved) only so the live generation resolves unambiguously.
- **State re-point:** `verification-state.json` advances `revision: 16 → 17` and carries both the `sector.telecom` observation block / `telecomE06Entry` and the `sector.auto` observation block / `autoE06Entry`.

### Summary of Revision 17 changes (vs Revision 16)

| ID | Item | Change |
| :-: | :--- | :--- |
| — | `sector.telecom` | **ENTERED** (carried from Revision 16). |
| — | `sector.auto` | **ENTERED** (carried from the Revision 15 state update, SS16.649). |
| — | Posture | Nine engines entered. `sector.materials` remains **`NOT ENTERED`** (`E-06`). Gate outcome stays `IN PROGRESS`; `enginesEntered: 9`, `enginesVerified: 0`, `registryEligible: 0`, `routingEligible: 0`, `certified: 0`. Entry is not verification and not a certification. |

## Revision 18 (2026-12-23 — Materials `v3.0.0` requires every input but reserve life)

- **Authority:** PA session replies, 2026-12-23 (`PA-W11-SCORE-08` §7; tracker §16.661). This revision records one engine change to `sector.materials`. It certifies and routes nothing.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`07046043e4e9e8988d0562f72090ed7c5eea1f15c8f5ee276de173a0b20f7e35`** (`revision: 18`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`8cfd27367510a3c815c8a27835279a207dc1f26aae83fe13eb6733a3cdae0e58`** (`gateRevision: 18`).
- **Superseded Revision 17 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev17-1a2a8dd8.json` — canonical digest **`1a2a8dd8c8468a7609f7ac8324a326980b955629654a239d97b370148bad86e9`**. Earlier revisions and the Revision-2 waiver remain immutable.
- **Basis:** Acceptance Revision 15 `194fc37fdf3544a5a94c163882c8daab53a3b5ed3f93ca3f8a1224abd4d1b394` (110/110), score ladder Revision 13 `84918c81b2a52571a8a42b817468ec2635efc8c5da12138635967e46da3c64da` and validation Revision 15 `06f3598d6dc6d7b3153cc3d2f4652fdf8d26946827bcb86e9ae93a8ad89165b0`, all rebuilt unchanged under `w11-de-pa-w11-ver-01-rev18-2026-12-23/`. Pin manifest Revision 22 `d8c7f803b2df437ebb6196f33cb60ba534770b9f40549226085718d0811d20f3` (31 entries, 0 barrels) moves one blob, `MaterialsScoreEngineV3.ts`.
- **State re-point:** `verification-state.json` advances `revision: 17 → 18`; no observation, disposition or role changed.

### Summary of Revision 18 changes (vs Revision 17)

| ID | Item | Change |
| :-: | :--- | :--- |
| — | `sector.materials` engine | `MM-001`, `MM-003`, `MM-004`, `MM-005` and `MM-008` are required, as is `MM-002` outside `diversified`; only `MM-006` may be left out. The frozen dataset `6c234881…` and its 17 composites are unchanged. |
| `E-01`–`E-03` | Entry criteria | Evidence paths move to the Revision 18 directory. |
| — | Criteria | No exit criterion, floor, observation rule or residual changes. |
| — | Posture | Ten engines entered. Gate outcome stays `IN PROGRESS`. Entry is not verification and not a certification. |

### State update under Revision 18 (2026-12-23 — Materials verification)

The specification is unchanged, so this is not a new revision. `sector.materials` is **`VERIFIED`** under `verification-record-materials-2026-12-23.json` (candidate `2fcb1da9`, dataset `6c23488191fa8f84a90514ef62c6b64cb805f977188d3e538fe5c9769df9ea50`). Nothing is certified, live or routable (tracker §16.662).

## Revision 19 (2026-12-24 — Industrials Enrolment by PR #902 Resolution)

- **Authority:** PA instruction 2026-12-24 authorising the arena-scoped renumbering/rebase resolution of PR #902. The enrolment itself is the Phase 2V C6 act: user decision — Wave 4 Order 9 Rev 2 D1 flip, 2026-12-23 (`IES-014` built as the `v3.0.0` generation clone of `v2.0.0` under `PA-W11-VER-01`, not a promotion of `v2.0.0` in place). The branch first cut this enrolment as Gate Revision 16 / Manifest Revision 20; `main` consumed Rev 16 (Telecom E-06 entry), Rev 17 (auto+telecom entries) and Rev 18 (Materials PA-W11-SCORE-08) in the meantime, so it lands here renumbered. This revision enrols the eleventh engine. It enters, certifies and routes nothing.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`edc458699b12ec927ca2738ca9d92020c570226eddff88756e67f0ebe2824cb6`** (`revision: 19`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`66300c342c70d541ddfababf66ee869cac34f22909408da6863f21127791e218`** (`gateRevision: 19`).
- **Superseded Revision 18 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev18-07046043.json` — canonical digest **`07046043e4e9e8988d0562f72090ed7c5eea1f15c8f5ee276de173a0b20f7e35`**. Earlier revisions and the Revision-2 waiver remain immutable.
- **Live acceptance evidence (Revision 16):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-24/v3-acceptance-evidence-rev16.json` — digest `03f3384050bad5675dd110000403532c093337a3518a8e5616fb4bd2cfa5720f` (`121/121 PASS` = 11 criteria × 11 engines; `78` band families; `30` NOT_APPLICABLE paths).
- **Live pin manifest (Revision 23):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-24/v3-a13-pin-manifest-rev23.json` — digest `501bd61482fac736e75afd1e02c3883522f6ba3cadc6d78083b57afdebfd9293` (`35` entries, `0` barrels). Adds `IndustrialsScoreEngineV3.ts`, `IndustrialsCalibrationV3.ts`, `industrials-calibration-3.0.0.json` and `IndustrialsEvidenceV3.ts`; no existing pin moved. Supersedes frozen Revision 22 `d8c7f803…`.
- **Live score ladder (Revision 14):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-24/ratified-score-ladder-rev14.json` — digest `14abeb8beb403af79376291c34d3d6ce2f89d24b65b942ff6c2aead04a296395`. Adds `sector.industrials`.
- **Live validation evidence (Revision 16):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-24/validation-evidence-rev16.json` — digest `674b33b516e45b1f97e0d2b5d5073bc7d19ae0a7b939f1a3df02dfd0414447d4`.
- **State re-point:** `verification-state.json` advances `revision: 18 → 19` with one note sentence. No observation, disposition, role or entry block changed.

### Summary of Revision 19 changes (vs Revision 18)

| ID | Item | Change |
| :-: | :--- | :--- |
| — | `sector.industrials` | **Enrolled, NOT ENTERED.** Blocked by `E-06` alone. Registry entry `PENDING_VERIFICATION` with `liveQualificationAllowed: false` and `routingEligible: false` unchanged; dispatched only on `apiVersion '3.0'`. |
| `E-01`–`E-03` | Entry criteria | Re-pointed to Acceptance Revision 16, Manifest Revision 23 and Ladder Revision 14. `E-03` reads the `governance.authority` user-decision citation for industrials. |
| — | Observation floor | `sector.industrials`: 12 observations, 2 fiscal years, **11 scored band families** (IM-001/002/003/004/005/006/008/009/010/011/012), subsegment coverage of at least two of the closed six including `transportation`, and a genuine `backlog` NOT_APPLICABLE. `IM-007` (`bookToBill`) is validated against its ladder but scored into no pillar in every generation — carried verbatim from `v2.0.0`, flagged in the acceptance evidence, and not counted as a band family; scoring or removing it is its own ruled act. `aftermarketShare` and `projectRiskExposure` stay ALWAYS-required. The ten earlier floors are unchanged. |
| — | Observation rules | The band-family rule (total `67 → 78`) names industrials' eleven scored families. |
| — | Residuals | None declared for industrials in the gate table; the `IM-007` unread read is flagged in the acceptance evidence (`residualScopeFlags`), not approved. |

- **Posture:** the ten entered engines are unchanged. `sector.industrials` is **`NOT ENTERED`** (`E-06`); its Issuer-2 corpus remains `NOT_ASSEMBLED` on the arena intake line pending the PA corpus-shape rulings. Gate outcome stays `IN PROGRESS`; `enginesEntered: 10`, `enginesVerified: 0`, `registryEligible: 0`, `routingEligible: 0`, `certified: 0`. Enrolment is not verification and not a certification.

## Revision 20 (2026-12-24 — Industrials E-06 Entry)

- **Authority:** PA instruction 2026-12-24 ("proceed" on E-06 assembly following the PR #902 merge at Revision 19; tracker §16.673–16.674). Entry is by corpus freeze: the 12-observation Issuer-2 set (Cummins India, Siemens Ltd, Transport Corporation of India; READ1 + READ2 over custody verified 26/26 report-bound at evidence `81eb71d7`) is frozen under dataset `68e14c5f055f6a16c78649d1ccdc0d211f3b193e537d2192384b282367dc395b` (`docs/integration/artifacts/w11-de-2026-12-04/industrials-e06-frozen-dataset.json`, builder `w11-ev-industrials-corpus.ts`).
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`2b41d8ccd03602927b5d8a899cbd0b7ee4251f0cd04650c72e0c117d9762bf69`** (`revision: 20`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`c0d297b68820950c4012ccd36915c8e4a3ca46983b57723e61085902ba18c68f`** (`gateRevision: 20`).
- **Superseded Revision 19 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev19-edc45869.json` — canonical digest **`edc458699b12ec927ca2738ca9d92020c570226eddff88756e67f0ebe2824cb6`**. Earlier revisions and the Revision-2 waiver remain immutable.
- **Live acceptance evidence (Revision 16, unchanged):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24/v3-acceptance-evidence-rev16.json` — digest `03f3384050bad5675dd110000403532c093337a3518a8e5616fb4bd2cfa5720f` (`121/121 PASS`).
- **Live pin manifest (Revision 24):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24/v3-a13-pin-manifest-rev24.json` — digest `c1308fc555960800133b8c0dfddd4ceb2764b01a84fea017fc39386f5809f972` (`35` entries, `0` barrels). Membership is byte-identical to Revision 23; no pin moved. Supersedes frozen Revision 23 `501bd614…`.
- **Live score ladder (Revision 14, unchanged):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24/ratified-score-ladder-rev14.json` — digest `14abeb8beb403af79376291c34d3d6ce2f89d24b65b942ff6c2aead04a296395`.
- **Live validation evidence (Revision 16, unchanged):** `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24/validation-evidence-rev16.json` — digest `674b33b516e45b1f97e0d2b5d5073bc7d19ae0a7b939f1a3df02dfd0414447d4`.
- **State re-point:** `verification-state.json` advances `revision: 19 → 20`, adding the industrials observation entry (12 records, 10 band families exercised, `IM-008` waived, 4 fiscal years, audit 41%/100%, 4 genuine NOT_APPLICABLE) and `industrialsE06Entry`. No disposition or role changed.

### Summary of Revision 20 changes (vs Revision 19)

| ID | Item | Change |
| :-: | :--- | :--- |
| — | `sector.industrials` | **ENTERED.** The frozen set holds 12 real-issuer observations: 1 scored end-to-end (SIEMENS-2024-09-30, composite 67.3) and 11 refused fail-closed on MISSING inputs (Cummins prints no order values; TCI has no book-to-bill/order-growth prints; Siemens FY23 lacks full-year intake, FY26 growth is NOT_COMPARABLE_18M_VS_12M, and the unaudited 2025-09-30 stub — no such annual period exists — is carried REFUSED without invoking D-INT-6(b) admission). Registry entry stays `PENDING_VERIFICATION` with `liveQualificationAllowed: false` and `routingEligible: false` pending its verification record. |
| `E-02` | Entry criterion | Re-pointed to Manifest Revision 24. `E-01`/`E-03` evidence paths move to the Revision 20 directory; Acceptance Revision 16 and Ladder Revision 14 are unchanged. |
| — | Band-family waiver | Generalised to a second instrument: `IM-008` (aftermarket share) waived for `sector.industrials` under `GOV-WAIVER-03` (tuples GW3-CUM/GW3-SIE/GW3-TCI, `proxyUsed: false`, expires 2027-12-24), mirroring the Materials `MM-006` mechanism. The set exercises the other 10 of 11 declared families; `IM-007` remains validated but unscored and is not a band family. |
| — | NOT_APPLICABLE | 4 genuine `IM-006` backlog NOT_APPLICABLE observations (TCI, `transportation`, PA-B4-NA-04). Subsegments exercised: `capital-goods`, `electrical-equipment`, `transportation`. |

- **Posture:** all eleven engines are entered. Gate outcome stays `IN PROGRESS`; `enginesEntered: 11`, `enginesVerified: 0`, `registryEligible: 0`, `routingEligible: 0`, `certified: 0`. Entry is not verification and not a certification.
- **Verification record (2026-12-24, SS16.675):** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-industrials-2026-12-24.json` — digest `89f53d625cc0050c51bba226ee1b4b40943325def2e971816609438dd6983ddd` (`gateRevision: 20`), verdict **VERIFIED WITH LIMITATIONS** (`registryEligible: true`; limitations `LIM-INDUSTRIALS-SINGLE-SCORE`, `LIM-INDUSTRIALS-LEVERAGE-FLAT`, `LIM-INDUSTRIALS-SAME-READER`, `LIM-INDUSTRIALS-STUB-AND-BASIS`). The registry entry flips to `VERIFIED` with `liveQualificationAllowed: false` and `routingEligible: false` unchanged, under the PA instruction of 2026-12-24 to proceed with the verified flip. Verification is not certification, live qualification or routing.

## Revision 21 (2026-12-24 — Technology `v3.0.0` admitted and entered; `V-12` clause)

- **Authority:** PA session replies, 2026-12-23 (tracker §16.676–§16.679), and the user request to merge. This revision certifies and routes nothing. It was first cut as Revisions 19 and 20 on a branch while `main` used those numbers for Industrials, and lands here renumbered.
- **Live specification artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json` — canonical digest **`b85898bba408893a8dbb1db0cb716c107320397f4ec030f53e0b14a5d3533cc2`** (`revision: 21`).
- **Live record template artifact:** `docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json` — canonical digest **`c24f9ce5a11165c3b641ada0e52a041f697662f9f01949b273c85c45c144255f`** (`gateRevision: 21`).
- **Superseded Revision 20 (archived byte-for-byte):** `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev20-2b41d8cc.json`.
- **Basis:** Acceptance Revision 17 `d7f164e3adb0868469eff62ac8ff125b4c3f4255bfd6203e5e007853844e692a` (132/132), score ladder Revision 15 `b3985d8a9697ea14f5a12d97d1354829e0b3e000d11001d31902423b57fe37f4`, validation Revision 17 `748bad99f985a27f8c090b84739e8cdf3a00ebe69f0d127c94780054c199f993` and pin manifest Revision 25 `8b1772ae399581328ed14bf5ae5d776ae5a9fdd1cac26dd3e64cb508fea41072` (38 entries, 0 barrels), under `w11-de-pa-w11-ver-01-rev21-2026-12-24/`.
- **State:** `verification-state.json` moves to revision 21 and adds 12 IT services company-years under dataset `98e9a3fa98e90040b5eafef393281bdf929d89188ba05cfcd403ea647a0e8ca1`. The sealed file cites the tracker by its old section numbers, 16.663–16.665; they are now §16.676–§16.678.
- **Record:** `sector.technology` is VERIFIED for IT services under this revision (`verification-record-technology-2026-12-23.json`, tracker §16.680).

### Summary of Revision 21 changes (vs Revision 20)

| ID | Item | Change |
| :-: | :--- | :--- |
| `E-06` | `sector.technology` floor | 12 observations, two fiscal years, eight band families, IT services only, at least one genuine NOT_APPLICABLE. `TM-003` and `TM-011` are waived for a set sealed by 2027-12-23, so six families are needed. |
| `E-01`–`E-03` | Entry criteria | Evidence paths move to the Revision 21 directory. |
| `V-12` | Exit criterion | Gains a `sector.technology` clause: a score may be higher than under `v1.0.0` only because the archetype multiplier is removed, and by exactly that amount. No other exit criterion or residual changes. |
| — | Observation rules | The family total moves from 78 to 86; the engine list names Technology. |
| — | Posture | Twelve engines entered. None is live or routable. |
