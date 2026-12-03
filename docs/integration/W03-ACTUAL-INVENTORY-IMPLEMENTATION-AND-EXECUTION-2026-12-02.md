# W03 — Actual Portfolio and Report Inventory: Implementation and Execution Record

| | |
|---|---|
| Date | 2026-12-02 |
| Repository | `ramkivs/iips-review-recovered` (IRR) |
| Work item | Snapshot-to-Live **W03** — *actual portfolio and report inventory* |
| Integrated from | branch `arena/5570860c-iips-review-recovered`, commit `93578cfd550a0a7ef11c620603ac75aa7a02fa0d` |
| Integration commit | `489dade9` on this branch (base `main` `707a21ebc03254a9d0fce32347dda778355e3490`) |
| Execution | `W03-REPORTS-INVENTORY-20261202T195513Z` — **PASS**, 9/9 checks, package sealed and published |
| Evidence | [`docs/evidence/snapshot-to-live/W03-REPORTS-INVENTORY/`](../evidence/snapshot-to-live/W03-REPORTS-INVENTORY/) |
| W03 status after this record | **Portfolio half PASS (existing host execution). Reports half: surface inventory EXECUTED and reconciled. Work item: COMPLETE for the bounded scope in §8 — subject to the owner's review act; not self-accepted.** |

This record answers one question with executed evidence rather than with a plan: *what reports actually
exist, whose are they, what versions, and how do they reconcile to the captured portfolio revision?*

---

## 1. What was integrated

Commit `93578cfd` (built on the `arena/5570860c` branch, never merged) provides a read-only collector for
the Reports half of W03. It was brought onto this branch as-is for behaviour, then extended (§2). What it
contributes:

| Component | Path | Role |
|---|---|---|
| Operator entry point | `tools/windows/collect-reports-inventory.ps1` | Windows host preflight + invocation. PowerShell 5.1-compatible; sets nothing, starts nothing. |
| CLI | `frontend/server/reports/inventory/collect-reports-inventory.ts` | Arguments, output-root safety, output files, exit codes. |
| Core | `frontend/server/reports/inventory/reportsInventory.ts` | Verified private copy, metadata read, validation, aggregation, linkage, sanitized document, leak guard. |
| Tests | `frontend/server/reports/inventory/*.test.ts`, `testing/np04Fixture.ts` | Method and model pins against synthetic NP-04 stores. |
| Typecheck scope | `frontend/tsconfig.reports-inventory.json` | `server/reports/inventory/**/*.ts`. |
| Scripts | `frontend/package.json` | `reports:inventory`, `typecheck:reports-inventory`. No dependency change. |
| Ignore barrier | `.gitignore` | `reports-inventory-detail.json`, `np04-private-copy/`, `np04-snapshot.db*`. |

**Why the method is what it is.** Every existing Reports read path reaches NP-04 through
`loadAuthoritativeNp04Persistence()`, which opens with `createDirectory: true, migrate: true`, and NP-04's
`openDatabase` sets `journal_mode = WAL` on every open. A *read-only* SQLite connection to a WAL database
still creates the `-shm` wal-index beside it; an `immutable` open avoids the writes but ignores the WAL and
can miss committed artifacts. An inventory that may not initialize, migrate or write therefore cannot use
SQLite on the live files at all. The collector reads the database and `-wal` as plain bytes, twice, accepts
only a pair that held still, opens a **private copy** under a local-only directory, reads metadata only
(`canonical_payload` appears inside `length()` and nowhere else), then removes the copy. NP-04 is never
opened by SQLite, `-shm` is never touched, report content is never selected.

## 2. What had to be added, and why

The integrated collector can only run **on the owner's Windows host** (it needs the NP-04 path). W03's
Reports half is about the *actual* reports, so an inventory that cannot run in the verification environment
leaves the work item exactly where it was. Two facts changed that:

1. Finished STL executions already **published** the Reports API's own answer as sealed evidence:
   `docs/evidence/snapshot-to-live/W15/*/output/api-reports-artifacts.json` (and `/context`), each hashed
   into that package's `manifest.json`. That is the actual population the host's Reports surface served.
2. The same executions establish the **captured portfolio revision** W03 must reconcile against
   (`STL-02-W03-20261125T100309Z`: revision 4, 65 holdings, `PASS`, manifest 9/9).

So the collector gained a second, independent input path — and nothing about the first was weakened:

| Added | Behaviour |
|---|---|
| `readServedArtifactsReplay` | Turns a `GET /api/reports/artifacts` response into inventory rows. `chainId` = `reportKey` **because `reportKey` is the NP-06 chain identity**, so chains and supersession stay exact. `createdAt` = `generatedAt` because the wire carries neither; that reinterpretation is pinned by a test and stated in the document. `canonicalPayload` is reduced to its **byte length** and discarded. |
| `loadSealedApiCaptureReplay` | Admits a package **only** when its `manifest.json` digest matches the supplied one **and** every listed file recomputes to its recorded digest and length. Tampered bytes, a lying manifest entry, an unsafe (`../`, absolute) path, or a missing non-policy file fail the replay by name, with **no rows returned**. |
| Publication-policy tolerance | `*.log` and `LOCAL-ONLY-DO-NOT-PUBLISH/` files are legitimately absent from a publication (`.gitignore`; tracker §16.352 records the same pattern). Their absence is **counted and disclosed** (`manifestNotPublishedCount`); absence of anything else still fails. A file that *is* present must always match exactly. |
| CLI flags | `--api-replay-package`, `--api-replay-manifest-sha256`, `--api-replay-portfolio`, `--api-replay-revision`. Replay mode writes the same sanitized document with `captureSource: SEALED_API_CAPTURE_EVIDENCE` and an `apiReplay` block. The comparison basis is operator-supplied and never derived from the artifacts being measured. |
| `tools/windows/w03-inventory-collect.mjs` | Offline executor/publisher: verify the source package, run the repository CLI on it, seal `result.json`/`checks.json`/summary with a SHA-256 manifest, optionally publish. It **refuses a package that was re-sealed after the run it measures** (§7), and it refuses an output root inside a git working tree. |

**What the replay explicitly does not claim.** The API wire shape does not carry the IPD provenance digest,
so digest-level linkage stays a host-only observation (the private-copy path performs it). Content is never
read. The replay measures the population one execution's API served — not the store's bytes, and not a
claim that no artifact was written after that instant.

## 3. Tests

New and existing suites, all executed in this run:

| Suite | Tests | Result |
|---|---|---|
| `frontend/server/reports/inventory/apiReplayReconciliation.test.ts` (new) | 13 | PASS |
| `frontend/server/reports/inventory/collectReportsInventoryCli.test.ts` (5 added) | 21 | PASS |
| `frontend/server/reports/inventory/reportsInventory.test.ts` (integrated) | 53 | PASS |
| `frontend/server/reports/inventory/collectReportsInventoryScript.test.ts` (integrated) | 22 | PASS |
| **Inventory total** | **109** | **PASS** |
| Full frontend suite `npm run test:ci` | 3828 passed, 1 skipped, 0 failed (257 passed + 1 skipped file) | PASS |
| `node .ci/assert-tests.js .vitest-report.json` | 258 files / 3829 tests, 0 failed | OK |
| `npm run typecheck` | — | exit 0 |
| `npm run typecheck:replay-server` | — | exit 0 |
| `npm run typecheck:reports-inventory` | — | exit 0 |

The replay suite pins, in order: manifest-digest mismatch is refused before anything is read; a one-byte
tamper is refused; a manifest that lies about an entry is refused; a listed non-policy file that is missing
is refused; only `*.log` / `LOCAL-ONLY-DO-NOT-PUBLISH` absence is tolerated and it is disclosed; the same
absence stops being tolerated outside those classes; an absolute or `../` manifest path is refused; the
payload column is reduced to its length and the marker text never appears in the rows; `chainId` is the
`reportKey`; `createdAt` equals `generatedAt`; a declared owner is taken only when the context response is
complete; a row that is not an object is counted and never invented; a document with no `data` array is a
rejection, not an empty inventory.

The CLI suite adds: a replay is reconciled to the supplied portfolio and revision (1
`PORTFOLIO_AND_REVISION_MATCH`, 1 `OTHER_PORTFOLIO_REFERENCE`), and **no** identifier (portfolio id, security
id, reference portfolio, tenant, user, payload marker, package path) appears in the sanitized JSON or
markdown; a tampered package exits 2 with **no** `SANITIZED-INVENTORY` written; a replay without a comparison
basis records `NOT_PERFORMED_NO_CAPTURE_SUPPLIED` and `NOT_EVALUATED`; and every new argument is validated
before anything is read.

## 4. Execution

The source package is **not on this branch** — published STL evidence lives on the publication ref. Materialise
it read-only, then run the executor against the materialised copy. Any unpacking of the package produces a
different directory than the digest was taken from, which is exactly why the executor verifies the package's
own `manifest.json` rather than trusting a path.

```
# 1. materialise the source package from the publication ref (read-only; nothing is written to the ref)
git fetch origin evidence/stl-w02-w12-publication
git archive --format=tar FETCH_HEAD \
  docs/evidence/snapshot-to-live/W15/STL-10-W15-20261128T103428Z | tar -x -C <empty dir outside the repo>

# 2. verify → run the repository CLI → seal → publish
node tools/windows/w03-inventory-collect.mjs \
  --package <that dir>/docs/evidence/snapshot-to-live/W15/STL-10-W15-20261128T103428Z \
  --manifest-sha256 1e10442aad1fc599b137dc1073379141d039a7be76913fbed9b9652404ef6884 \
  --portfolio DHAN_PORTFOLIO --revision 4 \
  --output-root <absolute dir outside the repository> \
  --publish-to docs/evidence/snapshot-to-live/W03-REPORTS-INVENTORY
```

Executed on IRR `489dade9`, tree clean, on 2026-12-02. Source package:
`W15 / STL-10-W15-20261128T103428Z` on `origin/evidence/stl-w02-w12-publication` (`cb3ea285`), from execution
result `PASS` (IRR `a5927dea`, IPD `03372952`); its own `manifest.json` is `1e10442a…ef6884`. The run refuses
if the materialised package's manifest digest is anything else.

**Why this source package.** Every published W15 execution that captured the Reports route served the
**same four artifacts** (`nextCursor: null`, same `reportId`s, same `reportKeys`, same `generatedAt`
instants) — ten executions from 2026-11-26 to 2026-11-28. The Reports population was therefore stable across
the whole published window, not a property of one lucky run. `STL-10-W15-20261128T103428Z` is the latest of
them (2026-11-28T10:34:36Z), so it is the most recent observation of that population.

## 5. Result — the actual Reports inventory

Outcome **`INVENTORY_COLLECTED`**; 4 rows, 4 persisted, 0 unreadable; 4 chains, 0 broken; **1** owner
partition; declared Reports owner **ESTABLISHED**; 4 of 4 persisted rows owned by the declared owner.

| Report type | Producer class (repository model) | Classification | Versions | Chains | Head version | Schema | Scope kind | Recorded revision | Reconciled to revision 4 |
|---|---|---|---|---|---|---|---|---|---|
| `Executive` | `TRANSIENT_UNLESS_OPERATOR_PERSISTED` | PERSISTED | 1 | 1 | 1..1 | 1 | `PLAIN_PORTFOLIO_ID` | — | 0 (other portfolio) |
| `Portfolio Summary` | `TRANSIENT_UNLESS_OPERATOR_PERSISTED` | PERSISTED | 1 | 1 | 1..1 | 1 | `PLAIN_PORTFOLIO_ID` | — | 0 (other portfolio) |
| `investment.company-assessment` | `PERSISTED_ONLY` | PERSISTED | 1 | 1 | 1..1 | 1 | `ISSUER_SCOPE` | — | 0 (no portfolio reference) |
| `investment.holding-disposition` | `PERSISTED_ONLY` | PERSISTED | 1 | 1 | 1..1 | 1 | `HELD_POSITION_SCOPE` | **4** | **1** |
| `Investment Committee` | `DECLARED_NOT_PRODUCED` | NOT_PRESENT | 0 | 0 | — | — | — | — | — |
| `Allocation Recommendation` | `DECLARED_NOT_PRODUCED` | NOT_PRESENT | 0 | 0 | — | — | — | — | — |
| `Sector Dashboard` | `DECLARED_NOT_PRODUCED` | NOT_PRESENT | 0 | 0 | — | — | — | — | — |
| `investment.change-report` | `PERSISTED_ONLY` | NOT_PRESENT | 0 | 0 | — | — | — | — | — |

Report **names** (`reportType`), **types**, **ownership** (one owner pair, established from the execution's own
`GET /api/reports/context`, matching the approved carrier pair the repository pins) and **revision
references** (`artifactVersion`, `schemaVersion`, `supersedesReportId`, `generatedAt`) are all recorded above.
The identifiers themselves stay out of every published file: the collector's leak guard refused to write any
document that carried one, and the publisher re-checked independently.

## 6. Reconciliation against the captured portfolio revision

| Fact | Value | Source |
|---|---|---|
| Captured portfolio | `DHAN_PORTFOLIO` | `STL-02-W03-20261125T100309Z` (`reconciliation.json`) |
| Captured revision | **4** | same |
| Captured holdings | 65 (`totalHoldingsCount` = `holdings` array length) | same |
| Captured provenance digest | `5c53e6ba…3e5b` (64 hex) | same, re-hashed from the published detail response |
| Revision history entry at 4 | exactly 1, operation `MERGE`, holdings 65 | same |

| Linkage class | Count | Meaning |
|---|---|---|
| `PORTFOLIO_AND_REVISION_MATCH` | **1** | the holding-disposition artifact names the captured portfolio **and** records revision 4 |
| `PORTFOLIO_MATCH_OTHER_REVISION` | 0 | — |
| `PORTFOLIO_MATCH_REVISION_NOT_RECORDED` | 0 | — |
| `OTHER_PORTFOLIO_REFERENCE` | 2 | `Executive` and `Portfolio Summary`, scoped to the certified reference portfolio (`PF-REAL`) |
| `NO_PORTFOLIO_REFERENCE` | 1 | the issuer-scoped company assessment |
| `NOT_EVALUATED` | 0 | — |

This is the roadmap's acceptance sentence answered — *"counts reconcile to captured revision, empty /
unavailable / unknown distinguished"* — with the counts that exist, not with a proxy:

- **empty** is a successful `data: []` (never observed here);
- **unavailable** is `503 owner-context-unavailable` / `503 persistence-unavailable`, which the replay refuses
  to treat as empty (a document with no `data` array is a rejection);
- **unknown** is `NOT_EVALUATED`, which occurs only when no comparison basis is supplied.

What the match *means*, and what it does not: the disposition artifact **records** revision 4 and the captured
portfolio. It does not prove the artifact was computed from the captured holdings, and this record does not
claim that. The statement is exactly the one the persisted model supports.

## 6a. Privacy: what the publisher learned to refuse

Three leaks were caught by the guards during publication, and each was fixed at the source rather than
edited out of an artifact:

1. **The comparison-basis portfolio id reached `result.json`.** The basis is now recorded as
   `portfolioIdSha256` + `revision`; a reader confirms the basis by hashing a candidate id. This is a
   consistency aid, not a secrecy control: `DHAN_PORTFOLIO` appears by name throughout this repository's
   documentation, so its digest is not a secret. The identifier itself is simply kept out of the published
   artifact because the collector's own rule says so. The pre-seal guard now scans **every** file about to be
   published — sanitized JSON and markdown, `result.json`, `checks.json`, and the step record — for the
   portfolio id, the package path and the output root.
2. **Absolute local paths reached the published console log.** The raw log is no longer published: the
   package carries `output/collection-steps.json`, a fixed record per step, and the raw log stays
   LOCAL-ONLY in the run directory outside the repository.
3. **`manifest-verify.json` recorded an absolute manifest path** (the host script's form). The executor now
   records `manifest.json`, package-relative, so a published package is portable.

The final package was then scanned independently for the portfolio id, the reference portfolio, the
security and issuer ids, every report id and chain id, the owner pair, and the
`/tmp/`, `/home/` and `/mnt/` prefixes and any Windows drive-letter prefix: **zero hits across all seven published files.**

## 6b. Negative controls: the checks were exercised, not just observed to pass

A green check is only worth what it refuses. Four adversarial runs were made against the executor and the
inventory CLI, each on a package derived from the real one:

| Control | Action | Result |
|---|---|---|
| **Tampered package** | flipped one bit in `output/api-reports-artifacts.json`, left the manifest alone | `MANIFEST_ENTRY_MISMATCH` on that exact entry, exit 2, **no** inventory written |
| **Lying manifest entry** | edited the context file, left its recorded digest stale | `MANIFEST_ENTRY_MISMATCH` on that entry, exit 2, **no** inventory written |
| **Consistently re-sealed, malicious owner** | planted a canary in the context owner pair (both `tenantId` and `ownerUserId`) and recomputed **every** digest, so the package verified | package verified, replay succeeded, CLI reported `reportedOwnerMatchesDeclared = false` while still `INVENTORY_COLLECTED`; the **executor** turned that into `FAIL` (1 failed check) — see below |
| **Portfolio id in the basis** | (found during normal publication, §6a) the basis id reached `result.json` | pre-seal guard refused to seal, exit 70 |

The third is the one worth reading carefully, because it is a *limitation* surfaced rather than a pass. A
package whose manifest is internally consistent is indistinguishable from an authentic one at the digest
level — the manifest is the trust anchor, and an adversary who controls the package controls it. So the
executor's owner check compares what the artifacts **report** against what the context **declares**, and a
mismatch fails the run (`FAIL`, `owner-declared-matches-served = false`) instead of being explained away.
Two further properties were confirmed in that run: the canary pair appears **nowhere** in the output,
not even in the LOCAL-ONLY detail (the collector never writes tenant/user strings), and the executor's own
leak guard did not have to fire because the CLI had already cleared the document.

The second run of that control planted the canary **inside** `data.{tenantId,ownerUserId}` (where the CLI
reads it). Both properties held: the CLI still reported `INVENTORY_COLLECTED` — it inventories, it does not
grade — while `reportedOwnerMatchesDeclared` was `false`, and the executor's `owner-declared-matches-served`
check failed the run. So the verdict lives where it belongs (the executor), not in the collector.

This is now pinned by a test: `does not report the served owner as matching when the artifacts belong to
another owner` seals a package whose context names a different owner, asserts `VERIFIED` replay with
`reportedOwnerMatchesDeclared === false`, and asserts that the foreign owner pair is **not** published —
the cross-check is a verdict, not a disclosure.

The real execution passed that same check with the real owner pair (`owner-declared-matches-served = true`,
`persistedOwnedByDeclaredReportsOwner = 4` of 4).

## 6c. Why the evidence names `489dade9`, not the tip of this branch

The run records `irrCommit = 489dade9…ff7b` with `irrDirty = false`, and that is deliberate: an execution
records the tree it actually ran on, not the tree the work ended on. Commits after it touch documentation,
add a negative test, and extend this record — `git diff 489dade9 HEAD -- tools/windows/w03-inventory-collect.mjs
frontend/server/reports/inventory/` shows **one** changed file, `collectReportsInventoryCli.test.ts`, a test.
The executor, the replay reader and the CLI are byte-identical to what produced the measurement. Re-running on
the tip is *possible* but would produce a differently-named package with the same inventory, so the published
package was left as the record of the clean run rather than resealed to flatter the docs.

## 7. Reproducibility, and the failure mode that was designed out

The first attempt at this execution ran against a source package that had been copied to a scratch
directory. It **failed closed** (`MANIFEST_ENTRY_MISMATCH`, three `*.log` files listed but unpublished) —
the intended behaviour, and it produced no inventory. A second attempt succeeded on that scratch copy, but
the same package's `manifest.json` was **re-sealed twice** afterwards (2026-11-28T10:35:54Z and
2026-11-30T19:40:17Z), each time changing `manifest-verify.json` and therefore the manifest digest. A
published result must name a digest that can still be recomputed.

So the executor now:

1. recomputes the source `manifest.json` digest and **refuses to run when it differs from the supplied one**
   (`the source package was re-sealed after the run it measures`), and
2. records **both** `manifestSha256` (recomputed now) and `sealedAtManifestSha256` (supplied), so the two can
   never silently diverge.

The published run (§4) verified on a **clean tree at `489dade9`**, with `manifestSha256 ===
sealedAtManifestSha256 === 1e10442a…ef6884`.

**Reproduction, measured twice, and what exactly is stable.** Two independent re-runs were compared against
the published document, field by field.

1. *Same commit, no publication* (`…T195628Z`): the only differing field in the whole sanitized document was
   `apiReplay.replayedAtUtc`.
2. *From scratch, following §4 exactly* — fresh `git fetch` + `git archive` of the publication ref into an
   empty directory, on a later commit (`…T200250Z`): `schema`, `outcome`, `inventory`, `reconciliation`,
   `eligibility` and `checks` are **identical**, and these five fields differ, all of them necessarily:
   `runId` (fresh execution id), `consumerObservation.startedAtUtc` / `completedAtUtc` (when this run
   observed), `host.irrCommit` (the tree advanced), `apiReplay.replayedAtUtc`, and `localDetail.sha256` — the
   digest of the LOCAL-ONLY per-identifier detail file, which embeds those same run-specific values.

That is the honest shape of reproducibility for a point-in-time observation: **the measurement is stable, the
observation is not.** `inventory` and `reconciliation` are the measurement; run id, timestamps, the measuring
commit and the private detail digest are the observation. Digests over the *source package* do not vary at
all, because the package is fixed — and a package whose own digest changes is refused rather than re-measured.

## 8. Status, scope and what remains

**What is now established by execution**

- The collector exists on the integration branch, is typed, and is covered by 109 targeted tests inside a
  258-file / 3829-test full suite that passes. Its strict typecheck is now gated in CI (§9).
- The actual Reports population served by the owner's Reports surface is enumerated: 4 persisted artifacts,
  4 chains, 1 owner partition, revisions and schema versions recorded, three report types present and five
  modelled types absent — each *distinguished*, not lumped.
- The population is reconciled to the captured revision: exactly 1 artifact records it; the rest are named
  as other-portfolio or no-portfolio, and nothing is inferred.
- The evidence package is sealed (9/9 files) and published, and the published copy is sealed again (5/5).

**What is genuinely NOT established, and is not claimed**

- **NP-04 store bytes were not read in this execution.** The host-only private-copy path remains the only
  route to the store, and it was not run here. The replay measures what the API served.
- **The provenance digest is not on the API wire**, so digest-level linkage is `null` here; the host
  private-copy run is what would establish it.
- **The population is point-in-time.** It is the population as at the source execution's instant. Anything
  persisted afterwards is not in it. The 4 artifacts are, however, the same 4 across ten published
  executions spanning three days.
- **No `investment.change-report` exists**, and three modelled types are `DECLARED_NOT_PRODUCED` — these are
  findings about the repository's producers and the owner's data, not defects in the collector.
- **This run is not Windows-host evidence and is not an acceptance.** `evidenceEligibility` is
  `NOT_EVIDENCE_NOT_A_WINDOWS_HOST`, which the collector never grades higher than "subject to review".

**Remaining optional host step (does not change the findings above).** On the Windows host, from a checkout of
this branch:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\windows\collect-reports-inventory.ps1 -ValidateOnly
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\windows\collect-reports-inventory.ps1 `
    -ExpectedCaptureSha256 <the exact-capture SHA-256 from the sanitized capture summary>
```

That adds the two things the replay cannot: the store's own bytes (including a `-wal` holding
not-yet-checkpointed artifacts) and the provenance-digest linkage. It is additive, not a correction.

**Update 2026-12-03 — the host path (A) was executed and archived.** This record describes path **B** (the sealed API replay) in detail. Path **A** subsequently ran on the owner's Windows host: `w03-reports-inventory-20261202T204111Z-3d6a2aca`, `INVENTORY_COLLECTED`, 4 rows / 4 persisted / 4 chains / 0 broken, `RECONCILED_AGAINST_CAPTURE` via `EXACT_CAPTURE` at captured revision **1** with **0** exact portfolio-and-revision matches. Its package `W03-HOST-INVENTORY-20261202T204111Z-3D6A2ACA` is sealed (5/5) and archived on `main` by commit `1feb0034`; the two sanitized files recompute to the digests supplied before publication (`50efb5cd…4d49`, `aef7fd70…b755`), and they are the same values `result.json` records. Path A is the one that reads NP-04's own bytes, so it is the evidence this record's §8 "not established" list was waiting on for the store — but it is still not an acceptance and still does not show that any artifact was computed from the captured holdings. Both packages stay; neither replaces the other. Full facts: tracker §16.385 ¶7b.

**W03 disposition for this record.** The portfolio half rests on the published host execution
`STL-02-W03-20261125T100309Z` (PASS, manifest 9/9, revision 4 / 65 holdings, digest verified three ways). The
Reports half is now inventoried and reconciled to that revision by execution. Both halves are therefore
evidenced for the bounded single-user, locally hosted, non-production scope. The formal acceptance remains
the owner's review act; nothing here self-accepts, and the tracker entry (§16.385) records the same boundary.

## 9. CI coverage of the W03 typecheck (PR #681)

`npm run typecheck:reports-inventory` was run locally throughout this work but was not a CI gate. It is
now the step *Strict W03 Reports inventory and replay reconciliation typecheck* in
`.github/workflows/ci.yml` → job `verify`, placed after `npm run typecheck:replay-server`.

**Why it sits exactly there.** The target extends `tsconfig.replay-server.json`, so it transitively checks
the shared closure that imports `../../.cache/broker-import/...`. That directory is gitignored and absent on
a fresh checkout, and `typecheck:reports-inventory` has **no `pre*` hook of its own**. Verified locally with
`.cache` removed: running it before the materialisation fails with TS2307 on
`src/api/brokerHoldingsPreview.ts` — a red job that would blame the wrong code. `npm ci` runs
`pretypecheck` → `build:broker-import`, and `npm run typecheck` runs the hook again, so a position after both
adds assertion without adding a prerequisite.

**What it does and does not add.** It asserts that `server/reports/inventory/**` type-checks. It adds no test
execution: the 109 inventory tests were already collected by `npm run test:ci` in this job, because that run
is not path-filtered and `frontend/**` is a trigger path. It adds no evidence claim and changes no recorded
limitation — in particular NP-04's bytes still were not read, the provenance digest is still `null` here, and
this run is still `NOT_EVIDENCE_NOT_A_WINDOWS_HOST`.

**Controls.** On a clean `.cache` the full job order (`typecheck`, `typecheck:replay-server`,
`typecheck:reports-inventory`) returned exit 0 with zero TS errors. Injecting a real type error into
`reportsInventory.ts` failed the step with exit 2 and `TS2322`; removing it returned exit 0. The workflow
still parses as YAML (13 steps in `verify`) and the repository's path-filter regression
(`tests/validation/test_irr_workflow_triggers.py`, 4 tests) still passes.
