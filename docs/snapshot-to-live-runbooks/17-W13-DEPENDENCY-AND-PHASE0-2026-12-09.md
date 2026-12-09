# W13 dependency resolution and the Phase 0 fail-closed contract — 2026-12-09

Host run `RUN-20261209-132835-7197e6e5`: W09 PASS, W06 PASS, same-run binding PASS, **W13 FAIL**
with no valuation report. Separately, Phase 0 printed a failing check and then ran anyway.

---

## 1. Root cause — W13 module resolution

`tsx` loads `frontend/server/**/*.ts` as **ESM**, and those modules import the pinned dependency by
bare specifier:

```ts
import { … } from 'iips-production-market-data/dhan-server';
```

The specifier is **correct** and is not aliased:

| Evidence | Finding |
| --- | --- |
| `frontend/package.json` | `"iips-production-market-data": "github:ramkivs/iips-production-market-data#97c8194b…"` |
| IPD `package.json` at that commit (read via GitHub API, read-only) | exports `"./dhan-server"` → `./dist/package/src/providers/dhan/package.js` |
| `frontend/tsconfig*.json` | **no** `paths` alias for it, in any of the seven configs |
| IRR server code | 12+ import sites (`dhanMarketDataTransport.ts`, `dhanHealthState.ts`, `marketDataTransportConfig.ts`, …) |

So resolution is ordinary Node package resolution against `frontend/node_modules`. In the isolated
worktree `C:\tmp\iips-review-recovered-arena-verify`, `frontend/node_modules` **did not exist** — the
checkout had never been provisioned. `Cannot find module` is the exact, expected error for that
state. Nothing was wrong with the package, the pin, or the import.

**Runtime discrepancy (contributing, not the root cause).** The process reported Node
`v24.14.0`; the governed host runtime is `>=22.13.0 <23` and the operator's established install is
`C:\Node22\node-v22.16.0-win-x64`. A Node-major change does not itself produce *this* error (the
failure is pre-`exports`-resolution, because the directory is absent), but it is out of governance
and it is now recorded and checked rather than assumed.

### Correction (IRR side only, no IPD reads at runtime)

`tools/windows/snapshot-to-live/stl-runtime-dependency-check.mjs` — a read-only preflight that:

1. prints the Node path/version and **refuses** a major outside `>=22.13.0 <23` (exit 2);
2. requires `frontend/node_modules` (else prints the `npm ci` remedy, exit 1);
3. requires the installed package, and compares its `version` to the **pin** in
   `frontend/package.json`, reporting a *stale install from a previous pin* separately;
4. cross-checks `frontend/package-lock.json` when it records the commit;
5. scans the IRR server sources for `iips-production-market-data/<subpath>` and proves each subpath
   is **exported by the installed package** and present on disk — so a package without
   `./dhan-server` is caught here, not mid-W13.

   **Only genuine production imports count.** The first version matched any string literal that
   looked like the package specifier, in every `.ts`/`.tsx` file. On the real repository that meant:

   | Source of the false match | Reported as | Truth |
   | --- | --- | --- |
   | a `tsc --traceResolution` transcript in a **block comment** (`brokerPartialAcceptanceContract.ts`) | `dist/package/src/ui/portfolio_ui_package.d.ts@1.0.0` | prose, not an import |
   | **test files** (`*.test.ts`, `*.test.tsx` — 164 of them under `frontend/server`) | `pit`, `portfolio-ui`, `d114-non-production` | never loaded by a stage |
   | `dhanSyntheticFixtures.ts`, whose own header says "a TEST FIXTURE … used only by the server-side tests" | `dhan-server` | test-only |

   A provisioned checkout was therefore failed for a subpath no package can export. The scan is now
   restricted to production source: comments are stripped (`stripComments`), test/fixture/mock
   paths are excluded (`isNonProductionSource`), and only real import syntax is read —
   `import … from`, `import type … from`, `export … from`, a side-effect `import '…'`, and
   `import('…')`. A bare string literal, a template literal or an array entry is not an import and
   is no longer treated as one. The four genuine subpaths — **`dhan-server`, `portfolio-ui`,
   `pit`, `d114-non-production`** — are still detected, and a test asserts exactly that against the
   real checkout.

It installs, writes and repairs **nothing**, reads **no** IPD checkout, and takes no developer
absolute path. The runner invokes it in **Phase 0** and treats failure as fatal, so an
un-provisioned checkout stops the run before W09.

## 2. Root cause — Phase 0 continued after a failure

Two independent faults, and the first is the one that hid the second:

1. **The check was wrong.** It required a **root `package.json`**. This repository has none and never
   has — the IRR application manifest is `frontend/package.json` (with `frontend/package-lock.json`);
   the root holds documentation. So the check failed on every run, which is why it was easy to leave
   as a warning.
2. **It was registered non-fatally.** It was declared `Check … $false`, so it printed
   `CHECK FAIL` but never entered `$preFails`; the Phase 0 gate therefore saw zero failures and
   execution continued into W09. A FAIL line that does not stop the run is worse than no check.

### Correction

- The project-structure contract now names the **real** structure and every entry is **fatal**:

  | Marker | Kind |
  | --- | --- |
  | `tools\windows\snapshot-to-live` | directory |
  | `frontend\package.json` | file |
  | `frontend\package-lock.json` | file |
  | `tools\windows\snapshot-to-live\stl-host-verify.ts` | file |
  | `tools\windows\snapshot-to-live\stl-runtime-dependency-check.mjs` | file |

  No dummy manifest was created to satisfy a check.
- The aggregate gate is the single place that converts collected failures into an abort; it now also
  **prints the aggregated list**.
- The runner **exits non-zero** when it refuses (`$script:abort` or `$script:chainBroken`), so a
  wrapper can never mistake a refused run for a successful one. `-NoExit` still keeps the window
  open.

## 3. Tests

| Suite | Where it runs | Result obtained here |
| --- | --- | --- |
| `stl-runtime-dependency-check.test.mjs` (16 tests) | `node --test` — any Node ≥22 | **16 passed / 0 failed** |
| `w06-w13-runner-phase0.test.mjs` (9 tests) | `node --test` | **9 passed / 0 failed** |
| `STL-CAPTURE-BINDING.Tests.ps1` (Pester, extended) | Windows PowerShell 5.1 | **not run here** — no PowerShell runtime |

Both node suites were **negative-controlled**: re-introducing the root-`package.json` requirement and
`$false` fatality makes 3 of the 9 Phase-0 tests fail; the dependency suite fails on missing
`node_modules`, a stale pin, a package without `./dhan-server`, and a non-read-only preflight.

Pester coverage added inside existing `It`s (no test added or removed; the suite stays at its
current count): `BIND-18a` now pins the real project contract, its fatality, the abort gate and the
non-zero exit; `BIND-18b` now pins the dependency preflight and that it precedes `& $scriptW09`.

## 4. Runtime / dependency prerequisites

1. **Node 22.13.0–22.x** — e.g. `C:\Node22\node-v22.16.0-win-x64`; confirmed by the preflight.
2. **`cd frontend && npm ci`** in the *isolated worktree* — the pinned tarballs come from GitHub;
   IPD stays read-only and no local IPD path is used at runtime.
3. Nothing else. No daemon or API is contacted by W13.

## 5. What is NOT claimed

- W13 has **not** been re-run on the host; no W13 or valuation acceptance is claimed.
- No Windows Pester result is claimed from this environment.
- No IPD write, no managed-startup change, no `.env` read, no publish, no manifest seal.
- No `-ThetaM`. W20 remains `BLOCKED / THETA_M_UNESTABLISHED`.

## 6. Next host step (after the Pester gate passes)

```
cd C:\tmp\iips-review-recovered-arena-verify\frontend
npm ci
cd ..
node tools\windows\snapshot-to-live\stl-runtime-dependency-check.mjs --check
```

Only when that prints `runtime-dependency preflight PASSED` should the orchestrated run be attempted
(`.\w06-w13-host-rerun.ps1`, no `-RepoRoot`), and Phase 0 must now show
`CHECK PASS dependency-preflight` before W09 starts.
