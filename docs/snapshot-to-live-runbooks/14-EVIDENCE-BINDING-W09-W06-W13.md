# W09 → W06 → W13 same-run evidence binding

**Status:** implemented in IRR; **automated tests only** — the real Windows host sequence has NOT been
re-executed by this change. Nothing here claims host acceptance, W20 acceptance or production readiness.

## 1. Why this exists

On 2026-12-09 the orchestration runner `w06-w13-host-rerun.ps1` completed Phase 0 and W09
(`G:\IIPS-Evidence\snapshot-to-live\06-W09\STL-06-W09-20261209T111208Z`,
`ManifestVerifyOk: True`, no failed checks) and then reported the capture summary and the exact capture
as **missing**, skipping W06 and W13.

Root cause: the runner built paths **directly under the package's `output\capture`**:

```
<W09 pkg>\output\capture\SANITIZED-SUMMARY\w11-dep1-capture-summary.json
<W09 pkg>\output\capture\LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json
```

The capture CLI (`frontend/server/user-portfolio/capture/capture-owner-bound-portfolio.ts`) creates a
**dynamically named child directory** per run and writes both artifacts *inside* it.

## 2. The real W09 capture layout

```
<W09 package>\                              e.g. STL-06-W09-20261209T111208Z
  result.json
  output\
    capture-run.log
    capture\
      w11-dep1-capture-20261209T111212Z-0956c6b6\        <- dynamic: stamp + capture-id prefix
        SANITIZED-SUMMARY\
          w11-dep1-capture-summary.json                   publishable summary
          w11-dep1-capture-summary.md                     rendered from the summary only
        LOCAL-ONLY-DO-NOT-PUBLISH\
          exact-owner-bound-portfolio-capture.json        HOST-ONLY: portfolio contents
          README.txt
```

Two consequences that the correction had to encode:

* a fixed path under `output\capture` never resolves;
* the directory name is **not** predictable, so "newest match anywhere on the evidence root" is the only
  alternative to a scoped rule — and that rule pairs evidence from different runs.

## 3. Deterministic capture discovery rule

`Find-StlW09CaptureDirectory -CaptureRoot <capture root>` (in `STL-HELPERS.psm1`):

1. Only the given capture root is searched — for the orchestrated run that is **that run's**
   `<W09 pkg>\output\capture`; the evidence root is never scanned recursively for it.
2. The root itself is checked first (it may *be* the capture directory); if it qualifies, children are
   not searched.
3. Otherwise only **direct children** are examined. A child is a candidate only when it contains
   **both** `SANITIZED-SUMMARY\w11-dep1-capture-summary.json` **and**
   `LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json`.
4. Exactly one candidate → resolved. **Zero** → `NO_CAPTURE_CANDIDATE` (with the incomplete candidates
   named). **Several** → `AMBIGUOUS_CAPTURE`. Missing root → `CAPTURE_ROOT_MISSING`. Every non-OK case
   is fail-closed: the run stops before W06.

The resolve result carries the capture directory, the sanitized summary path and the exact capture path.
The exact capture's **contents are never read**: only existence, byte length and SHA-256.

## 4. Revision gate

`Test-StlCaptureSummaryRevision -SummaryPath <summary> -MinRevision 5` reads **only** the sanitized
summary and requires `outcome = CONSISTENT_CAPTURE` and `portfolio.revision >= 5`
(`REVISION_BELOW_MINIMUM`, `SUMMARY_NOT_CONSISTENT`, `SUMMARY_MISSING`, `SUMMARY_UNREADABLE`,
`SUMMARY_REVISION_MISSING`, `SUMMARY_REVISION_UNREADABLE` otherwise).

## 5. Explicit same-run binding

### W06 — `04-w06-quote-freshness-measure.ps1`

New **optional** parameters (empty defaults keep the historical standalone invocation working):

| parameter | meaning |
| --- | --- |
| `-CapturePackageDir` | `<W09 pkg>`; the capture is resolved under `<pkg>\output\capture` |
| `-CaptureDirectory` | the `w11-dep1-capture-*` directory itself |
| `-CaptureSummaryPath` / `-CaptureExactPath` | must belong to the resolved directory, else BLOCKED |
| `-OrchestrationRunId` | recorded in the binding file; proves same-run provenance |
| `-W09PackageDir` | recorded provenance (never modified) |

When either of the first two is supplied, **discovery is not used** and an invalid/ambiguous capture is
`BLOCKED`. When both are supplied they must resolve to the *same* capture. With no explicit capture the
old convenience behaviour (newest `06-W09` / `02-W03` / `01-W02` package's capture) is kept, still
fail-closed.

W06 writes `output\w06-capture-binding.json` (`iips.stl.capture-binding/v1`): capture directory, summary
path, exact-capture path, byte length, **SHA-256**, revision, capture id, portfolio, asOf and the run id.
Measurement semantics are unchanged: one quote + one freshness per resolved identity, no retries, no
refreshes, no fan-out, no calls for unresolved identities, response bodies preserved.

### W13 — `08-w13-valuation-verify.ps1`

`Find-NewestDir` / `Find-NewestFile` search recursively under `<EvidenceRoot>\snapshot-to-live` and are
**independent**, so a standalone run could pair the newest capture with observations from another run.
New optional parameters:

`-CaptureExactPath`, `-CaptureDirectory`, `-ObservationsDir`, `-W06CoverageReportPath`, `-W06BindingPath`,
`-OrchestrationRunId`.

If **any** of them is supplied, mode is `EXPLICIT_SAME_RUN_BINDING` and **no discovery happens at all**:

* every supplied path must exist (partial sets are listed as missing, not silently ignored);
* the exact capture must be the one inside the supplied capture directory;
* the observations directory and the W06 identity-route response must live in the same W06 package
  `output` as the binding record;
* the binding record must name exactly that capture directory, exact capture and summary, and its
  recorded SHA-256 must still match the file on disk (`Test-StlSameRunCaptureBinding`);
* with `-OrchestrationRunId`, the run id recorded by W06 must equal it.

Any mismatch → `BLOCKED`; no capture or observations directory is substituted from another run. The
package records `output\w13-evidence-binding.json` (mode, paths, run id). The captured-identity
association checks (`observations-bound-to-capture`, `CAPTURED_IDENTITY_MISMATCH`, …) are unchanged — a
successful `npx` exit is never treated as binding evidence. Standalone behaviour (no explicit paths) is
preserved and labelled `STANDALONE_DISCOVERY`.

## 6. The orchestrated flow after the correction

```
Phase 0  prerequisites + managed-startup environment bridge (unchanged, fail-closed)
Phase 1  W09 into a fresh package -> resolve ONE capture directory (scoped) -> revision >= 5
                                   -> record capture dir / summary / exact path, run id
Phase 2  W06 with -CaptureDirectory/-CaptureSummaryPath/-CaptureExactPath
              -OrchestrationRunId -W09PackageDir
         -> PASS + boundary 2x + summary -> runner re-verifies w06-capture-binding.json
Phase 3  W13 with -CaptureDirectory -CaptureExactPath -ObservationsDir
              -W06CoverageReportPath -W06BindingPath -OrchestrationRunId   (no -ThetaM)
Phase 4  W20/thetaM report only (unchanged; thetaM stays UNESTABLISHED / W20 BLOCKED)
```

Order, `DHAN_PORTFOLIO`, the `AsOf` parameter, `MinRevision 5`, the quote-consumption boundary, secret
handling/environment restoration and the absence of `-ThetaM` are unchanged.

## 7. LOCAL-ONLY handling of the exact capture

The exact owner-bound capture (`LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json`)
holds portfolio contents. Across the whole correction it is only ever:

* **stat-ed** (existence, byte length) and **hashed** (SHA-256) for binding;
* **named** in the run output as `LOCAL-ONLY, present on this host (contents never read by this script)`;
* **passed by path** to W13, which hands it to `stl-host-verify.ts` — the only consumer, on this host.

It is never parsed by PowerShell, printed, copied, published, committed or attached. Tests assert that
synthetic marker content never appears in any diagnostic.

## 8. Tests: automated vs host execution

Automated (Pester 5, Windows host):

```
Invoke-Pester .\tools\windows\snapshot-to-live\STL-CAPTURE-BINDING.Tests.ps1   # 42 tests (BIND-1..35, BIND-8a, BIND-24a, BIND-31a)
Invoke-Pester .\tools\windows\snapshot-to-live\STL-SCRIPTS.Tests.ps1          # package rules, 17 executables, 36 helpers
Invoke-Pester .\tools\windows\snapshot-to-live\STL-SCRIPTS-W06.Tests.ps1      # W06 contract incl. optional binding params
Invoke-Pester .\tools\windows\snapshot-to-live\STL-MANAGED-ENV.Tests.ps1      # environment bridge (unchanged)
```

A portable port of the four helpers' decision logic (`scripts/stl_w09_capture_binding_sim.py`,
20/20) checks the same decision table on any machine with Python, without a PowerShell engine.

These prove discovery, rejection, revision gating, binding acceptance/refusal, the runner's explicit
wiring and the absence of secret/exact-capture leakage in code. **They do not execute W09/W06/W13 and are
not host acceptance.** Host acceptance requires the real sequence on the owner's Windows machine
(`powershell.exe -NoExit -ExecutionPolicy Bypass -File .\w06-w13-host-rerun.ps1`), and remains subject to
the W20/thetaM gate (BLOCKED / `THETA_M_UNESTABLISHED`).

## 9. Boundaries preserved

IPD (`H:\IIPS\iips-production-market-data`), `windows-setup\03-Start-IipsServers.ps1` and
`Iips-Common.ps1` are untouched (read-only path checks only). No service is started or stopped, no
`.env.local` is inspected, no credential is persisted or printed, and the two committed W06 target files
(`04-w06-quote-freshness-measure.ps1`'s measurement logic, `STL-SCRIPTS-W06.Tests.ps1` contract) keep
their rules.
