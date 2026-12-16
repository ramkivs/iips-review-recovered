# Consumer E-06 — record-level readiness progress

**E-06 NOT ENTERED.** No selection, admission, freeze, gate or Hospitality change. This pass uses the existing 14-observation candidate pool; it did not request source PDFs or ask the operator to rerun anything.

## Good news: scored composites reproduce

The original pool and reconstructed seals/supplements were checked using the existing `auditData` path, including the pinned pool's exact observation array and 32 source identity references. All **14/14** candidate composites reproduce when passed to the actual Consumer V3 scoring engine using the recorded segment and metrics. This is an operational consistency check, not independent source re-derivation. It does not establish segment/classification, source timing/scope, NA, source byte identity in Arena, or zero estimates. The same engine scores the values; it is not a separate evaluator.

## The record-level sample, not 9 out of 43 metrics

The proposed reproducible rule in `consumerRecordAudit.ts` sorts the full provisional set by record ID; chooses the largest stride yielding at least 20% of records; adds composite extremes and the record nearest each cut in each Consumer calibration family, breaking ties by record ID. With this 14-record provisional pool, the sample is **9 of 14**. The floor is at least **3 of 14**; nine is the result of the additional boundary rule, not a claim that nine is mandated. This is a proposed Consumer-specific sampling rule; it is not the Hospitality-specific implementation and cannot be taken as an approved or complete audit. It must be reselected/precommitted for the final dataset and all of each sampled record's underlying input terms and outputs checked.

Saved sample, reasons and score checks are in `consumer-record-audit-readiness.json`. Reordering the input does not alter the sample; duplicate IDs, non-finite inputs and unknown segments are rejected. The sample is provisional because the dataset is not selected or frozen.

Avenue Supermarts FY25 is in that sample. `consumer-record-audit-partial.json` recomputes its ₹ crore values from the separately extracted prior numeric trace: `(3672.67 + 69.45 + 869.52) / 59358.05 * 100 = 7.7691905310%`, matching the candidate. Its source is the annual report p196, pinned to `f5badec3…`. The prior trace was independently extracted from numeric columns, but the original PDF bytes are not in Arena, and the trace does not independently establish classification, filing scope/timing, NA, estimates, citation interpretation, or complete record evaluation. **This is a partial numeric comparison, not one completed independent record audit.** No full record is claimed audited; agreement is not yet measurable.

## Consumer-specific preflight (not freeze)

`consumerFreezeReadiness.ts` is an additive, read-only Consumer-specific preflight that validates candidate IDs, known segment labels, numeric metric fields and duplicate records, then calls the real `e06Shortfalls` with the current candidate counts. It explicitly never uses the Hospitality-only freeze builder and always reports `canFreeze: false`; it cannot write state or manufacture an audit. Its hypothetical counts satisfy the numeric observations/families/years/segment floor and the prior resilience replay path, **not their source admissibility**. The actual executor lists no dataset digest and a missing audit (sample and agreement supplied as zero placeholders, not measured percentages). Zero-estimate evidence, candidate classifications and genuine NA also remain unverified. The Consumer-specific **actual freeze builder and verifiable audit adapter are not implemented yet**. This preflight is a tested foundation, not a freeze path capable of entering the gate.

V-09 is a separate exit check: the provisional full pool still has values on both sides of a cut for 3/7 families. Debt/EBITDA, price contribution, margin resilience and P/E remain open; provisional candidate scenarios and user-supplied numbers have not been promoted.

## Verification

- `npx --yes tsx@4.20.6 --test iips-platform/scripts/consumer-record-audit.test.ts`: **4/4 passed**, including deterministic sampling, malformed candidates, 14 composite replays, and refusing freeze/audit claims.
- `npx --yes tsx@4.20.6 iips-platform/scripts/consumer-record-audit-readiness.ts`: replay and candidate preflight succeeded, no writes except redirected report.
- `python -B scripts/consumer_record_audit_partial.py`: separate-trace Decimal comparison succeeded, explicitly partial.
- An initial test exposed an infinite stride loop for a one-record sample; corrected by bounding stride at dataset size, then all tests passed.

## Remaining work

Build and test a Consumer-specific real freeze builder and independent source-audit adapter against exact source bytes and authoritative audit records, not declarations alone. Determine final candidate set and precommit an appropriate sampling rule; independently check all terms, genuine NA, zero estimates, classification and full record outputs. Reconcile the plan's model/NA requirements against Consumer's current sector-specific executors. Complete V-09's separate threshold work from the already-staged sources where possible. None of these results or user-provided source assertions has been promoted to gate state.
