# CI red on PR #733 — root cause: a pre-existing `main` failure, not this branch

**Status:** diagnosed and reproduced. The failing check is **not caused by this branch**.
It is a stale committed evidence artifact on `main` that `main`'s own CI never re-ran.

---

## 1. The failing check

`.github/workflows/ci.yml` job **`Typecheck · Test · Build`**, step 12
*"Run the full Vitest suite"* (`npm run test:ci`). Steps 9–11 (typecheck, replay-server
closure, W03 reports-inventory) all **pass**.

One test fails:

```
FAIL  server/investment/cli/rivHeadRevalidation.test.ts
      > RIV — the generator reproduces the committed evidence
      > rebuilds the three artifacts it writes byte-identically from the committed head payload

AssertionError: committed verification/mapping-census.json is not reproducible at this head
```

`1 failed | 3858 passed | 1 skipped` (3860 tests, 260 files).

## 2. The diff is exactly two counts

```
- "lineItemsInClosedVocabulary": 53,      <- committed census (expected)
+ "lineItemsInClosedVocabulary": 61,      <- regenerated at current head
- "lineItemsNotReachableViaCsv": 16,
+ "lineItemsNotReachableViaCsv": 24,
```

(`lineItemsWithNoTag: 32` is unchanged; 53 + 32 = 85 and 61 + 32 = 93 tag-map
positions respectively, which is consistent — no other count moved.)

## 3. Cause

The artifact is
`evidence/real-issuer/HEAD-REVALIDATION-INFOSYS-2026-11-12/verification/mapping-census.json`,
committed by `1a89d865` ("WI-13: re-validate Infosys at head a835d4a…") on 2026-11-12.

It records `lineItemsInClosedVocabulary: LINE_ITEM_IDS.length`
(`iips-platform/scripts/riv-head-revalidation.ts:812`), derived from
`Object.keys(LINE_ITEMS)` in `iips-platform/src/investment/contracts/lineItems.ts`.

At `1a89d865` that object had **53** keys. It now has **61**. The expansion landed in
`e1ec678e` ("feat(iid): L-035 — bind every nil declaration to a statement section and a
line-item class; resolved", +21/−6 on `lineItems.ts`).

So the recorded census stopped being reproducible when the governed line-item vocabulary
grew, and the artifact was never regenerated. The test is doing exactly its job: it exists
so that "a silent change in the engine, the policy or the mapping shows up here rather than
ageing in a directory nobody re-reads" (its own header comment). It caught real drift.

## 4. Why `main`'s CI did not catch it

`ci.yml` is path-filtered:

```yaml
on:
  pull_request:
    paths: ['frontend/**', '.ci/**']
  push:
    branches: [main]
    paths: ['frontend/**', '.ci/**']
```

`e1ec678e` touched `iips-platform/…` only — neither `frontend/**` nor `.ci/**` — so the
workflow did not run on that merge to `main`. No open PR touched `frontend/**` between then
and this one, so the failure first became observable on **this** PR.

`main`'s last green `ci.yml` run is 2026-12-08T15:47Z. Every run between then and now is on
this branch.

## 5. Proof by isolation

Reproduced in a throwaway clone at `/tmp`, never touching the working tree:

| tree under test | result |
| --- | --- |
| branch tip `9122362f`, fresh `npm ci` (lockfile pins verified) | **259 passed / 1 skipped — green** |
| `origin/main` `0e10c93b` alone, fresh `npm ci`, no branch changes at all | **`rivHeadRevalidation.test.ts` fails — 1 failed / 11 passed** |
| branch merged with `origin/main` (`9a8f7228`), fresh `npm ci` | **1 failed / 3858 passed — reproduces CI exactly** |

The middle row is the decisive one: the test fails on `origin/main` with **zero** changes
from this branch applied. `git diff --name-only <merge-base>..HEAD` shows this branch
touches **neither** `rivHeadRevalidation.test.ts` **nor** `mapping-census.json`.

The frontend tree is byte-identical between the branch tip and the merge result
(`git diff --stat 9122362f 9a8f7228 -- frontend/` is empty). The merge changes 368 files,
all under `iips-platform/` (167 of them non-test), which frontend tests import directly —
that is why the branch tip alone is green but the merge is red.

The other two artifacts the test checks (`independent-recomputation.json`,
`payload-diff-vs-wi3.json`) reproduce **byte-identically**; only `mapping-census.json` drifts.

## 6. Why this branch's job cannot be made green without touching `main`'s evidence

Making the check pass requires regenerating
`evidence/real-issuer/HEAD-REVALIDATION-INFOSYS-2026-11-12/verification/mapping-census.json`
so it records 61 / 24. That is a governed evidence artifact under `evidence/`, owned by the
WI-13 / L-035 line of work — not something this design-document branch should rewrite. Doing
it here would (a) put an unrelated evidence change in a design PR, and (b) silently restate a
recorded head re-validation that a different work item owns.

Two legitimate routes:

1. **A separate, correctly-scoped fix PR** that regenerates the census (and says in its own
   message that L-035 moved the vocabulary from 53 to 61, and that the artifact was stale
   from `e1ec678e` onward). Then this PR rebases/merges it and goes green. **Recommended** —
   the evidence change is attributable to the work that caused it.
2. **Land this PR with the check red and merge anyway**, recording in the PR that the single
   failure is pre-existing on `main` and reproduced there without this branch. Viable because
   the failing check is not required to be green to merge (PR is `MERGEABLE`), but it leaves
   `main` red for the next `frontend/**` PR.

## 7. Not the cause (ruled out, so nobody re-investigates)

- **Not flaky, not timing.** Reproduces deterministically in 3 independent trees; the failing
  assertion is a byte comparison, and it fails in 81–94 ms.
- **Not the private-dependency install.** `npm ci` from the committed lockfile succeeds and
  `node ../.ci/verify-ipd-pins.mjs` confirms all three IPD packages at their pinned SHAs
  (`12a3d625…`, `2e11fa3b…`, `97c8194b…`).
- **Not the environment.** Local Node `v22.22.3` / npm `10.9.8` matches CI's pinned
  Node 22 / npm 10, and the same failure reproduces locally.
- **Not this branch's conversion code.** The branch's `coverage-transport.ts`,
  `positionValuation.ts`, `sources.ts`, `w06CoverageHandoff.ts` changes are not in this test's
  import closure, and the test fails on `main` without them.
- **Not the untracked working-tree files.** Reproduced with them absent in a clean clone.

## 8. Unrelated, but found and fixed in the same pass

`STL-SCRIPTS.Tests.ps1` (the W11 Windows PowerShell check) is now **green** — both Windows
jobs pass. Three separate defects in test-authored regexes, each verified against the script
text under PowerShell's quoting rules:

| line | defect | fix |
| --- | --- | --- |
| :1026 | `"…-Ok \\(\\`$badgeInApi -or \\$true\\)"` — `$true` in a **double-quoted** string interpolates to `$True`, yielding regex `\True` → *"Unrecognized escape sequence \T"*; CI **crashed**, did not merely fail | suite's own `[regex]::Escape` idiom with a single-quoted literal |
| :1030 | same class; `$true` interpolated to **empty**, so `Should -Not -Match ""` could never fail — it had been passing for the wrong reason | same |
| :1033 | `Should -Not -Match '1/64 identity'` — the phrase survives in the **comment** documenting its removal, so the whole-file negative could never pass | scoped to non-comment lines with `(?m)^(?!\s*#)`; still catches a code-line regression |

**Standing lesson:** a single-quoted PowerShell string treats `\` as a literal backslash,
which .NET regex then reads as an escape. Write regex literals with `[regex]::Escape` and a
single-quoted argument, and never hand-count backslashes.

`STL-SCRIPTS-W06.Tests.ps1` has 5 assertions of the same interpolating shape, but that file
is not referenced by any workflow, so it is out of scope here and was left untouched.

---

## 9. Resolution taken — 2026-12-11

**Route 2 was chosen** (merge with the check red, diagnosis recorded on the PR).

- **PR #733 merged** at `2026-12-11T14:06:11Z` as merge commit **`58c55ab9`**.
  The decision and the evidence above are recorded in the PR thread
  (`#733` comment, 2026-12-11).
- At merge time both Windows jobs were **green**; the only red check was the
  pre-existing `rivHeadRevalidation.test.ts` failure described in §1–§5.

### Outcome, as predicted in §6

The merge carried 8 `frontend/**` files onto `main`, which is a `ci.yml` trigger path.
`main`'"'"'s CI therefore re-ran for the first time since 2026-12-08:

| run | commit | result |
| --- | --- | --- |
| `48097835305` | `52c2783e` | success — 2026-12-08T15:47Z (last green before this) |
| `48798761120` | **`58c55ab9`** | **failure** — `Typecheck · Test · Build` |

The failure is the same single pre-existing test. This is the expected consequence, not a
new regression: **`main` is now visibly red** rather than silently carrying a stale artifact
that no filter would trigger.

### Outstanding follow-up — the only remaining action

A correctly-scoped PR must regenerate

```
evidence/real-issuer/HEAD-REVALIDATION-INFOSYS-2026-11-12/verification/mapping-census.json
```

so that `lineItemsInClosedVocabulary` is **61** and `lineItemsNotReachableViaCsv` is **24**,
regenerated by `iips-platform/scripts/riv-head-revalidation.ts` rather than hand-edited. Its
commit message should state that L-035 (`e1ec678e`) grew the governed line-item vocabulary
from 53 to 61 and that the artifact was stale from that commit onward.

Until that lands, every PR touching `frontend/**` will fail step 12 on this one test.
The fix belongs to the WI-13 / L-035 line of work, not to the portfolio-valuation design
change that #733 carried.

---

## 10. Outstanding item closed — 2026-12-11T14:30Z

**PR #736 merged** as `1d109a78`, regenerating the artifact from §9.

Regenerated by the generator, not hand-edited:

```
tsx iips-platform/scripts/riv-head-revalidation.ts <out> \
  --head-payload evidence/.../artifact/assessment-payload-head.json \
  --head-summary evidence/.../runs/cli-head.json
→ wrote verification/mapping-census.json sha256:9fba8852…304e3
```

| artifact | result |
| --- | --- |
| `verification/independent-recomputation.json` | **byte-identical** — untouched |
| `artifact/payload-diff-vs-wi3.json` | **byte-identical** — untouched |
| `verification/mapping-census.json` | regenerated: 53→61, 16→24, +8 new line items |

The published valuation figures (875.34 / 1088.97 / 1399.81), the MoS band, the payload
diff and the L-041 observation are therefore all unchanged. `dataset-class-divergence.json`
was deliberately not emitted, as it records a 2026-11-12 observation rather than a
derivation from today's code.

### Verification

`server/investment/cli/rivHeadRevalidation.test.ts` — **12 passed**. Full suite
(`npm run test:ci`, the exact CI command) — **259 files / 3859 passed / 1 skipped, exit 0**.

`main` at `1d109a78` has tree `24594522…`, identical to the tested commit `02fc0196`, so
the green run applies to `main` exactly.

### Note on the trigger

`ci.yml` did **not** run for `1d109a78`: the merge carried only `docs/**` and `evidence/**`,
neither of which is a trigger path. This is the same filter that hid the original drift in
§4, now working in the other direction. The green result above is therefore a local full-suite
run on a tree proven identical to `main`, not a CI observation — stated plainly for the record.

`main` is green again for the next `frontend/**` change.
