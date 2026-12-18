# Personal, single-laptop identity handoff (offline candidate)

**Scope:** one user's personal, non-production application on one laptop; no distribution. No separate approval step is required for that scope. This is an offline candidate and handoff, **not yet installed on H:**. No H: write, service operation, HTTP/API call, or portfolio-store access was performed from this workspace.

`candidate-manifest.json` records the source and output pins, composition checks, and validation results. `PERSONAL-WINDOWS-APPLY.md` is the practical Windows runbook. The ZIP contains this candidate, the exact source triples used for replay, and copies of the Stage 2 identity wrapper/tests and process-only service-root diagnostic; it does not contain the separate S4-R3 dataset candidate.

## Selected composition

- Baseline: the re-shared H: identity triple. Its raw SHA-256 values match the previously verified copies:
  - `eligible-roster.json`: `e08bdaad2cdfaa47e2c038df9661ec626b4345c3b8d33ce39d5bfa39239c0310`
  - `listing-map.json`: `d387bc81d354a4200023d33b96dc1f3f27a2b69dbb269b07690356468940546b`
  - `corporate-actions.json`: `1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a`
- Additions: Marico and KEC source triples from the admitted evidence directories.
- Preservation: all 65 baseline issuer records, 65 securities, and 66 listing records are preserved unchanged. The baseline Infosys NSE record is retained. The separate Infosys source and its BSE listing are excluded.

## Validation performed in this workspace

- Product loader accepted the candidate: **67 issuers / 67 securities / 69 listings / 0 corporate actions**, `OPERATOR_SUPPLIED`.
- Product publisher replayed all three source triples from this package into an isolated temporary data root (`/tmp/iid-s6-3-bundle-source-replay`), not H:, at `asOf=2026-12-18`. It returned **PASS** and verified the published bytes through the existing loader.
- Declared-identifier self-probe: **136/136 resolved**, 0 unresolved, no issuer-key conflicts. This checks identifiers declared by the candidate; it does not read holdings or prove external listing evidence.
- A separate `VERIFY_ONLY --probe` replay passed at `asOf=2026-12-14` and `asOf=2026-12-18` with the same **67/67/69/0** counts and **136/136** resolutions. The packaged baseline source also replays at `asOf=2026-12-18` with **65/65/66/0** and **131/131** resolutions.
- The Windows wrapper accepts explicit expected counts and raw-file SHA-256 pins for a multi-issuer composite, and now refuses unknown target entries or a partial current-listing sidecar pair. The wrapper source-contract tests passed **39/39**. Its bundled Pester path-guard suite and a Windows execution have **not** been run in this Linux workspace.
- Latest validation for this preservation update: `npm run test:iid` **2,557 passed, 0 failed, 1 skipped**; `npm run typecheck` passed. The separate full `npm test` result (**961/961**) is from the earlier workspace validation and was not rerun for this update.

### Candidate output pins

Raw SHA-256:

- `eligible-roster.json`: `0fc31bb0f8b47e2b6a60cea6e2bece091c310325cdf9d7c651af64f7b048681c`
- `listing-map.json`: `7f71bb1b14b65020b90a94682a832fef01dca72e03be5f3b2fca1aae4a9e5eae`
- `corporate-actions.json`: `1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a`

Loader-normalized versions:

- Roster: `sha256:3797ca202e670d53f58a81cebe836c93f63fdef7b368b173b3eead1e46635ee0`
- Listing map: `sha256:76e58e5b5540ef1cf635656c8ff37ab2cbaf36d55eb7a3f2ea237ca650738daa`
- Corporate actions: `sha256:0b1d3cbfe52c62afbfabffe2a8ed66dd4a0812ca712f05e1ed9a58caa4b75819`

The earlier 70-listing estimate included the separate Infosys BSE listing; this reviewed scope has **69 listings**.

## Evidence/date boundary

`current-listing-evidence.json` (SHA-256 `172b07a501be99e493d961eadc0be08f1f2ab115ebba9d41e562c77e238aaa0`) is owner-local and remains outside this identity ZIP. The supplied Windows copy is paired with `current-listing-evidence.enabled`; the wrapper accepts only this complete pair, snapshots its raw hashes, and checks both remain unchanged across the three-file identity publication. A 304-byte owner-copied excerpt was supplied; its SHA-256 (`136323b4ab8c947f14e79671b489df5b10b4450c3dc897f4d413e38d9b8a71d3`) matches the excerpt digest recorded in the evidence JSON. The excerpt disclaims a direct exchange download, and its original retrieval time is unknown; the matching digest establishes byte identity, not independent NSE authenticity. The 2026-12-17 series claims remain excluded from the base identity candidate because they are later than its `asOf=2026-12-14`. This preservation path does not extend the evidence record's `validUntil`.

The supplied process-only report at `2026-12-18T08:17:06Z` reports listener PID 19288 on port 8787, serving tree `C:\tmp\iips-review-recovered`, `IIPS_DATA_DIR=H:\IIPS\runtime\iips-data`, and `networkRequests=0`. It resolves the listener root from process context at that capture; it does **not** verify current H: identity/dataset files. The report timestamp is later than the plan's 2026-12-14 as-of date; it is recorded as supplied, not used as a clock-confirmation gate. The earlier combined HTTP diagnostic must not be rerun.

The earlier H: report said the identity set was **65/65/66/0** and `investment/dataset/manifest.json` was absent. The newer process-only report did not recheck either directory. Recheck the H: baseline and the separate S4-R3 dataset candidate on Windows using `PERSONAL-WINDOWS-APPLY.md` before installing. The S4-R3 dataset is not included in this identity package.
