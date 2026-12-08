# W12 `DEP-8` — IRR frontend IPD pin upgrade to IPD `main` `97c8194b…` (2026-12-08)

| Field | Value |
|---|---|
| **Document ID** | `W12-DEP8-IPD-PIN-UPGRADE-2026-12-08` |
| **Date** | `2026-12-08` |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) — consumer side of `DEP-8` |
| **Base commit** | `fef7fc8e2d332e460455e595aad7c11486a8026a` (IRR `main`, merge of PR #714) |
| **Authority** | Owner-authorised W12 outstanding-work execution (this task). Single-user; local personal use; non-production; `IIPS_LOCAL_PERSONAL_USE=1`. |
| **Subject** | Upgrade every coordinated IRR reference to the IPD `iips-production-market-data` package from `0071980f…` to the then-current IPD `main` |
| **Status** | **IMPLEMENTED AND VERIFIED** (locally, full gate set). Merge to `main` via this PR; project CI on the PR is the gate-of-record for `frontend/**` + `.ci/**`. **`DEP-8` = COMPLETE** when this PR merges. |

> This record upgrades a dependency pin and corrects only the references a coordinated advance requires.
> It changes no behaviour, no vocabulary, no contract, no test expectation other than the pin constant,
> and no governance value. No IPD file was read beyond the public compare and merge metadata; no IPD
> file was written.

---

## 1. Remote state, verified before acting (2026-12-08)

| Reference | Value | How verified |
|---|---|---|
| IPD `main` (target) | **`97c8194b61a4afd27f54fcdc8ada198ca0891e83`** — merge of PR #280 (`docs(dep-7): reconcile the 68-row broker export against the 65-holding population`), merged `2026-12-08T12:45:45Z` | `git ls-remote https://github.com/ramkivs/iips-production-market-data.git refs/heads/main` |
| IPD prior pin (source) | `0071980f8d35406ea6388edd413bde597fd65dde` — IPD `main` at the W-24 pin (PR #203 merge `2026-11-26T08:19:06Z`) | `frontend/package.json` / lockfile before this change |
| Lag being closed | **198 commits** (`compare 0071980f…...97c8194b…` → `ahead_by 198, behind_by 0, total_commits 198, 300 files`) | GitHub compare API, read-only |
| IRR `main` at branch base | `fef7fc8e2d332e460455e595aad7c11486a8026a` (merge of PR #714, DEP-9 Option B IRR half) | `ls-remote …/iips-review-recovered.git refs/heads/main`; local branch fast-forwarded to it before any edit (the local branch was at `c57fc3f…`, an ancestor; the three stale tracked files were verified blob-identical to pre-PR-714 bytes and the entire rest of the tree byte-identical to `fef7fc8e…` before the reset — the two `W12-DEP1-*` untracked files were preserved and are not part of this change) |

**Compatibility audit of the 198 commits (machine-checked, 2026-12-08).** The 300 changed files are
**240 `evidence/`, 51 `docs/` (all `docs/integration/` W12 records including DEP-1/DEP-2/DEP-4/DEP-6/DEP-7/DEP-9),
7 `calendars/`, 1 `.github/workflows/d18-diagnostics-ps51.yml`, 1 `.gitattributes`. Zero `src/`, zero test,
zero `package.json`/`package-lock.json`/`tsconfig`/dependency files.** The advance is therefore
contract-neutral for the frontend consumer surface; it aligns the pin with the IPD `main` that carries
the W12 integration records. Every previously consumed `./dhan-server` and broker-import export remains
published (none was touched).

## 2. What changed

| Path | Change |
|---|---|
| `frontend/package.json` | `iips-production-market-data` pin `0071980f…` → `97c8194b61a4afd27f54fcdc8ada198ca0891e83` (the only dependency edited; broker-import `12a3d625…` and NP-04 `2e11fa3b…` **unchanged**) |
| `frontend/package-lock.json` | same advance: `packages[""].dependencies`, `packages["node_modules/iips-production-market-data"].resolved` (`git+ssh://…#97c8194b…`) and `integrity` (`sha512-CqSj1ye2hjj0r5x+pzi2R4iCOPcXMPRX7dIBv2jCgjnNV5SmuUrT17rHI4mIppsYuYERwv8GpY4D/XZ4BBpiQw==`) recomputed **by npm itself** (`npm install --package-lock-only` with a scoped userconfig carrying the already-configured GitHub credential for `codeload.github.com`; the lock diff is exactly the pin rows, nothing else) |
| `.ci/verify-ipd-pins.mjs` | `iips-production-market-data` expected commit → `97c8194b61a4afd27f54fcdc8ada198ca0891e83` (siblings unchanged) |
| `frontend/server/broker-import/brokerImportPackageConsumer.test.ts` | `EXPECTED_IPD_PIN_SHA` → `97c8194b…`; header comment extended with the new pin's provenance (no source delta; 198 commits docs/evidence/calendars/CI) |
| `frontend/server/reports/reports-persistence-integration.test.ts` | expected pin literal → `github:…#97c8194b…`; comment chain extended |
| `frontend/server/user-portfolio/userPortfolioDirectP1Integration.test.ts` | expected pin literal and lock `resolved` assertion → `97c8194b…`; comment chain extended |
| `frontend/server/market-data/dhanMarketDataTransport.ts` | authority header comment updated (pin, provenance, zero source/test/package delta) |
| `docs/OPERATOR_RUNBOOK.md` | "Network reachability to GitHub" row updated to the new pin and delta description (this runbook is a living document, not a dated record) |

**Deliberately not touched:** dated historical records and evidence mentioning the prior pin — the DHAN roadmap, the W-24 implementation evidence, the STL W14–W19 commencement assessment, the W19 independent review, the master tracker's dated entries (incl. §§16.405–16.408), `evidence/integration/w19-current-main-regression-2026-12-05/README.md`, and the `W12-DEP1-*` artifacts in the workspace root (not part of this change). Dated records state what was true at their dates; rewriting them would falsify the record, and the master tracker records this advance in §16.409 instead (by dated entry, the established convention).

## 3. Install note — the sandbox needed the runbook's documented CA workaround

The runbook (`docs/OPERATOR_RUNBOOK.md`, prerequisites table) records that a TLS-intercepting proxy makes
`npm ci` fail with `UNABLE_TO_VERIFY_LEAF_SIGNATURE` on `codeload.github.com` and prescribes
`export NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-certificates.crt`. That is what was used here — the system
CA bundle was added to Node's trust store; **no certificate validation was disabled and no verification was
bypassed** (`strict-ssl` untouched; the codeload tarball is also the tarball npm itself fetched and whose
bytes pin the lockfile `integrity`). This local capability is new relative to earlier sessions, which is why
the frontend suite could be executed locally for the first time.

## 4. Verification — exact results (this tree, Node v22.22.3 / npm 10.9.8)

| Gate | Command | Result |
|---|---|---|
| Clean install from the committed lockfile | `npm ci` (with `NODE_EXTRA_CA_CERTS` as above) | **PASS — 190 packages, 46s** (git-dependency integrity checks skipped by npm as usual for git deps; the lockfile is the source of truth) |
| Private-dependency pin consistency | `node .ci/verify-ipd-pins.mjs` | **PASS — all three pins verified** (`12a3d625…`, `2e11fa3b…`, `97c8194b…`) |
| Broker-import alias materialisation | `npm run build:broker-import` | **PASS — 214 published files materialised** to `.cache/broker-import` |
| Pin-consumer suites | `vitest run` on `brokerImportPackageConsumer.test.ts`, `reports-persistence-integration.test.ts`, `userPortfolioDirectP1Integration.test.ts` | **13/13 · 5/5 · 2/2 pass** |
| **Full frontend suite** | `npm test` | **259 files · 3,848 tests passed · 1 skipped (3,849) · 0 failed** (236.9s) |
| Client typecheck | `npm run typecheck` | **0 errors** |
| Strict replay-server closure | `npm run typecheck:replay-server` | **0 errors** |
| Strict W03 reports-inventory closure | `npm run typecheck:reports-inventory` | **0 errors** |
| Production build | `npm run build` (`tsc -b && vite build && verify:browser-bundle`) | **PASS** — browser bundle security gate passed (4 files scanned) |

Incidental observation: running the frontend suite rewrites
`evidence/iid/IID-AC-X2-ZERO-SOCKET-2026-11-06/zero-socket-{control,test}.json` (the AC-X2 probe regenerates
its evidence). Those files were **restored to HEAD** (`git checkout --`); no evidence byte is part of this
change.

## 5. Claims

| Claim | Basis |
|---|---|
| The frontend pin advances atomically and consistently | §2; proven by `node .ci/verify-ipd-pins.mjs` PASS and the full suite green locally |
| The advance is contract-neutral | §1 compare audit (zero source/test/package/dependency file changed upstream); §4 gates |
| No unrelated dependency moved | lockfile diff is exactly the two `iips-production-market-data` rows (§2); siblings byte-identical and re-verified by the pin guard |
| CI is the gate-of-record for `frontend/**` + `.ci/**` | PR carries the change; `Typecheck · Test · Build` and the Windows compatibility workflow rerun there, as they did for the prior advances |

**Not claimed.** That the installed package's bytes were hand-verified beyond npm's own fetch+pack; that
the Windows compatibility runner has yet passed on this PR (it is pending and is not declared here);
that the daemon or any live system runs the new pin; that any IPD-side record was modified; that any
W12 decision moved. `DEP-1`'s §7 list (in the `W12-DEP1-*` artifacts) still shows `0071980f…` — it is a
dated record, superseded for `DEP-8` by this document and by tracker §16.409.

## 6. Consequences

- `DEP-8` — **COMPLETE** (implemented + verified locally; merged on completion of this PR). IRR no longer
  lags IPD `main`: the consumed pin is the current IPD `main` head.
- The three private-dependency pins are again mutually consistent and CI-guarded.
- No gate, acceptance, qualification, provisioning, admission or production status moved. No IPD write.
  No vocabulary, contract, overlay, manifest, lockfile or dependency other than the primary IPD git pin
  changed.
