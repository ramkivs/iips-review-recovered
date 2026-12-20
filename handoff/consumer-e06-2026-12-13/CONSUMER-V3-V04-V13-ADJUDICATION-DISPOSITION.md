# Consumer v3.0.0 — V-04–V-13 adjudication disposition

## Scope and immutable baseline

The subsequent [V-10/V-12 verification transcript](CONSUMER-V3-V10-V12-VERIFICATION-TRANSCRIPT.md) records the executed shared-input comparisons and provisional source-extract refusal. The [contract crosswalk and V-12 scoped assessment](CONSUMER-V3-CONTRACT-CROSSWALK-V12-ASSESSMENT.md) maps the exact published wording against these dispositions. Neither establishes a full-composite non-inflation result or completes V-10's primary-source verification.

This note records the user's Consumer-specific interpretations and evidence dispositions alongside the existing V-01–V-03 checks. It supplements `CONSUMER-V3-ADJUDICATION-PASS.md`; it does not rewrite the published gate specification, change formal exit statuses, or certify an engine. Where a literal criterion conflicts with this disposition, the literal wording remains historical and the mismatch is visible until the applicable specification or verification record is explicitly reconciled. An interpretive disposition is not evidence that an unfinished real-data check has passed.

- Frozen dataset: `docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json`.
- Frozen byte SHA-256: `c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703`.
- Consumer E-06: **ENTERED, 8/8 entry criteria; ADJUDICATION PENDING**. V-01–V-13 formal state remains `NOT ADJUDICATED`; Consumer is not certified, registry-eligible or routing-eligible.
- No frozen observation, source value, gate state, Consumer v1 registry entry or Hospitality artifact is changed. No missing value is filled with a synthetic default or recoded as a genuine record-level NA.
- V-01, V-02 and V-03 retain the passing technical checks described in the scorecard, including the explicit distinction between candidate-era and current calibration. The V-01 clean worktree used the existing installed `tsx` runtime, not a clean dependency installation.

## Step 1 — decision record and verification target

The following Consumer v3.0.0 interpretations are the working decisions for subsequent evidence collection, authorized by the request to proceed with the contract-reconciliation step. They apply only to this Consumer exit review. They do not amend the machine-readable gate or turn its `NOT ADJUDICATED` statuses into passes. The literal scorecard findings remain intact; formal exit must explicitly record any departure from the published criteria.

| Criterion | Decision for this review | Evidence still needed or limitation |
|---|---|---|
| V-04 | Evaluate NA semantically: explicit `notApplicable`, excluded weight and reproducible renormalisation together are acceptable despite a numeric output placeholder. Never count a missing input or structural NA as a genuine record-level NA. | HUL illustrates the aggregate rule; establish any separately retained genuine record-level NA requirement with source evidence, not by relabelling. Literal output wording still differs. |
| V-05 | A version-keyed pending entry is acceptable for the non-certifying-posture check only if pending status, disabled live qualification and routing, and uncertified calibration are verified together. | Recheck the frozen candidate and current posture at adjudication time. Entry presence does not confer certification; literal absence wording still differs. |
| V-06 | Require all six segment weight profiles to sum to one and be selectable; treat documented business-model labels as metadata, not independent score selectors. Model-specific selection is not a Consumer v3 requirement in this review. | Keep evidence of every actual segment selection and label acceptance; do not claim model-specific scoring. Published selection wording still differs. |
| V-07 | Apply the W11-DA EBITDA ×2 regression to Hospitality only; assess Consumer using its dedicated ROIC correction and real Consumer ROIC comparisons. | Preserve the two Asian Paints observations and synthetic fixture, with their scope; do not assert that they prove absence of every other inflation path. Literal cross-sector procedure still differs. |
| V-10 | Retain source-backed real refusal, unavailable and NIL checks. For non-positive PBT require the two actual sign-specific codes and no fallback; test the third, effective-tax-rate out-of-range code separately under positive PBT. | Real-source transcripts remain missing. Synthetic tests are not substitutes; the literal three-codes-for-non-positive-PBT wording still differs. |
| V-11 | Treat the historical 3.0 points as a fully populated synthetic baseline result, not a universal maximum; record the 60-point valuation-only old-scorer case and the historical arithmetic discrepancy. Verify current structural closures independently. | A general maximum over allowed sparse inputs is not established by these examples. If the literal maximum remains required, compute it over an explicitly defined domain or explicitly approve a scoped replacement; neither is complete here. |

These decisions establish a stable interpretation for planning; they neither waive the remaining evidence nor grant certification or routing. V-08, V-09, V-12 and V-13 remain open as described below. This note is a review decision record, not a change to the formal specification or gate.

## Contract and scope reconciliations

### V-04 — NA flag and numeric placeholder

For this Consumer v3 interpretation, an output pillar is treated as **not applicable for score aggregation** when its name is explicitly present in the scorer's `notApplicable` list and its weight is excluded from the composite. Its numeric `0` is an interface placeholder, not a measured zero, a scored zero or evidence of an input-level genuine NA. Check the flag, excluded weight and arithmetic together; never interpret the numeric field alone as a valid score.

For HUL FY25, risk and capital-efficiency are in that list, excluded active weights sum to 0.75, and 57.5 / 0.75 rounds to 76.7. This demonstrates aggregation behavior, not a genuine input-level NA. The 55 missing input slots remain missing, structural engine output NAs remain distinct, and the genuine record-level NA floor was waived for E-06 rather than satisfied by recoding. The literal published phrase “NA rather than 0” is not silently rewritten.

### V-05 — non-certifying versioned registry entry

The Consumer-specific interpretation tests the **actual posture**, not literal absence of a version-keyed entry: the v3 entry must remain `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `routingEligible: false`, and its calibration must remain `certified: false`. The existing entry in the historically named `CERTIFIED_ENGINES_V3` array is not by itself certification, live qualification or routing eligibility. The original exit wording requiring no `EngineRegistryEntryV3` and no `CERTIFIED_ENGINES_V3` entry remains a visible historical specification mismatch; this note does not delete the entry or modify v1.

### V-06 — business model versus scoring selector

For the current Consumer v3 scorer, accepting the documented `businessModel` labels is sufficient **as an input-contract/metadata check only**; model-specific scoring selection is not required by this disposition and must not be claimed. The scorer currently chooses weights by `segment` and does not read or validate `businessModel` for scoring. Six segment profiles sum to one, and the prior 30 synthetic segment/model calls produced finite results; that evidence does not establish model-sensitive behavior or prove issuer classifications. A future model-specific method requires a separately versioned contract and tests. The published criterion's model-selection wording remains visibly broader than the current implementation.

### V-07 — sector-specific defect scope

The W11-DA EBITDA `×2`/GOP defect and its 81-to-69 synthetic scenario belong to **Hospitality**, not Consumer. Consumer's applicable defect check is its ROIC binding: the synthetic 12% case moves from old revenue-growth rung 90/profitability 79.5 to dedicated ROIC rung 60/profitability 70.5; 45% scores 90/profitability 79.5. Frozen Asian Paints FY25 and FY26 have ROIC 17.6896% and 17.9562%; each has old counterfactual profitability 79.5 versus corrected 75. These are real-record ROIC comparisons, not evidence of a Consumer EBITDA `×2` defect and not an exhaustive proof that no other path can inflate a score. The cross-sector wording remains identifiable in the original criterion.

### V-10 — refusal-code interpretation and remaining real evidence

For non-positive `PBT`, assess the two actual sign-specific `ROIC_PCT` branches: zero yields `FIELD_ZERO_DENOMINATOR`, negative yields `FIELD_NEGATIVE_BASE`; no statutory-rate fallback is permitted. `FIELD_OUT_OF_RANGE` is a separate effective-tax-rate refusal with positive PBT, not a third non-positive-PBT sign branch. Existing synthetic tests exercise the named cases; the original phrase “three distinct refusal codes” for `PBT ≤ 0` is not represented as literally satisfied.

The requested source-backed real-input refusal, unavailable-input and NIL examples are **still evidence gaps** if those real-data procedures are retained. A synthetic mutation of an issuer record is not a real-source example, and a missing value is not NIL or zero.

### V-11 — historical and sparse-input bounds

`CM-R1` and `CM-R3` are structural-zero closures because FCF yield and brand loyalty are not read by the current v3 scored path. `CM-R2` uses a separate P/E family; the old leverage-family P/E binding is closed, not treated as still present.

Scope the historical 3.0-point figure to the **fully populated synthetic baseline**: the actual pre-fix scorer produces a 3.0-point P/E 1 versus 40 movement in all six segments. Under the same old scorer with only valuation populated, sparse-input renormalisation produces **60 points** (90 versus 30). Neither is a real-issuer result. The 3.0 figure is therefore not a universal sparse-input maximum. The historical narrative's 67.5 versus 62.7 numbers subtract to 4.8, not 3.0; retain that discrepancy rather than silently revising history. The state’s recorded historical bound and V-11's general maximum-effect wording require this explicit scope distinction; this note does not change the state or assert a real-data maximum.

## Real-data and evidence dispositions

The source and contract investigation for [V-10 and V-12](CONSUMER-V3-V10-V12-EVIDENCE-INVESTIGATION.md) records resolver preconditions, frozen-input refusal counts and remaining real-evidence gaps; it does not close either criterion.

The separate, preselection-stage eligibility, cutoff, coverage and audit rules are defined in [CONSUMER-V3-SUPPLEMENTAL-VERIFICATION-COHORT-PLAN.md](CONSUMER-V3-SUPPLEMENTAL-VERIFICATION-COHORT-PLAN.md). The plan admits no new observations and does not change this disposition or the frozen dataset.

### V-08 — missing ladder rungs

The frozen 14-record pool does not exercise leverage rungs **55** or **30**. Rung 55 requires a source-qualified Debt/EBITDA **>2.5× and ≤3.5×**; ordered bands assign exactly 2.5× to 75. Rung 30 requires **>3.5×**. One observation cannot supply both ranges. These are separate-verification-cohort evidence targets, not permission to insert values or mutate the E-06 freeze. Actual issuers must satisfy source, scope, period, positive/comparable EBITDA, debt completeness and timing requirements.

### V-09 — four uncrossed families

Only **3/7** families cross a threshold in the frozen set. The separate verification cohort must target the other four using source-supported values strictly on the needed other side:

| Family | Other-side coverage target relative to the frozen pool |
|---|---|
| Debt/EBITDA | **>1.5×** for the 1.5× crossing; V-08 also needs distinct eligible 55 and 30 rung observations. |
| Price contribution | **>30%**, with comparable consolidated, same-scope disclosed sales and volume growth; preserve mix, scope and rounding qualifications. |
| Margin resilience | **<0.8**, from at least **three consecutive** comparable consolidated annual periods; five years are not a mandatory floor. |
| P/E | Positive **<32×**, from qualified dated market price, aligned closing shares and appropriately scoped total owner earnings. |

These are exit-coverage items, **not E-06 entry requirements**. The separate cohort and its exact relationship to the frozen 14 must be explicitly bound in the verification record, including its sources, cutoff, arithmetic, sample and audit. This disposition does not itself change the published criterion's literal reference to the observation set or assert that any cohort has been admitted. No market P/E is manually changed. The previously investigated Emami lead remains outside the frozen cohort.

### V-12 — formal criterion-level disposition: version-incompatible contracts

**Decision and effect.** For the Consumer v3.0.0 review, dispose of the literal requirement to produce a complete unchanged-input v1/v3 paired composite table for the frozen 14 as **structurally infeasible under the governing contracts**. Replace it for this review with the scoped verification below, without changing the published machine-readable criterion, the frozen dataset or any v1 registry row. This is a formal criterion-level disposition, **not a finding that the original literal V-12 pass condition was met** and not a formal gate-status update. Record both the original failure of evidence and this replacement scope in the final verification record.

**Structural incompatibility.** The v1 scorer requires `brandLoyalty`, a field with no governed primary-filing mapping, whose v1 registry row is `REQUIRED` / `UNMAPPED` and subject to the recorded no-governed-source/no-procurement restriction. It also requires `fcfYield`, which v1 bands using its revenue-growth table; this structure is removed from v3.0.0. Consumer FCF yield remains deferred to v3.1.0 under [CONSUMER-FCF-YIELD-V3.1-DEFERRAL.md](CONSUMER-FCF-YIELD-V3.1-DEFERRAL.md); the sensitivity files remain non-binding diagnostics and the Consumer v1 registry must not be flipped. See [CONSUMER-V3-V10-V12-SOURCE-LEADS.md](CONSUMER-V3-V10-V12-SOURCE-LEADS.md) for source and contract constraints.

**Fail closed; no substitute inputs.** All 14 frozen records lack both of those v1-only fields, and the actual v1 scorer refuses all 14 unchanged records. Each refusal occurs at the first missing band input: in the existing replay, ten first stop on `priceContribution` and four on `revenueGrowth`. Other fields, including brand loyalty and FCF yield, are also missing; do not misstate them as the first thrown error. These refusals demonstrate fail-closed behavior for these inputs, **not v3 score inflation or proof of non-inflation**. Do not populate either brand loyalty or v1 FCF yield using directly supplied numbers, heuristic proxies, approximations, synthetic values, defaults or placeholders, whether for frozen or supplemental records. Do not procure an ungoverned brand-loyalty metric, recode records or change the 14-record freeze.

**Replacement verification boundary.** Evaluate parity or non-inflation only to the extent testable on shared, governed, scope-aligned inputs and defined comparable outputs. Record input meaning, period, scope, units, calibration and engine versions; compare like-for-like bands or components with independently reproducible calculations, and report any differences and attribution. Controlled synthetic boundary or component comparisons may be used only for shared inputs whose semantics are legitimately defined in both contracts, and must be labelled synthetic. They must not populate either prohibited v1-only field or masquerade as full engine/composite comparisons. Never infer full-composite parity, an observation-level delta, or a universal no-inflation claim from shared-band checks alone. The ratified v1/v3 rung value sets are equal; that fact alone does not prove equality of band assignments, pillars or composite scores.

**Disposition versus completion.** This records the criterion-level handling now; the scoped comparisons, attribution and complete V-13 reproduction log must still be assembled and assessed. The original required paired composite table remains unavailable. V-08 and V-09 cohort coverage, V-10 real-source refusal/NIL evidence and V-13 remain open. This disposition does not certify Consumer v3.0.0, grant registry or routing eligibility, or change any formal exit status.

### V-13 — clean-environment verification log

The [V-13 verification log](CONSUMER-V3-V13-VERIFICATION-LOG.md) records the partial clean candidate replay, command outcomes, open evidence and a constraint incident. V-13 is not complete.

To close V-13, prepare a complete versioned verification record that binds the frozen dataset SHA, candidate commit, relevant candidate/current calibration hashes, supplemental cohort and source hashes, exact command lines, software/dependency versions and environment. From a clean environment, rerun **every command cited by that record**, save stdout/stderr, exit codes and reproduced hashes, and state what was examined, what remains unresolved and how the contract dispositions apply. Include the V-10 real-input evidence and a truthful V-12 comparison or explicit version-specific treatment; do not invent missing values. The prior isolated clean-worktree scorer replay used shared installed dependencies and is not by itself the complete clean-environment bundle. V-13 remains incomplete.

## Preserved evidence qualifications and outcome

The admission rule retains three issuer exchange letters and eleven in-PDF signing-date proxies; signing does not prove public dissemination or exact final-PDF availability, and issuer letters are not independently verified receipt. HUL FY25's 29 May 2025 release is externally corroborated; its 51.835968× P/E uses **total owner earnings**, not continuing earnings, with incomplete action-universe and exact-byte-release qualifications. HUL FY26 rounded growth rates, Avenue/Jubilant group-source classifications, Jubilant continuing/discontinued scope, Marico India versus consolidated scope, Asian segment scope and Dabur maturities remain qualified in the frozen record. Historical timing admission and live 200-day freshness remain separate. The 53/248 individual raw-term checks with 100% agreement are not a full-record audit.

**Outcome:** V-12 now has a formal criterion-level disposition, with scoped verification still to be completed; the literal paired composite condition remains unproven. V-08/V-09 coverage, the specified real-input refusals and V-13 remain open. No certification, routing or gate-status change follows.
