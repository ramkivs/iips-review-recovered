# W12 — Valuation methodology: owner decision record (2026-12-08)

| Field | Value |
|---|---|
| **Document ID** | `W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08` |
| **Date** | `2026-12-08` |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) |
| **Authority** | The owner's three stated policies of 2026-12-06 ("as stated by the owner for this task", recorded in `W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md` header), entered here as the formal W12 governance record per that assessment's §8 recommended step (a). **This record renders no new decision of its own and grants no new authority; it writes the owner's stated policies into the governance register.** |
| **Scope** | Methodology decisions D1 (denominator), D2 (stale concession), D3 (value-vs-count), and the Section K parameters — at **policy level only**. No numeric parameter is set, no threshold is proposed, no acceptance is claimed, no code changes. |
| **Status** | **D1 DECIDED (policy) · D2 DECIDED (policy) · D3 DECIDED (policy: side-by-side publication; no switch) · numeric parameters UNSET/OPEN · W12 NOT accepted · W20 remains BLOCKED (θM UNESTABLISHED)** |

> This record is append-only governance. It changes no artifact, no test, no runtime, no IPD state.
> Historical records — the 2026-11-23 technical design, its 2026-11-24 amendments, the 2026-12-06 actual-data
> coverage assessment, the 2026-12-06 W12 completion verification, the OD-1/OD-2/OD-3 dispositions and their IRR
> consumption addenda — remain exactly as dated and merge.

---

## 1. The owner's three policies, verbatim (2026-12-06)

> 1. Coverage denominator = the full eligible portfolio population. Missing or stale valuation data is **not** excluded from it.
>
> 2. Missing values remain unavailable and are never converted to zero. Stale values are never used as current valuations.
>
> 3. Coverage thresholds must be based on actual-data evidence and presented to the owner for approval. **No percentages are invented in this document.** Where evidence cannot support a threshold, none is proposed.

(Source: `W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md`, "Owner-approved policies applied", header block.
Recorded there as owner direction for the coverage assessment; entered here as the controlling W12 policy set.)

## 2. What this record does — and does not do

**Does:** records the three policies as the operative W12 methodology policy set; distinguishes them from the
Section K gate rules already fixed by the interface contract (§12 of the technical design); fixes which questions
are now decided at policy level and which remain open; records the dependency finding on W05/W06 (§5); and requires
that every numeric parameter remain unset until actual-data evidence exists and the owner approves it.

**Does NOT:** set any number for θI/θF/θA/θM, any maximum observation age, any multiplier, or any other threshold;
create, approve or imply a roster, overlay, universe, reconciliation or broker-byte authorization; change W13, W20,
`positionValuation.ts`, `w20MonetaryCoverageGate.ts`, any test or any IPD artifact; claim W12 acceptance, W13
acceptance or W20 acceptance; admit any holding or change the 65-holding population; weaken any refusal.

## 3. Decisions entered

### 3.1 D1 — Coverage denominator: **DECIDED (policy)**

- **Coverage denominator = the full eligible portfolio population.** For the captured revision this is the
  accepted **65-holding** population (0 inactive at rev 4; rev 5 stored census re-baselined 65/65 present, identity
  stored-market facts only). Missing or stale valuation data is **not** excluded from it.
- **Gate denominator (Section K, unchanged):** `D = Σ |quantity_i| × ltp_i` **unrounded** over population `E`
  (every active position of the captured revision); `D` is exact only when every active position is VALUED and no
  unit/multiplier gap exists, otherwise `D` is indeterminate and the gate is `BLOCKED/DENOMINATOR_INDETERMINATE` —
  **never** a fabricated percentage, never 100 %, never 0 % from missing rows.
- **Presentation reference:** `observedCoverageOfStored` (vs the stored active total ₹479,438.10) remains a
  **labelled reference** (`observedTotalIsPartial: true`), never a coverage claim. A full-population monetary
  coverage percentage is **not computable today** (64 rows carry no qualified price) and must not be presented.
- **Population E identity:** `E` = the 65-holding overlay-65 population, byte-identical at IPD `main`
  (`3621fead…`); INFY (`INE009A01021`, `EQ_INFY_IN`) remains in it (OD-3, PR #286 / IRR PR #723).
- **Scope note (carried from the 2026-12-06 assessment, §4 point 10):** no formal objective product-scope eligibility
  rule for this capture is designated anywhere; all 65 active positions are used as the eligible population, the only
  defensible reading. A different scope would require a separate, dated owner decision; none is made here.

### 3.2 D2 — Stale-observation concession: **DECIDED (policy)**

- **No stale concession is granted.** Stale values are never used as current valuations — no haircut, discount,
  negotiated staleness window or "mark at last trade" tolerance is created by this record or by any existing record.
- A STALE observation is never a qualified valuation: W13 refuses it (`NOT_VALUED_STALE`); it remains in `E` with
  exposure `null` and reason recorded (W20 contract §12.2/§12.6); it can contribute nothing to `N` and cannot make
  `D` exact.
- IPD's `staleConcessionActive` flag remains **echoed, never acted on**. Missing ≠ stale: rows never observed
  (64 of 65 today) are reported as missing/`IDENTITY_UNRESOLVED` — not stale, not zero.
- Any future concession would require a separate dated owner decision and supporting evidence; none is scheduled or
  implied.

### 3.3 D3 — Value-versus-count weighting: **DECIDED (policy)**

- **Count-based and monetary weighting are always distinguished and published side-by-side** (GD-4:
  "clear distinction count/monetary weighting"). The W13/W20 machinery already implements the side-by-side
  publication (V18 behaviour); reports must continue to carry both, labelled.
- **No value-vs-count switch threshold is set.** None can be evidenced: the only qualified population any kind
  is n = 1 position (< 2 % of portfolio); financial n = 0; analytical n = 0. A threshold derived from that would be
  invented, not evidenced (GD-4 forbids it; issue recorded in the 2026-12-06 assessment §5).
- **A switch requires actual-data evidence plus an explicit owner decision** — it is never enabled by this record,
  never inferred from synthetic vectors (V18 computes both as data only), and never conflated with Section K `θM`.
- The switch threshold symbol remains **UNSET**.

### 3.4 Threshold-setting rule (θI, θF, θA, θM): **DECIDED (rule)**

- Coverage thresholds must be based on **actual-data evidence**, presented to the owner, and **approved by the
  owner** before adoption; the rationale and the approved value are entered in this register before use.
- **No threshold is proposed now. No percentage is invented.** (θI/θF/θA/θM all `UNESTABLISHED`; W20 remains
  `BLOCKED/THETA_M_UNESTABLISHED`; the gate is not re-run, not weakened, not unblocked by this record.)
- Synthetic vectors are verification of mechanics only and are never threshold evidence.
- The conservative-bound route (N/U ≥ θM) is unavailable: the 64 unqualified exposures are **unknown**, not merely
  unqualified — there is no per-row supportable upper bound (2026-12-06 assessment §4 gap 5). This route is not
  pursued.
- The minimum evidentiary preconditions before any threshold may be presented: (i) an owner-ratified eligible-scope
  rule for the capture in hand; (ii) materially more roster-resolved rows with qualified quotes (the corpus size is
  itself an owner decision — not suggested here); (iii) at least one qualified financial dataset per claimed analysis
  and ≥ 1 substantive engine output per claimed sector (for θF/θA); (iv) per-row supportable exposure bounds or
  complete qualified pricing (for θM).

### 3.5 Section K parameters

| Parameter | Status after this record | Basis |
|---|---|---|
| `C` (reporting currency) | **Policy fixed (as designed/implemented).** Singular only when **all** VALUED positions share one `quoteCurrency` (then `C` is recorded on the output); otherwise `C` is **not singular**, results are per-currency only, **no FX conversion** (none qualifies today; §3-B rejected until W06 qualifies an FX observation). All currently observed values are INR; `mixedCurrencies: false`. | Technical design §3, §12.5; V12/V24 |
| `t` (valuation instant) | **Default documented, final choice OPEN [O].** Documented default `t = report.evaluatedAt` (the read time of the captured revision), ages `t − asOf_i` recorded in UTC, observations never re-timestamped. **The owner has not chosen a final `t`; this record does not choose one.** | Technical design §12.5; V23 |
| Maximum observation age | **UNSET [E].** No value may be set from current evidence: exactly one qualified observation exists (GOOD/CURRENT, age ≈ 504 s vs IPD's own 900 s freshness threshold — an IPD-owned verdict, consumed verbatim; IRR adds no freshness rule). A maximum age must come from an observed age distribution under W06-class measurement plus an owner decision; none is invented here. | W06 closure §16.379; W13 §16.381 |
| Instrument unit multiplier | **Treatment specified, source OPEN [E], policy OPEN [O].** No multiplier is applied; exposure is `|quantity| × ltp` as stored. A position whose instrument unit ≠ 1 cannot be exactly exposed: exposure `null` (unit/multiplier not established), stays in `E`, exact `D` blocked. No `instrumentUnitMultiplier(securityId)` source exists in either repository today. | Technical design §12.4; W20 audit records hard-code `NOT_ESTABLISHED` |
| `θM` (mandatory monetary coverage) | **`UNESTABLISHED` → W20 BLOCKED.** Cannot be set (§3.4). Distinct from D3's switch θ; never conflated. | Design §11; assessment §5 |
| Gross exposure / unrounded gate arithmetic / `E` population / `\|E\|=0` handling | **Fixed** (Section K; contract §12.2–12.6; V19–V24 implemented and verified). Unchanged by this record. | Design §12; `w20MonetaryCoverageGate.ts` (§16.345) |

## 4. Evidence register — what supports what (ACTUAL vs STORED vs SYNTHETIC)

| Figure | Class | Source |
|---|---|---|
| 1 VALUED position (`30:INFY`, ₹11,836.00); GOOD/CURRENT/SNAPSHOT; ~504 s; stored→observed divergence ₹872.00 | **ACTUAL** (operator host, published sanitized) | W13 final execution PASS `STL-08-W13-20261201T164928Z` @ `evidence/stl-w02-w12-publication` `cb3ea285…`; tracker §16.381; W06 closure §16.379 |
| 64 × `IDENTITY_UNRESOLVED`; unvalued observations remain `null` | **ACTUAL** (same source) | same |
| ₹479,438.10 stored active total; 2.47 % stored-reference fraction | **STORED (reference only)** — never a qualified price; may not be cited as coverage | W13 report; assessment §2 |
| Financial numerator 0/65; dataset `NONE`; 13/13 sectors `UNMEASURED` | **ACTUAL** (operator-host route captures + W05 dossier §11) | W05 dossier; assessment §2 |
| Engine outputs 0; W10 53/115 authorised; W11 zero executions | **ACTUAL / OPERATOR-REPORTED** | `W10-62-INPUT-GAP-DECISION-PREPARATION.md`; tracker §16.389 |
| Revision 4 capture (rev `5c53e6ba…3e5b`, 2026-11-26T04:43:41Z) binding all money figures; rev 5 census re-baseline (2026-12-03, LOCAL-ONLY) | **ACTUAL**; **not cross-recalculated across revisions** | §16.386–16.387; assessment §4 note 9 |
| V1–V18, V19–V24 vectors; W20 gate mechanics; θM-injection in tests | **SYNTHETIC — never cited as coverage evidence** | test suites; §16.330/§16.343–16.345 |
| OD-3 disposition (INFY in another account; retained in 65) | **owner attestation, not broker evidence**; changes nothing about valuation qualification | IPD PR #286; IRR PR #723 (§16.414) |

## 5. Dependency finding — W05/W06 are evidence sources for the numeric parameters, not prerequisites for the policy decisions

The roadmap line ("final feasibility depends on W05/W06") and the readiness investigation (§16.329) framed
W05/W06 as W12's gating dependencies. The repository evidence, read as it stands today, shows a finer
relationship:

1. **What W05/W06 actually gate:** only the numeric parameters — `θM` (needs qualified-price distribution),
   maximum observation age (needs observed-age distribution), stale treatment in practice (needs observed stale
   cases; today there are none because there are no observations beyond the one INFY row), and `θF`/`θA`
   (need W05 datasets / engine outputs). They cannot supply these today: W05 is **IN PROGRESS — NOT COMPLETE,
   NOT ACCEPTED** (0/65 substantiated; source-rights unfinished; the only rights verified are four Infosys
   sources); IPD's Dhan **W06** roadmap strand remains **IN PROGRESS — NOT COMPLETE, NOT ACCEPTED**; the IRR-side
   measurement workstream (Snapshot-to-Live Sequence 4) **is** COMPLETE/ACCEPTED at its bounded scope (2026-12-01,
   §16.379) and produced exactly one qualified observation.
2. **What W05/W06 are not prerequisites for:** the policy set in §1 — D1 (denominator), D2 (stale), D3
   (side-by-side publication rule) are owner acts; they required no W05/W06 evidence and are now recorded.
   Nor are W05/W06 prerequisites for W13 mechanics (implemented, merged, actual-run PASS), W20 mechanics
   (implemented, synthetic-verified), or the Section K gate rules (fixed by the interface contract).
3. **What actually unblocks any threshold conversation:** roster qualification of the 64 unresolved rows
   (the master blocker — no quotes exist for them; they were never requested), at least one qualified
   financial dataset per claimed analysis, and an owner-ratified eligible scope. W05/W06 are the workstreams
   that would *produce* that evidence; they are the correct evidence source, not an ordering prerequisite for
   governance.
4. **DEP-01…DEP-09 and related work — how they support W12:** they define and preserve the **denominator
   population itself** and its reporting semantics: DEP-1 (universe published IPD-side, PR #278), DEP-2/DEP-5
   (dependencies closed), DEP-3/DEP-4 (IPD records exist), DEP-6 (unclassified issuers defined — COMPLETE, §16.410),
   **DEP-7** (the 68-row export reconciliation and the three owner dispositions: OD-1 ratified the universe and
   sealed the three exclusions §16.412; OD-2 retained the 65-holding population, ARKADE not the 66th §16.413; OD-3 —
   INFY retained in 65, account representation recorded §16.414 — preserving INFY, the one VALUED position, in `E`);
   **DEP-8** (IPD pin advanced, zero functional change §16.409); **DEP-9 (Option B)** — the unmeasurable sector
   population is a named, disclosed population with the IPD-exported denominator, measurable coverage semantics
   unchanged, `NULL`/`UNCLASSIFIED` distinct, no zero-fill (§16.405) — the reporting semantics for honest partial
   coverage. W12's "honest withheld cases" acceptance limb is exercised by these semantics and cannot be met by
   un-DENOMINATING `E` back to 65 without them.
5. **What DEP-01…DEP-09 do not provide:** any qualified price, financial dataset or engine output. They do not
   advance the numeric parameters by one basis point.

**Bottom line:** W05/W06 (the evidence workstreams, in whatever strand) are blocking evidence for the numeric
parameters only. They are not prerequisites for the decisions entered in §3, and their absence does not excuse
leaving open questions that are answerable today (it does forbid every numeric one — §3.4/§3.5).

## 6. Cross-checks performed in this record

- The three policies are entered verbatim; no wording was softened or extended to cover more than the owner
  stated (in particular, no concession, switch or threshold was smuggled in under policy 3).
- D1/D2 policy statements are consistent with the already-merged, already-verified behaviour of W13
  (`positionValuation.ts`; refusal vocabulary; null-not-zero; per-currency no-sum) and of W20
  (`evaluateMonetaryCoverageGate`; STALE/IDENTITY_UNRESOLVED stay in `E`; `BLOCKED` semantics). **No code change
  is required by this record, and none is made.**
- The two revision generations are not cross-reconciled; all money figures here bind rev 4.
- The 2026-11-06 export's absence of INFY and the revision-4/5 stored evidence remain **separate observations**
  (see OD-3 records); this record adjudicates neither.

## 7. Preservation boundaries (unchanged by this record)

65-holding population (overlay `3621fead…`); 2,390-security universe (deposit `b555fd28…`, manifest `7c5b6022…`);
roster seals (REL-1 `INFY` `L85110KA1981PLC013115`; D05 prior CIN `L86033MH2008PLC368891` flag retained);
reconciliation arithmetic (matched 64 / export-only 4 / population-only 1; net 3 / gross 5); B-06 **OPEN**;
eligibility **`NOT_ASSERTED`**; contract **D7 OPEN** (dated account artifact → re-run reconciliation → then the
exactly-once broker-byte gate); OD-1/OD-2/OD-3 **closed and undisturbed**; Option A unapproved; valuation D1–D3 —
**this record decides them at policy level only**; the 55 `UNDECIDED_NULL` rows; the four D3-`UNCLASSIFIED`
holdings; ODR Group 1; every 2026-12-06/2026-12-08 record byte-identical; the W12–W20 contract (§12 of the design
doc, amended by append-only §13); the 2026-12-08 receipt files (`4ba1492f…` / `bdd0dc77…`).

## 8. What remains open after this record

1. `θM` (and `θI`/`θF`/`θA`) — `UNESTABLISHED`; W20 stays `BLOCKED`. Requires actual-data evidence and an owner
   approval per §3.4. Nothing in this record schedules that.
2. Maximum observation age — UNSET (§3.5).
3. Final `t` choice — OPEN (§3.5); default `t = evaluatedAt` remains the documented default.
4. Instrument unit multiplier source and use policy — OPEN (§3.5).
5. Formal eligible-scope ratification for the capture (assessment §4 point 10) — OPEN; all-65 is the working
   reading only.
6. W12 **acceptance** — not claimed; requires actual-data final choices (GD-4 acceptance clause) and, per the
   assessment's recommended sequence, substantially more qualified identities before any threshold conversation.
7. W05 (source rights / financial coverage) and IPD Dhan W06 (live freshness/market evidence) — their own
   workstreams; this record does not advance, re-scope or accept them.

## 9. Non-claims

- No claim that W12 is complete, accepted, verified or ready for W20 acceptance.
- No claim that any coverage figure — including 1/65 identity or 2.47 % stored-reference — is a coverage pass.
- No claim that stale data may be used; none may.
- No claim that the 2026-11-06 export, the capture, the overlay, the universe or any broker evidence is erroneous.
- No claim about production systems, live data, or any host.

## 10. Cross-references

- Owner policies: `docs/integration/W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md` (header; §2; §4; §5; §8(a)).
- Technical design (as amended 2026-11-24, 2026-12-08): `docs/integration/W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md` (§10–§13).
- Completion verification: `docs/integration/W12-COMPLETION-VERIFICATION-2026-12-06.md`.
- Tracker: §16.415 (this record); §16.329–§16.345 (readiness → design → contract → W20 synthetic gate);
  §16.379/§16.381 (actual W06/W13 outcomes); §16.405–§16.414 (DEP-9, DEP-6, DEP-7 receipt, OD-1/2/3).
- Records: IPD `W12-DEP7-OD3-OWNER-DISPOSITION-2026-12-08.md` (`70784b18…`); IRR `evidence/w12-dep7-od*-consumption-addendum-2026-12-08/`; `W12-DEP7-IRR-RECEIPT-2026-12-08.md`.
