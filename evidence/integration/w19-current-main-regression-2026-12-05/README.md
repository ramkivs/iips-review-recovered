# W19 — current-main regression execution (IRR side) — 2026-12-05

**Status: IRR-side regression EVIDENCE at current `main`; NOT a W19 acceptance.** Companion record:
`docs/integration/W19-INDEPENDENT-REVIEW-CURRENT-MAIN-REGRESSION-AND-IPD-HANDOFF-2026-12-05.md`.
This bundle is IRR-owned. It contains **no IPD execution evidence**; IPD-attributed results live only in IPD's own record (outstanding).

## 1. What was executed

| Field | Value |
|---|---|
| IRR commit | `c57fc3f9091e7a299726f06a1e2fdb6277d2667a` (`origin/main`, PR #702 merge); `iips-platform/` tree clean (`git status --porcelain -- src tests package.json package-lock.json` → 0) |
| Platform tests tree | `HEAD:tests` = `c50797db4340549f1683dd527c13dd1c29a151df` |
| Environment | Linux sandbox (not the Windows host); Node `v22.22.3`, npm `10.9.8`; `npm ci --no-audit --no-fund` exit 0 from the committed lockfile (public devDependencies only) |
| Manifest hashes | `package.json` `7933b393ef448b4c9eb7e112d0d21cde7b4896d3a6bf06074aa5daa746798026`; `package-lock.json` `20e626b90a3e89be58eb1df0b958b6c9a030dafdba39bcf684840db459a48a79` |
| Timestamp | `2026-12-06T05:52:05Z` (see `environment.txt`) |

## 2. Results (same two platform suites the W19 baseline ran)

| Suite | Command | Baseline `5cbfb036` (PR #609 bundle) | **Current `main@c57fc3f9`** | Log |
|---|---|---|---|---|
| IRR platform regression | `cd iips-platform && npm test` | 678 tests · 678 pass · 0 fail | **678 tests · 678 pass · 0 fail · exit 0** | `platform-regression.tap` |
| IRR platform IID | `cd iips-platform && npm run test:iid` | 1,685 · 1,685 pass · 0 fail | **1,727 · 1,726 pass · 1 FAIL · exit 1** | `platform-iid.tap` |
| Failing file, isolated | `npx tsx --test tests/investment/w05Step1Capture.test.ts` | — (file added 2026-11-28, after the baseline) | **11 tests · 10 pass · 1 fail · exit 1** | `platform-iid-w05Step1Capture-single.tap` |

**The one failure — `W05 Step 1 capture — contract v2 (2026-11-28)` › test G — "stored identity and resolver state travel side by side, divergence recorded"** (`iips-platform/tests/investment/w05Step1Capture.test.ts:217`):

- Assertion: `assert.match(helpersCode, /resolverState\s*=\s*\$item\.state/, 'served resolver state carried on the row')` against `tools/windows/W05-SCRIPT-HELPERS.psm1` (comments/strings stripped).
- Actual helper (since `9171073b`, PR #667 merged 2026-12-02 08:07Z, "fix(w05): repair fixtures and strict-mode capture"): `$resolverState = Get-W05Prop -Object $item -Name 'state'` (L557) and `$resolverReason = Get-W05Prop -Object $item -Name 'reason'` (L558). The test's literal regex expects the pre-strict-mode form `resolverState = $item.state`.
- **Classification: test-contract drift, not a product regression.** The behaviour the test guards is intact — served resolver state/reason are still carried on the row (L572–573), `DivergentRows` is still produced (L584), and the STEP1 capture still contains the `stored-identity-vs-resolver-state` divergence check. The helper moved to strict-mode-safe property access on 2026-12-02; the 2026-11-28 text-contract was not updated. The second regex (`resolverReason = $item.reason`) would fail the same way once the first is corrected.
- **Why CI did not catch it:** `.github/workflows/ci.yml` does not run the `iips-platform` suites (`npm test`, `test:iid`); only the frontend suite (`test:ci`) and typechecks run. The platform suites were last recorded at the W19 baseline (2026-11-21) and in local/host runs since.
- **Disposition:** recorded, **not fixed, under W19** — the correction is a W05-owned test change (`w05Step1Capture.test.ts` G: accept the `Get-W05Prop` form for both `state` and `reason`) and must be made, reviewed and recorded by the W05 line; W19 then re-runs `test:iid`.

## 3. Not executed in this bundle (and why)

- **Frontend full suite (`npm run test:ci` + guard):** requires the three private IPD git dependencies (`iips-broker-import#12a3d625`, `iips-np04-governed-persistence#2e11fa3b`, `iips-production-market-data#0071980f`), which cannot be installed from this sandbox. Evidence for the frontend suite at current source is the CI run on `main` (`47117344872` at `4747bdcb`, success, 0 source changes since) and the CI run on the PR that introduces this bundle (recorded in the companion record / tracker §16.390).
- **Focused W19 suites** (persistence/restart 13-file Vitest set; S4-R3): the focused set is a subset of the frontend suite (CI); S4-R3 is included in `test:iid` and passed — the only failure in the whole `test:iid` run is the W05 test G identified in §2 (see `platform-iid.tap`).
- **IPD suites:** IPD-owned; see companion record §5–§6.

## 4. Integrity

**Whitespace normalization (disclosed).** The two `test:iid` TAP files contain the failing test's verbatim `actual:` echo of PowerShell source, whose lines carry trailing whitespace. To satisfy the repository's changed-file whitespace check (`git diff --check`, enforced in CI) **trailing whitespace only** was stripped from `platform-iid.tap` and `platform-iid-w05Step1Capture-single.tap`; no other byte was altered and all TAP result lines are intact. SHA-256 of the **raw** files as emitted by `tsx --test`, before normalization: `platform-iid.tap` `98e4f7021356f398f1ece9a0b2ebe4852ed9eb1fe122efafc7ad106002fe2f65`; `platform-iid-w05Step1Capture-single.tap` `d786851babf1caf7837770b61254107923237deef58b9dda7f86f3c4127b74fb`. `SHA256SUMS` below covers the normalized files.

`SHA256SUMS` covers every file in this bundle except `README.md` and `SHA256SUMS` themselves. All logs are the raw stdout of the commands above; both stderr streams were empty (0 bytes) and were dropped after their exit codes were recorded in `environment.txt`.
