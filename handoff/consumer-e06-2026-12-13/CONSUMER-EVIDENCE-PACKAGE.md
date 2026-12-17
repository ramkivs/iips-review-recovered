# Consumer review evidence package — implementation progress

**E-06: NOT ENTERED.** This adds a review-only component, not the actual gate-freeze integration and not a source audit.

`iips-platform/scripts/lib/consumerEvidencePackage.ts` assembles a deterministic, digest-bound review result from a separately pinned Consumer candidate, its proposed sample, transcripts and a local archive root. It first verifies the snapshot and sample/transcript consistency, then rebuilds the snapshot against the **current source bytes**, scoring engine and calibration. A changed source, changed snapshot or calibration mismatch fails rather than producing a package. The archive and snapshot-builder path restrictions remain in force.

The result identifies missing, review-required and mechanically consistent transcripts separately. It explicitly returns `canFreeze: false`, `frozen: false`, `gateCounted: false`, `auditPassed: false`, and **null**, not zero, for unverified counts of independently audited records and estimated observations. A scoring-engine NA is not accepted as evidence of a genuine NA. No files or verification state are written by the assembler.

## What this does not do

- This assembler has only been exercised on **synthetic data**; it has not been run on an admissible real Consumer snapshot. The actual PDF bytes are on the Windows archive and final selected records and independent transcripts are not available here.
- A source-hash match confirms identity of bytes, not support for a citation, filing timeliness, correct interpretation, scope, issuer classification or auditor independence. Matching transcripts are not an audit pass. No-estimate review must cover the selected population, not just its sample.
- The final Consumer gate freeze, independent record-audit acceptance, genuine NA evidence and V-09 threshold evidence remain unimplemented or unresolved. Existing partial ledger and HUL/EBITDA findings remain unchanged. This package must not be submitted as a freeze artifact.

## Validation

- Consumer adapter, candidate and audit-sampler suite: **13/13 passed**, including source-byte alteration, altered snapshot, changed calibration even with a recomputed digest, missing transcript and tiny threshold-crossing input discrepancy.
- Platform `npm run typecheck`: passed.
- No gate/state, selected observation or Hospitality edits.
