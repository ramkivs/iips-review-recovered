# market-open-2026-12-13 — Phase 4 valuation read bundle

Prepared 2026-12-12 for the owner's market-hours execution of `Q3` / `U7`.
Nothing here has been executed. No vendor request has been made.

## Order of operations

| Step | Command | Spends? |
|---|---|---|
| 0 | `git checkout main && git pull --ff-only` in `C:\tmp\iips-review-recovered` | no |
| 1 | `cd frontend && npm run server:dev` (leave running) | no |
| 2 | `.\20-MARKET-OPEN-2026-12-13-PREFLIGHT.ps1` — repeatable | **no** |
| 3 | Record vendor tokens remaining + reset time by hand | — |
| 4 | `.\20-MARKET-OPEN-2026-12-13-READ.ps1` — asks you to type `SPEND` | **YES** |
| 5 | `.\20-MARKET-OPEN-2026-12-13-CLOSE.ps1` | **no** |
| 6 | Complete and file `RUN-NOTE.md` (this is what makes Q3 closable) | — |

Full instructions, abort rules and decision gates:
`docs/snapshot-to-live-runbooks/20-MARKET-OPEN-2026-12-13-RUN-SHEET.md`
Governing procedure: `docs/snapshot-to-live-runbooks/19-PHASE-4-VALUATION-READ-PROCEDURE-2026-12-11.md`

## Why these three scripts are here and not in `snapshot-to-live/`

`tools/windows/snapshot-to-live/` is pinned at exactly **17 executables** by three guard tests
(`STL-SCRIPTS.Tests.ps1:127`, `STL-SCRIPTS-W06.Tests.ps1:140`, `STL-SCRIPTS-W15.Tests.ps1:178`).
These scripts are not STL sequence steps. Placing them there would have broken a pre-existing guard;
the guards are correct, so the bundle lives here instead.

## What each script guarantees

**PREFLIGHT** — spends nothing, issues only `GET /api/health` plus one `GET` to the valuation route
whose *refusal* (405) proves the verb guard is mounted. Refuses to pass if the checkout is a linked
worktree, on the wrong branch, dirty, or older than the merge commit. Checks `DUV-12`/`DUV-6`/`Q1`
artefacts are present in the tree. Safe to run repeatedly.

**READ** — refuses to run unless the tree is `main` and clean. Requires a typed `SPEND`
acknowledgement and a 3-second abort window. Preserves the raw response verbatim, extracts the
counters without recomputing them, and writes a run note with every field filled or explicitly
`UNKNOWN` (a blank reads as zero). Records refusals as a valid partial result.

**CLOSE** — spends nothing. Verifies nothing wrote, the package is complete, the binding is
single-revision, the weights residual is coherent at 2 dp, and mixed-currency suppression held.
**Reports** any shortfall in the A16 counter partition instead of asserting it is zero — see
run sheet §6a for why that matters.

## Hard constraints

- No `U7` execution and no market-data request is made by preparing or inspecting these files.
- No portfolio mutation: the read is bound to a captured revision.
- **A run is not acceptance.** Acceptance is an owner act (`DUV-9`).
- **Do not re-run to get a cleaner result.** Inside 900 s it returns the same `asOf` and is not new
  evidence; record the refusal mix instead.
