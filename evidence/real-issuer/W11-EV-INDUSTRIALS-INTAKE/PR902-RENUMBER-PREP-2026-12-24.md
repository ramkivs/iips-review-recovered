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

## Execution findings 2026-12-24 (full history fetched; dry-run only)

Per single-user instruction 2026-12-24 (signature formalities dropped; substantive
D-INT defaults still unapplied until an option is picked in chat):

- **Full history:** `git fetch --unshallow origin main arena/… evidence/…` done;
  repo no longer shallow. Tags/branches fetched.
- **Merge-base:** `b629d4f2bdc6d33e126ac3b82892ff59e66b674e` (Merge PR #899,
  2026-12-23) — the branch point named in the session note.
- **Divergence:** main `1478fabe` is **+37 commits** past merge-base (Gate Rev 16
  Telecom → Rev 17 auto+telecom → Rev 18 Materials SCORE-08; tracker to §16.662);
  arena `0c99b04` is **+17** (Industrials C5/C6 + Issuer-2 intake line, §§16.650–16.657).
- **Non-destructive dry-run:** `git merge-tree --write-tree main arena` exit 1 with
  **17 conflicts** (working tree untouched): 14 content — master tracker, gate doc
  `PA-W11-VER-01-V3-VERIFICATION-GATE-2026-12-04.md`, `verification-gate.json`,
  `verification-record-template.json`, `verification-state.json`, `w11dcEvidence.ts`,
  `w11deGate.ts`, `w11-dc-check.ts`, `w11-dd-check.ts`, `w11-de-check.ts`,
  `np12-n4-screen-producer.test.ts`, `w11-dc-v3-engine-acceptance.test.ts`,
  `w11-de-verification-gate.test.ts`, `w11-dg-source-access.test.ts`; 3 add/add —
  `verification-gate-rev15-a395d72c.json`, `v3-a13-pin-manifest-rev20.json`
  (Rev 20 name taken on both lines: branch = +Industrials, main = telecom/auto
  re-emit inside Rev 17), `w11-de-rev16-evidence.ts`.
- **Renumber dry-run tooling: none.** `w11-de-rev16-evidence.ts` has no argv/dry-run
  mode — it writes artifacts directly (verified: no `process.argv` handling). A
  Rev 19 emitter must be authored (`w11-de-rev19-evidence.ts`, adapted from the
  rev16 emitter) and first run only on the merged tree.

## Rev 19 re-emission checklist (execute on merged tree, in order)

1. Merge main into arena line (or rebase arena onto main — PA go-ahead gate;
   **final rebase/force-lease remains gated, not performed**). Resolve the 17
   conflicts above keeping: main's Rev 16/17/18 blocks + branch Industrials
   enrolment block relabelled Rev 19.
2. Gate: insert `ARTIFACTS_W11DE_REV19 = …-rev19-2026-12-24`; live basis points to it;
   Rev 15 archive discipline preserved.
3. Acceptance: re-emit at 121 criteria / 11 engines (main 110/10 + industrials 11),
   new digest; branch Acceptance Rev 16 number is consumed on main by Telecom —
   merged acceptance takes the next free number after main's current (Rev 15→16
   in merged history; verify at execution).
4. Ladder: main Rev 13 base + branch Industrials section → next ladder rev.
5. Manifest: main Rev 22 + 4 Industrials v3 paths → **Rev 23**; all content hashes
   re-verified against merged tree.
6. Validation evidence reissued at merged revision; `verification-state.json`
   hand-edit (industrials stays NOT ENTERED / E-06 path only).
7. Tracker collisions: branch §§16.650–16.658 vs main to §16.662 — renumber branch
   sections above main tip at merge time, fix citations, preserve ratified
   fingerprints (§16.634 precedent).
8. Battery on merged tree: typecheck, w11-dc/dd/de checks, np12, integration +
   investment suites, industrials intake checker (report-bound). All PASS required
   before PR #902 is declared mergeable.
9. PR #902 body collision notice updated; merge only on explicit command.
