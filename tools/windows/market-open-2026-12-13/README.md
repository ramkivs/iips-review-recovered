# market-open-2026-12-13 — Phase 4 valuation read bundle

Prepared 2026-12-12 for the owner's market-hours execution of `Q3` / `U7`.
Nothing here has been executed. No vendor request has been made.

## Order of operations

For the single-page ordered version, see **`TOMORROW-2026-12-13.md`**.

| Step | Command | Spends? |
|---|---|---|
| 0 | `git checkout main && git pull --ff-only` in `C:\tmp\iips-review-recovered` | no |
| 1 | `cd frontend && npm run server:dev` (leave running) | no |
| 2 | `.\20-MARKET-OPEN-2026-12-13-PREFLIGHT.ps1` — repeatable | **no** |
| 3 | Record vendor tokens remaining + reset time by hand | — |
| 4 | `.\20-MARKET-OPEN-2026-12-13-ROUNDS.ps1` — asks you to type `SPEND` | **YES** |
| 5 | `.\20-MARKET-OPEN-2026-12-13-CLOSE.ps1` | **no** |
| 6 | Complete and file `RUN-NOTE.md` (this is what makes Q3 closable) | — |

### Step 4: ROUNDS, not READ

`READ` performs **one** read. That is the right tool for Q3/U7 — one clean, owner-executed,
filed valuation read — and it is enough to close Q3.

It is **not** enough to open W20. The gate requires `unknownInE === 0`: every eligible
holding valued on **one** capture. The vendor refuses from roughly contact 29, so a single
read cannot serve 65 identities, and W20 stays `BLOCKED`.

`ROUNDS` repeats the read 3 times about 2 minutes apart inside IPD's 900 s cache window,
with a **hard cumulative** ceiling on dispatches. It stops the moment every eligible
holding is valued, stops if the ceiling is reached, and stops on any round that produced
no measurement.

- Use `READ.ps1` when the objective is **Q3** (one filed read).
- Use `ROUNDS.ps1` when the objective is **W20** (attempt 65/65 coverage).
- Neither is a precondition for the other. If ROUNDS fails to reach full coverage, run
  `READ.ps1` anyway — Q3 does not depend on W20.

**Both write the W20-replayable artefact.** `READ` saves the route's response, which is a
projected view; `ROUNDS` saves the `PositionValuationReport` that the gate consumes. Only
the latter can be fed to `w20-gate.ts replay`. This is not a defect — the route does not
expose the report — but it means a θM decision belongs on the ROUNDS artefact, and
`ROUNDS` evaluates the gate for you.

### θM (the coverage threshold)

Recommended value: **`1`**.

The gate computes a ratio only when `unknownInE === 0`, and in that case numerator and
denominator are the *same sum* — the ratio is exactly `1.0` **by construction**. So:

- θM ≤ 1.0 → passes automatically whenever the gate can evaluate at all;
- θM > 1.0 → fails every real portfolio (the ratio can never exceed 1.0).

Any θM below 1.0 would require **changing the gate**, because the gate cannot open without
full coverage in the first place. So `1` is not merely convenient: it is the only value
that is both achievable by the gate as written and meaningful as a definition —
*complete monetary coverage*. Use `-ThetaM 1`.

Changing it later costs nothing and spends nothing:

```
npx tsx server\investment\cli\w20-gate.ts replay --report <saved w13-report-*.json> --thetaM <value>
```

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

**ROUNDS** — spends, and says so. Drives `w20-gate.ts run` up to 3 times through the *same*
engine and readers as the route (it does not re-implement measurement, and it never drives
the HTTP route — that returns a view the gate cannot consume). Enforces a hard **cumulative**
dispatch ceiling across all rounds, stops as soon as every eligible holding is valued, and
records actual spend per round. It does **not** assume cache-warming works: it reports
dispatches against positions each round, and if round 2 shows no saving it tells you to stop
rather than pay for round 3.

**CLOSE** — spends nothing. Verifies nothing wrote, the package is complete, the binding is
single-revision, the weights residual is coherent at 2 dp, and mixed-currency suppression held.
**Reports** any shortfall in the A16 counter partition instead of asserting it is zero — see
run sheet §6a for why that matters.

## Publishing the W12 evidence package (A13) — spends nothing

`47-W12-A13-PUBLISH-EVIDENCE.ps1` is the A13 publication command (doc 35 §5). It reads saved files
only, asks once, and then: clones or fast-forwards `evidence/stl-w02-w12-publication`, runs the
**free** W20 gate replay at θM = 1 over the accepted 63/65 report, runs the **free** synthetic-vector
suite (18/18), runs `tools\windows\w12-a13-publish-evidence.mjs` (which verifies the face facts from
the report bytes, seals the package under `docs\evidence\snapshot-to-live\W12\STL-W12-A13-<utc>\`,
and appends the `LABELLED_PARTIAL` W12 entry to `publication-index.json`), then commits
`"Publish STL evidence: W12"` and pushes the evidence branch.

```powershell
cd C:\tmp\iips-review-recovered
powershell -ExecutionPolicy Bypass -File .\tools\windows\market-open-2026-12-13\47-W12-A13-PUBLISH-EVIDENCE.ps1
```

`-ConfirmRun` skips the prompt; `-NoPush` commits without pushing; `-EvidenceTree` reuses an
existing checkout. Exit `0` published · `1` not run · `2` refused or failed (nothing committed).

## Hard constraints

- No `U7` execution and no market-data request is made by preparing or inspecting these files.
- No portfolio mutation: the read is bound to a captured revision.
- **A run is not acceptance.** Acceptance is an owner act (`DUV-9`).
- **Do not re-run to get a cleaner result.** Inside 900 s it returns the same `asOf` and is not new
  evidence; record the refusal mix instead.

### Bounded target diagnostic for a planned one-round valuation

After a separately authorized preflight and a review of service readiness, the existing planned
read is unchanged:

```powershell
powershell -ExecutionPolicy Bypass -File `
  .\tools\windows\market-open-2026-12-13\20-MARKET-OPEN-2026-12-13-ROUNDS.ps1 `
  -Rounds 1 -MaxTotalTokens 150 -ThetaM 1
```

It asks for `SPEND`; it initiates the valuation read, after which W20 evaluates the saved report.
The budget is checked before/after a round, **not enforced in flight**: the first round can exceed
150 local IPD dispatches. Provider HTTP attempts/retries are not counted by this counter. Do not
call this a hard cap; choose whether to proceed with that limitation before typing `SPEND`.

For each successful report, `round-1\w20-target-diagnostic-<readId>.json` is written alongside
it, using existing in-memory reader diagnostics and report bytes; no extra quote request is made.
It contains the read ID, round, SHA-256 of the exact saved report, revision/capture time, local
IPD dispatch count, and exact identity/segment match, local dispatch state, boundary failure and
valuation status for the two named holdings. It omits free-text
errors, quote values, secrets, provider bodies and numeric Dhan IDs. Only explicitly allowed
status and error codes are included; unknown codes are suppressed as null. An ambiguous match is
reported as such; no call is not a vendor rejection. Share **only this sanitized JSON** after
reviewing it, not the raw capture, report or transport credentials. Failure to write this
best-effort diagnostic prints a warning; it does not change the saved report or the gate.

The IRR reader stops further identities in this read after its boundary returns `RATE_LIMITED`;
already-started work and other callers are not stopped. A local dispatch is not necessarily a
provider request, and the local dispatch count does not count provider retries. The sanitized
summary reports provider-side HTTP status, numeric requested IDs, response-key presence and
provider-start spacing as **unavailable**, not negative or zero: the present IRR path does not
prove a join between its per-identity actions and IPD's raw-exchange correlation IDs. Merely
finding a historical master ID or a same-time capture is not attribution.

IPD raw HTTP capture, if separately authorized, is configured in the **daemon process** via
`IIPS_DHAN_HTTP_CAPTURE_PATH`; setting it in the runner window cannot configure an already
running daemon. Configuring it requires an authorized daemon restart in the intended startup
session. Captures contain raw request/response bodies; retain them in a local-only directory,
never publish them. Capture may fail silently and may not be sufficient for attribution. Do not
restart or enable capture merely by invoking the rounds script.

A new read cannot establish the IDs sent or the response received on 2026-12-15. It cannot by
itself close W20/A14 or replace the accepted A12/A13 partial evidence. Two historic master IDs,
14667 and 21362, are not asserted to be current or to have been sent by a prior run.
