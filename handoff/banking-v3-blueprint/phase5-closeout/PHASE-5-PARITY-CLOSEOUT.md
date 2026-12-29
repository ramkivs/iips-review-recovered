# Banking V3 Phase 5 parity and maintenance closeout

## Status: SHADOW_HOLD

Banking V3's explicitly requested local shadow route runs alongside V1, preserves the `PROVISIONAL_WAIVED` certification status and `RESEARCH_V02_PROVISIONAL` scorer identity, and is isolated from baseline/delta history. It is **not** equivalent to a verified or certified `3.0.0` runtime engine. No live routing was enabled, and no V1 result is substituted for a withheld or failed V3 result.

The Phase 5 synthetic parity check exercises the actual `3.0.0` Hospitality adapter and the Banking V1 plus V3 shadow adapter. It verifies deterministic score-shaped output, version/status separation, no V3 live discovery/fallback, and ephemeral non-baseline shadow tagging. Separate focused tests preserve the AU Q3 waiver, SBI Q3 1bp revision, HDFC denominator note, mask refs and actual `retrieved_later` claims. These are synthetic/runtime checks, not a new filing, source, historical-possession or calibration audit. They do **not** establish comparable financial parity.

### Remaining live-routing blockers

1. Calibration and transforms remain `DRAFT_UNVERIFIED` engineering fixtures, not validated production calibration; financial comparability and formal Phase 2 admission are not established.
2. Valuation/P-B remains withheld, including price/publication-order and reported standalone BVPS provenance. AU Q3 has a limited research waiver; SBI/HDFC basis caveats remain. A shadow pass does not waive the live requirements.
3. Banking V3 is not a registered `3.0.0` runtime engine and its local shadow path is explicitly non-live. A separately reviewed runtime/qualification contract and explicit live-routing authorization are required.
4. PR #981's prior platform integration check and Windows compatibility check failed; Windows failure was reported at checkout due to an evidence filename exceeding the runner path limit. The platform integration failure's underlying log was unavailable in this environment. These checks must be resolved or adjudicated before live promotion; no unchanged checks were rerun here.

## Delta-only future maintenance

`BankingV3DeltaMaintenance.ts` provides a **stateless, plan-only** delta contract: callers identify a new quarter or an explicit revision; already-known quarters are not rescanned or modified. The plan is non-persistent, carries source/retrieval claims without inventing them, marks changes unverified and never promotes live. Duplicate/inconsistent events fail closed. No scheduled ingestion, background write, backfill or historical re-evaluation is enabled. Future quarter identifiers are accepted by the shadow input schema and opt-in UI as labels only: no new filing or price date is inferred, old values are not automatically copied, and the AU Q3 FY26 waiver does not apply to a later quarter. Newly entered data remains provisional and must satisfy the same shadow shape and provenance boundaries.

Targeted local platform typecheck and the Phase 5/Banking shadow/registry/local-engine/Hospitality integration tests passed. Targeted frontend typecheck and the shadow UI/client/composed route tests passed. The branch retains no Phase 5 live route. No filing/PDF loop, market calendar recheck or evidence hash loop was run.
