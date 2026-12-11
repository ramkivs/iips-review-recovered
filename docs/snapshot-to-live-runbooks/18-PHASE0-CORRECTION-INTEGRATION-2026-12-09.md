# Integrating the Phase 0 / runtime-dependency correction — 2026-12-09

The correction authored as Arena patch commit `db840908` (content commit `49ff51d2`) has to land on
`local/arena-w09-w06-w13-verify`, whose expected HEAD is
`c7f813c5a2ec8368ed30db7b3e03dbb77dfe4f47`.

---

## 1. Why the commit could not be made from the Arena workspace

`c7f813c5` is not reachable from the Arena clone, and it is not on GitHub either:

| Check | Result |
| --- | --- |
| `git cat-file -t c7f813c5…` | `could not get object info` |
| `gh api repos/…/branches/local/arena-w09-w06-w13-verify` | **HTTP 404** `Branch not found` |
| `gh api repos/…/commits/c7f813c5…` | **HTTP 422** `No commit found for SHA` |
| `git ls-remote --heads origin` (532 heads) | no `local/*`, nothing matching `*verify*` or `arena-w09` |
| runner blob across all 532 remote heads | present on **1** head only — `arena/89059f91-…`, i.e. our own |

Git cannot write a commit whose parent it does not have, and a commit that merely *claims* that
parent would have the wrong SHA and be a corrupt object on the target. So the integration has to
happen on the machine that has the commit. This document (and the tool it describes) is everything
up to that point, verified as far as it can be from here.

## 2. The tool

```
node tools\windows\snapshot-to-live\stl-integrate-host-verify.mjs --checkout C:\tmp\iips-review-recovered-arena-verify --status
```

`--status` is read-only. `--apply` writes. `--run-tests` runs both regression suites from the
integrated tree. `--commit` commits — and refuses unless tests passed and nothing outside the patch
changed. `--expect-head c7f813c5…` refuses to write when the checkout is not that commit.

### Classification is delegated to `git apply`, never to byte hashing

| `git apply` invocation | class | meaning |
| --- | --- | --- |
| `--check` | **APPLY** | target is at the pre-image; the patch fits |
| `--check --reverse` | **PRESENT** | target is already at the post-image; nothing to do |
| `--check --3way` | **MERGE** | target drifted, but merges cleanly |
| none of the above | **CONFLICT** | drifted with a real conflict — stop, do not guess |

Comparing the worktree with the patch's blob ids would be wrong: under `core.autocrlf` a CRLF
worktree never matches an LF blob, and a clean merge would be reported as a conflict. `git apply`
applies the same clean/smudge rules the commit will.

Two traps this tool exists to avoid, both found while testing it:

1. **`git apply --check --3way` exits 0 even when it applies with conflicts.** It prints
   *"Applied patch to 'x' with conflicts."* and returns success. Trusting the exit code alone reports
   a real conflict as a clean merge, so the message is checked too.
2. **A child `node --test` started from inside another test suite inherits `NODE_TEST_CONTEXT`**,
   attaches to the parent's reporter, prints no TAP summary and exits 0. Read naively, a suite that
   never really ran looks like a pass. A suite counts as passing only if the summary is present,
   reports zero failures, and the exit code is 0.

### What it guarantees

| Guarantee | How |
| --- | --- |
| only the eight patch paths are written | the path set is parsed from the patches, not listed by hand |
| nothing else changes | `git status --porcelain -z` before/after must differ only on those paths |
| local modifications and untracked files survive | `STL-MANAGED-ENV.Tests.ps1` is hashed before and after |
| content is exactly intended | each clean file must hash to the patch's post-image blob |
| a merge keeps the correction | a merge cannot hash to the post-image by design; instead every added line must be present and no conflict markers may remain |
| a failed test blocks the commit | exit 8, no commit |
| pre-staged unrelated paths block the commit | the index is checked before committing |
| originals are recoverable | every rewritten file is copied to `%TEMP%\stl-integration-backup-<stamp>\` |

## 3. Sequence to run on the host

```
:: 1. the checkout that already has the target commit
cd C:\tmp\iips-review-recovered-arena-verify
git rev-parse HEAD                       :: must be c7f813c5a2ec8368ed30db7b3e03dbb77dfe4f47
git status --short                        :: note the local modification + untracked files

:: 2. bring in the patches (the Arena branch also carries the pre-image blobs, so --3way works)
git fetch origin arena/89059f91-iips-review-recovered
git checkout FETCH_HEAD -- docs/patches/2026-12-09-phase0-runtime-dependency
git checkout FETCH_HEAD -- tools/windows/snapshot-to-live/stl-integrate-host-verify.mjs
git checkout FETCH_HEAD -- tools/windows/snapshot-to-live/stl-integrate-host-verify.test.mjs

:: 3. read-only inspection of every file against this checkout
node tools\windows\snapshot-to-live\stl-integrate-host-verify.mjs `
  --checkout . --expect-head c7f813c5a2ec8368ed30db7b3e03dbb77dfe4f47 --status

:: 4. integrate, prove content, run both suites, commit
node tools\windows\snapshot-to-live\stl-integrate-host-verify.mjs `
  --checkout . --expect-head c7f813c5a2ec8368ed30db7b3e03dbb77dfe4f47 `
  --apply --run-tests --commit
```

The commit created in step 4 has `c7f813c5` as its **first parent by construction**: it is made by
`git commit` in the worktree whose HEAD is that commit. Confirm with
`git log --format="%H %P" -1` — the second field must start with `c7f813c5`.

Nothing is reset, rebased, stashed or force-pushed; IPD is not touched; `npm ci` is not run; no
stage is executed.

## 4. If `w06-w13-host-rerun.ps1` is reported as MERGE

That is the expected case when the target carries its own edits to the runner. The tool will:

1. report the drift size against the pre-image;
2. apply with `--3way`;
3. verify that every line the correction adds is present and that no conflict markers survived;
4. tell you which target-side lines were kept.

If it instead reports **CONFLICT**, nothing is written. Do not hand-edit: the hunk map in
`docs/patches/2026-12-09-phase0-runtime-dependency/README.md` §6 gives each addition separately.

## 5. Verification performed before shipping this

| Case | Result |
| --- | --- |
| tool's own suite (`stl-integrate-host-verify.test.mjs`) | **12 / 12** |
| real patch set against a real `c8f80c0e` tree, `--apply --run-tests --commit` | **8 files integrated; 8/8 and 9/9 suites; all 8 blobs equal `49ff51d2`; local modification + untracked file preserved; single-parent commit** |
| real patch set against a drifted real tree (target-only comment in the runner) | classified **MERGE**, target line kept, correction present, 8/8 + 9/9, commit made |
| commit first parent in both runs | the checkout HEAD it was made on |
| Pester on Windows PowerShell 5.1 | **not run** — no PowerShell runtime in that environment |
| `c7f813c5` itself | **not testable from here** — the object does not exist; step 3 is the first place it can be confirmed |

No acceptance claim is made. W20 remains `BLOCKED / THETA_M_UNESTABLISHED`; no `-ThetaM`.
