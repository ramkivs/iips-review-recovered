# W11 DD/DS/DE guard repair — live basis versus frozen history

**Date:** 2026-12-10
**Base:** IRR `main` @ `e1662247` (PR #699 merged)
**Tracker:** §16.527
**Scope:** test and documentation only. No engine, calibration, pin artifact, gate artifact, or
protected evidence was modified.

---

## 1. What was broken

Six leaf-test failures were carried onto `main` by PR #699. They are recorded in
`W-PR699-REGRESSION-RECONCILIATION-2026-12-10.md` §2 and were bisected there to `45c032a4`
(W11-ED), which reissued the pin manifest to Revision 6 without updating its consumers.

```
w11-dc-v3-engine-acceptance.test.ts   W11-DD  the pin manifest and the ratified ladder are not stale either
w11-dc-v3-engine-acceptance.test.ts   W11-DD  the validation evidence is committed and current
w11-dc-v3-engine-acceptance.test.ts   W11-DS  the manifest is ratified, Revision 5, and proposes zero barrels
w11-dc-v3-engine-acceptance.test.ts   W11-DS  the manifest paths and blobs equal the A13 guard pins, exactly
w11-dc-v3-engine-acceptance.test.ts   W11-DS  the A13 guard names the same manifest id and revision as the artifact
w11-de-verification-gate.test.ts      W11-DE  the gate rests on the live acceptance evidence and manifest, not on a transcript
```

They looked like six independent faults. They were one.

## 2. Root cause — an overloaded builder

`buildPinManifestCurrent()` (in `scripts/lib/w11dcEvidence.ts`) declares:

```ts
revision: 5 as const,
workItem: 'W11-DS' as const,
supersedes: { digest: REV4_RATIFIED_DIGEST, ... },
```

but builds its `entries` from the **live** `PIN_ROLES` table:

```ts
const entries = Object.entries(PIN_ROLES).sort(...).map(...)   // 24 paths since Revision 9
```

Measured directly:

| Builder | revision reported | entries | digest |
|---|---|---|---|
| `buildPinManifestCurrent()` | 5 | **24** | `3031ce64…` |
| `buildPinManifestCurrentV9()` | 9 | 24 | `62c92cc8…` |
| `buildPinManifestCurrentV10()` | 10 | 24 | `c98868bf…` |
| frozen Revision 5 artifact | 5 | **15** | `48e70f91…` |

The function is therefore neither a faithful Revision 5 reproduction nor the live generation. Any
assertion that compares it to either is unsatisfiable. Six such assertions existed.

## 3. The contract, taken from the repository

The convention was already stated, in `scripts/w11-dd-check.ts`:

> `buildValidationEvidence` is W11-DD's instrument and names the Revision 5 manifest. W11-ED changes
> no validation measurement, so the frozen artifact is asserted as recorded and **is NOT rebuilt
> against the live Revision 6 manifest — rebuilding would silently re-attribute W11-DD's
> measurements to W11-ED**.

and again, in the same file:

> Revision 3 is now ALSO frozen […] **Assert the digest of record, never rebuild.**

So the rule applied here is the repository's own, not a new invention:

- **A frozen ratified artifact is asserted by its digest of record and never rebuilt from live code.**
- **A live-basis assertion binds the live generation through the builder that produces it.**

Each of the six assertions was classified against that rule *before* any edit. This is why not
everything was moved to Revision 10.

## 4. Per-assertion classification and repair

| # | Assertion | True subject | Was bound to | Now bound to |
|---|---|---|---|---|
| 1 | "pin manifest and ratified ladder are not stale" | **LIVE** (manifest half) | frozen Rev 5 artifact vs hybrid builder | live artifact vs `V10` builder |
| 2 | "validation evidence is committed and current" | **FROZEN** | frozen artifact vs `buildValidationEvidence(3)` | digest of record `790bbeb8…`; not rebuilt |
| 3 | "manifest is ratified, Revision 5, zero barrels" | **FROZEN** | hybrid builder | frozen Rev 5 artifact (15 entries) |
| 4 | "manifest paths and blobs equal A13 guard pins" | **LIVE** | hybrid builder, expecting 15 | `V10` builder, expecting 24 |
| 5 | "A13 guard names same id and revision as artifact" | **LIVE** | hardcoded regex `= 5` | guard revision == live artifact revision |
| 6 | "gate rests on the live acceptance evidence and manifest" | **LIVE** | hybrid builder | `V10` builder (what the gate binds) |

Three were historical claims wrongly routed through a live builder; three were live claims wrongly
routed through the Revision 5 builder. Symptomally identical, opposite repairs.

### 4.1 Why the Revision 5 artifact is still reproducible

Before exempting it as frozen, the 15 pinned files were re-hashed against the live tree:

```
rev5 entries=15  live-hash-match=15  changed=0  missing=0
```

All fifteen still hash to their recorded `sha256`, so Revision 5 reproduces exactly as a
**historical** artifact. The manifest did not rot; the builder stopped describing it. That is why
asserting the artifact by digest of record is correct and not a weakening.

### 4.2 A second defect in the same class

PR #699's Revision 10 reissued the manifest and re-pinned the Utilities engine blob
(`47240e31` → `88289904`), but left `A13_W11_A13_V3_MANIFEST_REVISION = 9`. The A13 guard thus
declared a revision that no longer matched the content it pinned — the same stale-assertion pattern,
in the guard rather than in the suite. It is now **10**, and assertion 5 requires the guard's
declared revision to equal the live artifact's revision, so the two can never diverge silently again.

## 5. Regression coverage against recurrence

Three tests were added to `w11-dc-v3-engine-acceptance.test.ts`. They assert the **relationship**
between the live artifact, the gate basis and the A13 guard — never a revision number — so they
survive every future reissue without editing, and fail at the reissue that forgets its consumers
rather than six revisions later:

1. the live pin manifest artifact is the one the live builder produces (revision, digest, membership);
2. the gate basis and the A13 guard both name the live revision, by digest and by count;
3. the live builder reports the revision its own supersession chain implies (Revision *N* supersedes
   the digest of record of *N−1*).

Two further tests pin the frozen Revision 5 manifest (digest, revision, 15 entries, per-file hashes)
and the frozen Revision 5 validation evidence (digest of record) so a future rewrite is loud.

## 6. Verification

| Check | Before | After |
|---|---|---|
| `w11-dc-v3-engine-acceptance` | 44 pass / **5 fail** | **49 / 49** |
| `w11-de-verification-gate` | 17 pass / **1 fail** | **18 / 18** |
| regression suite | 855 / 849 / **6 fail** | **859 / 859 / 0** |
| `tsc --noEmit` | 0 | 0 |
| `np12-n4` (A13) | 51/51 | 51/51 |
| `test:iid` | 2450 / 2449 / 1 skip | 2450 / 2449 / 1 skip (unchanged) |
| `w10-reconciliation` | PASS | PASS |
| `w11-dc` / `w11-dd` / `w11-de` | 95 / 174 / 104 | 95 / 174 / 104 |
| `lint:rosters` | PASS | PASS |
| whitespace `diff --check` | 0 | 0 |

**Negative controls, executed and restored:**

- revert `A13_W11_A13_V3_MANIFEST_REVISION` to 9 → **fails 2 tests** (`the A13 guard revision must
  equal the live manifest revision it pins`). The drift that previously went unnoticed now fails
  immediately.
- corrupt `REV5_VALIDATION_DIGEST` → **fails 1 test** (`the Revision 5 validation evidence must not
  be rewritten`).

**Integrity:** frozen Revision 5, Revision 9 and Revision 10 artifacts are byte-unchanged
(`git diff` empty); `evidence/` unmodified; only three test files changed.

## 7. What this does not claim

Repairing six guard assertions is not evidence of qualification. Nothing was certified, verified,
registered or made routable; no registry entry moved; the gate still reports `NOT ENTERED`, 0 of 3
engines, nothing certified. Revision 9 and Revision 10 are unamended. The failures repaired here were
defects in the guards' own bindings, and fixing a guard changes what the guard measures — not what
the system is permitted to do.
