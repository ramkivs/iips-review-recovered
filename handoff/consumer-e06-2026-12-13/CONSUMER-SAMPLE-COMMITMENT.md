# Consumer sample commitment — implemented, not an E-06 freeze

The Consumer review path now has an executable source-bound **sample commitment** writer and verifier in `iips-platform/scripts/lib/consumerSampleCommitment.ts`. This is an intermediate artifact for a selected dataset and audit, not a gate freeze or an E-06 entry.

- `buildConsumerSampleCommitment` rebuilds the candidate from its records using `buildConsumerFreezeCandidate`: source files are reopened and their bytes compared with their recorded hashes, citations are checked for shape/source membership, the current calibration and scores are replayed, and the selected sample is recomputed. The supplied external candidate digest must match.
- `writeConsumerSampleCommitment` creates `consumer-sample-commitment-<digest>.json` under the requested existing directory, exclusively (`wx`); it refuses an existing file and never touches verification state. The commitment binds the source-bound candidate, scoring/calibration, sample and declared review-only status.
- `verifyConsumerSampleCommitment` requires separately retained candidate and commitment digests, checks the file's canonical content, rebuilds the candidate and rereads its source bytes again. Changed candidate contents, mismatched expected digests, changed source bytes or changed calibration are refused.
- Neither the writer nor verifier accepts caller-supplied `auditPassed`, audit percentage, admission, no-estimate or gate flags. Both record that the audit has not been completed, nothing is admitted and nothing is gate-counted.

A matching source hash and structurally valid page locator establish identity and binding only: they do **not** prove that the cited page supports the metric, the issuer's interpretation and classification are correct, the source was time-eligible, or no estimates exist. Likewise, the commitment does not establish when the file was first created or that prior exploratory analysis did not occur. The existing four-record sample was proposed after earlier exploratory reviews and must not be described as blind or as having been precommitted before them.

## Validation and current limit

Two new tests exercise a successful synthetic write/reopen, no-overwrite behavior, unchanged state, altered candidates, wrong externally supplied pins, changed commitment and changed source bytes. The synthetic source is deliberately not a real PDF and is **not evidence**. Together, 23 targeted TypeScript tests and platform typecheck passed.

**No commitment for the actual 14-record pool was written.** The pool has not been converted into a fully selected `SnapshotRecord` set with verified per-metric and classification citations against actual accessible source PDF bytes; source interpretation and timing remain unresolved. The original PDF bytes were not independently reread here. The actual Consumer source-admission verifier, independence/admissibility resolution, and gate-specific freeze writer still need implementation. E-06 remains NOT ENTERED; no gate/state file was changed.
