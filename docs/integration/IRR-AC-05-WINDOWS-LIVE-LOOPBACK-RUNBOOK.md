# IRR-AC-05 — owner Windows live-loopback execution

**Status: NOT SATISFIED.** Prepared, not executed on Windows. This procedure does not itself constitute acceptance. IRR-AC-05 requires **all IRR CI, CAP-03 and Windows checks to pass, plus a Windows loopback E2E between live `serving.iips_serve` over M2 and the IRR Node server** (approval record §2.1). A successful capture is only one input to independent evidence review.

## Before beginning

Use Windows PowerShell 5.1 or PowerShell 7 on the Windows custody host, in the **existing managed-startup operator environment**. Never paste credentials into the shell, command line, transcripts, issue comments, logs, or evidence. Do not turn on a transcript. Do not change the existing startup mechanism or repeat its unrelated credential provisioning. The same EquiCore transport token must be inherited by both processes and the capture shell. The capture reads its value only in memory; it never prints it. If absent, use the owner's existing secure startup mechanism to supply this one transport setting, without disclosing it. Do not proceed with different tokens.

Have the IRR checkout containing this runbook and `tools/windows/irr-ac-05/Capture-IRR-AC-05.ps1`, the EquiCore checkout with `src/serving/iips_serve.py`, Python 3, Node/npm, Git, the qualified physical `i4-20261008-M2` package and its already-built serving and ISIN index state. These are local, personal-use assets; the package remains untouched. The EquiCore repository's `docs/implementation/D40B_WINDOWS_M2_SMOKE_RUNBOOK.md` documents paths, `python -m serving verify --package ... --m2`, and index prerequisites. Reuse the existing state; do **not** delete or rebuild it as part of this procedure. If missing/stale, stop and use the existing authorized managed recovery procedure, not fixtures.

Pick a **real known M2 row**, with its valid ISIN, series, a date/range containing that row, and the corresponding IRR canonical `companyId`. The IRR security ID is `ISIN:<ISIN>:<series>` with `NSE_EQ`. The TCS or any other specimen must be checked against the owner's real M2/identity records; a test-fixture identity or invented date is not evidence. A zero-row response is not success. Capture is paged to 100 rows; choose a short interval.

From the IRR checkout in the managed operator window, begin with:

```powershell
notepad .\docs\integration\IRR-AC-05-WINDOWS-LIVE-LOOPBACK-RUNBOOK.md
```

Record both repositories' `git rev-parse HEAD`; review local modifications with `git status --short` privately. Do not reset or overwrite changes. Establish that the running servers use these same checkouts/revisions; `listeners.json` alone does not prove this. A dirty source checkout or mismatch requires recording exact safe file hashes and a reviewer disposition; do not represent a commit as the running bytes. Script hashes core source files. Record Node/Python versions and the checked commit in the private owner note described below. Verify the existing frontend dependencies/build in accordance with the repository's `frontend/package.json` (`npm run typecheck:replay-server`, `npm run build` from `frontend`; build includes browser-bundle verification). These may change generated files: inspect first and preserve existing work. If dependencies are absent, use the existing managed installation process; `npm ci` can replace `node_modules`, so do not run it over an environment that must be preserved without owner approval. Record commands, exit codes, revision and sanitized output; a build or dependency failure is a blocker.

## 1. Start or connect to the real processes

Keep the startup windows open and their logs private. Never print command lines, environment dumps, authorization headers or raw credentials. Do not attach to an unknown occupant of either port. Confirm process identity, source checkout, state and M2 package through the owner's existing managed startup and safe startup log. The capture records listener PID, process name, executable path and start time, not command lines. If using already-running services, confirm both were started with the current intended configuration; setting an environment variable in the capture shell does **not** reconfigure an already-running server.

- EquiCore must be `serving.iips_serve`, not `src/ui/serve.py` or a test fixture, bound to `127.0.0.1:8614`, pointing to the physical M2 package and its matching state. If not already running, in a managed window with the transport token inherited, use the actual local paths:

  ```powershell
  Set-Location <EquiCore-checkout>
  $env:PYTHONPATH = (Join-Path (Get-Location).Path 'src')
  python -m serving.iips_serve --package <actual-M2-package-path> --state <actual-M2-state-path> --bind 127.0.0.1 --port 8614
  ```

  Replace angle-bracket placeholders with quoted local paths. The token is inherited via `IIPS_EQUICORE_TRANSPORT_TOKEN`; never use `--token` or write it to the command line. Startup must remain running, with the package/manifest identity reported. The server loads existing indices and refuses invalid state. Do not use the old smoke runbook's token example or index deletion steps.
- In the **managed IRR startup environment**, ensure `IIPS_EQUICORE_BASE_URL` is `http://127.0.0.1:8614` and `IIPS_EQUICORE_TRANSPORT_TOKEN` is the same inherited secret. If starting rather than connecting to the existing IRR server, retain managed startup settings and run the repository entry point:

  ```powershell
  $env:IIPS_EQUICORE_BASE_URL = 'http://127.0.0.1:8614'
  Set-Location <IRR-checkout>\frontend
  npm run server:dev
  ```

  Default IRR listener is `127.0.0.1:8787`; an existing `EXEC_TRANSPORT_PORT` may change it. Stop if another process occupies the port; do not kill unrelated processes. Use the actual IRR port below. Server start may load existing env files via the repository script; do not inspect or capture their contents.

## 2. Capture on Windows

In the same managed environment (the token must be inherited here too), from IRR root:

```powershell
$ec = Read-Host 'EquiCore checkout path'
$m2 = Read-Host 'Qualified M2 package path'
$state = Read-Host 'Existing M2 state path'
$company = Read-Host 'Actual IRR canonical companyId'
$isin = Read-Host 'Known valid M2 ISIN, uppercase'
$series = Read-Host 'Known M2 series, uppercase'
$from = Read-Host 'First date YYYY-MM-DD'
$to = Read-Host 'Last date YYYY-MM-DD'
.\tools\windows\irr-ac-05\Capture-IRR-AC-05.ps1 -EquiCoreRoot $ec -M2Package $m2 -M2State $state -CompanyId $company -Isin $isin -Series $series -FromDate $from -ToDate $to -IrrPort 8787
```

Use the actual port instead of `8787` if configured. Full `serving verify --m2` reads approximately 21 GB and may take time. Script refuses to proceed unless full verification reports the pinned manifest `e7c7e4c8271f3a1c8ef42d76b926fe048a8997a342c92d89819eecd79e73b9dc`; both live health responses must report that identity. It sends authenticated direct EquiCore health/bars and unauthenticated loopback IRR health/historical requests, captures sanitized request metadata and JSON responses, checks HTTP 200, compares the direct digest/header with IRR's independently verified digest, M2 provenance, nonempty rows and row provenance/close. IRR's own transport verifies the canonical digest; SHA-256 of a whole saved response file is a different hash. It does not independently prove the listener executable's arguments, package path, or source checkout: corroborate using managed startup evidence. Any mismatch, timeout, 401/503, absent data or build/verification error is **blocked/failed**, not acceptance; preserve the directory and investigate without bypassing checks. A successful `LIVE_EXCHANGES_PASSED_REVIEW_REQUIRED` is not acceptance.

## 3. Evidence and review

Each run creates a new private `%LOCALAPPDATA%\IIPS\IRR-AC-05\LOCAL-ONLY-DO-NOT-PUBLISH\<UTC>-<random>` directory and prints its path. It never overwrites prior runs. Files: `revisions.json`, `source-hashes.json`, `listeners.json`, `m2-verify.txt`, `equicore-health-*`, `irr-health-*`, `equicore-bars-*`, `irr-bars-*` (request, response, HTTP status/timestamps and digest header), `result.json`, and `SHA256SUMS.txt` containing SHA-256 of every other file present at finalization. A failure may leave only a subset. Request intent is now written before HTTP dispatch; a request file proves intent, not that the server received it. On failure, `failure.json` records a non-secret stage, operation, phase and allowlisted exception category (a timeout-or-cancellation category does not by itself distinguish timeout from external cancellation). `SHA256SUMS.txt` deliberately excludes itself. The bodies contain real market data; keep them private and apply local access controls. Never commit raw responses or secret-bearing logs to this public repository. Review all content for tokens, other credentials, sensitive paths and third-party data before any sharing; token-only filtering cannot detect every secret. Do not share the token itself.

Create a **separate** private `owner-review.txt` alongside the capture only after checking its content is safe: UTC times; Node/Python versions; commands/exit codes of build checks; which checkout and M2 package/state each listener was started from; how the PID was associated with each managed startup; relevant *sanitized* startup/request log excerpts including service, date/time and HTTP status; and links/commit IDs/conclusions for CI, CAP-03 and Windows checks. Do not copy raw process command lines, environment values or logs before inspecting/redacting all secrets. Confirm the EquiCore access log shows the requests during capture. If logs are unavailable, state so; do not manufacture them. Capture the exact check run URLs, workflow names, head SHA and conclusions for the revision under review, including skipped/missing checks. `gh pr checks 651` shows historical PR-head results only; it does not prove checks for a different checkout. The relevant workflow definitions are `.github/workflows/ci.yml`, `cap03-p1-consolidated-windows.yml`, `cap03-revision7-irr-static.yml`, and `windows-test-compatibility.yml`; path-filtered absence is **not** a pass. Obtain applicable real check results or explicitly report the missing check as a blocker, without inventing thresholds.

After adding the reviewed note, rebuild the manifest from within that one evidence folder (do not include an existing manifest or alter older runs):

```powershell
Set-Location '<printed private evidence directory>'
Get-ChildItem -File | Where-Object Name -ne 'SHA256SUMS.txt' | Sort-Object Name | ForEach-Object { (Get-FileHash -Algorithm SHA256 -LiteralPath $_.FullName).Hash.ToLowerInvariant() + '  ' + $_.Name } | Set-Content -Encoding UTF8 SHA256SUMS.txt
```

Verify each listed file independently with `Get-FileHash -Algorithm SHA256`; record any mismatch, missing or extra files. The manifest itself is not authenticated; transfer it securely with the artifacts and preserve the original. Reviewer must compare source/process identity, M2 verification and health manifest, timestamps, actual request/response and digest, bars and provenance, logs and all applicable check results against the verbatim IRR-AC-05 criterion. Missing, failed, skipped or unreviewed evidence means **NOT SATISFIED**. Do not turn this runbook into an authorization or closure decision.
