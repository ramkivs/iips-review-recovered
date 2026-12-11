# Runner provenance and the W06 `-CaptureDirectory` failure — 2026-12-09

Scope: the 2026-12-09 Windows host execution of `w06-w13-host-rerun.ps1`.
W09 **PASSED**; W06 failed immediately with

```
A parameter cannot be found that matches parameter name 'CaptureDirectory'.
```

and W13 was correctly skipped because W06 did not pass.

---

## 1. Root cause of the W06 parameter mismatch

**Not a W06 contract defect.** `tools/windows/snapshot-to-live/04-w06-quote-freshness-measure.ps1`
in this branch declares the parameter and has since commit `241a0426`:

```powershell
[AllowEmptyString()][string]$CapturePackageDir = ''
[AllowEmptyString()][string]$CaptureDirectory  = ''
[AllowEmptyString()][string]$CaptureSummaryPath = ''
[AllowEmptyString()][string]$CaptureExactPath   = ''
[AllowEmptyString()][string]$OrchestrationRunId = ''
[AllowEmptyString()][string]$W09PackageDir      = ''
```

`git show c57fc3f9:...04-w06...` and `git show origin/main:...04-w06...` both contain **zero**
occurrences of `CaptureDirectory`. The same is true of the original checkout
`C:\tmp\iips-review-recovered` at its `main` line.

So the file that ran was an **older stage**, and the reason it was older is §2.

## 2. Root cause of the repository-root / worktree discrepancy

The runner hard-coded its root as a parameter **default**:

```powershell
[string]$RepoRoot = 'C:\tmp\iips-review-recovered'
```

Phase 0 then derived every stage path from that value:

```powershell
$snapshot  = Join-Path $RepoRoot 'tools\windows\snapshot-to-live'
$scriptW06 = Join-Path $snapshot '04-w06-quote-freshness-measure.ps1'
```

A window opened in the isolated worktree `C:\tmp\iips-review-recovered-arena-verify` therefore
executed the **original** checkout's scripts. The transcript printing
`C:\tmp\iips-review-recovered` was accurate, not stale: that is the tree that did the work.

Two checkouts agree only where the branch has been merged. Wherever they diverge — here at
`241a0426`, the commit that introduced the binding parameters — the run silently used the
pre-correction W06. The Pester 103/103 validated the worktree; the host run executed something
else. That is the whole failure.

## 3. Correction

### Runner

| Change | Effect |
| --- | --- |
| `-RepoRoot` default is now `''` | the root comes from `$PSCommandPath` → runner dir → `<repo>`; no literal path can leak in |
| explicit `-RepoRoot` ≠ runner's own checkout → **refuse** (`repo-root-worktree-mismatch`, `$script:abort`) | one tree's window can never execute another tree's scripts |
| Phase 0 prints runner path, runner dir, resolved root **and how it was resolved**, checkout `HEAD`, each stage's path and `SHA-256` | a transcript can no longer be ambiguous about which tree produced a package |
| every stage must resolve inside the root (`Test-StlPathUnder` → `stage-contained:<file>`) | a stray/foreign script path is a FAIL |
| stage-parameter preflight via `ParameterAst` (`w06-declares:*`, `w13-declares:*`) | an older stage becomes a **Phase 0 FAIL**, not a W06 runtime error |
| W06 re-verify also matches the recorded run id and W09 package to this run | same-run is proven, not assumed |

### W06 `04-w06-quote-freshness-measure.ps1`

- `-CapturePackageDir` is scoped: the capture is looked for **only** under `<pkg>\output\capture`;
- the resolved capture must lie **inside** that package (`capture-under-w09-package`);
- `-W09PackageDir` without `-OrchestrationRunId` is **BLOCKED** — an unidentifiable binding record
  is not evidence.

Measurement semantics are untouched: still one `POST /api/dhan/quotes` + one
`GET /api/dhan/freshness` per resolved identity, none for unresolved, no retry.

### W13 `08-w13-valuation-verify.ps1`

- explicit mode now **requires** `-OrchestrationRunId` and `-W06BindingPath`;
- the bound run id must **equal** this run's id; an **empty** recorded id is a refusal (it
  previously passed "by capture identity alone");
- the `STANDALONE_DISCOVERY` branch is unchanged and still unreachable while explicit binding is
  active.

### `STL-HELPERS.psm1`

One new exported helper, `Test-StlPathUnder` (36 → 37). The `STL-SCRIPTS.Tests.ps1` inventory
assertion (which counts exports) is updated in the same commit — that assertion is a tripwire that
is *supposed* to fire when the export set changes.

## 4. Answering the "can W06 measure from the exact capture?" question

W06 never needs the exact capture's contents. It needs the **sanitized summary** (revision /
holdings / `CONSISTENT_CAPTURE`) to prove the capture qualifies, and the exact file only for
existence, byte length and SHA-256. It measures quote/freshness through the **live IRR API**
(`/api/dhan/quotes`, `/api/dhan/freshness`), one call pair per resolved identity — so it must be
bound to *which* capture the identities came from, but it does not read that capture's
owner-bound rows. `exactCaptureContentsRead = $false` is recorded in
`output\w06-capture-binding.json` and the local-only file is never opened, printed or copied.

## 4a. Second host attempt: fixed-depth root and a missing helper import

That correction still had two defects, both visible in the next host transcript:

```
runner directory : C:\tmp\iips-review-recovered-arena-verify
repository root  : C:\tmp   (resolved from: runner-location)
checkout HEAD    : UNKNOWN
...
The term 'Test-StlPathUnder' is not recognized as the name of a cmdlet, function, script file...
```

**Fixed depth.** The runner lives *directly* in the repository root, so its own directory **is** the
root. The code still did `Split-Path -Parent $script:runnerDir` — a fixed one-level ascent — giving
`C:\tmp`. Resolution now **ascends until it finds the project marker**
`tools\windows\snapshot-to-live\STL-HELPERS.psm1`: no fixed depth, no literal checkout path, and a
runner copied under `tools\` or `scripts\host\` still resolves. No marker → empty root →
`repo-root-not-found` → abort.

**Missing import.** The runner contained **no `Import-Module` at all**. It called
`Test-StlPathUnder` in Phase 0 and the capture helpers in Phases 1–2, relying on whatever
`STL-HELPERS` was ambient in the session — here the *original* checkout's module, which predates
`Test-StlPathUnder`. That is also the same mechanism that let a pre-correction W06 run. The module
is now imported from the **resolved** root, after resolution and before the first helper call,
after removing any ambient `STL-HELPERS`, and then verified: `helpers-source` must equal the
resolved file and `Get-Command` must resolve all four helpers (`helper-available:<name>`).
Module missing, import failing, or a helper absent → abort before any stage.

**Silent `UNKNOWN`.** HEAD was read inside a try/catch that set `'UNKNOWN'` plus a WARN and carried
on. Now `git -C <resolved root> rev-parse HEAD` / `--abbrev-ref HEAD` / `--is-inside-work-tree` are
run against the resolved root, a **full 40-character SHA-1** and a real worktree are required as
fatal checks, the branch is printed, and failure aborts with *"A run whose provenance cannot be
stated is not allowed to start."*

Phase 0 order is now enforced: root resolution (no helpers used) → git identity + IRR project
structure → helper import and availability → runner and stage containment (`inside-root:*`) →
stage parameter preflight → per-stage SHA-256.

## 5. Verification performed here

| Check | Result |
| --- | --- |
| Parser, 8 target files | 6 PASS; `STL-SCRIPTS.Tests.ps1` (12 nodes at lines 433–799) and `STL-MANAGED-ENV.Tests.ps1` (2 nodes) are the known tree-sitter false positives — no error node falls in the edited regions (95–120) |
| `scripts/stl_capture_binding_assertion_check.py` | **120** assertions evaluated, 0 failures |
| `scripts/stl_w09_capture_binding_sim.py` | **PASSED 20, FAILED 0** |
| Structural contract check | every parameter the runner passes is declared by that stage; both preflight lists are satisfied; `ThetaM` is not in the W13 argument set |
| `git diff --check` | clean |
| Pester on Windows | **not run here — no PowerShell runtime in the authoring environment** |

Test count: `STL-CAPTURE-BINDING.Tests.ps1` goes from 38 to **45** `It`s, i.e. **103 → 110** for the
four-file suite. New coverage:

- `BIND-18a` runner root provenance + mismatch abort + stage containment
- `BIND-18b` stage parameter preflight
- `BIND-27a` W06 package-scoped capture, in-package proof, run-id requirement
- `BIND-33a` W13 refuses a different run id, a missing run id, or independent discovery
- `BIND-1a` regression for the real nested layout `w11-dep1-capture-20261209T130302Z-8cd9b797`
- `BIND-23`/`BIND-24` extended to the run-id and W09-package re-verification
- `BIND-18c` helper import ordering and availability (checked from the import offset, mechanically)
- `BIND-18d` real git worktree + full 40-char HEAD required; no `UNKNOWN` fallback; branch printed
- `BIND-18a` rewritten from the old fixed-depth assertions to the marker-ascending contract

## 6. What this page does NOT claim

- No Windows PowerShell/Pester host acceptance: the suite has **not** been re-run on the host.
- No W06 or W13 acceptance. W09's PASS is unchanged evidence from the earlier run.
- No publish, manifest seal or acceptance declaration.
- W20 remains **BLOCKED / `THETA_M_UNESTABLISHED`**; no `-ThetaM` is supplied anywhere.
- IPD, the managed-startup scripts, services, credentials and env files were not modified; IPD is
  referenced as a path only.

## 7. Next host step (do not run until reviewed)

Working directory — the **worktree that contains this commit**:

```
cd C:\tmp\iips-review-recovered-arena-verify
git log --oneline -1        # expect the commit containing this correction
```

Then, with the managed-startup window open (IPD daemon on 127.0.0.1:8791, IRR API on :8787):

```
powershell.exe -NoExit -ExecutionPolicy Bypass -File .\w06-w13-host-rerun.ps1
```

Run Windows Pester first (§8), and only then the rerun. Do **not** pass `-RepoRoot` unless you
intend to run a different checkout's runner — it is now
refused when it disagrees with the runner's own location. The first lines printed must show
`runner path` / `RepoRoot (resolved from: runner-location)` / `checkout HEAD` matching this
worktree, plus `w06-declares:CaptureDirectory  CHECK PASS`. If `repo-root-worktree-mismatch` or any
`w06-declares:` FAIL appears, stop: nothing was executed.

## 8. Windows validation before the next rerun

From `C:\tmp\iips-review-recovered-arena-verify\tools\windows\snapshot-to-live`:

```
powershell.exe -NoExit -ExecutionPolicy Bypass -Command "Invoke-Pester -Path .\STL-CAPTURE-BINDING.Tests.ps1,.\STL-SCRIPTS.Tests.ps1,.\STL-SCRIPTS-W06.Tests.ps1,.\STL-MANAGED-ENV.Tests.ps1 -Output Detailed"
```

Required: **110 total, 110 passed, 0 failed, 0 skipped**, no `BeforeAll/AfterAll` failure. Only after
that, and from the worktree root, run `.\w06-w13-host-rerun.ps1` with no `-RepoRoot`.

Expected first lines of the rerun (all before W09):

```
runner path         : C:\tmp\iips-review-recovered-arena-verify\w06-w13-host-rerun.ps1
runner directory    : C:\tmp\iips-review-recovered-arena-verify
repository root     : C:\tmp\iips-review-recovered-arena-verify   (resolved from: runner-location)
checkout branch     : <branch>
checkout HEAD       : <40 hex characters>
  CHECK PASS  helpers-import - STL-HELPERS imported from ...\tools\windows\snapshot-to-live\STL-HELPERS.psm1
  CHECK PASS  helper-available:Test-StlPathUnder - exported by ...
```

If `repository root` is anything but the worktree, or `checkout HEAD` is not 40 hex characters, or
any `helper-available:` line is missing/FAIL, the run aborts before W09 — stop and report the
transcript; do not retry with `-RepoRoot`.
