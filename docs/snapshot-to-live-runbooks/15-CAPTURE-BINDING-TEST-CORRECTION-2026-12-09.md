# STL capture-binding test correction — 2026-12-09

Scope: the 12 host Pester failures reported from the Windows PowerShell 5.1 / Pester 5.7.1
verification run — `103 total, 91 passed, 12 failed, 0 skipped`, all 12 in
`tools/windows/snapshot-to-live/STL-CAPTURE-BINDING.Tests.ps1`
(`BIND-18 … BIND-26`, `BIND-24a`).

**This page records one test-suite defect, not twelve product defects.** No production script was
changed in this correction, no assertion was removed, and none was weakened.

## 1. Root cause of the 12 failures

One cause. The suite resolves the orchestration runner from `$PSScriptRoot`:

```
<repo>\tools\windows\snapshot-to-live\STL-CAPTURE-BINDING.Tests.ps1
<repo>\tools\windows\w06-w13-host-rerun.ps1          <- 2 hops: WRONG, does not exist
<repo>\w06-w13-host-rerun.ps1                        <- 3 hops: correct, the real file
```

The original code walked two `..` hops, so `$script:Runner` did not exist. The read was
`Get-Content … -ErrorAction SilentlyContinue`, which turned the missing file into
`$script:RunnerText = ''`. Every static assertion then evaluated against an empty string:

| Assertion shape | Result on empty text |
| --- | --- |
| `Should -Match '<literal>'` | fails — 11 of the 12 failures |
| `Should -Not -Match '<literal>'` | **passes vacuously** (silently checking nothing) |

The vacuous passes are the more serious half of the defect: the suite looked like it was testing
the runner when it was testing nothing. Both halves are now impossible — see §3.

BIND-24a was in the same block and failed for the same reason, not separately.

### Two further defects, in the same file

**BIND-31a — double-quoted needles.** `IndexOf("… $obs …")` interpolates: PowerShell expands
`$obs` (unset at test time) to `''`, so the needle became
`if ([string]::IsNullOrWhiteSpace()) {  = '' }` and the search returned `-1`.

The implementation was **already correct** and does not need changing:

```powershell
$obs = '' + $obs
if ([string]::IsNullOrWhiteSpace($obs)) { $obs = '' }
if ($obs -ne '' -and -not (Test-Path -LiteralPath $obs -PathType Container)) {
  Add-StlCheck -Id 'observations-dir-exists' -Ok $false -Detail (...) -Checks $checks
  $result = 'BLOCKED'
  $diagnostics.Add('the supplied -ObservationsDir is not an existing directory; nothing is substituted for it')
  $obs = ''
}
if ($obs -ne '') {
  $obsQuoteFiles = @(Get-ChildItem -LiteralPath $obs …)
}
```

Ordering in `08-w13-valuation-verify.ps1` (byte offsets, verified): guard `15670` →
`observations-dir-exists` FAIL `15817` → BLOCKED reason `16055` → `$obs = ''` `16113` →
guarded `Get-ChildItem` `16157`. A non-directory path can never reach `Get-ChildItem` and is never
replaced by the standalone "newest observations" discovery.

**BIND-32 — double-quoted regex.** `"if \(\$bindingMode -eq 'STANDALONE_DISCOVERY'\) …"` had two
problems: `$bindingMode` and `$exact` were expanded away, and only `\$` was escaping. The pattern
matched nothing. Two `IndexOf` ordering needles in the same test had the same expansion defect.

## 2. What changed

`tools/windows/snapshot-to-live/STL-CAPTURE-BINDING.Tests.ps1` (test file only):

1. **Three-hop resolution**, with `[System.IO.Path]::GetFullPath`, and a loud `throw` on each of:
   empty `$PSScriptRoot`; resolved path not a leaf (`<expected path; PSScriptRoot=…>` in the
   message); read-back text empty or whitespace.
2. **No `-ErrorAction SilentlyContinue` on contract reads any more.** Missing files throw.
3. **No helper functions declared inside `BeforeAll`.** Pester 5 runs `BeforeAll` in a child
   scope, so a function declared there is not reliably visible from an `It` block — this was the
   second latent trap in the file. Reads are inline, and the fixture factory is a file-scope
   `$script:` scriptblock invoked as `& $script:NewCaptureFixture …`, which is exactly the pattern
   the host-proven `STL-SCRIPTS-W16.Tests.ps1` already uses (`& $script:NewReport …`).
4. **All needles literal.** Every `Should -Match` / `IndexOf` / `[regex]::Escape` pattern in the
   file is now single-quoted, so nothing is interpolated before Pester sees it. Repo-wide check:
   no interpolating pattern remains in any `STL-*.Tests.ps1`.
5. **BIND-31a strengthened** (not weakened): it now asserts the full fail-closed chain — the FAIL
   check, BLOCKED-before-scan ordering, and that the rejected path is cleared before a scan that
   is itself inside `if ($obs -ne '')` — instead of only naming the check id.
6. **`$script:W06Text` / `$script:W13Text` reads** throw on missing/empty too, so the same failure
   mode cannot recur in the W06/W13 contract block.

`scripts/stl_capture_binding_assertion_check.py` (new, non-host):
statically evaluates every evaluable `Should -Match` / `IndexOf` assertion in the suite against the
three real contract files (`w06-w13-host-rerun.ps1`, `04-w06-quote-freshness-measure.ps1`,
`08-w13-valuation-verify.ps1`). It **fails** on a two-hop runner walk and on any pattern that
interpolates a variable, so the two original defects cannot come back unnoticed.

## 3. Why BIND-31's W13 parameter list was left alone

`CapturePackageDir`, `CaptureSummaryPath` and `W09PackageDir` do **not** appear anywhere in
`08-w13-valuation-verify.ps1` (0 occurrences each). They are W06 parameters, and BIND-27 is the
test that asserts them against W06 — which it does, correctly. BIND-31's own list is the six
explicit same-run W13 inputs (`CaptureExactPath`, `CaptureDirectory`, `ObservationsDir`,
`W06CoverageReportPath`, `W06BindingPath`, `OrchestrationRunId`), which is exactly what the
runner passes:

```powershell
$w13Args = @{ EvidenceRoot; IrrRoot; IpdRoot; CaptureDirectory; CaptureExactPath;
              ObservationsDir; W06CoverageReportPath; W06BindingPath; OrchestrationRunId }
```

So the test was right and the evaluator was wrong: it attributed BIND-27's loop to the current
assertion's target file. Fixed in the evaluator (target-file mapping), not in the test.

## 3a. Second host run: 89/14 — the fixture factory was created in the wrong phase

The corrected file was run on the host and returned `103 total, 89 passed, 14 failed` with a
`BeforeAll/AfterAll` failure in `Same-run binding record`. Ten of the failures were one error:

```
RuntimeException: The expression after '&' in a pipeline element produced an object that was not
valid. It must result in a command name, a script block, or a CommandInfo object.
   BIND-1 (120), BIND-3 (145), BIND-4 (155), BIND-7 (181), BIND-8a (193), BIND-8 (208),
   BIND-9 (229), BIND-10 (240), BIND-11 (249), Same-run setup (274)
```

Cause: the fixture factory had been moved to **file scope** (`$script:NewCaptureFixture = { … }`).
A file-scope assignment is evaluated during Pester's **Discovery** phase. The `$script:` scope an
`It` block sees is the **Run**-phase script scope, which never received that variable, so
`& $script:NewCaptureFixture` got `$null`.

The same run explains the other half of the picture: the static-contract tests that had been failing
before started passing, because the top-level `BeforeAll` (Run phase) *does* publish `$script:`
state to `It` blocks. One phase mistake, both symptoms.

`STL-SCRIPTS-W16.Tests.ps1` works because it builds `$script:NewReport` **inside** `BeforeAll`.
That is the form now used here.

### Also fixed, all test-harness only

| Item | Change |
| --- | --- |
| Factory creation | moved into the top-level `BeforeAll`, guarded by an `-isnot [scriptblock]` throw and a create-and-remove probe fixture, so a future move back to file scope fails **once**, loudly |
| Module provenance | imported by absolute path with `-Force -DisableNameChecking`; `BIND-1` asserts `StlModule.Path` equals `$script:HelpersPath`, so a stale `STL-HELPERS` on `PSModulePath` cannot be tested silently |
| `$PSScriptRoot` in `It` | not relied on — the path is captured in `BeforeAll` |
| Cleanup | per-`Describe` and guarded by `Test-Path`; `W09` no longer depends on a process-wide env var; no file-scope `AfterAll` runs after a thrown `BeforeAll` |
| Fixture JSON | the local-only fixture was written as `'{"note":"…"}'`; PowerShell has **no backslash escapes**, so the file held literal `\"` and was invalid JSON while BIND-13 computed a real SHA-256 over it. Now built with `ConvertTo-Json` |

No test was added, removed, skipped or converted to static-only: still 38 `It`s (103 across the four
files), all `BIND-1 … BIND-35`, `BIND-31a` and `BIND-32` intact, and the exact-capture marker
confidentiality checks unchanged.

## 4. Verification actually performed here

| Check | Result |
| --- | --- |
| Parser, `STL-CAPTURE-BINDING.Tests.ps1` | PASS, 0 error/missing nodes |
| Parser, `STL-SCRIPTS-W06.Tests.ps1`, `STL-HELPERS.psm1`, `04-w06`, `08-w13`, `w06-w13-host-rerun.ps1` | PASS |
| Parser, `STL-SCRIPTS.Tests.ps1` (15 nodes), `STL-MANAGED-ENV.Tests.ps1` (2 nodes) | pre-existing tree-sitter false positives only (long argument lists; a valid `['\"](User\|Machine)['\"]` regex literal). Neither file is touched by this correction. |
| `scripts/stl_capture_binding_assertion_check.py` | 83 assertions evaluated, **0 failures** |
| Negative control 1: re-introduce the two-hop walk | caught (`path walk uses 2 ".." hops, expected 3`) |
| Negative control 2: re-introduce an interpolating pattern | caught (`INTERPOLATES a variable`) |
| Negative control 3: add a bogus W13 param to the loop | caught (`NO MATCH '\[string\]\$CapturePackageDir ='`) |
| `scripts/stl_w09_capture_binding_sim.py` | **PASSED 20, FAILED 0** |
| Pester 5.7.1 on Windows PowerShell 5.1 | **not re-run here** — see §5 |

## 5. What this page does NOT claim

- **The 103-test run has not been re-executed on the Windows host.** No PowerShell or Pester
  runtime is reachable from the authoring environment (no `pwsh`/`powershell`/`dotnet`; GitHub
  release assets need a host that is not reachable). The 91/12 split above is the *reported* host
  result for the **previous** revision of the file. Expectation for the corrected file is
  103/103, but only a host run can establish that.
- No Windows host acceptance. No production readiness. No publish.
- **W20 remains BLOCKED / `THETA_M_UNESTABLISHED`.** The runner never passes `-ThetaM` to W13, and
  a W13 PASS still does not establish thetaM.
- The exact owner-bound capture is never read by the suite or the runner beyond stat/hash/path;
  it stays LOCAL-ONLY and unparsed.

## 6. Unchanged by design

W06 measurement semantics, W13 valuation rules, thetaM/thetaF/thetaA, the maximum observation age,
the D3 switch, the unit multiplier, the fail-closed checks, the IPD repository, the managed-startup
scripts, services, credentials and `.env.local`. The orchestration runner's argument set is
unchanged: same-run binding, revision validation and fail-closed behaviour are untouched.
