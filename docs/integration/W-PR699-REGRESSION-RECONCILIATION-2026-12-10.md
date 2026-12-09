# PR #699 — regression-test count reconciliation

**Date:** 2026-12-10
**Branch:** `arena/04f25b84-iips-review-recovered`
**Head at time of writing:** `3c88b7c5`
**Scope:** explanation only. No protected evidence, no frozen ratified artifact, and no test was
modified to produce this record.

---

## 1. The discrepancy

The prior report stated *"855 total, 849 pass, 6 failures"* but then named only four failing ids
(`not ok 658`, `661`, `665`, `670`). Both numbers were correct; they counted different things.

`node:test`'s `# fail` counts **leaf tests**, while a top-level `not ok` line can also be a **suite
wrapper** whose failure is a roll-up of the leaf failures beneath it. The four ids named were the
top-level lines. The six are the leaves.

## 2. The six counted failures, exactly

Counted from a single full run, `/tmp/notes/reg_final.tap`, produced by
`npx tsx --test tests/regression/*.test.ts` on `3c88b7c5`:

```
# tests 855   # suites 9   # pass 849   # fail 6
# cancelled 0 # skipped 0  # todo 0
```

The run emits **nine** `not ok` lines. Six are leaf tests (`# fail 6`); three are suite wrappers
that re-report their children and are not counted again.

| # | Level | Test id | Name | Parent suite |
|---|---|---|---|---|
| 1 | leaf | `not ok 2` | the pin manifest and the ratified ladder are not stale either | W11-DD — the committed evidence is the evidence |
| 2 | **wrapper** | `not ok 658` | W11-DD — the committed evidence is the evidence | *(top level; 1 failed child)* |
| 3 | leaf | `not ok 3` | the validation evidence is committed and current | W11-DD — the healthcare engine is data-driven and behaviourally identical |
| 4 | **wrapper** | `not ok 661` | W11-DD — the healthcare engine is data-driven and behaviourally identical | *(top level; 1 failed child)* |
| 5 | leaf | `not ok 1` | the manifest is ratified, Revision 5, and proposes zero barrels | W11-DS — the A13 manifest, Revision 5 |
| 6 | leaf | `not ok 2` | the manifest paths and blobs equal the A13 guard pins, exactly | W11-DS — the A13 manifest, Revision 5 |
| 7 | leaf | `not ok 3` | the A13 guard names the same manifest id and revision as the artifact | W11-DS — the A13 manifest, Revision 5 |
| 8 | **wrapper** | `not ok 665` | W11-DS — the A13 manifest, Revision 5 | *(top level; 3 failed children)* |
| 9 | leaf | `not ok 670` | W11-DE — the gate rests on the live acceptance evidence and manifest, not on a transcript | *(top level; leaf)* |

**Reconciliation:** 6 leaves = `1 + 3 = 4` under the W11-DD and W11-DS wrappers, plus `5, 6, 7`
under W11-DS already counted, plus `670` standalone. Concretely: leaves `{1, 3, 5, 6, 7, 9}` = **6**;
top-level `not ok` lines `{658, 661, 665, 670}` = **4**. The earlier report's "6" came from
`# fail`; its four ids came from the top-level lines.

## 3. Root cause — one defect, six symptoms

Every one of the six is the **same** stale binding: assertions still pinned to
`PA-W11-A13-V3-MANIFEST` **Revision 5** while the live generation has advanced past it.

The single mechanism, verified line by line in
`tests/regression/w11-dc-v3-engine-acceptance.test.ts`:

```ts
line  50: const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ds-2026-12-08';
line  52: const PINS_PATH = `${ARTIFACT_DIR}/v3-a13-pin-manifest-rev5.json`;   // frozen Revision 5
line  91: const committedPins = JSON.parse(readFileSync(resolve(REPO, PINS_PATH), 'utf8'));
line  94: const freshPins = buildPinManifestCurrent();      // REBUILT FROM LIVE CODE
```

`committedPins` is the frozen Revision 5 artifact — 15 entries, digest `48e70f91…`.
`freshPins` is not Revision 5: `buildPinManifestCurrent()` recomputes the entry set from the live
pin table, so it now carries **24** entries and digest `3031ce64…`. The frozen artifact and the
recomputation have diverged, and the tests compare them to each other. Symptoms:

- `not ok 1` (W11-DS): `assert.equal(freshPins.revision, 5, ...)` — the assertion names Revision 5
  but the rebuilt object reports the live revision.
- `not ok 2` (W11-DS): `assert.equal(Object.keys(pins).length, 15)` at line 369 against the live
  A13 guard pins. Recorded `expected: 15 / actual: 24`.
- `not ok 3` (W11-DS): the A13 guard is compared against a Revision-5 manifest id/revision.
- `not ok 2` (W11-DD): `assert.equal(committedPins.digest, freshPins.digest)` at line 106 —
  frozen `48e70f91…` compared with recomputed `3031ce64…`.
- `not ok 3` (W11-DD): `assert.equal(committed.digest, buildValidationEvidence(3).digest)` at
  line 269 — frozen `4d929449…` compared with recomputed `790bbeb8…`; the same
  frozen-artifact-versus-recomputation divergence, on the validation instrument.
- `not ok 670` (W11-DE): `buildPinManifestCurrent()` (recomputed) at test line 92, while
  `buildVerificationGate()` binds the live generation at `w11deGate.ts:872`.

The test file was **not** updated when the manifest advanced. That is the defect; it is in the
tests, not in the artifacts.

## 4. Evidence that these are pre-existing, not introduced by PR #699's repair commits

Four independent measurements, all reproducible with the same command
(`npx tsx --test tests/regression/*.test.ts`, Node v22.22.3, same `node_modules`):

| Tree | Command result | `not ok` top-level |
|---|---|---|
| **`3c88b7c5`** (current head) | 855 / 849 pass / **6 fail** | 658, 661, 665, 670 |
| **`6beca04c`** (before all four repair commits) | 855 / 849 pass / **6 fail** | 658, 661, 665, 670 |

Identical totals and identical failing ids. The repair commits did not add or remove a failure.

`not ok 670` at `6beca04c`, before any repair commit:

```
+ actual   '20c1240f992983ec60e543ff1b0ebdddc12095c52c04fe659d00661a0d680e41'   (gate basis, Revision 9)
- expected '3031ce64ae826d0f1df03ef0e1b9d8ef3caed7dd905e76d3b8e51b99b3ab8f4b'   (buildPinManifestCurrent())
```

`not ok 670` at `3c88b7c5`, after the Revision 10 reissue:

```
+ actual   'c98868bf926197d6298e399ea9ac4aeb5d23f9eba4305fb70e9223fd763a44f8'   (gate basis, Revision 10)
- expected '3031ce64ae826d0f1df03ef0e1b9d8ef3caed7dd905e76d3b8e51b99b3ab8f4b'   (buildPinManifestCurrent())
```

Only the *actual* moved, because only the gate's live basis moved. The **expected** value, the
failing assertion, and the defect are byte-identical before and after.

### 4.1 Bisection to the commit that introduced them

The W11-DD/DS/DE suites do not exist on `main`, so `main` is not the applicable baseline: the
suites are PR-owned. Bisected against the PR's own history:

| Commit | Suites | Result |
|---|---|---|
| `0699ffa9` W11-DC (introduced the file) | 34 | **34 pass / 0 fail** |
| `fab7d315` W11-DD | 34 | 0 fail |
| `ec76ff69` W11-DL | 34 | 0 fail |
| `9a61d670` W11-DO | 34 | 0 fail |
| `deca8970` W11-DS | 45 | **45 pass / 0 fail** |
| **`45c032a4` W11-ED (Utilities)** | 45 | **45 pass / 5 fail** ← boundary |
| `36ed5877` W11-EL | 45 | 5 fail |
| `05db7a0f` W11-EN | 45 | 5 fail |
| `ec8e47cb` W11-EQ | 45 | 5 fail |

The boundary is `45c032a4`, which reissued the pin manifest to Revision 6 (adding the three
Utilities v3.0.0 paths) **without** updating
`tests/regression/w11-dc-v3-engine-acceptance.test.ts`. `git diff deca8970 45c032a4` over that
test file is empty — it was not touched. Every later revision (7, 8, 9, 10) inherited the same
stale bindings, which is why the count has stayed at six since.

So: introduced at `45c032a4`, ~15 commits before the tracker correction, and untouched by
`68cb4173`, `dc0fbb77`, `a44e260c` and `3c88b7c5`.

## 5. Assessment and disposition

The six failures are **pre-existing within PR #699**, not regressions from the repair commits.
They are also **not harmless**, and this record does not describe them as such: they mean the
W11-DD/DS/DE guard suites are pinned to a superseded manifest and are therefore not currently
asserting what their names claim.

They are **out of scope** for the repair work authorised here. Correcting them means re-binding
those guards to the live generation — a governance decision about which generation the W11-DD/DS
evidence checks should track, not a mechanical repair. That belongs to a follow-up work item, not
to a merge-readiness change made under this authorisation.

Nothing in this record was achieved by editing a test to pass, and no frozen artifact was touched.

---

## 6. Final PR review record — 2026-12-10

Reviewed head: `c1f0c01c`, against base `main` (`7a445763`).

| # | Check | Result |
|---|---|---|
| 1 | Commit history preserved, no rewrite | PASS — 8 commits reachable (`315e25e8`, `fd843ac1`, `7a445763`, `6beca04c`, four repairs); no force-push |
| 2 | Main's content preserved | PASS — all **314** main sections present, **0 lost**, by whitespace-insensitive body probe |
| 3 | Duplicate tracker section ids | PASS — 412 sections, **0 duplicates**, max `§16.526` |
| 4 | Unresolved references / conflict markers | PASS — marker count **0** in tracker, `inputs.ts`, `types.ts` |
| 5 | Migration preserved | PASS — `§16.498–§16.526` present, 24/24; live next-free `§16.527` |
| 6 | Revision 9 unchanged | PASS — 0-byte diff vs `6beca04c`; digest `20c1240f…` |
| 7 | Revision 10 correct | PASS — reproduces from live code (`c98868bf…`), 24 entries, **0** hash disagreements |
| 8 | Supersession chain | PASS — rev8→rev7, rev9→rev8, rev10→rev9 all cite the predecessor digest exactly |
| 9 | Protected evidence untouched | PASS — `evidence/` diff vs `6beca04c` = **0 files**; vs base, 94 files, **all `A` additions, 0 modifications, 0 deletions** |
| 10 | Fabricated / stale digests | PASS — of 118 new-vs-main tracker digests, **118 corroborated by a committed artifact**, 0 tracker-only |
| 11 | TypeScript | PASS — `tsc --noEmit` exit 0 |
| 12 | Whitespace check | PASS — `git diff --check 7a445763...HEAD` exit 0 |
| 13 | S4-R3 | PASS — 10/10, and 10/10 from a different checkout path |
| 14 | A13 | PASS — `np12-n4` 51/51 |
| 15 | W11 gates | PASS — dc 95 / dd 174 / de 104 |
| 16 | Roster lint | PASS |
| 17 | Investment suite | 2450 tests / 2449 pass / 0 fail / 1 skipped |
| 18 | Regression suite | 855 / 849 pass / **6 fail** — all six pre-existing, bisected to `45c032a4` (§4.1) |
| 19 | Scope of repair commits | PASS — 1, 2, 1, 10 and 1 files respectively; no unrelated change |
| 20 | PR #727 isolation | PASS — untouched at `9a5a9afb`; its `.ci/check-iips-*.mjs` absent here |

**Review verdict: no material defect found.** The only outstanding failures are the six pre-existing
guard-suite assertions of §5, which are recorded, explained and deferred — not waived, and not
described as harmless.
