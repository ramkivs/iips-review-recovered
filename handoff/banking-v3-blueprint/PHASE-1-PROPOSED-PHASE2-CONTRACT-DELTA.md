# Proposed Banking V3 contract delta — review required

This is a **proposal**, not an implemented scorer, a Phase 1 admission, a calibration, a registry change or a certification. The locked 192-row research pack and the four operator-attested BSE sessions remain untouched. The operator-approved primary accounting scope is standalone; no additional hash or holiday-calendar fetch is required by this proposal. The historical source/period/basis flags in the accompanying 176-row matrix are not changed into approvals.

## 1. Compiler v0.2 proposal: dates and provenance

Patch as a **new**, isolated `local-sidecar/compiler_v02.py` and `adapters_v02.py` (or equivalent versioned research-only module), preserving `compiler.py` v0.1 and all frozen V1 code. No implicit routing to the new version. Add these fields to each request/source descriptor:

```json
{
  "scope": "STANDALONE",
  "period_end": "2026-03-31",
  "as_of_timestamp": "<ISO-8601 timestamp with UTC offset>",
  "session_close_date": "2026-03-30",
  "session_policy": "OPERATOR_ATTESTED_PRIOR_OPEN_SESSION",
  "publication_timestamp": "<actual supported timestamp or null>",
  "capture_timestamp": "<actual supported timestamp or null>",
  "capture_provenance": "OPERATOR_ATTESTED",
  "evidence_mode": "RETROSPECTIVE_RESEARCH"
}
```

Angle-bracket values are schema placeholders, not dates to write into real records. `as_of_timestamp` must be explicit, at or after period end; no host-clock inference. `session_close_date` is the selected close on or before as-of and must be tied to the declared exchange/security and one of the four previously recorded operator-attested sessions, or another explicitly approved open-session record. An explicit holiday-adjusted Q4 reference may use 2026-03-30 even though it predates 2026-03-31; this **removes v0.1's `market_date == as_of` constraint only in v0.2**, not its date/identity checks. Keep exchange, security, raw-basis, uniqueness and source fields; do not rerun the previous hash/calendar loops simply to implement the schema.

Keep **publication**, **capture**, **as-of** and **session** separate. Parse timestamps with offsets; never backdate, coerce missing timestamps to the session date, or claim a timezone. In `RETROSPECTIVE_RESEARCH`, capture after as-of may pass the capture-order check only with `retrieved_later=true`, the real supplied capture timestamp and an operator-provenance tag. Missing/invalid capture evidence remains `WITHHELD`; an explicitly attested capture date without time may pass retrospective research with `capture_precision=DATE` and `capture_timestamp=null`, but cannot establish intraday ordering or strict point-in-time qualification. Publication after as-of still fails point-in-time availability; a later retrieval does not prove historical possession. Output `RETROSPECTIVE_RESEARCH_ONLY`, not `LIVE_QUALIFIED`. `STRICT_POINT_IN_TIME` remains fail-closed on capture after as-of unless a separately reviewed independent historical-possession proof contract exists. If only dates, not actual timestamps, are attested, preserve date precision explicitly; do not manufacture a time of day.

**No look-ahead:** a 30 March close may be a Q4 reference, but cannot be represented as a market valuation informed by results first published after that close. To calculate a P/B for information available at a later as-of, use a separately selected eligible close and publication ordering; do not silently reuse the 30 March close as post-publication. Any corporate action between the selected close and relevant basis must be covered by an explicitly approved action policy; an empty action list does not establish zero actions. Operator batch attestations are labelled as such, not independently authenticated facts.

## 2. Proposed masked-scoring rule, not yet approved or activated

One standalone-bank, quarter-specific candidate has 12 input cells: ROA, ROE, NIM, CASA, GNPA, NNPA, CET1, CAR, growth, efficiency, BVPS and close. Keep masks as `null` plus a mandatory reason. A literal observed zero remains distinguishable from a mask and is subject to that metric's own validation.

**Explicit requested zero-imputation:** for calculation only, set a masked component's temporary numeric contribution to `0` **and its effective weight to `0`**. Never write that temporary zero back into the source/observation, and never count it as an observed zero or neutral score. Redistribute the excluded weight among eligible components as below. If zero is instead retained as a scored observation with nonzero weight, that is a different, penalising zero-imputation policy and is not this masked/renormalised rule.

Proposed fixed nominal pillar weights, totalling 100: profitability (ROA, ROE, NIM) 20; funding (CASA) 10; asset quality (GNPA, NNPA) 15; capital (CET1, CAR) 15; growth 15; efficiency 10; valuation (BVPS **and** same-share eligible close jointly) 15. Within a pillar split its weight equally among eligible component scores; if a pillar is absent, set its weight to zero and renormalise the remaining pillar weights proportionally. A price is not scored as a separate business metric: valuation is a separately specified P/B component using the jointly eligible pair. All component transforms, directionality, units, scale and P/B formula must be explicitly versioned and reviewed before any score; this document does not invent calibration thresholds.

Minimum per bank-quarter: at least **10 of 12** cells eligible, at least **6 of 7** pillars present, and ROA, GNPA, NNPA, at least one of CET1/CAR, and close are mandatory. A pillar is present only when its required inputs and approved component transform are eligible; valuation requires both BVPS and close. Missing core cells, unknown scope/basis, incompatible source dates, duplicate keys, nonfinite values or unavailable transformation fail closed. A mandatory unverified cell does not become eligible because it is visible. For permitted masks, `effective_pillar_weight = nominal_pillar_weight / sum(nominal_pillar_weight of present pillars)`; each present pillar divides its effective weight equally among its present component scores. `score = sum(effective_component_weight * component_score)`. Preserve original weights, masks, temporary-zero rule, effective weights, transform version and evidence-gate outcome in the result. Never fall back to V1, neutral 50, undisclosed renormalisation or a fabricated source value.

This is a concrete *candidate research* policy, not proof that those particular weights, 10/12 threshold or required metrics are suitable or approved for a certified engine. It needs explicit design/owner review, locked transform definitions, validation against issuer/archetype and masked-coverage bias, and a later reviewed Phase 2 exit gate before registration, calibration or live routing.

## 3. Coverage proof on the existing mask pattern

Four bank-quarters per issuer are required and the archetypes under review are small-finance (AU), large private (HDFC/ICICI), and public-sector (SBI). **Mask counts are not comparability or eligibility proof.** From the locked pack, with no new values inferred:

| Bank | Q3 FY26 masked | Q4 FY26 masked | Q1 FY27 masked | Q2 FY27 masked | Quarters provisionally meeting only the proposed 10/12, six-pillar and mandatory-presence *mask shape* |
|---|---|---|---|---|---:|
| AU | CASA, growth | none | none | none | 4 |
| HDFC | none | none | none | none | 4 |
| ICICI | BVPS | BVPS | BVPS | BVPS | 4 |
| SBI | BVPS, CAR, CET1, NIM, ROE | BVPS, ROE | BVPS | BVPS, ROE | 3 |

SBI Q3 has **7/12 cells**, lacks both capital inputs and has only five present pillars, so it fails the draft rule. Under this mask pattern, three archetypes with four quarters **cannot** be demonstrated without resolving or replacing that failing SBI quarter, or a separately reviewed change to coverage/requirements (never by treating an absent input as zero). The 4/4 mask-shape counts are upper bounds only: the 176 visible leads have not passed the matrix's standalone/source/basis gates. As of this proposal, **zero** bank-quarters are established as fully comparable eligible candidates by the locked pack.

## 4. Exact proposed patch / regression targets

1. Add versioned compiler/adapter modules and input schema; keep v0.1 and existing tests unchanged. New tests: strict legacy parity; explicit March-30 reference with March-31 period end; reject session after as-of or absent session; no as-of inference; real late capture tagged retrieved-later; reject missing/malformed timestamp or observation before publication; reject publication after as-of; preserve offset and original timestamp; no post-publication valuation using a pre-publication close; no source timestamp rewritten.
2. Add a **research-only**, unregistered candidate scoring module after transform/weight review. Tests: mask produces explicit temporary zero and zero weight; no imputed value enters output as observed; effective weights sum to one; 10/12, 6/7 and mandatory-core boundaries; zero-weight/zero-denominator guard; valuation pair all-or-nothing; nonfinite/duplicate/unknown basis fail closed; deterministic decimal rounding policy fixed in the separately reviewed transform spec; unmasked baseline invariant; labelled weight redistribution and no V1 route.
3. Add tests against the 16-bank-quarter mask pattern above: AU/HDFC/ICICI mask shape 4/4, SBI 3/4, SBI Q3 fails core and coverage, and three-archetype/four-quarter gate remains false. Test that a passing mask shape alone cannot yield candidate eligibility or certification.
4. Source/basis comparability: use `PHASE-1-PROPOSED-COMPARABILITY-176.csv` as the single row-level matrix. `requested_source_column` is a **proposed** quarter/session column; it is not locked evidence. Preserve prior inventory section, locator, scope, basis and reason alongside the locked-pack lead, so actual differing numbers are not overwritten. Group pending cells by bank and metric family for one review pass. The file is generated from existing branch data and does not modify the worklist or historical CSV baselines.

Regression fixtures may use synthetic dates and scores only; no source data may be manufactured to make real cases pass. Phase 1 stays `false` until an approved contract is implemented, evidence and scope/basis checks are evaluated, the appropriate coverage gate passes, and the result is reviewed. The requested five-phase V3 certification/live parity remains a later separately evidenced process, not an automatic effect of this patch proposal.
