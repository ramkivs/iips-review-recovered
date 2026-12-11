# W06 → W13 rerun runbook — existing W09 revision-5 capture, verified D6 identity set

Windows PowerShell 5.1 · IRR checkout · no `-ThetaM` · no publish · no acceptance claim.

**Precondition (confirmed by the owner):** the D6 identity dataset is installed and independently verified —
65 issuers / 65 securities / 66 listings / 0 corporate actions, all three files SHA-256 PASS.

---

## 0. Set the paths once (paste this block first)

```powershell
$Irr        = 'C:\tmp\iips-review-recovered-arena-verify'
$Ev         = 'G:\IIPS-Evidence'
$Ipd        = 'H:\IIPS\iips-production-market-data'
$Portfolio  = 'DHAN_PORTFOLIO'
$AsOf       = '2026-12-09'

# The EXISTING W09 package and its ONE capture — both supplied explicitly, nothing is discovered.
$W09Pkg     = Join-Path $Ev 'snapshot-to-live\06-W09\STL-06-W09-20261209T205351Z'
$CaptureDir = Join-Path $W09Pkg 'output\capture\w11-dep1-capture-20261209T205355Z-595425f9'
$Exact      = Join-Path $CaptureDir 'LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json'
$Summary    = Join-Path $CaptureDir 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json'

# NEW, distinct run id so this W06 package can never be confused with RUN-20261209-205348-07fa666b.
$RunId      = 'RUN-' + (Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss') + '-d6reuse'

Write-Host "RunId       : $RunId"
Write-Host "CaptureDir  : $CaptureDir"
```

---

## 1. Essential preflight (4 checks, fail fast)

```powershell
# P1 — the three capture artifacts exist
@($CaptureDir, $Exact, $Summary) | ForEach-Object {
  if (-not (Test-Path -LiteralPath $_)) { throw "MISSING: $_" }
}
# P2 — exactly ONE capture directory under the package (no ambiguity)
$caps = @(Get-ChildItem -LiteralPath (Join-Path $W09Pkg 'output\capture') -Directory |
  Where-Object {
    (Test-Path -LiteralPath (Join-Path $_.FullName 'SANITIZED-SUMMARY\w11-dep1-capture-summary.json') -PathType Leaf) -and
    (Test-Path -LiteralPath (Join-Path $_.FullName 'LOCAL-ONLY-DO-NOT-PUBLISH\exact-owner-bound-portfolio-capture.json') -PathType Leaf)
  })
if ($caps.Count -ne 1) { throw "expected exactly 1 usable capture, found $($caps.Count)" }
# P3 — capture revision >= 5 and 65 holdings (sanitized summary only; the exact capture is NOT read)
#
# SCHEMA NOTE (corrected): every field lives under `portfolio`, NOT at the summary root.
#   schema   : iips.w11-dep1.owner-bound-portfolio-capture.summary/v1
#   root keys: schema, captureId, outcome, capturedAtUtc, note, portfolio
#   portfolio: revision, holdingsCountReported, holdingsArrayLength,
#              provenanceDigestPresent, provenanceDigestLength
# Reading `$sm.revision` at the root returns $null (blank), which made the old check throw
# unconditionally and fail a perfectly valid revision-5 capture.
#
# This block validates through the SAME helper W06 itself calls, so the preflight cannot drift
# from the measurement it is gating.
Import-Module (Join-Path $Irr 'tools\windows\snapshot-to-live\STL-HELPERS.psm1') -Force

$sm = Get-Content -LiteralPath $Summary -Raw | ConvertFrom-Json

# hard schema assertions: a renamed or relocated field must fail here, not silently blank later.
# Under StrictMode a missing property throws, so the portfolio check must come first.
if ($null -eq $sm.portfolio)              { throw "summary has no 'portfolio' object - not a w11-dep1 capture summary: $Summary" }
if ($sm.outcome -ne 'CONSISTENT_CAPTURE') { throw "summary outcome is '$($sm.outcome)', expected CONSISTENT_CAPTURE" }
if ($null -eq $sm.portfolio.revision)     { throw "summary carries no portfolio.revision; the revision cannot be verified" }

# revision >= 5 and 65 holdings, via the repo's own validator
$cap = Test-StlCaptureSummaryRevision -SummaryPath $Summary -MinRevision 5
if (-not $cap.Ok) { throw "capture summary rejected: $($cap.Code) - $($cap.Reason)" }
if ($cap.HoldingsCountReported -ne 65) { throw "holdingsCountReported is $($cap.HoldingsCountReported), expected 65" }
if ($cap.HoldingsArrayLength   -ne 65) { throw "holdingsArrayLength is $($cap.HoldingsArrayLength), expected 65" }

Write-Host ("P3 OK - captureId={0} revision={1} holdings={2}/{3} outcome={4}" -f `
  $cap.CaptureId, $cap.Revision, $cap.HoldingsCountReported, $cap.HoldingsArrayLength, $sm.outcome)
# P4 — the IRR API is up and the identity route is answering
(Invoke-WebRequest -Uri 'http://127.0.0.1:8787/api/health' -UseBasicParsing -TimeoutSec 30).StatusCode
```

If P4 fails, start the IRR API through the existing managed startup — **do not** edit `.env.local` or the startup scripts.

---

## 2. W06 — measure the capture, scoped to `DHAN_PORTFOLIO`

```powershell
& "$Irr\tools\windows\snapshot-to-live\04-w06-quote-freshness-measure.ps1" `
  -EvidenceRoot       $Ev `
  -IrrRoot            $Irr `
  -IpdRoot            $Ipd `
  -PortfolioId        $Portfolio `
  -AsOf               $AsOf `
  -W09PackageDir      $W09Pkg `
  -CapturePackageDir  $W09Pkg `
  -CaptureDirectory   $CaptureDir `
  -CaptureSummaryPath $Summary `
  -OrchestrationRunId $RunId
```

**Why each argument is required** (from the actual param block and binding logic):

| argument | why |
|---|---|
| `-W09PackageDir` + `-OrchestrationRunId` | the script **refuses to run** one without the other; the run id is written into `w06-capture-binding.json` and W13 verifies it |
| `-CapturePackageDir` | resolves the capture strictly under `<pkg>\output\capture` and asserts it lives inside `-W09PackageDir` |
| `-CaptureDirectory` | pins the one capture; must resolve to the *same* directory as `-CapturePackageDir` or the run BLOCKs |
| `-CaptureSummaryPath` | cross-checked against the resolved capture; it only ever **validates**, never reads the exact capture |

Do **not** pass `-CaptureExactPath`: it is optional and, if supplied, must match byte-for-byte the resolved exact path. Omitting it avoids a needless refusal and the script records the path + digest itself.

### Expected W06 PASS criteria

```
Result            : PASS
checks            : capture-inputs-agree, capture-under-w09-package, capture-summary-revision,
                    identities-route-200, capture-binding-recorded, boundary-respected,
                    rows-recorded, identity-coverage-applicable
resolved identities : 65      (was 1)
data calls made     : 130     (= 2 x 65: one POST /api/dhan/quotes + one GET /api/dhan/freshness each)
excluded out of scope: 0
```

In `output\w06-observation-summary.json`:

```
inScopeRows              = 65
identityResolvedInScope  = 65
identityCoverageApplicable = True
servedIdentityDataset.issuerCount   = 65
servedIdentityDataset.securityCount = 65
servedIdentityDataset.listingCount  = 66
requestedScope           = DHAN_PORTFOLIO
```

If `identity-coverage-applicable` is **False**, the run is **BLOCKED** (by design: `a68ff596`) and the
diagnostic names the served `rosterVersion` — that means the running API process is still serving a
different identity directory than the one D6 installed. See §5.

### ASK (B-series) — what to check, and the honest caveat

ASH's row is the one stored as `ISIN:INE491J01022:B` bound to the **NSE EQ** listing
`IN:NSE:ASKAUTOLTD:EQ:EQUITY` through the accepted D5 variant (`seriesVariantUsed: "B"`).

```
select raw['securityIdentity.series'] -eq 'B' from the served route response
  -> exactly 1 row, observationId holding:DHAN_PORTFOLIO:0006
  -> identityResolved = true, exchangeSegment = NSE_EQ, securityId = ISIN:INE491J01022:B
```

**Caveat, stated rather than assumed:** identity/venue selection for ASK is implemented and tested, but the
D01 **quote** call for that row may come back absent or stale from the provider. `PASS` at W06 does not require
a good quote — it requires 130 calls to have been **made** within the boundary. Whether ASK is `VALUED` is a
W13 question, and a missing quote correctly yields `0 VALUED` for that row rather than a fabricated one.

---

## 3. W13 — value the SAME capture from the NEW W06 package

Capture the W06 package path from the run you just completed — **do not** hard-code a timestamp:

```powershell
$W06Pkg = Get-ChildItem -LiteralPath (Join-Path $Ev 'snapshot-to-live\04-W06') -Directory |
            Where-Object { $_.Name -like 'STL-04-W06-*' } |
            Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1 -ExpandProperty FullName
$W06Out = Join-Path $W06Pkg 'output'

# prove this is the package from THIS run before W13 consumes it
$b = Get-Content -LiteralPath (Join-Path $W06Out 'w06-capture-binding.json') -Raw | ConvertFrom-Json
if ($b.orchestrationRunId -ne $RunId) { throw "newest W06 package belongs to '$($b.orchestrationRunId)', not '$RunId'" }
$W06Pkg; $b.orchestrationRunId; $b.captureDirectoryName
```

```powershell
& "$Irr\tools\windows\snapshot-to-live\08-w13-valuation-verify.ps1" `
  -EvidenceRoot         $Ev `
  -IrrRoot              $Irr `
  -IpdRoot              $Ipd `
  -CaptureExactPath     $Exact `
  -CaptureDirectory     $CaptureDir `
  -ObservationsDir      (Join-Path $W06Out 'observations') `
  -W06CoverageReportPath (Join-Path $W06Out 'identities-route-response.json') `
  -W06BindingPath       (Join-Path $W06Out 'w06-capture-binding.json') `
  -OrchestrationRunId   $RunId
```

All six are **mandatory in explicit mode**: supplying any one switches W13 out of discovery, and it then
requires `-CaptureExactPath`, `-CaptureDirectory`, `-ObservationsDir`, `-W06BindingPath` **and**
`-OrchestrationRunId` — a missing run id is a refusal, never a pass. The observations directory, the route
response and the binding record must all be siblings under `output\`, which is why they are derived from
`$W06Out` rather than typed twice.

Do **not** pass `-ThetaM`. It is an injected test parameter and is never an acceptance basis.

### Expected W13 outcome

```
Result              : PASS   (or BLOCKED — see below)
W13 report ok       : True
positions           : 65
VALUED              : ???
IDENTITY_UNRESOLVED : 0        (was 64)
W20 gate            : BLOCKED
W20 gate thetaM     : UNESTABLISHED
```

**`IDENTITY_UNRESOLVED` must become 0.** The `VALUED` count is **not** predictable from the implementation —
it depends entirely on what the market-data provider returns in this run. Do not assert it. Read
`output\w13-valuation-report.json` and report the number it contains.

---

## 4. Verification of the two packages (read-only)

```powershell
& "$Irr\tools\windows\snapshot-to-live\Verify-StlEvidenceManifest.ps1" -PackageDir $W06Pkg
& "$Irr\tools\windows\snapshot-to-live\Verify-StlEvidenceManifest.ps1" -PackageDir (Join-Path $Ev 'snapshot-to-live\08-W13\<newest STL-08-W13-*>')
```

Sanity counts straight from the new artifacts (no owner-bound data touched):

```powershell
$cov = Get-Content -LiteralPath (Join-Path $W06Out 'identities-route-response.json') -Raw | ConvertFrom-Json
$cov.identitySources.issuerCount    # expect 65
$cov.counts                         # expect observed 65, RESOLVED 65, UNMATCHED 0
($cov.items | Where-Object { $_.portfolioId -ne $Portfolio }).Count   # expect 0
```

---

## 5. What to do if `identity-coverage-applicable` is False

That is the correction from `a68ff596` working as intended: the running API process is serving a different
identity directory than the one D6 verified. Check, in read-only order:

```powershell
# what the running API actually loaded
$cov = Get-Content -LiteralPath (Join-Path $W06Out 'identities-route-response.json') -Raw | ConvertFrom-Json
$cov.identitySources | Format-List     # rosterVersion, issuerCount, securityCount, listingCount

# what D6 installed, re-read from disk
& "$Irr\tools\windows\w12-d6-diagnose-evidence.ps1"
```

If `issuerCount` is still 3, the API process is holding an identity directory other than
`C:\iips-data\investment\identity` — restart the IRR API through the **existing managed startup** so it
re-reads `IIPS_DATA_DIR` (the loader re-reads per request; there is no cache, so a restart is only needed if
`IIPS_DATA_DIR` itself points elsewhere).

---

## 6. Implementation defects found while deriving this — one fixed, one open

### 6.1 FIXED: provider signature mismatch (would have broken this exact rerun)

`createHoldingsProvider` was declared `async (portfolioId?)` while the transport invokes
`read(asOf, portfolioId)`. It therefore read **`asOf` as the portfolio id**. Shipped as-is, every scoped W06
call would have failed closed with:

```
requested portfolio 2026-12-09 is not held by the owner's active binding   (503)
```

Fixed in `b4d9524f`; regression test added that fails on the old signature with exactly that message.

### 6.2 OPEN: nothing proves the run used the verified dataset

W06 now **records** `servedIdentityDataset.rosterVersion` and **fails loud** when coverage is short, so a wrong
dataset can no longer pass silently. But with a *fully covering* roster the check cannot distinguish the
verified D6 bytes from any other set that happens to resolve all 65 holdings.

The smallest honest closing change is one optional parameter:

```powershell
[AllowEmptyString()][string]$ExpectedRosterVersion = ''    # e.g. 'sha256:…'
```

which, when supplied, adds a check comparing it to `identitySources.rosterVersion` from the route response and
BLOCKS on mismatch — turning "I believe the right dataset is installed" into a package-recorded fact.

**Not implemented here**, deliberately: it is only meaningful with the value the owner's D6 verification just
produced, and I have not been given that digest. Once supplied, it is a ~10-line addition plus one Pester test.

> Note on hash conventions: `rosterVersion` is a **canonical content** digest
> (`sha256:` + sha256 of the key-sorted canonical JSON), while the D6 pins in `w12-d6-diagnose-evidence.ps1`
> are **raw file** SHA-256 (`Get-FileHash`). They will not be equal, and comparing the wrong pair is an easy
> mistake. `ExpectedRosterVersion` must be compared against `servedIdentityDataset.rosterVersion` only.

---

## 7. Ordering summary

1. §0 paths → §1 preflight (P1–P4)
2. §2 W06 → expect PASS, 65 resolved, 130 calls, `identityCoverageApplicable = True`
3. §3 derive `$W06Pkg`, verify `orchestrationRunId` matches `$RunId`, then W13
4. §4 verify both manifests, read `w13-valuation-report.json` for the real `VALUED` count
5. Report: portfolio = 65, `IDENTITY_UNRESOLVED` = 0, W06 status, W13 `VALUED`, W20 = BLOCKED / `THETA_M_UNESTABLISHED`

**Not claimed by any step above:** W20 unblocking, thetaM, publication, or acceptance. W20 needs threshold
proposals from actual-data evidence with explicit owner approval, which this rerun does not produce.
