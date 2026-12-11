# W06 identity-root divergence — why D6 is installed and still not served

Investigation of `STL-04-W06-20261210T062323Z` · read-only · no service change, no publish, no acceptance claim.

| | |
|---|---|
| W06 result | 65 in-scope, **1 resolved**, 64 unresolved, `ManifestVerifyOk: True` |
| Served `rosterVersion` | `sha256:e910728a1bfa1593880d0880c1cb27952cfd155efd61d3d365bbb6e750a60fa3` |
| Served dataset | 3 issuers / 3 securities / 5 listings |
| Served label | merged `REL-1-INFOSYS`, `WI7-CONSUMER-MARICO`, `WI8-INDUSTRIALS-KEC` |
| Verified D6 install | `C:\iips-data\investment\identity` — 65 / 65 / 66 |
| Managed startup | `IIPS_DATA_DIR=H:\IIPS\runtime\iips-data` |

---

## 1. Root cause: the API never reads `C:\iips-data`

Two independent facts combine.

**Fact A — the resolution chain has no idea where D6 installed.**

```ts
// iips-platform/src/investment/identity/sources.ts:952
export function resolveIdentityDir(dataRoot?: string): string {
  const root = dataRoot ?? process.env.IIPS_DATA_DIR ?? resolve(process.cwd(), '.iips-data');
  return join(resolve(root), 'investment', IDENTITY_DIR_SUBDIR);
}
```

Precedence: **explicit `dataRoot` → `IIPS_DATA_DIR` → `<cwd>/.iips-data`**.

**Fact B — nothing supplies an explicit `dataRoot` on the coverage route.**

```ts
// frontend/server/executive-transport.ts:852
await coverage.handleInvestmentCoverageRequest(req, res, sources.createCoverageProviders());
//                                                                    ^^^^^^^^^^^^^^^^^^^^^ no options

// frontend/server/investment/sources.ts:287
export function createCoverageProviders(options: CoverageSourceOptions = {}): CoverageTransportProviders {
  return {
    loadSources: () => loadRuntimeIdentitySources(options.dataRoot),  // undefined
    …
```

With `options.dataRoot === undefined`, `resolveIdentityDir(undefined)` evaluates to
`H:\IIPS\runtime\iips-data\investment\identity`.

**Therefore the API reads a different directory from the one D6 verified:**

| | path | contents |
|---|---|---|
| D6 installed / verified | `C:\iips-data\investment\identity` | 65 / 65 / 66 ✅ |
| API reads (effective) | `H:\IIPS\runtime\iips-data\investment\identity` | the 3-issuer set ❌ |

The W06 evidence confirms this indirectly and precisely: a run cannot serve `rosterVersion`
`e910728a…` with `issuerCount: 3` while loading a 65-issuer directory. The served label — the three
single-issuer evidence fixtures merged by an earlier `provision-identity` run — names exactly what is
sitting in the *effective* directory.

`C:\iips-data` is the W12 D6 installer's **default** `-DataRoot`. It is a *tool* default, not a runtime
default: nothing in the request path ever reads it.

## 2. Why the earlier evidence did not catch this

- `w12-d6-diagnose-evidence.ps1` defaults `-IdentityDir` to `C:\iips-data\investment\identity` and verifies
  raw file SHA-256 there. That is correct and it passing was correct — but it verifies the **installed** set,
  not the **served** set. The two are allowed to differ, and did.
- `provision-identity --verify-only` likewise re-reads the directory it is pointed at.
- The new `identity-coverage-applicable` check (from `a68ff596`) does catch the symptom — it BLOCKs at
  1/65 and names the served digest — but by design it reports *that* coverage is short, not *which
  environment variable* caused it.

No component in the chain asserts "the served rosterVersion is the authorised one", which is the
`-ExpectedRosterVersion` gap previously recorded in the rerun runbook (§6.2).

## 3. Confirm on the host (read-only, ~30 s)

```powershell
$Irr = 'C:\tmp\iips-review-recovered-arena-verify'

# D1 — resolve the identity directory EXACTLY as the runtime does, for all three candidates at once.
& "$Irr\frontend\node_modules\.bin\tsx.cmd" `
    "$Irr\tools\windows\snapshot-to-live\w06-identity-root-diagnose.ts"

# D2 — what the environment currently exports (names only; no secret values are involved)
[Environment]::GetEnvironmentVariable('IIPS_DATA_DIR','Process')
[Environment]::GetEnvironmentVariable('IIPS_DATA_DIR','User')
[Environment]::GetEnvironmentVariable('IIPS_DATA_DIR','Machine')
```

D1 prints one JSON document. Read the `verdict`/`rosterVersion`/`issuerCount` of each candidate:

- **`runtime (IIPS_DATA_DIR) - THIS is what the API serves`** must show `issuerCount: 65` and
  `rosterVersion: sha256:…`. If it shows `3`, the cause is confirmed.
- The **`W12 D6 install default`** candidate should show `65 / 65 / 66` — that is the set you verified.
- Compare with the W06 package:
  ```powershell
  $cov = Get-Content "$Ev\snapshot-to-live\04-W06\STL-04-W06-20261210T062323Z\output\identities-route-response.json" -Raw | ConvertFrom-Json
  $cov.identitySources.rosterVersion   # must equal the runtime candidate's rosterVersion
  ```
  If the runtime candidate's digest differs from `$cov.identitySources.rosterVersion`, the process is holding
  a third directory and D2 will show which variable supplied it.

## 4. Remediation — pick ONE, in order of preference

Both options are **configuration/data acts for the owner**. They must be done through the managed startup
mechanism you already use — do not hand-edit `.env.local`, and do not edit `windows-setup\03-Start-IipsServers.ps1`
or `Iips-Common.ps1`, which are governed.

### Option A (preferred): repoint `IIPS_DATA_DIR` at the verified D6 data root

`IIPS_DATA_DIR` means "the data domain root"; identity lives under `<root>\investment\identity`. The
verified set is already at `C:\iips-data\investment\identity`, so the correct value is `C:\iips-data`:

```
IIPS_DATA_DIR = C:\iips-data
```

Change it wherever the managed startup sources it, then restart the IRR API so the process inherits the new
value (the loader re-reads per request — no cache — so the restart is only needed for the process environment).

### Option B: install D6 into the current runtime root

If `H:\IIPS\runtime\iips-data` is the intended data domain (it may hold datasets that `C:\iips-data` lacks),
do **not** repoint the variable. Instead install the accepted set into it:

```powershell
# preflight first — writes NOTHING
& "$Irr\tools\windows\w12-d6-install-accepted-roster.ps1" `
    -IrrRoot $Irr `
    -DataRoot 'H:\IIPS\runtime\iips-data'

# then publish, and verify in the same run
& "$Irr\tools\windows\w12-d6-install-accepted-roster.ps1" `
    -IrrRoot $Irr `
    -DataRoot 'H:\IIPS\runtime\iips-data' -Execute

# then re-verify the semantics of THE SET THE RUNTIME READS
& "$Irr\frontend\node_modules\.bin\tsx.cmd" `
    "$Irr\iips-platform\scripts\verify-w12-d6-install.ts" `
    --identity-dir 'H:\IIPS\runtime\iips-data\investment\identity' --expect-listing-count 66
```

> ⚠️ Option B replaces the three identity files under the runtime root. If anything else in that data domain
> depends on the current 3-issuer roster, take a backup first — the installer creates its own backup under
> `-WorkRoot`, but confirm before `-Execute`.

### Verify either option, without running W06 again

```powershell
& "$Irr\frontend\node_modules\.bin\tsx.cmd" `
    "$Irr\tools\windows\snapshot-to-live\w06-identity-root-diagnose.ts"
```

The runtime candidate must now report `verdict: LOADED`, `issuerCount: 65`, `securityCount: 65`,
`listingCount: 66`, and a `rosterVersion` ending in a different digest from `e910728a…`.

Only then re-run W06 (§2 of `W06-W13-D6-RERUN-RUNBOOK-2026-12-09.md`).

## 5. Correct / incorrect value reference

| value | meaning | correct? |
|---|---|---|
| `C:\iips-data` | D6 `-DataRoot` default; the verified set lives under it | ✅ correct as an `IIPS_DATA_DIR` value |
| `C:\iips-data\investment\identity` | the identity **directory** | ❌ wrong value — the resolver appends `investment\identity` again, giving `…\identity\investment\identity` |
| `H:\IIPS\runtime\iips-data` | the managed value; currently holds the 3-issuer set | ❌ until the D6 set is installed there (Option B) |

## 6. What changed in the repository

- **ADDED** `tools/windows/snapshot-to-live/w06-identity-root-diagnose.ts` — read-only; resolves the identity
  directory exactly as the runtime does (matching `dataRoot` → `IIPS_DATA_DIR` → `<cwd>/.iips-data`), loads each
  candidate through the **same validator the route uses**, and prints the canonical `rosterVersion` and record
  counts as JSON. Never writes, never starts a service, never touches the capture.
- **ADDED** three tests in `iips-platform/tests/investment/identity-sources.test.ts` pinning the precedence:
  explicit root wins; `IIPS_DATA_DIR` decides when none is supplied (and is *not* `C:\iips-data`); an absent
  variable falls back to `<cwd>/.iips-data` and never to the D6 install path.

No coverage, resolution, W06 or W13 behaviour was changed — the divergence is configuration, not code.

### Digest conventions (do not mix them)

| value | form |
|---|---|
| `identitySources.rosterVersion` / diagnostic `rosterVersion` | **canonical content** digest: `sha256:` + sha256 of key-sorted canonical JSON |
| `w12-d6-diagnose-evidence.ps1` pins | **raw file** SHA-256 (`Get-FileHash`) |

They are never equal to each other. Compare `rosterVersion` with `rosterVersion` only.

## 7. Test status

| suite | result |
|---|---|
| `iips-platform/tests/investment/identity-sources.test.ts` | **27/27** (24 + 3 new) |
| `iips-platform/tests/investment/*` (2013) | 2001 pass, **11 pre-existing failures** (unchanged) |
| `frontend` `server/investment/` | **664/664**, 48 files |
| diagnostic typecheck | clean (`tsc --strict`) |
| diagnostic runtime | verified against a real identity directory; digest independently reproduced |

## 8. Not done here

No service start/stop, no `IIPS_DATA_DIR` change, no D6 `-Execute`, no file copied, no W06/W13 rerun, no
publish, no `-ThetaM`, no acceptance claim. The owner-bound capture was not read. W20 remains
BLOCKED / `THETA_M_UNESTABLISHED`.
