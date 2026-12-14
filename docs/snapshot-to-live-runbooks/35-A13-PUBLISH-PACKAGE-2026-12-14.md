# 35 — A13 publish package: scope, contents, and the one command that publishes it

**Date:** 2026-12-14 (UTC)
**Status:** **SCOPE DECIDED (owner ruling: publish A13) — package specification complete, publisher written and tested; push to the evidence branch is the remaining step.**
**Predecessors:** doc 28 §3 (the seal is 2 of 8 artefacts and not published) · `W12-RUNBOOK-STATUS-2026-12-11.md` §Item 4 (the A13 requirement) · doc 34 (A12 closed as a labelled partial — this package cites it).

---

## 1. The ruling, and the one sentence the package says on its face

The owner ruled: **publish A13.** It is published as a **labelled partial**, and the package states
this on its face, in its README, its result, and its publication-index entry:

> **A13 publishes a labelled partial: 63 of 65 eligible positions valued on one captured revision
> (revision 5, `DHAN_PORTFOLIO`). `identityUnresolved` = 0. `observedTotalIsPartial` = true. D1's
> monetary clause is NOT MET. W20 remains `BLOCKED / DENOMINATOR_INDETERMINATE`. θM = 1.**

The runbook warned against *"publish absence of evidence as though it were evidence."* This package
does the opposite: it publishes **what the evidence is**, including what it does not complete.

**Scope decision (the runbook's open question):** the package contains **the accepted run only** —
run B, round 6 (`w13-report-5-w20-mxmu13vz-6d726ef2f913.json`, sha256 `39ad4390…`). Earlier December
evidence (docs 21–33, the other run families, the attribution chain) is **cited by reference** in the
package README, not copied into it. That is the runbook's recommendation and follows the existing
publication pattern: one coherent position, not an internal history.

---

## 2. The A13 requirement, against what this package carries

Verbatim from `W12-RUNBOOK-STATUS-2026-12-11.md` §Item 4:

> **Work required.** Assemble and seal a W12 evidence package containing the artefacts that support
> the W12 conclusions: the methodology decision record, this current-state record, the confirmation
> record from item 3, the valuation report and gate output from the complete run, and the test
> evidence for the synthetic vectors. Then record its hashes, add a W12 entry to the publication
> index, and push to the evidence branch.

| required artefact | source | in this package as |
|---|---|---|
| **methodology decision record** | `docs/integration/W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md` | `docs/W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md` (verbatim) |
| **current-state record** | `docs/integration/W12-CURRENT-STATE-2026-12-11.md` | `docs/W12-CURRENT-STATE-2026-12-11.md` (verbatim) |
| **confirmation record from item 3 (A12)** | host: `G:\IIPS-Evidence\W12\A12-20261214\A12-CONFIRMATION-RECORD.md` | `output/A12-CONFIRMATION-RECORD.md` (verbatim), plus the A12 close record `docs/34-A12-CLOSED-LABELLED-PARTIAL-2026-12-14.md` |
| **valuation report from the accepted run** | host: `G:\IIPS-Evidence\phase-4-valuation\ROUNDS-20261214T052437Z\round-6\w13-report-5-w20-mxmu13vz-6d726ef2f913.json` | `output/w13-report-5-w20-mxmu13vz-6d726ef2f913.json` (verbatim, sha256 `39ad4390…`) |
| **gate output** | **produced free by replay over the accepted report (see §3)** | `output/w20-gate-replay-<readId>.json` |
| **test evidence for the synthetic vectors** | `npx vitest run server/investment/w12ValuationDesignVectors.test.ts --reporter=json` (18/18, spend-free) | `output/w12-synthetic-vectors-vitest.json` |
| **A12 parameters** (the sealed derivation, doc 28 §3) | host: `G:\IIPS-Evidence\W12\A12-20261214\A12-parameters.{json,txt}` | `output/A12-parameters.{json,txt}` (verbatim) |
| **hashes recorded** | this package's `manifest.json` + `manifest-verify.json` |  |
| **W12 entry in the publication index** | `docs/evidence/snapshot-to-live/publication-index.json` on the evidence branch | appended `workItem: "W12"` entry (see §5) |
| **on the evidence branch under a `W12` path** | `evidence/stl-w02-w12-publication` | `docs/evidence/snapshot-to-live/W12/STL-W12-A13-<utc>/` |

**Eight of eight, not two of eight.** The two-artefact seal of doc 28 §3 is superseded by this package.

---

## 3. Three findings that change what gets published

These were checked against the actual files and the actual branch, not assumed.

### 3.1 The gate output must be the accepted report's, and it can be produced for free

`ROUNDS.ps1` writes a `w20-gate-<readId>.json` into each round directory, so the host's round-6
directory may already hold the accepted run's gate evaluation. Two gate files supplied to this
workspace are **not** it: `w20-gate-output.json` has capture `2026-12-09T20:53Z` /
`valuationInstant 2026-12-10T12:33Z`, `valued: 0`; `w20-gate-w20-mxmuloat-…json` is round 2 of the
same family (`valuationInstant 2026-12-14T05:44:44Z`, `valued: 0`, θM injected 1). Neither matches
the accepted report's capture and evaluation instant and neither is published. The publisher
refuses a gate file whose `capture` differs from the report's or whose `valuationInstant` differs
from the report's `evaluatedAt`.

Whether or not round-6 holds one, the accepted run's gate output is obtained **free** (`replay`
spends nothing) from the accepted report. Verified in this workspace against the exact report bytes:

```
w20-gate.ts replay --report <accepted report> --thetaM 1
result: BLOCKED
reasonCodes: DENOMINATOR_INDETERMINATE
thetaM: 1 (ESTABLISHED)
population: eligible=65, valued=63, unknownExposure=2, inactive=0
aggregates: numeratorUnrounded=600098.37, denominatorUnrounded=null,
            denominatorExact=false, coverageRatioUnrounded=null
```

The package publishes this replay output — labelled as a **replay over the accepted report** — and
says the gate is `BLOCKED / DENOMINATOR_INDETERMINATE` with θM established at 1.

### 3.2 The accepted report carries no Dhan security identifier

`dhanSecurityId` appears **0 times** in the accepted report; `14667` and `21362` appear **0 times**.
The report carries `securityId` (`ISIN:…:EQ`) and `rowId` only. Publishing it does not expose a Dhan
provider identifier, consistent with the owner's ruling that Dhan identifiers stay inside the
provider boundary.

### 3.3 Publication is a direct push to the evidence branch — there is no publish script

There is no publish tool in the repository. Each previous publication is a commit on
`evidence/stl-w02-w12-publication` adding `docs/evidence/snapshot-to-live/<WS>/STL-…/…` and modifying
`publication-index.json` (11 commits, 11 work items, latest `cb3ea285` W16 2026-12-02 — no W12).
`tools/windows/w12-a13-publish-evidence.mjs` is now written as the missing publisher: it assembles
and seals the package, verifies the face facts from the report bytes, and (given a checkout of the
evidence branch) writes the package and appends the W12 index entry. It **refuses** to run if the
report is not the 63/65 partial, if the gate output does not match the report's capture and
evaluation instant, if the gate is not `BLOCKED / DENOMINATOR_INDETERMINATE` with θM established at
1 and a null ratio, if the vector suite is not 18/18, if the report carries a Dhan provider
identifier, or if W12 is already in the index.

It was exercised end to end in this workspace against the accepted report bytes
(`39ad4390…`), a θM=1 replay over them and the 18/18 vector run: **13 files sealed and verified**
(`manifest-verify.json` `Ok: true`, 13/13), **15 files indexed** (13 payload + `manifest.json` +
`manifest-verify.json`, matching the earlier entries), `statusAttested: LABELLED_PARTIAL`, with
zero local-path or provider-identifier leaks in the package. Its contract test is
`frontend/server/investment/w12A13PublishEvidence.test.ts` (12 tests, synthetic fixtures — not
host evidence).

---

## 4. The package on the evidence branch

**Path:** `docs/evidence/snapshot-to-live/W12/STL-W12-A13-<yyyyMMddTHHmmssZ>/`

| file | what it is |
|---|---|
| `README.md` | the face sheet — 63 of 65, D1 monetary NOT MET, θM = 1, W20 `BLOCKED / DENOMINATOR_INDETERMINATE`; what the package is and does not claim; earlier December evidence by reference |
| `checks.json` | every check the publisher ran, id + ok + detail |
| `result.json` | `NOT_EVALUATED_BY_PUBLISHER` — a sealed package is not an acceptance; face facts repeated |
| `execution.json` | execution id, workstream W12, timestamps, IRR commit |
| `docs/` | methodology decision record · current-state record · A12 close record (doc 34) — verbatim |
| `output/` | accepted report (verbatim, `39ad4390…`) · gate replay output · A12 confirmation record · A12 parameters (`.json`, `.txt`) · synthetic-vector vitest JSON (18/18) |
| `manifest.json` | SHA-256 over every package file (schema identical to the published W02–W17 packages: `executionId`, `workstream`, `createdAtUtc`, `algorithm`, `note`, `fileCount`, `files[]`) |
| `manifest-verify.json` | independent recomputation — `Ok: true` |

**Base reference:** the evidence-branch commit that adds the W12 package is the defined base
reference; the `publication-index.json` entry `workItem: "W12"` names the package directory, file
count and per-file SHA-256 so a reader not present can verify the whole package from a fixed tree.

**Publication-index entry (appended, matching the existing 11 entries):**

```json
{
  "workItem": "W12",
  "statusAttested": "LABELLED_PARTIAL",
  "sourceDirectory": "G:\\IIPS-Evidence\\W12\\A13-<utc>",
  "publishedDirectory": "docs\\evidence\\snapshot-to-live\\W12",
  "fileCount": "<n>",
  "excludedDirectoryNames": ["LOCAL-ONLY-DO-NOT-PUBLISH"],
  "files": [ { "path": "STL-W12-A13-<utc>\\README.md", "length": 0, "sha256": "<UPPERCASE>" }, "…" ]
}
```

The `statusAttested` is **`LABELLED_PARTIAL`**, not `PASS`: the runbook forbids attesting a complete
result for a partial measurement. The note the index already carries — *PASS is an explicit operator
attestation; publication does not itself constitute formal work-item acceptance* — applies unchanged.

---

## 5. What the operator runs, on the host — one script

Prerequisites: the accepted report, the A12 confirmation record and the A12 parameters are on `G:`
(they are host-only — the confirmation record and parameters do not exist in the repository), and
`git`/`node`/`npx` are on PATH. A checkout of the evidence branch is **not** required in advance:
the script clones it into the work directory if it is not there.

**The command (this is the whole of #1):**

```powershell
cd C:\tmp\iips-review-recovered
git pull --ff-only origin main
powershell -ExecutionPolicy Bypass -File .\tools\windows\market-open-2026-12-13\47-W12-A13-PUBLISH-EVIDENCE.ps1
```

It asks once (`[y/N]`), then runs the four steps below in order and stops at the first refusal, with
nothing committed or pushed. Add `-ConfirmRun` to skip the prompt, `-NoPush` to commit on the
evidence branch without pushing, and `-EvidenceTree <path>` to reuse an existing checkout.
Spend: **zero** — every step reads saved files only (`replay` and `vitest` make no market-data
request).

| step | what it does |
|---|---|
| 0 | clones `evidence/stl-w02-w12-publication` (or verifies and fast-forwards an existing checkout; refuses if it is on another branch or dirty) |
| 1 | **free** gate replay at θM = 1 over the accepted report → `G:\IIPS-Evidence\W12\A13-20261214\gate\w20-gate-replay-*.json` |
| 2 | **free** synthetic-vector suite → `G:\IIPS-Evidence\W12\A13-20261214\w12-synthetic-vectors-vitest.json` (18/18) |
| 3 | `tools\windows\w12-a13-publish-evidence.mjs` verifies the face facts, seals the package under `W12\STL-W12-A13-<utc>\`, and appends the `LABELLED_PARTIAL` W12 entry to `publication-index.json` |
| 4 | `git add` the package + index, `git commit -m "Publish STL evidence: W12"`, `git push origin evidence/stl-w02-w12-publication`, then reads back the remote SHA |

Exit codes: `0` published (or staged with `-NoPush`) · `1` not run, nothing done · `2` refused or
failed.

> **Fixed after the first host run aborted at step 0.** On Windows PowerShell 5.1 with
> `$ErrorActionPreference = 'Stop'`, a native program's **stderr** becomes a terminating error when
> redirected with `2>&1` — and `git clone` writes its normal `Cloning into '...'` progress to
> stderr, so the first version aborted on a clone that was succeeding (`NativeCommandError`). Every
> external command in the script now goes through `Invoke-Native`, which lowers the preference for
> the call only, keeps stdout and stderr apart, and lets the **exit code** decide success. Re-run
> the same command; if the interrupted clone left a directory at
> `G:\IIPS-Evidence\W12\A13-20261214\evidence-checkout` that is **not** a git checkout, the
> script refuses and names it — delete that directory (or pass `-EvidenceTree <other path>`) and
> re-run. Nothing was published by the aborted run.

### If you would rather run the steps by hand

```powershell
cd C:\tmp\iips-review-recovered
git pull --ff-only origin main

# 1. free: gate replay over the accepted report (spends nothing; reads one saved JSON)
cd frontend
npx tsx server\investment\cli\w20-gate.ts replay `
  --report "G:\IIPS-Evidence\phase-4-valuation\ROUNDS-20261214T052437Z\round-6\w13-report-5-w20-mxmu13vz-6d726ef2f913.json" `
  --thetaM 1 `
  --out "G:\IIPS-Evidence\W12\A13-20261214\gate"
cd ..

# 2. free: synthetic-vector test evidence
cd frontend
npx vitest run server/investment/w12ValuationDesignVectors.test.ts --reporter=json `
  --outputFile "G:\IIPS-Evidence\W12\A13-20261214\w12-synthetic-vectors-vitest.json"
cd ..

# 3. assemble + seal + publish (writes package, appends W12 to the index, refuses any mismatch)
node tools\windows\w12-a13-publish-evidence.mjs `
  --report "G:\IIPS-Evidence\phase-4-valuation\ROUNDS-20261214T052437Z\round-6\w13-report-5-w20-mxmu13vz-6d726ef2f913.json" `
  --gate "G:\IIPS-Evidence\W12\A13-20261214\gate\<the w20-gate-replay-*.json written by step 1>" `
  --confirmation "G:\IIPS-Evidence\W12\A12-20261214\A12-CONFIRMATION-RECORD.md" `
  --parameters "G:\IIPS-Evidence\W12\A12-20261214" `
  --vector-test-json "G:\IIPS-Evidence\W12\A13-20261214\w12-synthetic-vectors-vitest.json" `
  --out "G:\IIPS-Evidence\W12\A13-20261214\package" `
  --evidence-tree "<path to a checkout of evidence/stl-w02-w12-publication>" `
  --publish-to docs/evidence/snapshot-to-live/W12

# 4. push the evidence branch (the publication act)
#    cd <evidence-tree> ; git add docs/evidence/snapshot-to-live/W12 docs/evidence/snapshot-to-live/publication-index.json
#    git commit -m "Publish STL evidence: W12" ; git push origin evidence/stl-w02-w12-publication
```

---

## 6. What this does not change

- **A12** stays **CLOSED — LABELLED PARTIAL** (doc 34); this package publishes it, it does not re-decide it.
- **D1 monetary remains NOT MET**; 63 of 65 is never a percentage or ratio.
- **W20** stays **`BLOCKED / DENOMINATOR_INDETERMINATE`** — publishing A13 does not open the gate.
- **θM = 1** — settled, unchanged.
- **W06** — COMPLETE / ACCEPTED, not reopened.
- **Dhan identifiers** stay inside the provider boundary; no transport exposure, no new IPD diagnostic.
- **Earlier December evidence** is cited by reference only, not re-published.
