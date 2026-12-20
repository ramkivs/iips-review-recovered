# Synthetic signed-checkpoint and rollback experiment

This handoff-only test harness generates an ephemeral Ed25519 keypair and signs fictional index checkpoints. The corresponding in-memory verifier checks signature, issuer/scope/period/purpose claims and checkpoint date, chooses the latest **supplied** checkpoint eligible at EOD, verifies its pinned index and archive object, and refuses ambiguous same-day checkpoints. A signed checkpoint cannot contain a version whose asserted publication is after the checkpoint date. The archive contains only hard-coded fictional bytes; no HDFC or exchange PDF is retrieved or stored. It does not call W11, certify evidence, or score.

## Controlled results and trust limits

- Valid fixture signatures reject changed payloads and a different fixture signer; a future checkpoint is not selected and two public versions withhold.
- A signed incomplete index can still be replayed: the signature authenticates a statement under the synthetic key, not the statement's truth.
- A separately tested rollback/omission case shows that withholding a newer checkpoint allows an older, valid signed checkpoint to replay. The verifier cannot discover omitted checkpoints. Independent checkpoint distribution, chronology and completeness evidence are indispensable; a locally signed date is not an independently verified timestamp.
- Fixture signer and verifier are generated together; there is **no real trust store, approved key governance, revocation/rotation, independent timestamp, authorized producer or licensed rights**. These routines cannot make data admissible and are not a proposed production signature design. A fingerprint, source location or user-provided boolean cannot fill those gaps.
- This fixture still reports only `SIGNED_FICTIONAL_REPLAY_ONLY`, with limitations. Cell values, dates, source rights and identity remain assertions; the 135-day test policy is unapproved for live use. The real platform quarterly execution entry point remains unconditionally disabled.

Six signed-checkpoint tests plus prior archive and platform diagnostic tests: **25/25 pass**. Focused strict TypeScript no-emit check and platform typecheck pass. A first ad-hoc typecheck omitted the platform's strict/JSON options and exposed a readonly typing mismatch in this fixture; the mismatch was fixed and the check rerun with compatible options.

## Required real-source decisions

An authorized producer and independently trusted publication/version history are needed, along with key governance, timestamping or equivalent independent observation, checkpoint discovery/anti-rollback, rights for retention and use, evidence verification, issuer/holding identity, approved return methodology, and historical replay. Cryptographic signatures alone cannot establish any of those. The next meaningful producer design must remain disabled and fail closed for missing or inconsistent independent witnesses; no automatic BSE/NSE PDF storage/display follows from this test.
