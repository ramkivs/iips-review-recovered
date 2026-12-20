# Evidence linkage experiment and additional route tests

## Offline synthetic evidence flow

`banking_evidence_flow_candidate.py` composes the previous test-only quarter selector, eight-field checks and local source-integrity checker. For a selected period it looks up the selected filing and each supplied field by source ID in a caller-supplied manifest, rejects absent or duplicate IDs, checks each field's declared digest and availability timestamp against its own manifest, and verifies matching local bytes. Multiple sources per quarter are permitted only through their own manifests and independent timestamps. Multiple already-public filing revisions still refuse rather than silently choosing; a future revision is not used. This **does not fetch or admit sources, execute the Banking engine, persist, or route results**.

`SYNTHETIC_LINKAGE_ONLY` means caller-supplied fictional records, local bytes and metadata agree structurally. It does not verify the origin, truth of publication time, permission reference, source-to-cell extraction, denominator, approved methodology, identity, completeness of the upstream feed or validity of a quarter. The filing carries a source ID and time, not an independently signed file hash. Manifests are caller-supplied, their permission references are not authorizations, and the filesystem experiment is not hardened for TOCTOU or resource attacks. Input evidence booleans remain assertions. This is a design spike, not a deployment candidate without a substantially stronger trust boundary.

Eight new tests use temporary fictional files and exercise matching, modified bytes, missing/ambiguous manifests, changed digest/time, absent permission reference, future/already-public revisions, separate source binding, mixed scopes and missing fields. Run:

`PYTHONDONTWRITEBYTECODE=1 python -m unittest -v test_banking_evidence_flow_candidate`

8/8 pass. With the five prior Python suites: **47/47** pass.

## Additional frontend route coverage

Ran the existing frontend `iidWi2Discovery.test.ts` and `holdingDisposition.test.ts`: **67/67** pass (36 + 31), after the previous four focused suites' 44/44. This exercises existing discovery and holding-disposition behavior in test contexts, not an actual owner's portfolio or a live HDFC assessment. Additional source trace confirms `executive-transport.ts` mounts the read-only holding identity route and provides owner-bound holdings, but the non-test frontend source search still finds no direct call to `executePortfolioEngines`. Identity, disposition and execution remain distinct paths; a successful identity route is not an executed Banking score.

## Remaining work

Establish an authorized, versioned, timestamped source and verify its field definitions, actual HDFC identity and owner binding; design a governed integration between verified evidence, quarter selection, qualification, execution, persistence and display. Test production-grade security, chronology and cross-sector regressions. P2 remains BLOCKED and P3 IN PROGRESS; no scoring policy or live behavior changed.
