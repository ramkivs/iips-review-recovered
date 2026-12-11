# Manifest design: retire the hybrid builder, derive the live revision

**Date:** 2026-12-10 · **Branch:** `arena/04f25b84-iips-review-recovered` · **Base:** `aff0f82e` (merge of PR #728)

**Status:** implementation and validation complete. Nothing is certified, verified, qualified or routable by this work, and the `PA-W11-VER-01` gate posture does not move: **NOT ENTERED**, 0 of 3 engines, each 7/8 with `E-06` blocking. No frozen artifact, no protected evidence and no historical record is altered.

This document is the record for the two design clean-ups identified after PR #728. It states what was found, what contract each builder now has, how the A13 revision is derived and validated, and what was measured. It does not restate PR #728's six-assertion repair, which is recorded at tracker §16.527 and in `W-GUARD-LIVE-BASIS-REPAIR-2026-12-10.md`.

---

## 1. What was found

PR #728 established the rule that a **frozen** ratified artifact is asserted by its digest of record and never rebuilt from live code, while a **live** claim binds `buildPinManifestCurrentV10()`. It left two structural causes in place.

### 1.1 The unversioned builder was a hybrid, not a Revision 5 builder

`buildPinManifestCurrent()` declared `revision: 5`, `workItem: 'W11-DS'` and `supersedes` Revision 4, but it enumerated its entries from the **live** `PIN_ROLES` table, which has held 24 paths since Revision 9. Measured:

| Called | Claims | Enumerates | Digest |
|---|---|---|---|
| `buildPinManifestCurrent()` | revision 5, supersedes Revision 4 | **24** entries | `3031ce64…` |
| The Revision 5 artifact of record | revision 5, supersedes Revision 4 | **15** entries | `48e70f91…` |

It was therefore neither a faithful reproduction of Revision 5 nor the live generation. Four live call sites used it while asserting Revision 5 — `w11-dd-check.ts`, `w11-dd-evidence.ts`, `w11-de-check.ts` and `w11deGate.ts` — and one function, `buildValidationEvidence()`, embedded it in emitted evidence.

The name was the trap: an unversioned `…Current()` reads as "the current one", so a caller cannot tell from the call whether it is asserting history or the live state. Every sibling is versioned (`…V6` … `…V10`); only this one was not, and only this one was ambiguous.

### 1.2 `buildValidationEvidence()` emitted an artifact that matched nothing

`buildValidationEvidence(3)` assembles `validation-evidence-rev5.json`, the W11-DD record of re-derivable validation measurements. Its `manifest` block came from the hybrid builder, so the file on disk records Revision 5 metadata over a **24-entry** membership — an artifact that matches neither the frozen record nor the live generation. Rebuilding it produced `4d929449…`, while the artifact of record is `790bbeb8…`.

This was previously treated as unfixable drift and asserted by digest only. It is not unfixable: the drift existed **only** because the instrument asked live code a historical question. Measured, with the manifest block read from the frozen Revision 5 artifact instead, the instrument reproduces `790bbeb8…` **exactly**, byte for byte.

### 1.3 The A13 guard restated a revision instead of reading it

`A13_W11_A13_V3_MANIFEST_REVISION` was a hand-maintained literal. PR #699's Revision 10 reissued the manifest and re-pinned one blob, but the constant stayed at **9**, so the guard declared a revision that no longer described the content it pins. PR #728 corrected the value to 10 and added an assertion that the declared revision equals the live artifact's revision — but the value was still a constant that a reissue must remember to edit.

The revision is already recorded, authoritatively, in the artifacts on disk. A constant that restates a recorded fact will drift from it; that is precisely what happened.

---

## 2. The API inventory, before and after

| Symbol | Before | After |
|---|---|---|
| `buildPinManifestCurrent()` | Unversioned; Revision 5 metadata over live 24 entries | **Deleted, not aliased** |
| `buildPinManifestRev5()` | — | **New.** Historical reproduction from a frozen 15-path table |
| `buildPinManifest()` | Revision 2 over live `PIN_ROLES` (its own known defect, disclosed below) | **Deleted in the follow-on change (§8)** — dead everywhere, reproduced nothing |
| `buildPinManifestCurrentV6` … `V9` | Report revision N over live 24 entries | **Deleted in the follow-on change (§8)** — dead, and inconsistent with their own artifacts |
| `buildPinManifestCurrentV10()` | Live generation, `c98868bf…`, 24 entries | Unchanged — **the only live-basis oracle** |
| `buildValidationEvidence(revision)` | Embedded the hybrid builder | Reads the frozen Revision 5 artifact |
| `livePinManifestRevision()`, `livePinManifest()`, `readPinManifestRevision()`, `LIVE_PIN_MANIFEST_PATH` | — | **New.** Authoritative live revision, resolved and validated |
| `PinManifestCurrent` (type) | Over-specified `revision: 5` intersection | **Renamed `PinManifestRev5`**, unambiguously historical |

**Compatibility approach: retire, do not alias.** An alias would preserve the ambiguity under a new spelling, and would let a future caller re-adopt the hybrid without noticing. `buildPinManifestCurrent()` is deleted; a test asserts the bare name is absent from the library and from all four consumers, so it cannot come back silently. Callers were migrated to whichever basis they actually need:

- `w11-dd-evidence.ts` writes the Revision 5 generation → `buildPinManifestRev5()`.
- `w11-dd-check.ts`, `w11-de-check.ts`, `w11deGate.ts` already bound `buildPinManifestCurrentV10()` for every live claim; their dead imports of the unversioned name were removed rather than re-pointed.

No duplicate builder was created. There is exactly one historical Revision 5 builder and exactly one live builder.

---

## 3. Historical and live contracts

### 3.1 `buildPinManifestRev5()` — historical, frozen membership

Reproduces the ratified artifact `w11-ds-2026-12-08/v3-a13-pin-manifest-rev5.json`:
`48e70f91ddfb8f89fe987deaad04ebf276462e4e96201be0f7c646cf3f44aa9c`, 15 entries, revision 5, superseding the Revision 4 digest of record.

Its membership comes from `PIN_ROLES_REV5`, a frozen table transcribed verbatim from the artifact. **Revision 5's membership cannot be derived from live code** — nine paths have been added since, so no derivation from `PIN_ROLES` can ever reproduce it. The table is stated once and never recomputed.

It reads the 15 pinned files' bytes from the working tree. A pinned file edited after ratification makes the builder disagree with its artifact, which is the signal the reproduction test reports; it is not a failure of the artifact, which stays frozen and is asserted separately by digest.

A measured check confirms the frozen table is not damaging coverage: all **15** Revision 5 roles are byte-identical to the live `PIN_ROLES` roles, so the no-re-pin property is why the artifact reproduces and a future edit to a shared role would be visible in both places.

### 3.2 `buildPinManifestCurrentV10()` — live

Unchanged. It remains the only live-basis oracle, and the gate binds it at `w11deGate.ts` L568 and L872. `scripts/w11-dd-check.ts` remains the precedent: the live artifact is compared against a fresh `buildPinManifestCurrentV10()`, never against history.

### 3.3 `buildValidationEvidence(revision)` — historical record, reproducing

The `manifest` block is read from the frozen Revision 5 artifact. The instrument's contract is now stated in its doc comment: it records **W11-DD's Revision 3 measurements under the Revision 5 manifest**, and it is not a live generator. Rebinding it made its owner (`w11-dd-evidence.ts`) safe to run again: writing the Revision 5 generation can only restate what was ratified, or fail. Before the change, the same script would have overwritten the ratified `790bbeb8…` with `4d929449…` on its next run — a latent hazard that is now closed.

### 3.4 `buildPinManifest()` — disclosed in PR #729, retired in §8

`buildPinManifest()` (revision 2) enumerated the live 24-entry `PIN_ROLES` while declaring Revision 2's nine entries — defective in exactly the way `buildPinManifestCurrent()` was. PR #729 disclosed it rather than repairing it: it was outside that change's authorised scope and `scripts/w11-dd-check.ts` still imported it.

The import turned out to be **dead** — `w11-dd-check.ts` imported the name and never called it, as did four other files. The follow-on change deletes the builder and the import with it (§8). This correction is recorded here because PR #729's own text asserted the import was live; it was not, and the earlier statement is superseded, not silently rewritten.

---

## 4. How the A13 revision is derived and validated

### 4.1 The authoritative record

`LIVE_PIN_MANIFEST_PATH` names the artifact of record for the live generation. A reissue adds its own directory and changes that one line; nothing else in the repository restates the revision number.

### 4.2 Derivation

`livePinManifestRevision()` scans `docs/integration/artifacts/*/v3-a13-pin-manifest-rev*.json`, keeps those whose `manifestId` is `PA-W11-A13-V3-MANIFEST`, and returns the highest revision. It refuses to guess:

- no artifact on disk → throws (nothing to resolve);
- no artifact naming the manifest id → throws (foreign tree);
- a revision in `2..highest` missing → throws (broken supersession chain);
- a revision recorded twice → throws (ambiguous live revision).

Revision 1 is legitimately outside the numbered sequence: it is recorded as `w11-dc-2026-12-04/v3-a13-pin-manifest.json`, the only generation without a `-revN` suffix, so the chain begins at 2.

Discovery is a single function, `livePinManifestArtifact()`, and it returns the **artifact** as well as its revision and path. Every live claim reads through it, so the revision, the digest and the path cannot describe different generations. It also refuses a file whose name disagrees with the revision inside it, which would otherwise let a copy of an older generation masquerade as the live one.

### 4.3 Validation — fail closed

`readPinManifestRevision(artifact)` returns a revision only for an artifact it can vouch for. It throws on: a non-object; a revision that is not a positive integer; a foreign `manifestId`; missing entries; a duplicate path; an entry that is not an `A`-only addition; a malformed `sha256`; and **a recorded digest that does not recompute from its own body.**

There is deliberately **no revision ceiling** — see §7, which records the forward-compatibility defect an allowlist caused and its repair.

The last check is the repository's existing artifact-validation convention, not a new one: every writer in `w11dcEvidence.ts` emits `digestOf({ ...body, digest: undefined })`, and all nine artifacts on disk (revisions 2–10) satisfy both that identity and `stableStringify(artifact) + "\n"` equals their own bytes. The digest check is what makes the revision *authoritative* rather than merely declared — a tampered revision that does not re-seal its digest is refused.

### 4.4 The guard validates the same revision and digest as the live artifact

`np12-n4-screen-producer.test.ts` now declares

```ts
export const A13_W11_A13_V3_MANIFEST_REVISION = livePinManifestRevision();
export const A13_LIVE_MANIFEST = livePinManifest();
```

and its contract assertion requires the declared revision to equal `A13_LIVE_MANIFEST.revision`, the id to equal `A13_LIVE_MANIFEST.manifestId`, and the digest to be a sha256. The W11-DS suite consumes the same exported values and additionally asserts that the guard's revision and digest are the live artifact's, and that the live artifact validates to its own revision.

### 4.5 No circular dependency

The direction is writer → record. `w11dcEvidence.ts` is the module that produces the manifest generation, and it reads the artifact it produces. The artifact is JSON on disk and reads nothing. The resolver never computes a digest from itself; it recomputes the digest of the artifact's own body, which is the writer's published algorithm. Measured, the resolver returns the revision the live builder emits (`10`) and the digest the live builder emits (`c98868bf…`).

### 4.6 Preserved: immutable historical revision assertions

Every frozen artifact keeps its own digest of record in a constant: Revision 2 `41fedd6f…`/`78b83cdb…`/`ff00abf2…`/`32e79cef…`, Revision 3 `e6f2f3bb…`, Revision 4 `d55d7faf…`, Revision 5 `48e70f91…` and `790bbeb8…`, Revision 9 `20c1240f…`, Revision 10 `c98868bf…`, gate spec `259b6cb0…`. None of these were recomputed, edited or derived. They are copies of what the repository recorded.

---

## 5. What was measured

| Check | Before | After |
|---|---|---|
| `npm test` (`src` + `tests/regression`) | 859 / 859 / 0 | **891 / 891 / 0** |
| … of which `tests/regression` | 832 pass, carrying 6 failures | **864 / 864 / 0** |
| `w11-dc-v3-engine-acceptance` | 42 tests | **54 / 54** |
| `np12-n4-screen-producer` (A13 guard) | 51 / 51 | **51 / 51** |
| `test:iid` (investment) | 2450 / 2449 / 0 / 1 skipped | **2450 / 2449 / 0 / 1 skipped** |
| `tsc --noEmit` (gated, `src/**`) | 0 | **0** |
| `tsc` over `src` + `scripts` + `tests` | 318 pre-existing errors | **318** — no new error kind |
| `w11-dc-check` | 95 | **95** |
| `w11-dd-check` | 174 | **174** |
| `w11-de-check` | 104 | **104** |
| `w10-reconciliation-check` | PASS | **PASS** |
| `lint:rosters` | PASS | **PASS** |

The suite total is smaller than PR #728's 942 because PR #728's figure accidentally double-counted: the W11 suite imported the A13 guard module, so `tsx --test` ran the guard file twice — once on its own and once nested inside the W11 suite. A first draft of this change did the same. The cross-file import was removed; the two files are now counted once each, which is why 942 became 891 while nothing stopped being tested. `891 = 27 (src) + 864 (regression)`, and 864 − 832 = 32 added regression tests.

The 318-error figure needs one sentence of care: `tsconfig.json` includes only `src/**/*.ts`, so scripts and tests are not part of the gated typecheck and carry 318 pre-existing errors. The comparison is baseline-versus-after on the same configuration, and the check is that the set does not change — not that it is zero.

### 5.1 Negative controls

Each control was applied to the scratch clone, run, and reverted; the restored state was re-confirmed.

| # | Control | Result |
|---|---|---|
| NC1 | Re-inject `buildPinManifestCurrent` into a consumer | **fails** — "scripts/w11-dd-check.ts still names the retired builder" |
| NC2 | Tamper one of the 15 Revision 5 pinned files | **fails** — "the Revision 5 builder must reproduce the digest of record" |
| NC3 | Rebind `buildValidationEvidence` to the live V10 manifest | **fails** — "the validation instrument must reproduce the Revision 5 digest of record" |
| NC4 | Narrow the supported generations to `2..9` | **fails** — "revision 10 is outside the supported generations 2..9" |
| NC5 | Re-declare the guard revision as a literal `9` | **fails** — "the A13 guard must derive its revision from the live artifact, not declare a literal", and "must equal the live manifest revision" |

NC5 is the direct reproduction of the PR #699 defect: the same literal, the same content, refused.

### 5.2 Focused coverage added

Historical builder semantics (reproduction, 15 entries, revision 5, Revision 4 supersession, no inherited additions); historical-versus-live separation (revision and membership must stay distinguishable, no Revision 5 pin may vanish from the live generation); retirement (the bare name is absent from library and consumers); live revision and content agreement (artifact versus builder versus derivation); guard revision and digest agreement; missing, malformed and unsupported inputs (14 refusal cases plus the on-disk artifact passing); future reissue detection without manual edits (each frozen generation validates to itself and the live revision is the next after the highest frozen one); no mutation of frozen artifacts (the instrument reproduces rather than rewrites, and the artifacts are byte-identical to `main`).

### 5.3 Evidence integrity

`git diff aff0f82 -- docs/integration/artifacts evidence` is **empty**: every frozen artifact, the supersession lineage and the `evidence/` tree are byte-identical to `main`. No artifact was regenerated, no digest rewritten, no protected evidence altered to document a result.

---

## 6. What this does not claim

No engine is certified, verified, qualified or routable. The gate still reports **NOT ENTERED**, 0 of 3 engines, each 7/8, blocking criterion `E-06`. Nothing here moves the posture: these are builder-contract and guard-hygiene changes.

`buildPinManifest()` and the V6–V9 builders were the follow-on candidates named here; they are **retired** in §8. What remains true: none of this certifies anything, and Revision 10 is still the live generation — Revision 11 has not been issued, and this change does not advance it.

**Next free tracker line: §16.529.**

---

## 7. Forward compatibility: the Revision 11 check, and the defect it found

PR #729 was required to show that a **valid future Revision 11** is accepted with no edit to the resolver, the guard or any test. It was not. Two defects were exposed, both repaired on the same branch.

### 7.1 What was found

A structurally valid Revision 11 artifact was constructed from the current schema, sealed with the repository's own `digestOf`, and published under `docs/integration/artifacts/fwd-2026-12-11/v3-a13-pin-manifest-rev11.json` (`54c5b8ec0c61b2031f4605b6bd9f3c20e71d2397229e6258a86b498014de6c81`, superseding `c98868bf…`). Against the unmodified code:

| Probe | Result |
|---|---|
| `readPinManifestRevision(rev11)` | **rejected** — "revision 11 is outside the supported generations 2..10" |
| `livePinManifestRevision()` | returned **11** — discovery was already correct |
| `livePinManifest()` | returned revision **10**, digest `c98868bf…` — it read the hard-coded `LIVE_PIN_MANIFEST_PATH` |
| A13 guard suite (`np12-n4`, 51 tests) | **failed to load** — the guard derives its revision at module load, so the rejection was a module-level throw |

So the defect was two-fold:

1. **A revision allowlist** — `SUPPORTED_MANIFEST_REVISIONS = { min: 2, max: 10 }` — made forward compatibility a hand-maintained fact. Widening it to `2..11` would have moved the same defect one revision out.
2. **A second, competing source of truth.** `livePinManifest()` read a literal path while the revision resolver scanned the tree. Discovery said revision 11; the digest said revision 10. Those two values are the guard's *and* the gate's agreement basis, so a reissue would have produced a guard that named revision 11 and a digest from revision 10 — the PR #699 failure mode, re-created in a new place.

### 7.2 The repair

- **The allowlist is deleted, not widened.** A generation is validated by its *structure*, which is stable across reissues. Revision-specific history is still enforced, but where it belongs: by the digest-of-record constants and the supersession chain, never by a ceiling. The lower-bound positivity check (`revision < 1`) remains.
- **Discovery is the single source of truth.** `livePinManifestArtifact()` returns the discovered artifact with its revision and path; `livePinManifestRevision()` and `livePinManifest()` both derive from it, so the three cannot disagree. It additionally rejects a file whose name disagrees with the revision it contains.
- **`LIVE_PIN_MANIFEST_PATH` is retained but demoted** to "the pointer to the Revision 10 generation PR #699 produced", documented as *not* the live-discovery source.

### 7.3 Result after the repair

With the Revision 11 artifact present and **no edit to the guard or to any test source**:

- `readPinManifestRevision(rev11)` → **11**
- `livePinManifestRevision()` → **11**
- `livePinManifest()` → revision **11**, digest `54c5b8ec…`, path `fwd-2026-12-11/…`
- **A13 guard suite: 51 / 51 pass, source unmodified.**

### 7.4 Rejection is not weakened

Fifteen fail-closed controls were re-run against the repaired resolver, all still refusing: missing and empty entries, bad `sha256`, non-`A` class, duplicate path, digest that does not recompute, non-sha256 digest, tampered body with a stale digest, non-integer and zero revisions, foreign `manifestId`, **duplicate revision 11**, **file name disagreeing with its recorded revision**, **gap at revision 11 behind a published 12**, and a tree with no manifest.

### 7.5 One deliberate, documented failure

With a published Revision 11 present, the W11-DC suite reports **exactly one** failure, and it is the correct signal:

```
the derived revision must equal the revision the live builder emits
11 !== 10
```

The resolver is forward-compatible; the **live builder** is not — `buildPinManifestCurrentV10()` still emits Revision 10. A manifest generation is not legitimately live until its builder emits it, so this assertion is the reissue end-stop that must fail. It names the builder, not the resolver, the guard or any test. Confirmed against the full suite: **1 failure of 891**, that test, for that reason. After removing the probe artifact, **891 / 891 / 0**.

Two further tests were also corrected, and neither weakened a claim:

- A negative control in the fail-closed test asserted that `revision: 11` is *refused* — it had encoded the ceiling itself. It is now a positive assertion that a validly sealed Revision 11 is **accepted**, plus that Revision 1 validates (the chain starting at 2 is a naming convention, not a validator rule).
- The gate-basis test compared a **frozen** gate record against whatever was live. A reissue would have made an unmodified historical record look defective. It now checks the basis against the generation it names, by revision, digest, id and path count, which is the coherent claim.

### 7.6 Coverage added

`a validly sealed future revision is accepted: forward compatibility is structural, not numeric` — constructs and accepts revisions 11, 12 and 40 from the current schema, and confirms a wrong seal is still refused. `the resolver carries no revision ceiling or allowlist to reintroduce` — asserts no allowlist constant, no numeric upper bound and no allowlist message can return. Both were negative-controlled: reintroducing a `REVISION_CEILING = 10` fails both.

### 7.7 After the probe

The Revision 11 artifact was a temporary probe and has been **removed**. Nothing it touched remains: `docs/integration/artifacts` and `evidence/` are byte-identical to `main`, and the full suite is green. Frozen Revisions 5, 9 and 10 are unchanged.

---

## 8. Retiring the remaining hybrid builders

PR #729 left five builders of the hybrid shape. This change deletes all five. Each was **verified independently** — they do not share a requirement, and two of them do not even share a return type.

### 8.1 What each builder actually emitted

The test is not "does it look historical", but "does it reproduce the artifact it names". Each was run and diffed against its own frozen artifact:

| Builder | Declared revision | Entries it emitted | Entries in its artifact | Digest emitted | Digest of record | Reproduces? |
|---|---|---|---|---|---|---|
| `buildPinManifest()` | 2 | 24 | **9** | `cd865347…` | `78b83cdb…` | **No** |
| `buildPinManifestCurrentV6()` | 6 | 24 | **18** | `d93ab30a…` | `3aaf2ab3…` | **No** |
| `buildPinManifestCurrentV7()` | 7 | 24 | **21** | `e0c94e67…` | `a1f15aa1…` | **No** |
| `buildPinManifestCurrentV8()` | 8 | 24 | **21** | `a5c1ea81…` | `186a5329…` | **No** |
| `buildPinManifestCurrentV9()` | 9 | 24 | 24 | `62c92cc8…` | `20c1240f…` | **No** |
| `buildPinManifestRev5()` | 5 | 15 | 15 | `48e70f91…` | `48e70f91…` | **Yes** — kept |
| `buildPinManifestCurrentV10()` | 10 | 24 | 24 | `c98868bf…` | `c98868bf…` | **Yes** — kept |

Every target enumerates the live 24-entry `PIN_ROLES` table while declaring an earlier revision. Revision 9 is the instructive row: it emits the *right count* and the *wrong membership*, so no count-based check could have detected it. Only the digest could, and it did.

### 8.2 Consumer inventory, classified

Each reference was traced to a call site, not merely to an import.

| Consumer | Imported | Called | Classification | Action |
|---|---|---|---|---|
| `scripts/w11-dd-check.ts` | `buildPinManifest`, V6, V7, V8 | **never** | dead import | imports removed |
| `scripts/w11-dd-evidence.ts` | `buildPinManifest` | never | dead import | import removed |
| `scripts/lib/w11deGate.ts` | `buildPinManifest`, V6, V7, V8 | never | dead import | imports removed |
| `tests/regression/w11-dc-v3-engine-acceptance.test.ts` | `buildPinManifest` | never | dead import | import removed |
| `tests/regression/w11-de-verification-gate.test.ts` | `buildPinManifest` | never | dead import | import removed |
| `scripts/w11-ed-evidence.ts` | V6 | **yes** | dead script — verifies a frozen artifact that is already asserted | **deleted** |
| `scripts/w11-em-evidence.ts` | V7 | **yes** | dead script | **deleted** |
| `scripts/w11-en-evidence.ts` | V8 | **yes** | dead script | **deleted** |
| `scripts/w11-er-evidence.ts` | V9 | **yes** | dead script | **deleted** |
| `docs/integration/W11-ES-…-2026-12-08.md` | — | — | historical tranche record (W11-EQ) | left as history |
| `docs/integration/W11-DD-CONSOLIDATED-…-2026-12-04.md` | — | — | historical tranche record (W11-DD) | left as history |

No consumer was classified "historical reproduction required": not one ever loaded its builder's digest. The four writer scripts are one-shot generators for artifacts that were written once in December 2026 and are frozen; re-running them today would emit the live membership under a historical revision number, which is the defect itself. Deleting them removes a foot-gun that could rewrite protected history if run.

### 8.3 What replaced them

Nothing, by design. A retired builder that is replaced by a thin wrapper has not been retired. Two tombstones in `scripts/lib/w11dcEvidence.ts` record what was deleted, the digests that were measured, and the artifact path that holds the real record. The live generation is discovered by `livePinManifestArtifact()` (PR #729) and built by `buildPinManifestCurrentV10()`; the historical generation that must be *reproduced* is `buildPinManifestRev5()`.

**Revision 10 remains the live generation.** This change does not advance it, and the builder's end-stop still fails if a Revision 11 artifact appears without a matching builder — correct reissue detection, not a ceiling.

### 8.4 The artifacts are the record now

Deleting four builders is only safe because the artifacts assert their own history. `scripts/w11-dd-check.ts` verifies the supersession chain 5 → 6 → 7 → 8 → 9 → 10 by reading the frozen files and comparing digests of record. It has never used these builders, so its 174 checks are unchanged.

A new test asserts that contract explicitly: every generation from Revision 2 to the live one is on disk, records its own revision, reproduces its own digest from its own body, and supersedes the digest of the generation before it. If an artifact were ever edited, that test fails — the builder's absence is not the guarantee; the artifact is.

### 8.5 Negative controls

| Control | Injected | Outcome |
|---|---|---|
| NC1 | `buildPinManifestCurrentV9()` re-added to the library | **fails** — "buildPinManifestCurrentV9 must stay retired" |
| NC2 | `buildPinManifest()` re-added | **fails** — "buildPinManifest must stay retired" |
| NC3 | Revision 9 artifact body edited (`barrels` 0 → 1) | **fails** — "must reproduce its digest of record from its own body" |

All three restored; `tsc` clean and the suite green afterwards.

### 8.6 What was measured

| Check | Before | After |
|---|---|---|
| `tsc --noEmit` | 0 errors | **0 errors** |
| Full regression | 893 / 893 / 0 | **895 / 895 / 0** (+2 tests) |
| `w11-dc-check` | 95 | **95** PASS |
| `w11-dd-check` | 174 | **174** PASS |
| `w11-de-check` | 104 | **104** PASS |
| `w10-reconciliation-check` | PASS | **PASS** |
| `lint:rosters` | PASS | **PASS** |
| `test:iid` | 2449 / 0 | **2449 / 0** |
| Frozen artifacts under `docs/` | — | **0 files changed** |

Revision 5 (`9290d96b…`), Revision 9 (`24e76153…`) and Revision 10 (`40cdbf4c…`) are byte-identical to merged main.

### 8.7 What this does not claim

No engine is certified, verified, qualified or routable. The gate still reports **NOT ENTERED**, 0 of 3 engines, each 7/8, blocking criterion `E-06`. Deleting a defective builder does not repair the history it mis-stated; the artifacts were always correct, and they remain the record. Revision 11 has not been issued.

**Next free tracker line: §16.530.**
