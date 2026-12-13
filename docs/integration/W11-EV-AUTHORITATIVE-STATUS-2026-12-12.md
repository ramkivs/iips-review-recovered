# `W11-EV` — Authoritative E-06 Status: `main` vs the feature branch

**Date (UTC):** 2026-12-12
**Scope:** status record only. This document enters no gate, freezes no dataset, certifies nothing.

---

## 1. The discrepancy

The repository publishes two different E-06 states, and both are correct *about themselves*:

| | `main` @ `f130e407` | `feat/w11-ev-next-hospitality-issuer` @ `343473a7` |
| :--- | :--- | :--- |
| `verification-state.json` `stateStatus` | `SPECIFICATION ONLY — GATE NOT ENTERED` | `ENTERED — sector.hospitality (E-06) frozen and returned; other engines unchanged` |
| `sector.hospitality` observations | `0` | `12` |
| `datasetDigest` | none | `9c8d36105ec72d8c121554b6fd9bde082a1f29e9b9a7861568ebbebfcb2679da` |
| Gate outcome | `NOT PASSED — GATE NOT ENTERED` | `IN PROGRESS · 1 of 3 engines entered` |
| Commits ahead of `main` | — | **24** |

**No pull request exists for this branch.** `gh pr list --head feat/w11-ev-next-hospitality-issuer --state all`
returns an empty set. The branch has never been proposed for merge, so this is not a stalled review — there
has been no review at all.

## 2. Which is authoritative

**Neither one alone. The branch is authoritative for E-06 evidence; `main` is authoritative for `main`.**

Stated precisely, so that no reader has to infer it:

- The **hospitality freeze and entry exist only on the branch.** They are real: the twelve observations are
  sealed, admissible and audited at 100 % agreement, and the dataset digest reproduces. They are *not*
  merged, *not* on `main`, and no document in this repository may present them as though `main` carried them.
- `main`'s `GATE NOT ENTERED` is **not stale or wrong**. It is an accurate statement about `main`. Anyone
  reading `main` should see E-06 unentered, because on `main` it is.
- **The programme status of record is `main`.** A gate state that exists on an unmerged branch is a
  *candidate* state. Until it is merged, E-06 is **entered on the branch and unentered in the programme.**

This is why the tracker carries the `W11-EV` reissue as an appended note rather than as an amendment to a
numbered section: appending records that the work happened; amending a numbered section would assert that the
programme had adopted it.

## 3. What must not be done with this

- **Do not discard the branch.** The twelve sealed observations, the Revision-2 waiver and the entered state
  are the only E-06 evidence in existence. Deleting or resetting the branch destroys it; there is no
  reconstruction path, because §5.1 voids any observation that is not sourced to sealed primary documents.
- **Do not describe E-06 as merged.** No PR exists; nothing has been reviewed.
- **Do not rewrite `main`'s state artifact to match the branch.** That would fabricate a programme-level
  entry that no merge authorised.

## 4. Resolution path

The discrepancy closes only by one of two explicit acts, neither of which this document performs:

1. **Merge the branch** (24 commits) to `main` through a PR, at which point `main`'s state artifact is
   replaced by the branch's and E-06 becomes entered in the programme; or
2. **Record a decision to hold** the branch unmerged, in which case `main` remains authoritative and E-06
   remains unentered, and the branch is preserved as a candidate.

Until one of those is recorded, the correct reading of any W11 status dashboard is:

> **E-06 hospitality: entered on `feat/w11-ev-next-hospitality-issuer`, not entered in the programme.**
> **Consumer and healthcare: unentered everywhere, no observations held on any branch.**

## 5. What is unchanged by this record

`sector.consumer` and `sector.healthcare` are unentered on both refs. Nothing is certified, registered,
qualified, routable or released. `PA-W11-VER-01` Revision 1 gates remain in force; the Revision-2 waiver is
scoped to `E-06` / `HM-008` / `7-of-8` only and alters no other engine.
