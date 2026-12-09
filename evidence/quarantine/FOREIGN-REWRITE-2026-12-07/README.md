# Quarantine — foreign rewrite of 10 tracked files (2026-12-07 session)

**Status: PRESERVED, NOT ACCEPTED. Not committed as findings.**

## What this is

On 2026-12-07 12:55 UTC, ten tracked files were overwritten in the working tree. This directory
preserves their rewritten bytes, the committed bytes they replaced, and the evidence establishing
provenance. Nothing here is an accepted finding.

## Cause — confirmed by deterministic reproduction

**The cause is our own script loop, not another agent.** Six `w11-*` scripts in `iips-platform/scripts/`
are *generators* that unconditionally `writeFileSync` their artifacts, and a loop executed over every
`w11-*` script ran all of them:

| Generator | Rewrote |
| :--- | :--- |
| `w11-dj-identity-02.ts` | both `identity-verification.json`; `IHCL-INTAKE`/`intake-manifest.json` |
| `w11-dg-pilot.ts` | `w11-dg/pilot-result.json` |
| `w11-dg-reachability.ts` | `w11-dg/source-reachability.json` |
| `w11-di-evidence.ts` | `w11-di/evidence-status.json` |
| `w11-di-worked-example.ts` | `w11-di/worked-example.json` |
| `w11-df-fixtures.ts` | all three `ST-*` self-test corpus records |

**Proof.** Each generator was re-run in an isolated `git worktree` at `ccd6685` and every output
byte-matched the working tree:

- `w11-dj-identity-02` → digest `527b5c1d…0228` (identical to the working `identity-verification.json`)
- `w11-df-fixtures` → `a8214bcc` / `9286b4db` / `4f936d4f` (identical to the three `ST-*` files)

A second independent signal: `git fsck` listed exactly ten dangling blobs, one per rewritten file,
all byte-identical to the working copies — the objects written by the run before `git reset`.

## Why the identity findings inverted

`w11-dj-identity-02.ts` rebuilds the artifact from a **hard-coded body** (`date: '2026-12-04'`,
`identityVerifiedExternal: false`, `observationQualified: false`) that predates the
IDENTITY-03/04/05, OBSERVATION-01/02 and IDENTITY-03-BRSR commits. Re-running it therefore
**reverts** every later finding. It is not expressing a new conclusion; it is replaying a stale one.

## Impact

| Artifact | Effect | Legitimate? |
| :--- | :--- | :--- |
| `W11-DJ-IDENTITY-02/identity-verification.json` (+ artifact copy) | GLEIF corroboration → `NOT_PERFORMED`; `leiBindsToCin` true→false; `identityVerifiedExternal` true→false; all four blockers lose `CLOSED`; `observationQualified` true→false; `admissibleObservationsAdded` 1→0; observation block deleted | **No — reversal** |
| `IHCL-INTAKE/intake-manifest.json` | regenerated | Subsumed by the identity reversal |
| `w11-dg/pilot-result.json`, `source-reachability.json` | re-measured; `measuredAt` 2026-12-06 → **2026-12-08T12:55:17Z** | **No — unrepeatable probe recording, not a reviewed measurement** |
| `w11-di/evidence-status.json`, `worked-example.json` | regenerated | **No** |
| `ST-*` corpus ×3 | gains `verdict`/`qualifiedVerdict`/`coverage`/`absences`; `Digest` recomputed | **Yes — content** |

## The one legitimate change

The `ST-*` corpus additions are our own W11-DJ-OBSERVATION work being regenerated: `verdict`,
`qualifiedVerdict`, `coverage` and `absences` in `EngineOutputs` were added in `5c218af8`/`7250b96`
but the corpus records were never re-generated, so they had gone stale. The figures check out
(7/9 PARTIAL, 8/9 PARTIAL, 9/9 `Buy` with empty `absences`). This should be re-landed deliberately
as a corpus refresh — not carried in as a side effect of a probe loop.

## Contents

- `changed-files.txt` — the ten paths
- `HASHES-working.txt` — SHA-256 + size of each rewritten file
- `working/` — byte-exact copies of the rewritten files
- `head/` — the committed (`ccd6685`) bytes they replaced
- `full-rewrite.patch` / `.diff` — the complete change, `git apply`-verified against `ccd6685`

## Recovery

    git apply evidence/quarantine/FOREIGN-REWRITE-2026-12-07/full-rewrite.patch

Authority restored with `git checkout -- .` against `ccd6685`.
