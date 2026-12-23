# PR #902 renumbering / rebase PREP (authorized 2026-12-24, item 7 — prep only, not executed)

Arena: `arena/25134a6d-iips-review-recovered` @ `14035c3`. Evidence branch untouched.
Target: land Industrials enrolment (IES-014 v3.0.0, currently Gate Rev 16 on this
branch) onto `main` at **Gate Rev 19** (main is at Rev 18). Execution is a separate
turn once D-INT items 1–5 are signed (E-06 entry shape may supersede enrolment-only
re-emission) and full history is available locally.

## Collision inventory (verified 2026-12-24)

| Surface | This branch (Rev 16) | main (Rev 18 @ `1478fab`) | Collision |
|---|---|---|---|
| Gate revision slot | Rev 16 = Industrials enrolment | Rev 16 = Telecom E-06 entry (re-emit), Rev 17 = telecom+auto merge, Rev 18 = Materials SCORE-08 | Same number, different acts |
| Acceptance basis | Rev 16, 121 criteria / 11 engines, digest `03f33840…` | Rev 15, 110 criteria / 10 engines | Re-emit needed at 121 on merged tree |
| Ladder | Rev 14 | Rev 13 | Branch industrials section must ride on Rev 13 base → new ladder rev |
| Manifest | Rev 20 (+4 Industrials paths) | Rev 22 (Rev 17→20 telecom+auto, Rev 18→22 materials blob) | Merged manifest = main Rev 22 + 4 Industrials paths → Rev 23 |
| Artifact dir | `…/w11-de-pa-w11-ver-01-rev16-2026-12-23/` (acceptance16, ladder14, manifest20, validation16) | Same path name (telecom rev16 re-emit) | **Add/add path collision** — branch artifacts must move to rev19 dir |
| Emitter | `iips-platform/scripts/w11-de-rev16-evidence.ts` | rev17/rev18 emitters on main | New `w11-de-rev19-evidence.ts` copied/repathed from rev16 emitter |
| Gate code | `w11deGate.ts` REV16 block + industrials floor text | REV16/17/18 blocks | Insert REV19 block; keep REV15 archived byte-identical pattern |
| Tracker | §§16.650–16.657 (industrials line) | §§16.650+ (auto/telecom/materials lines) | Section collisions — renumber branch sections above main tip, fix citations |
| Tests/pins | np12, w11-dc/dd/de checks at Rev16 counts | Rev18 counts | Re-pin after re-emission; full battery rerun |

## Execution sequence (when authorized to execute)

1. Full-history fetch (`git fetch --unshallow origin main <branch>`) — sandbox clone
   currently refuses `merge-tree` (unrelated histories / missing merge-base objects).
2. Rebase/merge `main` (Rev 18) into the branch line; resolve tracker collisions by
   renumbering this line's §§16.650+ above main's tip (preserve ratified fingerprints
   citing SS numbers, per §16.634 precedent).
3. Re-emit Gate **Rev 19**: Acceptance (121 criteria incl. industrials, new digest),
   Ladder (Rev 13 base + industrials section), Manifest Rev 23 (main 22 + 4 paths),
   Validation reissue; archive branch Rev 16 artifacts under rev19 dir, move/rename
   colliding rev16 dir contents per gate convention.
4. Update `w11deGate.ts`/`w11dcEvidence.ts` live-basis pointers; verification-state
   industrials entry stays NOT ENTERED / E-06 only (no status change in this prep).
5. Battery: typecheck, w11-dc/dd/de checks, np12, integration, investment suites —
   all must pass on the merged tree before PR #902 is marked mergeable.
6. PR body collision notice updated; merge only on explicit PA command.

## Guardrails

- No changes to `evidence/industrials-intake-raw` raw filings (D-INT-4 follow-up
  commit is the sole exception, and only if the swap is approved in item 2).
- `liveQualificationAllowed:false` / `routingEligible:false` preserved through re-emission.
- This prep does not renumber anything yet: branch remains Gate Rev 16 until step 2–3 execute.
