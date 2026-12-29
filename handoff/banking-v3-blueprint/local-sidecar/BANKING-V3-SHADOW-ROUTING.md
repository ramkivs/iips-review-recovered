# Banking V3 local shadow routing

The user-authorized `SHADOW_ONLY` route is `POST /api/engines/sector.banking/shadow` on the existing local executive transport. It requires an explicit `executionScope: LOCAL_SHADOW_ONLY`, request ID and the 12-field Banking V3 input. Existing default and V1/V3 live dispatch routes are unchanged. The opt-in personal Banking panel uses a relative same-origin request to this endpoint and displays the V1 baseline and V3 shadow distinctly.

The adapter evaluates V3 independently and maps the same available eight shared inputs to V1. It never manufactures a V3 result from V1: an invalid V3 request fails; insufficient V3 coverage stays withheld even if V1 returns a score. V1 retains its own neutral/missing-input conventions, so the two values are not automatically comparable.

Every V3 shadow output is tagged `BANKING_V3_SHADOW_NON_BASELINE`, `EXCLUDE_FROM_BASELINE_AND_DELTAS` and `EPHEMERAL_NOT_PERSISTED`. The shadow path calls the pure scorer, not the snapshot-writing local plugin; it neither writes V3 snapshots nor changes baseline, delta history, portfolio or registry certification. The separately returned V1 baseline uses the existing per-request in-memory runtime. Responses are `no-store`.

The response carries `engine_version: RESEARCH_V02_PROVISIONAL`, `certification_status: PROVISIONAL_WAIVED`, `routing_eligibility: SHADOW_ONLY`, AU Q3 waiver where applicable, SBI and HDFC caveats, masked count/refs and source capture claims including `retrieved_later`. Missing capture evidence is not inferred. Standard V3 discovery and live routing remain disabled, no V1 fallback is permitted, and the draft calibration, masked valuation and formal admission limitations remain unchanged.
