# W06 1/65 identity resolution — actual Windows host run of 2026-12-09T20:53:48Z

**Investigation only. No host run, no capture, no identity-dataset change, no publish, no `-ThetaM`, no acceptance claim.**

| | |
|---|---|
| Orchestration run | `RUN-20261209-205348-07fa666b` |
| Host execution | `2026-12-09T20:53:48Z`, Windows PowerShell 5.1.26100.9818, Node v22.16.0 |
| Executed checkout HEAD | `cdc00925e60f18fe8e151a9dc46291bef9e3fb0f` (branch `local/arena-w09-w06-w13-verify`) |
| Correction incorporated | `a8268c6c9e0ff308c2dad8b6f19f759aa5dd7d91` (cherry-pick `-x`) |
| Arena branch tip at run | `edf79398cd99a9a7e5e1ab2956a1b20ed3859c14` |
| IPD pin | `97c8194b61a4afd27f54fcdc8ada198ca0891e83` (read-only) |
| W09 package | `STL-06-W09-20261209T205351Z` — PASS, revision 5, 65 holdings |
| W06 package | `STL-04-W06-20261209T205356Z` — PASS, **1 resolved, 2 data calls** |
| W13 package | `STL-08-W13-20261209T205358Z` — PASS, 65 positions, **0 VALUED, 64 IDENTITY_UNRESOLVED** |
| W20 | BLOCKED / `THETA_M_UNESTABLISHED` (correct) |

Substantive result treated as authoritative: **W06 resolved 1 of 65; W13 valued 0 of 65.** The stage-level `PASS`
labels are execution-status, not coverage, and are explained in §6.

---

## 1. Answer: the correction is not on the host's W06 path, and the cause is upstream of it

Two independent facts settle this.

**Fact A — W06 does not run the corrected code at all.**

`04-w06-quote-freshness-measure.ps1` obtains identities by a plain HTTP GET and applies its **own PowerShell
identity gate** (lines ~265–340). It invokes no Node, no `tsx`, and no TypeScript; its only outputs are
`output/identities-route-response.json`, `output/w06-capture-binding.json`, `output/w06-observation-summary.json`
and `output/observations/`. The file `frontend/server/market-data/w06CoverageHandoff.ts` — the file `a8268c6c`
corrected — is **never loaded by W06**.

**Fact B — W13 does run the corrected code, on the same input, and agrees with W06.**

`08-w13-valuation-verify.ps1` invokes `npx tsx … stl-host-verify.ts --mode w13`, which imports
`projectW06IdentityToW13Capture` from `w13W06IdentityHandoff.ts`; that file calls
`projectCoverageReportToW06Rows` (`w13W06IdentityHandoff.ts:252` → `w06CoverageHandoff.ts`). W13 reads
`--w06-coverage-report <W06 pkg>\output\identities-route-response.json` — **the identical bytes W06 saved.**

So the corrected adapter *did* execute on the host. It produced 64 unresolved rows because the route response it
was handed already contained 64 non-`RESOLVED` items. The correction works; it was never given anything to resolve.

**Conclusion: the identity **route response** resolved only one identity. The divergence is upstream of both the
W06 gate and the W13 handoff — in the identity dataset the service loaded.**

---

## 2. Root cause: the service is serving an identity dataset that covers one issuer

The gate inputs, verbatim from the host script:

```powershell
$identityResolved = ($itemState -eq 'RESOLVED') -and $sidValid -and ($null -ne $exchangeSegment) -and ($companyId -ne '')
```

`$itemState` is `item.state` — the **served resolution state**. It is not computed by W06 and not computed by the
adapter. It is computed by `computeIdentityCoverage` from the three files under
`<IIPS_DATA_DIR>/investment/identity/{eligible-roster,listing-map,corporate-actions}.json`.

Those three files are **not in this repository** (`git ls-files` yields none). The only rosters committed here are
one-issuer Infosys fixtures and an 8-issuer synthetic test fixture. The 65-issuer set exists only as the resolution
record `evidence/w12-identity-roster-resolution-2026-12-08/identity-roster-resolution-64.json`, and the repo has no
writer that turns it into identity files — except `iips-platform/src/investment/cli/provision-identity.ts`, which is
an **operator-run** CLI that nothing in W09/W06/W13 invokes.

### Reproduced exactly

Driving the real `loadIdentitySources` + `computeIdentityCoverage` over the same 65 observations, once with the full
65-issuer set and once with a roster reduced to a single issuer:

| identity dataset | `identitySources.issuerCount` | `RESOLVED` | `UNMATCHED` | reason | W06 gate | data calls |
|---|---|---|---|---|---|---|
| full 65-issuer governed set | 65 | **65** | 0 | — | 65 | 130 |
| reduced to 1 issuer | **1** | **1** | **64** | `ISIN_NOT_IN_ROSTER` | **1** | **2** |

The 1-issuer row reproduces the host output cell for cell: **1 resolved, 2 data calls, 64 unresolved.** This is the
corrected adapter running on a route response that had already failed resolution — not a regression in the adapter.

The W12 record states the same expectation in its own words
(`docs/integration/W12-IDENTITY-ROSTER-RESOLUTION-64-2026-12-08.md` §7 step 1): re-run "**with the installed
identity set**; expect the 64 `ISIN_NOT_IN_ROSTER` failure class to clear." That precondition was not met.

### Why ASKAUTOLTD is not visible here

ASKAUTOLTD's D5 variant only becomes reachable once the resolver binds it (`RESOLVED` +
`seriesVariantUsed: "B"`). Under a roster that does not contain its issuer, ASKAUTOLTD is `UNMATCHED /
ISIN_NOT_IN_ROSTER` like the other 63 — it never reaches the adapter. The correction was therefore neither exercised
nor defeated: it was bypassed. **Question 4's answer is "the correct path, on an input that could not resolve."**

---

## 3. Failure location

| layer | verdict |
|---|---|
| `04-w06-quote-freshness-measure.ps1` gate (lines ~265–340) | **Sound.** `listingId` → `exchangeSegment`, `^ISIN:[A-Za-z0-9]{12}:[^:]+$`, non-empty `companyId`. Re-implemented over the 1-issuer response it yields 1 correctly. |
| `08-w13-valuation-verify.ps1` → `stl-host-verify.ts` | **Sound.** Explicit `--observations-dir` + `--w06-coverage-report`; same-run binding held. |
| `w13W06IdentityHandoff.ts` / `w06CoverageHandoff.ts` (corrected at `a8268c6c`) | **Sound.** Executed on the host; returned 64 unresolved because the input had 64 non-`RESOLVED` items. |
| `computeIdentityCoverage` / resolver (`iips-platform/src/investment/identity/`) | **Correct, on the wrong dataset.** Its output is exactly right for a 1-issuer roster. |
| **Identity dataset published at `<IIPS_DATA_DIR>/investment/identity`** | **★ THE DIVERGENCE.** It covers ~1 of the 65 held issuers, so 64 holdings fall to `ISIN_NOT_IN_ROSTER`. |

The precise contract break is: **W09 captures a 65-holding portfolio, but nothing in the run verifies that the served
identity set is the one the W12 resolution record says must be installed.** The capture and the identity dataset are
independent inputs; the same-run binding covers capture↔observations↔W06↔W13, and does not cover capture↔identity
dataset.

---

## 4. Question 5 — the 64 unresolved records

From the supplied output, the hold set and the sole resolution are consistent with 64 holdings whose issuers are
absent from the loaded roster. The exact per-row ids (`holding:DHAN_PORTFOLIO:0001…0065` minus the one resolved) and
their `reason` are **already written** to
`STL-04-W06-20261209T205356Z\output\identities-route-response.json` — `items[].state`, `items[].reason`,
`items[].detail`. No owner-bound capture content is needed or requested to read them.

Classification: a single failure class, `ISIN_NOT_IN_ROSTER` (`state: UNMATCHED`), not 64 different faults. That is
itself diagnostic — a mixed bag of `AMBIGUOUS_LISTING` / `ISSUER_KEY_CONFLICT` / `REJECTED_MALFORMED_ISIN` would
mean a defective dataset; a uniform `ISIN_NOT_IN_ROSTER` means the dataset is **thin**, not wrong.

One identity resolved, and it resolved as `RESOLVED` with a valid 5-part `listingId` and an `ISIN:…:…` securityId —
i.e. the gate and the serialization both work on a row the roster actually contains.

---

## 5. Question 6 — why W06 says `PASS` with 1/65

This is **expected execution-status semantics, and it is also a reporting gap that should be closed.** Both are true.

The eleven checks `04-w06` records are `irr-api-health`, `daemon-port-8791`, `market-data-config-names`,
`capture-inputs-agree`, `capture-under-w09-package`, `capture-binding-resolved`, `capture-summary-revision`,
`identities-route-200`, `capture-binding-recorded`, `boundary-respected`, `rows-recorded`.

`PASS` requires all eleven. None of them is a coverage assertion:

- `rows-recorded` is `$rows.Count -gt 0` — one row satisfies it.
- `boundary-respected` is `$callsMade -eq ($resolvedRows.Count * 2)` — `0 = 0` and `2 = 2` both satisfy it.

So `PASS` means *the measurement ran honestly and the call boundary was respected*, which it did: 1 resolved
identity, exactly 2 calls. It does **not** mean 65 holdings were covered. That distinction is deliberate and correct
— W06 is measurement evidence, not policy — and the downstream note says as much.

**The gap:** the run has `capture.summary.holdingsCountReported = 65` in hand and `resolvedRows.Count = 1`, yet
records no check comparing them, so a 1.5% coverage run is indistinguishable at the stage level from a 100% one.
Only the human-readable `resolved identities : 1` line carries the signal. See §6.

---

## 6. Question 8 — is the existing evidence enough?

**Almost. One field in an already-emitted file settles it**, and that file is already in the package:

`STL-04-W06-20261209T205356Z\output\identities-route-response.json` → root `identitySources`:

```json
"rosterVersion": "sha256:…", "listingMapVersion": "sha256:…",
"rosterLabel": "…", "rosterDataClass": "…",
"issuerCount": N, "securityCount": N, "listingCount": N, "corporateActionCount": N
```

`issuerCount` / `securityCount` / `listingCount` are the published-set record counts by construction
(`coverage.ts:251–262`). If they read ~1/~1/~1 the diagnosis is proven outright; if 65/65/66 it is refuted and the
cause moves inside the dataset's content. Either way it is one small sanitized file.

### Sanitized artifacts to supply (exact filenames; none is the exact capture)

1. **`STL-04-W06-20261209T205356Z\output\identities-route-response.json`** — decisive. Needs only the root
   `identitySources`, `counts`, and `items[].{observationId,state,reason,binding.listingId,raw.companyId,raw["securityIdentity.securityId"]}`.
   The 64-row classification and the dataset identity both live here. *(If size is a concern, the root
   `identitySources` + `counts` + the `state`/`reason` tally is sufficient and contains no company data beyond the
   ids already in the run log.)*
2. **`STL-04-W06-20261209T205356Z\output\w06-observation-summary.json`** — confirms `routeResolvedIdentities`,
   per-row `identityResolved`/`identityState`/`identityReason`.
3. **`STL-04-W06-20261209T205356Z\output\w06-capture-binding.json`** — same-run binding and revision (already
   digest-verified on the host per the log).
4. **`STL-08-W13-20261209T205358Z\output\w13-valuation-report.json`** and
   **`…\output\w20-gate-output.json`** — confirms the 64 collapsed to `IDENTITY_UNRESOLVED` at the valuation layer
   with `observedMarketValue` null-never-zero.
5. **`STL-08-W13-20261209T205358Z\output\w06-coverage-report.json`** — the W13-side re-projection.

**Not needed, not requested:** `exact-owner-bound-portfolio-capture.json`, `eligible-roster.json`,
`listing-map.json`, `corporate-actions.json`. The last three are *not in the repo*, but they contain issuer master
data rather than owner position data; only their **digests and record counts** are required to close this, and those
are in artifact (1). If a future step needs the rosters themselves, that is a separate, deliberate act.

---

## 7. Question 7 — smallest justified correction

The defect is **not** in the corrected adapter, the W06 gate, or the W13 handoff. **I have changed no coverage code.**
The smallest correction is a **fail-loud coverage-applicability guard in `04-w06`**, not a resolution change:

- Read `identities-route-response.json` → `identitySources` (issuer/security/listing counts) and `counts`.
- Add one check, e.g. `identity-dataset-covers-capture`: **not Ok** when `resolvedRows.Count` is 0, or when the
  served set's issuer count is manifestly below the capture's `holdingsCountReported` (bounded, e.g.
  `resolved + candidates_excluded < holdings`). Fail closed to **`BLOCKED`** with a diagnostic naming the served
  `rosterVersion` and `issuerCount`, and the exact operator remediation:
  `tsx iips-platform/src/investment/cli/provision-identity.ts --source <dir> --data-root <IIPS_DATA_DIR> --execute`
  (preflight is the default and writes nothing).

That converts "1/65 looks like a PASS" into "1/65 is BLOCKED with the roster digest that caused it" — the same
honesty contract the W20 gate already follows. It requires no identity-data edit, no forced 65/65, and no change to
the resolution rules.

**Not done here:** this touches `04-w06`, one of the two frozen W06 target files that the host runner verifies
against HEAD (`w06-target-files-clean`). Changing it is a deliberate, separate decision — see §9.

---

## 8. Question 7 — regression tests required

All targeted, all in existing suites; nothing here needs a host run.

1. **Coverage-applicability guard** — extend `tools/windows/snapshot-to-live/STL-SCRIPTS-W06.Tests.ps1` (static, in
   place) with a `W06-13` asserting the guard exists, that it reads `identitySources`/`counts` from the route
   response, that it fails to `BLOCKED` (never `PASS`) on a thin set, and that it names the `rosterVersion`.
2. **Thin-dataset route response** — extend `frontend/server/market-data/w06CoverageHandoff.test.ts`: a 65-item
   route response built from a 1-issuer `identitySources` must project to exactly 1 resolved / 64
   `IDENTITY_UNRESOLVED`, with `reason: ISIN_NOT_IN_ROSTER` preserved per row. This pins the exact host shape and
   prevents a future "fix" from silently turning a thin set into 65/65.
3. **ASKAUTOLTD D5 on the host shape** — the existing 8 variant tests already cover it; add the pairing assertion
   that a `seriesVariantUsed` row *cannot* resolve when its item `state` is not `RESOLVED`, i.e. the variant path is
   downstream of resolution and cannot manufacture a resolution.
4. **Same-run binding** — assert `w06-capture-binding.json` continues to bind capture↔observations↔run id, and that
   the new guard's diagnostic does not alter the binding schema.

---

## 9. Status

**Answered.** Every question has an evidenced answer; the causal chain is reproduced exactly (1 resolved, 2 calls,
64 `ISIN_NOT_IN_ROSTER`) from the real resolver and coverage code.

**Completed**
- `a8268c6c`'s adapter correction is proven present on the host's W13 path and proven *not* to be the cause.
- The 1/65 split is explained by the identity dataset the service loaded, reproduced cell for cell.
- W06/W13 `PASS` semantics explained; the specificity gap identified.

**Remaining / blockers**
- **Blocker (evidence):** supply artifact (1) above — `identities-route-response.json` root `identitySources` +
  `counts` + the `state`/`reason` tally — to confirm the served record counts rather than infer them.
- **Blocker (decision, not mine to take):** the fix belongs in `04-w06`, which the host runner freezes and verifies.
  Editing it requires an explicit owner decision and an updated `w06-target-files-clean` expectation.
- **Owner action (host, not Arena):** the actual remedy for 1/65 is publishing the 65-issuer identity set the W12
  record mandates, then re-running W06 → W13 on the same capture

```
tsx iips-platform/src/investment/cli/provision-identity.ts --source <identityDir> --data-root <IIPS_DATA_DIR> --preflight
```

  (preflight writes nothing; `--execute` publishes). Arena must not run this and has not.

**Next roadmap step** — unblocked by this investigation: publish the governed identity set, then a fresh W06 at
revision ≥ 5 expecting `RESOLVED = 65` and 130 data calls, with the ASK row binding via `seriesVariantUsed: "B"`.
W12 coverage re-measurement (step (c)) follows; **W20 stays BLOCKED / `THETA_M_UNESTABLISHED`** and nothing here
changes that.

---

## Appendix — what was executed, and what was not

Executed: repository reads; the real `loadIdentitySources` + `computeIdentityCoverage` over synthetic 65-observation
inputs at 65-issuer and 1-issuer roster cardinality; the W06 gate predicate re-implemented over both responses;
targeted vitest suites (`w06CoverageHandoff` 16/16, market-data + `w13W06IdentityHandoff` 380/380) on the current
tree.

Not executed: any host run; any capture; any identity-file write or `provision-identity` invocation; any IPD
modification; any publish; Pester (no PowerShell available here); any acceptance claim. No owner-bound capture was
read, requested or reproduced.
