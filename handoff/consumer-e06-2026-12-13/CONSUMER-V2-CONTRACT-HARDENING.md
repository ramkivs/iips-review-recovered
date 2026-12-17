# Consumer V2 snapshot contract hardening

**E-06 remains NOT ENTERED.** This pass hardens the Consumer review-candidate builder; it does **not** implement or run the actual gate-freeze writer.

## Defect addressed

The Consumer score engine will band any finite input it is given; a score replay alone can therefore look consistent for an impossible governed value. The earlier candidate builder also accepted any non-empty business-model label. Neither is adequate for the stricter V2 review-snapshot path.

The opt-in `CRITICAL_SEGMENTS_V2` builder now refuses:

- business models outside the existing Consumer vocabulary `branded`, `retailer`, `restaurant`, `dtc`, `multi-brand`;
- `marginResilience` outside the resolver's `[0, 1]` index range;
- a non-positive P/E (the P/E derivation requires positive price, shares and owners' earnings);
- `priceContribution` outside the existing canonical metric range `[-100, 100]`, using `validateMetricValue` rather than a separate range implementation.

The valid endpoints are accepted. Negative price contribution inside the allowed range is preserved, not clamped. Tests recompute the engine output after deliberately inserting bad values, proving a matching score cannot bypass the V2 checks. These are **necessary numerical and vocabulary checks only**; a passing value may still have wrong source scope, date, precision or interpretation.

Legacy V1 review snapshots retain their previous behavior and digest shape. Existing V2 snapshots whose inputs meet these checks retain their digest; a previously created V2 snapshot with an invalid value will now fail source-byte rebuild rather than be silently accepted. No actual source-bound snapshot of the current pool was created.

## Existing 14-record pool

A read-only, pinned pass over the actual local candidate values found **0 violations among 14 records** for the specific rules above. Output: `consumer-v2-pool-contract-check.json`. This did not reopen the Windows PDF archive, validate classifications, independently re-derive numbers, decide source admissibility, establish zero estimates or complete the audit. HUL's scope/precision and share-action issues and the other unresolved matters are unaffected.

## Verification

- **19/19** targeted snapshot, transcript, sampling and R-6 diagnostic tests passed, including out-of-range values, unsupported models, valid endpoints, source tampering and policy mismatch.
- Platform `npm run typecheck`: passed.
- No candidate, gate/state or Hospitality artifact changed. The actual Consumer gate-freeze writer and evidence acceptance remain unfinished; the review snapshot still returns `NOT_A_GATE_FREEZE` and `gateCounted: false`.
