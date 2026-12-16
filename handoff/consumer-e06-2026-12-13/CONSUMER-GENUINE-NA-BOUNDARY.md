# Consumer genuine-NA boundary — existing 14-record pool

**Result: no genuine record-level NA has been verified; E-06 remains NOT ENTERED.** This is a scoped reconciliation of the plan, the actual V3 engine and the existing review adapter—not a freeze or an independent source audit.

## What can be established

The Consumer E-06 plan (§1) requires at least one genuine `NOT_APPLICABLE` on a real archived observation with a recorded basis. Separately, it says `capitalEfficiency` is `NOT_APPLICABLE` on every assessment because D-3 removed `fcfYield`; it is not a band family. The V3 engine implements this: it unconditionally emits the pillar name `capital-efficiency` and does not score `fcfYield`. This is a **structural engine-level fact**, not an issuer-specific source finding. The same unconditional engine output appears in all 14 provisional candidates.

That finding does **not** establish that the plan's genuine-NA requirement is satisfied. The plan refers to a genuine NA on a recorded observation; the general gate emission path expects an explicit input-level decision, not an output pillar label. The plan's phrase that capital efficiency “is not a family and is not counted” does not by itself settle whether its structural pillar output qualifies as the required *observation*. No current Consumer artifact ties a verified, admissible record-level decision and basis to that output, and the review adapter's seven disposition slots do not include the removed `fcfYield` or `capitalEfficiency` pillar. No such slot or genuine decision has been fabricated.

For the seven active families, absence from this candidate pool is also **not proof of inapplicability**:

| Active field | Candidate records without a value (of 14) |
|---|---:|
| EBITDA margin | 0 |
| ROIC | 10 |
| Revenue growth | 4 |
| Price contribution | 13 |
| Margin resilience | 5 |
| Debt / EBITDA | 10 |
| P/E | 13 |

These are inventory counts, not source scans: an omitted value may be unavailable, uncomputed or genuinely inapplicable, and requires a record-level finding. For example, the engine labels valuation `NOT_APPLICABLE` when P/E is absent, but that engine label alone cannot distinguish unavailable price/earnings data from legitimate structural inapplicability. A test demonstrates the output changes when an otherwise identical input loses P/E; structural capital-efficiency NA persists in both cases.

## Implementation implication

Do not derive a genuine input NA from `outputs.notApplicable`, the removed field, or a blank/missing candidate value. A future Consumer writer needs an explicit, source-supported observation decision, its basis, and acceptance rules that reconcile the plan with the actual Consumer rule executor. If the structural pillar is to count, that applicability interpretation and its record representation must first be established; this diagnostic does not decide it or imply an additional approval ceremony. If it does not count, an independently supported active-input example is still needed. The current review package deliberately continues to report `genuineNaVerified: false`.

## Reproduction and tests

`iips-platform/scripts/consumer-na-boundary.ts` hashes and reads the pinned pool itself, replays the actual engine, and writes `consumer-na-boundary.json`. It does not reopen original Windows PDFs or authenticate issuer decisions. Two tests passed (pool pin/tamper and missing-versus-structural engine behavior); platform typecheck passed. No record, selection, gate/state or Hospitality files were changed.
