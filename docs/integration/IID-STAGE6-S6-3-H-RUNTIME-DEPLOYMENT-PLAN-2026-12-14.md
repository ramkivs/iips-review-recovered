# S6-3 — S4-R3 publication plan for the H: runtime root

- **Plan date:** 2026-12-14 (UTC)
- **Status:** **PLAN ONLY — no deployment or H: write is authorized or performed. The selected broad identity scope is not yet materialized as a verified candidate.**
- **Selected identity scope:** preserve H:'s broad identity coverage (65 issuers / 65 securities / 66 listings) and prepare a composite retaining that baseline while adding Marico and KEC. This is a planning decision, not deployment authorization.
- **Scope:** future gated publication of the verified S4-R3 dataset and a separately built, read-only-verified broad-preserving composite identity set to the runtime data root, followed by local and live-API verification. The existing 3/3/5 identity candidate is not the selected deployment target.
- **Target root:** `H:\IIPS\runtime\iips-data`
- **Windows checkout:** `C:\tmp\iips-review-recovered` (the authoritative checkout; do not use the removed `C:\tmp\iips-review-clean-eol` worktree).
- **Candidate root:** `C:\iips-candidates\S4-R3-preflight-7ef0f10`

> This plan does not install, repair, rebuild, publish, restart, generate, mint, persist, or write a report. It does not change evidence or digest pins. Every command under a later execution phase is conditional on its own approval gate; do not run those commands from this plan now. The current 3/3/5 identity publication path is superseded by §0 and must not be executed.

## 0. Current decision and read-only result — STOP

**Latest supplied local diagnosis:** `LOCAL_PAIR_FOUND_RUNTIME_NOT_VERIFIED`. At H:, the dataset verifier exited 2 because `H:\IIPS\runtime\iips-data\investment\dataset\manifest.json` is absent; `ActualVersion` is null. The identity loader read 65 issuers / 65 securities / 66 listings / 0 actions, resolved 131/131 observed self-probes, and found zero issuer-key conflicts, but the Marico and KEC target mappings are missing, so H: fails the S6-3 target-identity gate and has no colocated passing pair. The candidate root passes the expected dataset digest (31 checks) and its 3/3/5 identity target checks (8/8 probes); that pair exists only at the candidate root. The operator runtime-root claim does not match the passing pair, `RunningServiceRootVerified=false`, and `MintOrPersistenceAuthorized=false`.

**Scope consequence:** the candidate's 3/3/5 identity set is not acceptable for the selected broad-preservation scope. A first composite target would be expected to contain 67 issuers / 67 securities / 70 listings / 0 actions if the captured 65-set is retained, Marico and KEC are added, and the shared INFY listing is reconciled to one row. Those are planning counts, not verified candidate counts or pins. Do not publish the narrow identity candidate or improvise a merge during deployment.

**Stage 2 guard update:** the broad `'/iips/'` substring condition has been replaced on this branch by a normalized lexical boundary check against the exact `<DataRoot>/iips` portfolio-store domain. The Stage 2 TypeScript source-contract suite passes (37 tests); a Windows Pester regression test was added to exercise the actual helper against the H: path, protected descendants, prefix siblings and dot-segment normalization. Pester and the updated wrapper have **not** been run on the Windows host in this session. Ensure that host checkout contains this branch's updated script, run the Pester test there, then rerun `-VerifyOnly` **without** `-NoProbe`: the wrapper deliberately fails an unprobed run, while its default probe checks only identifiers declared by the identity set, not portfolio holdings. Until it reports `VERIFY-PASS` with the product verifier invoked, treat Stage 2 verification as pending; do not bypass the guard.

**Clock/evidence caution:** the supplied diagnosis reports `GeneratedAt=2026-12-17T22:36:19+05:30` and `AsOf=2026-12-17`, later than this plan/session date, 2026-12-14. Confirm the Windows clock and timezone before relying on that chronology or any date-sensitive listing evidence. The output is recorded here as operator-supplied read-only evidence, not as independent service-root proof.

No service stop/restart, H: write, protected-store access, mint, or persistence is authorized. The read-only result does not establish the environment of the running service.

## 1. State to preserve — candidate and runtime are different

### Verified S4-R3 candidate (source only; narrow identity is not selected scope)

The operator's read-only S6-3 diagnosis found the expected dataset and a passing 3/3/5 identity set co-located at `C:\iips-candidates\S4-R3-preflight-7ef0f10`. This is a valid local pair, but it is not H: and its identity breadth is insufficient for the selected deployment scope:

- Dataset: `sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b`; 3 issuers, 11 annual periods, 2 quarterly periods, 0 ingestion issues.
- Identity: 3 issuers, 3 securities, 5 listings, 0 corporate actions; all 8 declared-identifier probes resolved.
- Identity pins:
  - roster: `sha256:e910728a1bfa1593880d0880c1cb27952cfd155efd61d3d365bbb6e750a60fa3`
  - listing map: `sha256:9635ecd1bef7638589cc188ae9aabcf9a3d40ffaaa0891da03b7049a71c4ae7c`
  - corporate-action table: `sha256:0b1d3cbfe52c62afbfabffe2a8ed66dd4a0812ca712f05e1ed9a58caa4b75819`

Target mappings:

| Issuer | ISIN | NSE symbol | Issuer ID |
|---|---|---|---|
| Infosys | `INE009A01021` | `INFY` | `IN:CIN:L85110KA1981PLC013115` |
| Marico | `INE196A01026` | `MARICO` | `IN:CIN:L15140MH1988PLC049208` |
| KEC International | `INE389H01022` | `KEC` | `IN:CIN:L45200MH2005PLC152061` |

### H: target root (running service root not verified by this diagnosis)

The follow-up local S6-3 result is `LOCAL_PAIR_FOUND_RUNTIME_NOT_VERIFIED`. It confirms the candidate pair passes locally, H: has no dataset manifest at the planned target, and the H: identity set lacks Marico and KEC. The detailed result reads H: identity as 65 issuers / 65 securities / 66 listings / 0 actions, with 131/131 observed probes resolved and no issuer-key conflicts; its S6-3 target check still fails because two required issuers are missing. `RunningServiceRootVerified=false` and `MintOrPersistenceAuthorized=false` remain the correct interpretation.

A separate supplied service-root diagnosis previously resolved the listener on port 8787 to `IIPS_DATA_DIR=H:\IIPS\runtime\iips-data`; the live investment API reported `datasetVersion: NONE`, and the live identity API reported 65 issuers / 65 securities / 66 listings with pins different from the candidate. These are distinct, operator-supplied observations: neither makes the candidate live, and the new local S6-3 result does not itself verify the environment of the separately running process.

The operator attached the three identity files as copies of the current H: files. Their raw SHA-256 values are `eligible-roster.json` `e08bdaad2cdfaa47e2c038df9661ec626b4345c3b8d33ce39d5bfa39239c0310`, `listing-map.json` `d387bc81d354a4200023d33b96dc1f3f27a2b69dbb269b07690356468940546b`, and `corporate-actions.json` `1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a`. All three match the documented W12 D6 65/65/66 set with the ASK symbol-variant correction. Manual structural inspection confirmed 65 eligible issuers, 65 securities, 66 listings, 0 actions, key basis 64 CIN + 1 equity-ISIN, and the ASK NSE/BSE variant declarations. The later Windows S6-3 diagnosis now reads H: through the product identity verifier and reports normalized pins roster `sha256:86b717c0a6f412b7c35aa523db2b0b19be19bed278d5baea1e31bd41a51585b5`, listing map `sha256:14d87cbd7494f9b64dc53039df6d968d4e9f8443f154feb28bc7b075c2e649f1`, and action table `sha256:0b1d3cbfe52c62afbfabffe2a8ed66dd4a0812ca712f05e1ed9a58caa4b75819`. Its self-probes resolve, but Marico and KEC are missing. The earlier repository-only TypeScript verifier limitation is superseded for this H: read by that Windows diagnosis. Separately, the Stage 2 wrapper's `-VerifyOnly -NoProbe` invocation failed its wrapper guard before the provisioner ran; it is not an independent Stage 2 verification. `-NoProbe` also deliberately fails the wrapper's `resolution-probed` check, so the corrected wrapper run must omit that switch; its default identity self-probe does not enumerate holdings. The S6-3 diagnosis still does not prove which root the running service uses.

`current-listing-evidence.json` was also attached, but it is not one of the three runtime identity files. Its raw SHA-256 is `172b07a501be99e493d961e5adc0be08f1f2ab115ebba9d41e562c77e238aaa0`; it claims `retrievedAt=2026-12-17` and NSE series `BE` for K.M. Sugar Mills (`INE157H01023`) and Salasar Techno Engineering (`INE170V01027`), effective `2026-12-17`. That date is after this plan/session date (2026-12-14), and its referenced source excerpt was not attached. Treat it as future-dated, unverified supplementary evidence and do not incorporate it into the identity set under this plan.

`C:\iips-data` is not a substitute: its dataset has a different digest and its target identity mappings are incomplete. Do not install from it. Do not use the older Stage 3 installer or its `sha256:3ad82918…` pin.

## 2. Material impact and required decision

### 2.1 Replacement scope

Identity publication is a **replacement**, not an append. The supplied live API observation reports 65 issuers / 65 securities / 66 listings under H:, while the candidate contains 3 / 3 / 5. The cardinality change is −62 issuers, −62 securities, and −61 listings. Those are net count changes, not a live-holdings count or a complete row-by-row set difference. The supplied S6-3 diagnosis also says H: lacks the Marico and KEC mappings that the candidate adds. Records not present in the candidate will no longer resolve through this directory. The Stage 2 provisioner does not merge the existing target into a candidate, and duplicate/conflicting source records are refused.

The attached H: identity triple and the 3/3/5 candidate both have **zero corporate actions**, so this comparison has no corporate-action count delta. A key-level comparison of the attached 65-set against the repository's three admitted S4-R3 identity source directories found **one common issuer** (Infosys), **one common security** (INE009A01021), and **one common listing ID** (`IN:NSE:INFY:EQ:EQUITY`). The Infosys issuer and security records match; the shared NSE listing row does not: H: has `effectiveFrom=1995-02-08` and an IPD D05 sourceRef, while the three-issuer source has `effectiveFrom=1993-06-01` and a different sourceRef. The H-only side has 64 issuer IDs, 64 security IDs and 65 listing IDs; the candidate-only side adds Marico and KEC (2 issuer IDs, 2 security IDs, 4 listing IDs). Thus the net count change remains −62/−62/−61, but the one shared listing's source/date conflict must be reconciled before composing a broad replacement. The H: files do not contain Marico or KEC.

### 2.2 Recorded holding-level scenario (offline evidence, not a live measurement)

The repository contains a prior 65-row `DHAN_PORTFOLIO` comparison against the same three-issuer O1 roster (`evidence/w15-candidate-o1-roster-impact-2026-11-27/outcomes-65.json`; candidate roster digest `e910728a…`, with 3/3/5 source counts). In that recorded input, the candidate resolved **1 of 65** rows — `INFY` / `INE009A01021` — and left **64 `UNMATCHED` / `ISIN_NOT_IN_ROSTER`**. Neither Marico nor KEC occurs in those 65 rows. The predecessor comparison's then-current side was 64 resolved / 1 ambiguous; the candidate side was 1 resolved / 64 unmatched.

A later W15 successor reconstruction (`evidence/w15-candidate-o1-roster-impact-2026-12-07/`) reports 65/65 after the ASK correction, but its README states that the identity sources were reconstructed from the frozen outcomes and a separate issuer-key probe, not read from the runtime roster. Together these records show a severe effect on that captured portfolio scenario, but they are **not** a measurement of today's H: holdings or any other portfolio. No protected store or current portfolio was accessed. The actual number and value of live holdings affected remain unknown.

### 2.3 Repository consumers of the runtime identity files

`loadRuntimeIdentitySources()` reads the three files from `resolveIdentityDir()`: explicit `dataRoot`, then the process `IIPS_DATA_DIR`, then `<cwd>/.iips-data`. The production composition root in `frontend/server/executive-transport.ts` mounts the routes below in the same Node API server; the coverage provider is created without a `dataRoot` override. The supplied host diagnosis identifies the port-8787 listener (PID 22420 in that capture) with `IIPS_DATA_DIR=H:\IIPS\runtime\iips-data`. The loader is read-only and reloads the files on calls, so a process using that root will observe a published set on later requests. This source mapping does not prove that every route is enabled or invoked in the deployed build.

| Consumer / route | How it uses the set | Likely effect of a valid 3/3/5 replacement |
|---|---|---|
| `GET /api/investment/coverage`, `GET /identity-coverage`; `POST /api/investment/coverage/preview` | Identity coverage resolves holdings/watchlist rows; preview uses the same resolver against submitted rows. | Rows for absent issuers are returned unmatched rather than treated as the former identities. A valid narrow set can still load and return a report; the W06 65/65 applicability gate would not pass for the recorded 65-row scenario. Preview is non-persistent, but no preview call is authorized by this plan. |
| `GET|HEAD /api/investment/portfolio/:portfolioId/identities` | Resolves each holding against the roster/listing map. | Holdings outside the three issuers become unresolved/unmatched in the response; the endpoint need not fail if all three files validate. |
| `GET|HEAD /api/investment/companies` | Searches eligible roster entries. | Company discovery is limited to the candidate's eligible issuers; the removed issuer records disappear from search results. |
| `GET|POST /api/investment/company/:issuerId/price-context` | Resolves the issuer, security, and active listing before building price context. | An issuer absent from the roster returns an unresolved context. The explicit quote POST cannot reach quote consumption when identity/listing resolution fails; this is a capability loss for those issuers, not necessarily an API-process outage. |
| `POST /api/investment/valuation`; operator CLI `frontend/server/investment/cli/w20-gate.ts` | `portfolioValuationSources.ts` uses resolved listings for the governed exchange rung. | Missing identities remove that authoritative rung; valuation can fall back to the stored portfolio-row exchange, or remain unresolved. Do not claim every valuation fails, or that the fallback is equivalent to governed identity. |
| Operator CLI `frontend/server/investment/cli/generate-holding-disposition.ts` | Loads the runtime set, resolves the requested holding, and builds other-holding portfolio attribution. | A requested holding outside the candidate stops with `IDENTITY_UNRESOLVED` before any disposition `record()` call; other holdings can lose issuer/sector attribution in portfolio context. The CLI may already have opened its configured NP-04 port with READ intent, but this identity failure does not persist a disposition. |
| Operator CLI `frontend/server/investment/cli/generate-investment-artifacts.ts` | Defaults to `<IIPS_DATA_DIR>/investment/identity`; `--identity-dir` can override it. | If run against the candidate, an issuer not in the three-record roster fails `ISSUER_NOT_IN_ROSTER`. This mint-capable CLI is not authorized or run here. |
| `frontend/server/investment/runtimeReadiness.ts` (`identity-files`) | Loads and validates all three files. | A structurally valid 3/3/5 set can pass this finding; it does not test preservation of the former 65-issuer coverage. |

`iips-platform/src/investment/cli/run-census-reconciliation.ts` is a **conditional** consumer: it reads `identity-sources` from an explicit input bundle, not automatically from H:. Windows provision/verify and root-diagnosis tools also read identity files when invoked, but they are operator tooling rather than steady-state product services.

**Related routes that do not consume identity breadth in the same way:** `/api/investment/coverage/investment` and `/investment/coverage` compute from the investment dataset and use identity only to disclose whether the files load; they do not resolve the holdings population against the roster. The read-only assessment route `/api/investment/company/:issuerId` takes an explicit issuer ID and reads its artifact scope; it does not load the runtime identity files. Publishing a narrower identity set does not itself delete or rewrite those stored artifacts.

### 2.4 Unknown host usage and artifact-key risk

The repository inventory above is not a host-wide inventory. Apart from the supplied port-8787 process observation, no Windows Service/task inventory, other-process inventory, external-client inventory, route invocation counts, or current portfolio data was inspected. Do not claim these are the only consumers. Also, `companyScopeToken()` stores the issuer ID verbatim as `co:<issuerId>`; identity publication does not migrate assessment chains. Historical W15 evidence records an earlier Infosys key as `IN:EQISIN:INE009A01021`; both the attached H: roster and the three-issuer candidate use `IN:CIN:L85110KA1981PLC013115`. The Windows S6-3 product loader now validates the current H: files, but the protected artifact store was not inspected. Stored assessment scopes may therefore still use a historical issuer key; key continuity and artifact reachability must not be assumed. Existing chain contents remain unknown; no portfolio or artifact store was opened.

**Selected scope (planning decision only):** preserve H:'s 65 issuer / 65 security baseline and broad listing coverage, and prepare a separate composite identity candidate that adds the Marico and KEC records. The expected composite cardinality is 67 issuers / 67 securities / 70 listings / 0 actions, contingent on preserving the 65-set and resolving the shared INFY listing to one source-backed row; the composite has not been built or verified. The existing 3/3/5 identity candidate must not be published to H: under this scope. Do not improvise an additive merge during deployment.

Before identity approval or execution, reconcile the shared INFY listing's effective-date/sourceRef discrepancy using authoritative evidence, verify the exact H: baseline pins and complete key-level preservation against the composite, and inventory other host processes/tasks and external clients as far as possible. If that inventory cannot be completed, the owner must explicitly accept the unknown blast radius as well as the measured 1/65 result for the narrower historical scenario. The attached H: copies provide raw pins; the new Windows S6-3 result verifies the current H: identity files at those product-normalized pins. The separately running service root remains unverified. The Stage 2 wrapper guard issue must also be corrected and tested before its verifier can be relied on.

The H: dataset directory currently has no verified manifest, so there is no product-verified prior dataset for the installer to restore. A cold copy of any existing manifest-less H: directory is forensic preservation only; it is not a valid `install-verified-dataset` rollback package. The owner must explicitly accept this first-publication recovery limitation before the dataset write.

## 3. Authorization gates — each remains closed

This document grants none of these approvals. Obtain and record a distinct, explicit approval for each operation before it occurs:

| Operation | Target / effect | Required approval |
|---|---|---|
| Stop the application | Service downtime; do not kill a stale PID | Explicit service-stop / downtime approval; use the established service manager |
| Publish dataset | H: `investment\dataset`; product writer may replace the destination | Separate approval naming the exact candidate root, target, and expected digest; include acceptance that no verified prior H: dataset exists |
| Publish identity | H: `investment\identity`; must use a verified composite preserving the current 65 issuer / 65 security baseline and broad listing coverage while adding Marico and KEC (planning count 67/67/70/0; not yet verified) | Separate approval naming the exact composite candidate and its pins. Before approval, verify full key-level preservation against the 65/65/66/0 H: baseline, resolve the shared INFY listing date/sourceRef discrepancy, confirm the three target mappings, and complete the host process/task/external-client inventory or record the owner's explicit acceptance that those remain unknown. The current 3/3/5 identity candidate is explicitly out of scope. |
| Resolve publication markers / recovery | May move, replace, or remove H: publication state through product recovery | Separate recovery approval; never delete markers manually or pass `--recover` by default |
| Restart the service | Availability change and service startup | Separate restart approval after both H: verifications pass |
| Mint or persistence | Any assessment/artifact mint or durable store operation | **Not part of this plan and not authorized**; requires a new, separate authorization |

A generic “deploy” approval must not be treated as approval for all rows. No H: mutation, service stop/restart, mint, or persistence is permitted under the current plan-only authorization.

## 4. Read-only preflight (first execution phase, if later authorized to proceed)

Run on the Windows host from 64-bit PowerShell where required. Set only the known protected-store path for the product's lexical guard; this is not permission to access the store. Do not open, enumerate, read, hash, copy, or write `C:\iips-data\iips\user-portfolio.sqlite`. Do not set the PowerShell process's `IIPS_DATA_DIR` and mistake that for the service process's root.

```powershell
$ErrorActionPreference = 'Stop'
$repo = 'C:\tmp\iips-review-recovered'
$candidate = 'C:\iips-candidates\S4-R3-preflight-7ef0f10'
$runtime = 'H:\IIPS\runtime\iips-data'
$asOf = [DateTime]::UtcNow.ToString('yyyy-MM-dd')
$env:IIPS_G3_DATABASE_PATH = 'C:\iips-data\iips\user-portfolio.sqlite'

$required = @(
  "$repo\tools\windows\IID-S4-R3-CANDIDATE-LOCAL-BUILD.ps1",
  "$repo\tools\windows\IID-STAGE6-S6-3-READONLY-DIAGNOSIS.ps1",
  "$repo\tools\windows\IID-STAGE2-IDENTITY-PROVISION.ps1",
  "$repo\iips-platform\src\investment\cli\install-verified-dataset.ts",
  "$repo\iips-platform\src\investment\cli\verify-installed-dataset.ts"
)
foreach ($path in $required) {
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Required plan tool is absent: $path" }
}
if (-not (Test-Path -LiteralPath $candidate -PathType Container)) { throw "Candidate root missing: $candidate" }
```

Record (do not alter) the Windows checkout status and confirm that the required scripts are actually present in `C:\tmp\iips-review-recovered`. If the checkout lacks them or the candidate, stop; do not switch branches, merge, fetch, or use the removed worktree as a workaround.

1. Re-verify the exact candidate without rebuilding it:

   ```powershell
   & "$repo\tools\windows\IID-S4-R3-CANDIDATE-LOCAL-BUILD.ps1" `
     -RepoRoot $repo -OutputDir $candidate -VerifyOnly
   ```

   Require its verify-only pass and the exact S4-R3 digest above. Do not use `-Build`.

2. Re-run the read-only S6-3 local-root diagnosis with H: and the candidate explicitly supplied:

   ```powershell
   & "$repo\tools\windows\IID-STAGE6-S6-3-READONLY-DIAGNOSIS.ps1" `
     -RepoRoot $repo -DataRoot @($runtime, $candidate) `
     -RuntimeDataRoot $runtime -AsOf $asOf
   ```

   The wrapper may also include process/user/machine `IIPS_DATA_DIR` scope candidates; record those as candidate roots, not as proof of the separately running service. The supplied run passes the expected dataset and all three target mappings only at the candidate root. H: is not a passing pair. The script's `RunningServiceRootVerified=false` is expected because this script is local-only; preserve that scope boundary. The candidate's 3/3/5 identity is not the selected broad-preservation deployment target.

3. Capture and verify the H: identity baseline before designing the composite. The supplied S6-3 diagnosis has already read H: with the product verifier and reports 65/65/66/0, normalized pins `86b717c0…`, `14d87cbd…`, and `0b1d3cbf…`, and 131/131 self-probes resolved. The previous Stage 2 wrapper run failed at `portfolio-store-not-targeted` before invoking the provisioner. This branch now replaces that substring check with a normalized lexical boundary comparison; the Stage 2 TypeScript source-contract suite passes 37 tests, and a Pester regression test was added for the actual PowerShell helper. **The Pester test and updated wrapper have not been run on the Windows host.** Ensure the host checkout contains the updated script, run the Pester test successfully, and only then run `-VerifyOnly` without `-NoProbe` (the default identity self-probe is required for a wrapper pass and does not query holdings):

   ```powershell
   & "$repo\tools\windows\IID-STAGE2-IDENTITY-PROVISION.ps1" `
     -RepoRoot $repo -DataRoot $runtime -AsOf $asOf -VerifyOnly
   ```

   Require `Mode=VERIFY_ONLY`, `Result=VERIFY-PASS`, and `Verification.available=true`; record the exact current roster/listing/action pins and counts. Any mismatch with the supplied 65/65/66/0 baseline is a stop and requires re-review. This verifies the identity files, not the running service root or complete preservation in a future composite.

   **Do not run the old three-source `PREFLIGHT` command as a deployment preflight.** It produces only the 3/3/5 identity set and is incompatible with the selected scope. The composite source-construction method and provenance must be designed and reviewed offline after resolving the shared INFY listing conflict. Then create a separate candidate, compare its full issuer/security/listing keys against the captured H: baseline, verify no unintended removals or conflicts, and use the corrected Stage 2 verifier and product CLI to establish exact composite pins and counts. No composite preflight or publication command is defined or authorized yet; do not perform a deployment-time additive merge.

4. Inventory only the H: `investment` target and its dataset/identity marker siblings. Do not inspect or copy the protected store. Any `.iips-staging` or `.iips-previous` marker is a hard stop; neither publisher's markers may be deleted manually.

5. Before any H: write, obtain the service-stop approval, stop via the established service manager, and confirm there is no listener on port 8787 and no active reader holding H: dataset/identity files. Do not use the previously observed PID as a stop command; PIDs can be reused. If the service cannot be stopped cleanly, stop the plan.

6. After stopping and before publication, make an operator-approved cold copy of the existing H: dataset and identity target trees to a new external backup location, for example `C:\iips-backup\S6-3-H-runtime-2026-12-14`. Keep that backup outside H: and outside `C:\iips-data`; do not overwrite an existing backup. The prior marker check in step 4 must have passed—if markers exist, stop and preserve their state for a separately approved recovery rather than treating them as normal backup contents. Verify the copied identity set read-only with the Stage 2 `-VerifyOnly` mode and record its pre-change pins. The manifest-less dataset copy is preservation only—not a verified rollback package. If the external backup cannot be created and checked, stop.

## 5. Conditional publication — separate operations, separate approvals

**HOLD — do not execute any command in this section.** The broad-preservation scope is selected but the composite identity candidate has not been built, verified, or pinned, and no publication approval exists. First resolve the INFY listing conflict, prepare and verify the composite, and update this plan with its exact identity pins and commands. Keep the application stopped throughout any later, separately approved writes.

### A. Dataset publication

Use the product's `install-verified-dataset.ts` writer with the exact candidate root and expected digest. Do not re-ingest or rebuild the dataset. Do not use `IID-STAGE3-WINDOWS-INSTALL.ps1`.

From `iips-platform`, after separate dataset-publication approval:

```powershell
$tsx = "$repo\iips-platform\node_modules\tsx\dist\cli.mjs"
Set-Location "$repo\iips-platform"
node $tsx --no-cache src/investment/cli/install-verified-dataset.ts `
  --candidate-dir $candidate --data-dir $runtime `
  --expect-version 'sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b' --json
$datasetInstallExit = $LASTEXITCODE
```

Proceed only if exit code is 0 and the report says `INSTALLED`, with the expected candidate and installed digests. Do not add `--recover` unless a separate recovery approval has been given for the exact H: marker state. A refusal, marker, digest mismatch, failed publication, or failed verification is a stop; preserve console output and leave the service stopped.

### B. Identity publication — procedure not yet defined

The existing three-source command builds only the narrow 3/3/5 identity set and is **not authorized** under the selected broad-preservation scope. Do not run it with `-Execute`, even after the dataset step. No execute command is specified until a separate composite candidate has been constructed offline, its provenance and full key-level preservation have been reviewed, the Stage 2 guard is fixed and regression-tested, and the resulting exact pins/counts are added to this plan. At that point, obtain a separate identity-publication approval naming that exact composite and target; the execution procedure must use the product publisher, require interactive confirmation, and validate published pins/counts and markers. Never use `-ConfirmPhrase` to bypass confirmation or manually copy/delete identity files.

## 6. Post-publication local verification (read-only; service remains stopped)

1. Verify H: dataset through the product reader, explicitly naming H: and the expected population:

   ```powershell
   node $tsx --no-cache src/investment/cli/verify-installed-dataset.ts `
     --data-dir $runtime --dataset-dir "$runtime\investment\dataset" `
     --expect-version 'sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b' `
     --expect-class OPERATOR_SUPPLIED --expect-issuers 3 `
     --expect-issuer 'IN:CIN:L85110KA1981PLC013115' `
     --expect-issuer 'IN:CIN:L15140MH1988PLC049208' `
     --expect-issuer 'IN:CIN:L45200MH2005PLC152061' `
     --expect-sectors 3 --expect-sector Technology --expect-sector Consumer --expect-sector Industrials `
     --expect-annual-periods 11 --expect-quarterly-periods 2 --expect-inputs 3 --json
   ```

   Require `result=PASS`, exact version and issuer IDs, 11 annual / 2 quarterly periods, three measured issuer sectors, zero ingestion issues, no markers, and read-only attestation. `IIPS_G3_DATABASE_PATH` is used only as the guard input; this command must not open the database.

2. Only after the Stage 2 lexical guard has been corrected and regression-tested, verify the published identity set with the PowerShell wrapper in verify-only mode:

   ```powershell
   & "$repo\tools\windows\IID-STAGE2-IDENTITY-PROVISION.ps1" `
     -RepoRoot $repo -DataRoot $runtime -VerifyOnly -AsOf $asOf
   ```

   Require `Result=VERIFY-PASS`, `OPERATOR_SUPPLIED`, the exact composite pins recorded after the broad-preserving build, 67 issuers / 67 securities / 70 listings / 0 actions (or the separately evidenced, approved final cardinalities), all three target ISIN and NSE listing probes resolved to the stated issuer IDs, no key conflicts, and read-only attestation. Also run a separate read-only key-level comparison proving that every approved H: baseline key is retained and only the explicitly approved additions or reconciliations differ. The 3/3/5 pins in §1 are not the expected post-publication identity pins.

3. Run the local S6-3 diagnosis again for H: and the candidate. Require the H: root to pass the expected S4-R3 dataset and broad-composite identity checks, and the operator-supplied runtime-root claim to match that pair. Its status can be `PAIR_AT_OPERATOR_CLAIMED_RUNTIME_ROOT_LIVE_SERVICE_NOT_VERIFIED`; that is still a local result. `RunningServiceRootVerified=false` and `MintOrPersistenceAuthorized=false` remain correct for this script and must not be rewritten as passes.

Any local failure blocks service restart. Do not repair or regenerate anything as part of verification.

## 7. Restart gate and live API verification

Restart only after (a) both local verifications pass and (b) a separate explicit restart approval is recorded. Use the established service manager and unchanged service configuration; the expected service root remains H:. Do not change service environment or use a stale PID.

### Root-attribution constraint

The earlier operator-supplied service-root diagnosis combined a process-environment probe with `GET /api/investment/coverage`, which is wired to enumerate actual holdings/watchlists through the existing G3/IPD read path. Do not rerun that historical combined procedure under the protected-store no-read constraint. The branch's `IID-SERVICE-ROOT-DIAGNOSE.ps1` is now process-only: it makes no HTTP/API requests and does not inspect dataset, identity or portfolio files. After a separately approved restart, it may be used to read the listener process's `IIPS_DATA_DIR` and confirm the expected `C:\tmp\iips-review-recovered` serving tree. If process inspection is unavailable or the process/serving tree cannot be matched, report post-restart root attribution as **UNVERIFIED**; this script does not verify dataset/identity contents or authorize operations.

### Safe live API reads

Use the current UTC date at execution time for `$asOf`. The investment coverage GET reads the local investment dataset and identity files; it does not enumerate the protected portfolio store. Require HTTP 200, `dataset.datasetVersion` equal to the S4-R3 digest, `datasetClass=OPERATOR_SUPPLIED`, 3 issuers, 11 annual periods, 2 quarterly periods, and `identitySourcesAvailable=true`.

To prove the three identity mappings through the live resolver without reading the portfolio store, the optional `/api/investment/coverage/preview` endpoint may be used only as its documented **in-memory, non-persistent preview**. Source inspection shows this route evaluates the supplied preview rows against the runtime identity files, returns `persisted=false`, and does not call the holdings/watchlist observation providers. Do not send real portfolio rows, use any other POST route, save a report file, or treat this check as a mint or persistence operation. If that non-persistent preview is not separately acceptable, omit it and leave live mapping resolution unverified rather than substituting the DB-reading identity GET.

Example of the fixed, synthetic verification rows (not real portfolio data):

```powershell
$base = 'http://127.0.0.1:8787'
$investment = Invoke-RestMethod -Method Get `
  -Uri "$base/api/investment/coverage/investment?asOf=$asOf"

$previewBody = @{
  broker = 'S6-3-runtime-verification'
  holdings = @(
    @{ isin = 'INE009A01021'; series = 'EQ' },
    @{ symbol = 'INFY'; exchange = 'NSE'; series = 'EQ' },
    @{ isin = 'INE196A01026'; series = 'EQ' },
    @{ symbol = 'MARICO'; exchange = 'NSE'; series = 'EQ' },
    @{ isin = 'INE389H01022'; series = 'EQ' },
    @{ symbol = 'KEC'; exchange = 'NSE'; series = 'EQ' }
  )
} | ConvertTo-Json -Depth 8
$preview = Invoke-RestMethod -Method Post `
  -Uri "$base/api/investment/coverage/preview?asOf=$asOf" `
  -ContentType 'application/json' -Body $previewBody
```

Require `$preview.mode -eq 'PREVIEW_EVALUATION_ONLY'`, `$preview.persisted -eq $false`, the exact final composite identity versions/counts established after the broad-preserving build, six resolved rows, the expected issuer ID on each row, `ISIN` basis for the three ISIN-only rows and `EXCHANGE_SYMBOL` basis for the three NSE-only rows. No file or database changes are expected. These six synthetic rows test only Infosys, Marico, and KEC; success does not prove preservation of the other H: identities or the broad 65-set and does not offset the 1/65 historical impact result. The full baseline-preservation comparison remains mandatory. The POST is not part of the current plan-only authorization.

Do **not** call `GET /api/investment/coverage` or `/identity-coverage` under the database no-read constraint: those identity coverage routes enumerate actual holdings/watchlists. Do not call preview unless the non-persistent live probe is accepted. No assessment, artifact-generation, mint, save, or persistence route is in scope.

A live API match is reported separately from the candidate and the on-disk H: verification. Do not claim a live runtime-root pass without the process-only root check. Do not describe these checks as S6-3 acceptance, S4-R3 closure, mint authorization, or persistence authorization.

## 8. Stop conditions and recovery

- **Wrong/missing candidate, altered digest, wrong identity pins, missing Windows tools, unexpected source files, or no composite candidate:** stop before any write; do not rebuild the S4-R3 dataset or repair H: under this plan. The existing 3/3/5 identity candidate is not a substitute for the selected composite.
- **Broad-preserving composite not proven:** stop before either publication. Require the original H: identity keys to be preserved, Marico and KEC to be added, and the shared INFY listing conflict to be source-backed and resolved. No deployment-time merge is allowed.
- **Stage 2 guard or Windows regression fails:** stop. Do not bypass or weaken the protected-store boundary; do not rely on a wrapper result if the product verifier was not invoked. The branch fix still requires a successful Windows Pester run and a `-VerifyOnly` result (without `-NoProbe`) with the product verifier invoked before the wrapper can be relied on.
- **Any marker present, unreadable destination, mismatched preflight, unexpected H: files, or active reader:** stop. Never delete markers or manually swap files. `--recover` and any other recovery are separately authorized H: writes.
- **Dataset result is `REFUSED-*`:** the installer says nothing was written; preserve its output and investigate. **`FAILED-VERIFICATION-NO-PRIOR` or `FAILED-ROLLBACK`:** there is no verified prior H: dataset to restore; keep service stopped and reconcile through an explicitly approved recovery plan. A cold raw copy is not a product-verified dataset.
- **Identity publication failure:** trust only its reported publication/rollback outcome. If the prior set was restored, verify it read-only against the pre-change pins. If markers remain or rollback failed, keep service stopped. Any restoration after a successful publication must use the product identity publisher from the externally backed-up identity set, first in preflight mode with candidate digests matching the captured old pins, and requires a separate rollback/publication approval. Never copy/delete the three live files by hand.
- **Any post-install H: verifier failure, live API mismatch/503, or unresolved root attribution:** keep the service stopped or stop it through the approved manager; do not mint or persist. Do not repair in place. Capture console output outside the evidence tree and ask for a separate recovery decision.
- **Identity impact / consumer inventory unresolved:** the 1/65 result is for a recorded 65-row input, not a live holdings count. Before identity approval, verify the exact H: source versions/counts (including corporate actions), compare the full issuer/listing keys, and inventory other host processes/tasks and external clients or record the owner's explicit acceptance that they remain unknown. No protected-store or current portfolio read is authorized here; do not query the real-holdings coverage endpoint to fill the gap. Broad 65-set preservation has been selected, so stop until a verified composite candidate exists; the 3/3/5 identity publication path is not permitted.

## 9. Explicit non-goals and references

- No change to any file under `evidence/`, no digest-pin changes, and no deletion of the Bloomberg LEI PDF.
- No portfolio-store access at `C:\iips-data\iips\user-portfolio.sqlite`; the path is only a guard input.
- No Stage 3 installer, S4-R3 dataset rebuild, in-place H: identity repair, generator, assessment mint, persistence, or report-file write. A broad-preserving identity composite would have to be prepared as a separate offline candidate under a reviewed, documented method; that work is not performed by this plan.
- Installing S4-R3 does not by itself close the freshness limb or make overall IID readiness “ready”; existing S4-R3 evidence records that freshness remains open.
- The S4-R3 candidate stays at `C:\iips-candidates\S4-R3-preflight-7ef0f10`; H: is a separate runtime destination.

Relevant implementation/procedure sources inspected for this plan:

- `tools/windows/IID-S4-R3-CANDIDATE-LOCAL-BUILD.ps1` — candidate build/verify-only wrapper, not an installer or identity publisher.
- `tools/windows/IID-STAGE6-S6-3-READONLY-DIAGNOSIS.ps1` — local dataset/identity checks; it does not verify a running service.
- `tools/windows/IID-STAGE2-IDENTITY-PROVISION.ps1` and `iips-platform/src/investment/cli/provision-identity.ts` — read-only preflight, separately confirmed identity publication, post-publish verification/rollback.
- `tools/windows/IID-STAGE2-IDENTITY-PROVISION.Tests.ps1` — Pester regression checks for the lexical portfolio-store boundary; not yet run on the Windows host.
- `iips-platform/src/investment/cli/install-verified-dataset.ts` and `verify-installed-dataset.ts` — product dataset publication and read-only verification.
- `docs/integration/IID-INSTALL-VERIFIED-DATASET-WINDOWS-PROCEDURE-2026-11-15.md` — method reference only; its C: target and older dataset pin must not be copied into this S4-R3/H: plan.
- `frontend/server/investment/coverage-transport.ts`, `iips-platform/src/investment/identity/coverageEndpoint.ts`, and `iips-platform/src/investment/identity/runtime.ts` — live endpoint wiring and the protected-store-safe investment/preview read paths described above.
- `frontend/server/executive-transport.ts`, `frontend/server/investment/{sources,holding-identity-transport,discovery-transport,companyDirectory,companyPriceContext,portfolioValuationSources,portfolioValuationTransport,holdingDisposition,runtimeReadiness}.ts`, and `frontend/server/investment/cli/{generate-holding-disposition,generate-investment-artifacts,w20-gate}.ts` — repository consumer inventory for §2.3.
- `evidence/w15-candidate-o1-roster-impact-2026-11-27/outcomes-65.json` and `evidence/w15-candidate-o1-roster-impact-2026-12-07/README.md` / `manifest.json` — offline historical comparison and reconstruction; not a live H: or current-portfolio measurement.
- `iips-platform/src/investment/artifacts/scopeToken.ts` and `frontend/server/investment/investment-transport.ts` — issuer-ID-based assessment scope and explicit-ID read path relevant to §2.4.
