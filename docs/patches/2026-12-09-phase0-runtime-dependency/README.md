# Phase 0 / runtime-dependency correction — patch set for `local/arena-w09-w06-w13-verify`

Target: `local/arena-w09-w06-w13-verify` @ `c7f813c5a2ec8368ed30db7b3e03dbb77dfe4f47`
Source: `49ff51d2` (parent `c8f80c0e`), on `arena/89059f91-iips-review-recovered`.

---

## 1. Why this is a patch and not a commit on the target

The acceptance condition asks for a commit whose first parent is exactly `c7f813c5`. **That object is
not present in the authoring workspace**, so the commit cannot be created here:

```
$ git cat-file -t c7f813c5a2ec8368ed30db7b3e03dbb77dfe4f47
fatal: git cat-file: could not get object info

$ git ls-remote --heads origin | grep -c c7f813c5
0                    # 531 remote heads, none is local/* or *verify*
```

Git cannot write a commit whose parent it does not have. Fabricating a commit that merely *claims*
that parent would be worse than useless: the SHA would not match the real ancestry and the object
would be corrupt on the target. So this directory ships the correction as a patch, plus a harness
that proves the patch is exactly the `49ff51d2` change and that it applies cleanly. The final
commit on the target is then a one-command operation (§5) that is *guaranteed* to have the required
parent, because it is created by `git commit` in the worktree whose HEAD is that parent.

**Root cause of the failed cherry-pick is only that the authoring clone lacks `c8f80c0e`.** No code
conflict is involved: `c8f80c0e` and `49ff51d2` are both reachable from the pushed branch
`arena/89059f91-iips-review-recovered`, so after a `git fetch` the cherry-pick is trivial (§5,
option B).

## 2. What the correction contains

| File | Kind | Why |
| --- | --- | --- |
| `tools/windows/snapshot-to-live/stl-runtime-dependency-check.mjs` | new | read-only preflight: Node `>=22.13.0 <23`, `frontend/node_modules`, installed-vs-pinned version, lockfile cross-check, and proof that every `iips-production-market-data/<subpath>` IRR imports is exported and on disk |
| `tools/windows/snapshot-to-live/stl-runtime-dependency-check.test.mjs` | new | 8 `node --test` tests, incl. stale pin, missing install, absent `./dhan-server`, and read-only behaviour |
| `tools/windows/snapshot-to-live/w06-w13-runner-phase0.test.mjs` | new | 9 `node --test` tests for the Phase 0 contract: real markers, fatality, abort aggregation, stage gating, non-zero exit, dependency preflight ordering |
| `w06-w13-host-rerun.ps1` | modify | `$script:projectChecks` = the real structure, **all fatal**; dependency preflight in Phase 0; aggregated failure list; stage-skip message; `$script:exitCode` + `exit` |
| `tools/windows/snapshot-to-live/STL-CAPTURE-BINDING.Tests.ps1` | modify | existing `BIND-18a` / `BIND-18b` extended in place (no test added, removed or weakened) |
| `docs/snapshot-to-live-runbooks/09-W13.md` | modify | `npm ci` documented as a hard prerequisite; governed Node range; preflight command |
| `docs/snapshot-to-live-runbooks/17-W13-DEPENDENCY-AND-PHASE0-2026-12-09.md` | new | root causes and what is not claimed |
| `docs/snapshot-to-live-runbooks/README.md` | modify | index entry |

### Not touched — the already-integrated work

`STL-HELPERS.psm1`, `04-w06-quote-freshness-measure.ps1`, `08-w13-valuation-verify.ps1`,
`06-w09-readpath-verify.ps1` do **not** appear in the patch (verified:
`git diff --name-only c8f80c0e..49ff51d2` contains none of them). Root-marker discovery, the helper
import and provenance checks, W09 nested capture discovery and the explicit same-run W06/W13 binding
are therefore untouched and cannot regress.

## 3. Files in this directory

| File | Purpose |
| --- | --- |
| `0000-full-combined.patch` | `git format-patch` of `49ff51d2`; apply this if you want one operation |
| `0001-new-files.patch` | the three new `.mjs` files (no pre-image, so no conflict possible) |
| `0002-runner-phase0.patch` | `w06-w13-host-rerun.ps1` only |
| `0003-pester-assertions.patch` | `STL-CAPTURE-BINDING.Tests.ps1` only |
| `0004-docs.patch` | the three runbook files |
| `verify-applicability.py` | proves every hunk applies to its pre-image and reproduces the finished content |

Splitting by file is deliberate: if the target's `w06-w13-host-rerun.ps1` differs from `c8f80c0e`
(the likely case, since the target carries arena commits with different SHAs), only `0002` needs
attention — `0001` (new files) applies unconditionally, and `0003`/`0004` touch regions this
correction owns.

## 4. Applicability — what was actually proven here

```
$ python3 verify-applicability.py
… 8 files …
All 8 files: every hunk applies to its c8f80c0e pre-image and reproduces the 49ff51d2 content exactly.
```

and against a **real checkout** of the pre-image (`git archive c8f80c0e` into an empty tree):

```
$ git apply --check docs/patches/.../0000-full-combined.patch   -> clean
$ git apply          docs/patches/.../0000-full-combined.patch   -> applied
$ sha1sum each of the 7 existing files vs `git show 49ff51d2:<path>`
MATCH w06-w13-host-rerun.ps1
MATCH tools/windows/snapshot-to-live/STL-CAPTURE-BINDING.Tests.ps1
MATCH … (all 7)
```

Pre-image blob ids, for a direct comparison in the real worktree:

| Path | blob at `c8f80c0e` |
| --- | --- |
| `w06-w13-host-rerun.ps1` | `b7371ee061c83cd0823be891c1013939f6c84939` |
| `tools/windows/snapshot-to-live/STL-CAPTURE-BINDING.Tests.ps1` | `d9db0804cda2da27151676d3695c6ff39bf8b0de` |
| `docs/snapshot-to-live-runbooks/09-W13.md` | `20324269b4f48a91d0da49171e42440a84066f65` |
| `docs/snapshot-to-live-runbooks/README.md` | `7baa85d5856b301242550542649841fd4bb545bf` |

If `git rev-parse c7f813c5:w06-w13-host-rerun.ps1` equals `b7371ee0…`, the patch applies bit-exactly
and nothing below is needed. **If it differs**, the target carries a different history for that file;
use the hunk map in §6 to rebase just the additions. `0003`/`0004` touch only regions this correction
owns, so they are unaffected.

## 5. Producing the commit on the target (first parent = `c7f813c5`)

> **Preferred: use the integration tool.**
> `tools/windows/snapshot-to-live/stl-integrate-host-verify.mjs` does all of §5 and §6 below in one
> verified step — it classifies each file with `git apply` (apply / already-present / 3-way merge /
> conflict), writes only these eight paths, proves the result by blob id, preserves local
> modifications and untracked files, runs both regression suites, and commits. See
> `docs/snapshot-to-live-runbooks/18-PHASE0-CORRECTION-INTEGRATION-2026-12-09.md`.
> Use the commands below if you prefer to drive it by hand.

The commit must be made **in the worktree whose HEAD is `c7f813c5`**, which guarantees the required
parent. Nothing here rewrites, rebases or force-pushes the target branch.

```
cd C:\tmp\iips-review-recovered-arena-verify
git rev-parse HEAD        # MUST be c7f813c5a2ec8368ed30db7b3e03dbb77dfe4f47
```

**Option A — apply this patch set (no fetch of other branches needed):**

```
git apply --3way docs/patches/2026-12-09-phase0-runtime-dependency/0000-full-combined.patch
git status --short
git add -A tools/windows/snapshot-to-live w06-w13-host-rerun.ps1 docs/snapshot-to-live-runbooks
git commit -F - <<'MSG'
fix(stl): gate Phase 0 on the real project structure and on the W13 runtime's dependencies

… (subject/body from 0000-full-combined.patch) …
MSG
```

**Option B — cherry-pick, after fetching the source branch** (possible because `c8f80c0e` is on
origin):

```
git fetch origin arena/89059f91-iips-review-recovered
git cherry-pick -x 49ff51d2
```

`-x` records the original SHA in the message. Both options yield a commit whose first parent is
`c7f813c5`. Verify with:

```
git log --format='%H %P' -1        # second field must start with c7f813c5a2ec8368ed30db7b3e03dbb77dfe4f47
```

## 6. Hunk map (if the target's runner differs from `c8f80c0e`)

Every addition is independent, so a file that differs can still be corrected by hand:

| Location in `w06-w13-host-rerun.ps1` | Addition |
| --- | --- |
| after `$script:chainBroken = $false` | `$script:exitCode    = 0` |
| inside `if ($script:helpersImported -and -not $script:abort) {` | replace the `foreach ($projRel in …)` block with the `$script:projectChecks` contract (all `$true`) |
| after the per-stage SHA-256 loop | the whole dependency-preflight block (`$script:dependencyPreflight`, `Get-StlNodeExe`, `Invoke-StlNative`, fatal `Check 'dependency-preflight'`) |
| the `if ($preFails.Count -gt 0)` gate | aggregated list + `SKIPPED` line |
| end of file | `$script:exitCode` / `exit $script:exitCode` |

## 7. Preservation

- No reset, rebase, amend, force-push or rewrite of the target.
- `tools/windows/snapshot-to-live/STL-MANAGED-ENV.Tests.ps1` is **not** in this patch — the user's
  local modification is untouched.
- No other files are modified by the patch.
- IPD and the managed startup scripts are not touched; no IPD read at runtime.
- `npm ci` and host verification were **not** run as part of this ancestry correction.
- No publish, no manifest seal, no acceptance claim. W20 remains
  `BLOCKED / THETA_M_UNESTABLISHED`; no `-ThetaM`.

## 8. Verification status

| Check | Result |
| --- | --- |
| `verify-applicability.py` | 8/8 files, hunks apply to pre-image and reproduce the result |
| `git apply --check` / `--3way` on a real `c8f80c0e` tree | clean; applied output byte-identical to `49ff51d2` |
| `stl-runtime-dependency-check.test.mjs` | 8 passed / 0 failed (`node --test`) |
| `w06-w13-runner-phase0.test.mjs` | 9 passed / 0 failed (`node --test`) |
| Pester (`STL-CAPTURE-BINDING.Tests.ps1`) | **not run** — no PowerShell runtime in this environment |
| Applicability against `c7f813c5` itself | **not possible here** — the object is absent; §5 is the first place it can be confirmed |
