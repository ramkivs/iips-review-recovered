# MARKET-OPEN 2026-12-13 — master run sheet for closing the valuation workstream

**Prepared:** 2026-12-12, from merged `main` (`f130e407`), read-only.
**Audience:** the owner, at the keyboard, during market hours.
**Status:** PREPARATION ONLY. Nothing here has been executed. No vendor request has been made, no
market-data budget spent, and `U7` has not been run.

---

## 0. The one thing to read first

> **Three of the four open items cannot be closed by a script. They close by an owner *act* after
> the evidence exists.** A successful run produces evidence; it does not produce acceptance.

| Open item | Closes how | Closes when |
|---|---|---|
| **Q3 / U7** — Phase 4 valuation read | A run note **filed by you** (procedure §5) | After a `200` run, same session |
| **Q1** — 35-vs-37 refusal counts | Already **evidence-reconciled** (`docs/integration/Q1-REFUSAL-COUNT-RECONCILIATION-2026-12-12.md`); Monday's run supplies fresh evidence, not a new reconciliation | Evidence captured; closure is yours |
| **W-30 `GET` verb** | **Not in scope Monday.** Changing a certified surface is its own decision | Not Monday |
| **W12 reconciliation** | Needs an **independent W12 reference figure** — not produceable by any IRR script | Blocked on input you must supply |

**Do not treat "the run went green" as "the item is done".** That distinction is the whole point of
the `DUV-9` rule this procedure is built around.

---

## 1. What Monday is actually for

The valuation screen is merged and works. What it has **never** had is a live, market-hours,
owner-executed read whose result was filed. That single gap blocks or gates four things:

1. **Q3/U7** — the procedure exists (`docs/snapshot-to-live-runbooks/19-PHASE-4-VALUATION-READ-PROCEDURE-2026-12-11.md`)
   but has never been run. It says so itself in §5: *"Q3 remains open until the owner files such a
   note."*
2. **Fresh post-merge evidence** — the last measurement predates both the merge and the weights work.
3. **Q1 fresh evidence** — the reconciliation explains the old counts; Monday gives a new run whose
   counts have no 35/37 ambiguity, because the script now records per-row `quoteErrorCode`.
4. **The W12 reference figure** — the run's stored-vs-observed comparison is the closest thing to an
   independent reference the programme can produce without a vendor feed.

**Explicitly not Monday's purpose:** closing W06, W12, W20 or θM. None of those move on one screen
read, and §7 below says why.

---

## 2. The bundle

All four files live in `tools/windows/market-open-2026-12-13/` (scripts) and
`docs/snapshot-to-live-runbooks/` (documents). They are **deliberately not** in
`tools/windows/snapshot-to-live/`: that directory is pinned at exactly **17 executables** by three
guard tests (`STL-SCRIPTS.Tests.ps1:127`, `STL-SCRIPTS-W06.Tests.ps1:140`,
`STL-SCRIPTS-W15.Tests.ps1:178`), and these are not STL sequence steps. Adding them there would
have broken a pre-existing guard — the guards are correct and stay as they are.

| # | File | What it is | Runs? |
|---|---|---|---|
| A | `19-PHASE-4-VALUATION-READ-PROCEDURE-2026-12-11.md` | The governing procedure (U7). **Updated today** — see §6 | procedure only |
| B | `20-MARKET-OPEN-2026-12-13-PREFLIGHT.ps1` | Read-only preflight, **spend-free** | Yes, first |
| C | `20-MARKET-OPEN-2026-12-13-READ.ps1` | The spending read + auto-captured run note | Yes, second |
| D | `20-MARKET-OPEN-2026-12-13-CLOSE.ps1` | Post-run state verification, **spend-free** | Yes, last |
| E | This run sheet | Order of operations, abort rules, decision gates | — |

**Why B and C are separate scripts.** Preflight must be runnable *repeatedly and fearlessly* — it is
how you find out you are not ready. A spending read must not be casually re-runnable. Splitting them
means "check again" never costs money, and "read" is always a deliberate act.

---

## 3. Order of operations

Run **every** command from the merged checkout, not a worktree:

```powershell
cd C:\tmp\iips-review-recovered
git fetch origin --prune
git checkout main
git pull --ff-only
git rev-parse HEAD          # expect d348e6ed or later (main has advanced past the f130e407 merge)
git status --porcelain      # expect EMPTY. If not, stop — see §5 A5
```

> **Why this matters.** A worktree or a stale branch silently serves different code. The pre-merge
> W06 investigation lost two days to exactly this: *"a different checkout was serving the API port"*
> (`docs/integration/W12-RUNBOOK-STATUS-2026-12-11.md:104-106`). Preflight checks the tree **and**
> the served build (§5 A3/A4) precisely because a correct tree can still be served by the wrong
> process.

### Step 1 — Start the API (must be the merged tree)

```powershell
cd C:\tmp\iips-review-recovered\frontend
npm run server:dev
```

Leave it running. It binds `127.0.0.1:8787` (`EXEC_TRANSPORT_PORT` defaults to `8787`).

### Step 2 — Preflight (spend-free, repeatable)

```powershell
cd C:\tmp\iips-review-recovered
powershell.exe -NoExit -ExecutionPolicy Bypass -File `
  .\tools\windows\market-open-2026-12-13\20-MARKET-OPEN-2026-12-13-PREFLIGHT.ps1
```

**Gate:** `PASS` or `PASS WITH WARNINGS`. On `FAIL` or `BLOCKED`, **stop**. Fix, re-run. No spend
has occurred at this point.

### Step 3 — Capture the "before" spend state

Write it down by hand (the script prompts for it):

```
Vendor tokens remaining before: ______    reset time (UTC): ______
```

If you do not know these, record `UNKNOWN`. **A blank reads as zero**, which is a false claim.

### Step 4 — The read (this spends)

```powershell
powershell.exe -NoExit -ExecutionPolicy Bypass -File `
  .\tools\windows\market-open-2026-12-13\20-MARKET-OPEN-2026-12-13-READ.ps1
```

Optional arguments — confirm them before pressing Enter, because the read is priced:

```powershell
# Target one portfolio explicitly instead of the default (most recently updated)
... -Read.ps1 -PortfolioId 'DHAN_PORTFOLIO'

# Where the run note goes (default: G:\IIPS-Evidence\phase-4-valuation)
... -Read.ps1 -EvidenceRoot 'G:\IIPS-Evidence'
```

### Step 5 — Verify the after-state (spend-free)

```powershell
powershell.exe -NoExit -ExecutionPolicy Bypass -File `
  .\tools\windows\market-open-2026-12-13\20-MARKET-OPEN-2026-12-13-CLOSE.ps1
```

### Step 6 — File the note

Fill the template the READ script writes (`RUN-NOTE.md` in the evidence package), attach
`response.json`, and record that **Q3 remains open until you file it**. Then, and only then, is Q3
closable.

---

## 4. Spend model — read before pressing anything

| Dimension | Read-only? | Cost |
|---|---|---|
| Portfolio state | **Yes** — bound to a captured revision, no write | nothing |
| Market data | **No** — one quote dispatch per identity outside the 900 s D01 window | **1 vendor token per identity**; at N=65 a full-price read is **65 tokens** |
| IPD freshness | cache peek, not a vendor call | 1 IPD HTTP call per identity |

**A read inside 900 s costs zero tokens and is NOT new evidence** — it returns the same `asOf`. A
second run "to confirm" confirms nothing and is the pattern most likely to make a later measurement
worse (the vendor refuses from roughly contact 29; see the Q1 reconciliation).

**Therefore: one read per intended measurement. Do not re-run to check.**

---

## 5. Abort rules — when to stop and when NOT to

| # | Situation | Action | Why |
|---|---|---|---|
| A1 | Preflight returns `FAIL` / `BLOCKED` | **Stop.** Fix, re-run preflight | Nothing was spent; a wrong-state run is not evidence |
| A2 | `git status` not empty, or HEAD ≠ `main` | **Stop** | A dirty/wrong tree is not the merged code |
| A3 | API `/api/health` answers but the served tree is stale | **Stop.** Restart `npm run server:dev` | Wrong-process risk (§3) |
| A4 | Response `503 OWNER_CONTEXT_UNAVAILABLE` | **Stop, do not retry.** This is a precondition failure | The binding is not established. Retrying spends nothing but proves nothing |
| A5 | Response `405 METHOD_NOT_ALLOWED` | Retry **once** with `POST` | Wrong verb; nothing was read |
| A6 | Response `409 NO_PORTFOLIOS` | **Stop.** Record as a disclosure, **never as a zero** | No portfolio on the binding; "0" would be a fabricated result |
| A7 | Response `422` (engine refusal) | **Stop.** Record the code verbatim | The engine refused the portfolio as a whole |
| A8 | Some identities refused `RATE_LIMITED` | **Continue.** This is a normal, honest partial result | A throttle is a supply property, not a failure. Record the mix |
| A9 | You are tempted to run it a second time | **Don't.** Record what you have | §4 |

**A8 is the important one.** A partial result is not a failed run. Do not discard a run because it
was throttled — record the refusal mix and file it. That is more valuable than a clean run, because
it is the evidence Q1 needs.

---

## 6. What changed in the procedure document today

The U7 procedure (file A) was written **before** three decisions landed. Two of its statements are
now false and have been corrected:

| Was | Now | Why |
|---|---|---|
| §4: *"Weights are measured." → "`DUV-12` is open. The weights field is **absent**"* | Corrected: weights **are** emitted (`DUV-12` decided and merged) on the `OF_VALUED_SUBTOTAL` basis, at 2 dp (`DUV-13`), observed-primary (`DUV-6`) | The run **does** measure weights now. Leaving the old text would have made the operator skip a field that is present |
| §0/§4: *"the 35-vs-37 refusal discrepancy remains unresolved"* | Corrected: **Q1 is evidence-reconciled** — 35 = refused, 37 = no observation; Sunday's investigation is on `main` | Both counts are still quoted nowhere as fact; the *explanation* now exists |

Everything else in the procedure — the spend model, the verbs, the status-code table, the abort rules,
the "not acceptance evidence (`DUV-9`)" rule — is unchanged and still correct.

---

## 6a. A finding to carry into Monday: the A16 counters are not a complete partition

Discovered while preparing this bundle, by reading the merged transport
(`frontend/server/investment/portfolioValuationTransport.ts:330-360`). Recorded here because it
changes how you should read Monday's numbers — **not** changed in code, because it is a recording
defect of exactly the kind `Q1` was about.

```
identitiesAttempted = quoteDispatches                 // total dispatches
identitiesServed    = entries with outcome CURRENT or STALE
identitiesRefused   = entries whose unavailable code is exactly RATE_LIMITED
identitiesNotAttempted = entries flagged notAttempted
```

These three buckets attribute only **three** outcome classes. An identity that failed any other
way — `NOT_CONFIGURED`, or a non-rate quote error — is counted in **none** of them. Therefore:

```
served + refused + notAttempted  <=  identitiesAttempted
```

**and the shortfall is unattributed.** This is structurally the same defect W06 had: three distinct
facts collapsing into figures that cannot be told apart afterwards. It is the reason the Q1
reconciliation could say "37 minus 35 = 2 rows, but they are unnamed".

**What to do on Monday:** the CLOSE script now *reports* this remainder instead of asserting it is
zero. If Monday's response shows `attempted > served + refused + notAttempted`, **write the remainder
down in the run note**. Do not smooth it, and do not conclude the response is malformed — it is not.
That number is genuine information about how identities fail, and it is the raw material for the
one fix worth making afterwards.

**What not to do:** do not change the transport on Monday. Market open is for measuring, not for
changing the thing being measured.

---

## 6b. A change on `main` during preparation that affects Monday's UI check

While this bundle was being prepared, `main` advanced past the merge commit. One of those commits
matters for Monday, and it is **not** something this bundle modified:

**`d348e6ed` — "fix(portfolios): bind valuations to stored revision"** (merged via PR #759) changes
`PortfolioValuationPanel.tsx` and `UserPortfolioDetail.tsx` so the valuation panel is **bound to the
portfolio's stored revision**, deriving its target from the stored-facts read rather than rendering
standalone.

**What this means for you:**

1. **Pull before you run.** The preflight rejects a checkout older than `f130e407`, but `d348e6ed` is
   newer than that. Make sure `git pull --ff-only` actually advanced you past it — check
   `git log --oneline -3` contains `d348e6ed` or a later commit.
2. **The UI check (step 6, if you do one) behaves differently.** The panel now waits on the stored-facts
   read and shows a loading/unavailable state before the button appears. That is intended, not a
   broken mount. Preflight's `duv-6-primary-weight-present` check reads the source file, so it passes
   either way — it is a tree check, not a rendered-DOM check.
3. **The API route is unaffected.** The commit touches no transport, no route, no counter and no
   weight computation. The `curl`/`Invoke-WebRequest` read in step 4 is unchanged, and the
   `POST /api/investment/valuation` contract is identical.

**It does not change any figure Monday records.** It changes when the UI offers the button, not what
the read returns.

---

## 7. What Monday will NOT close, and the honest reason

| Item | Why one read does not close it |
|---|---|
| **W06 acceptance** | W06 is a *measurement* workstream with its own accepted closure record; a valuation read is a different workstream. Monday's read does not re-open or close it |
| **W12 acceptance** | Needs an independent reference figure to reconcile **against**. The read produces *our* numbers, not the reference |
| **W20 / θM** | Blocked/`UNESTABLISHED` on inputs the read does not supply |
| **W-30 `GET` verb** | A certified-surface change requiring its own decision. Deliberately untouched |
| **DUV-13's precision basis beyond weights** | Pinned for weights; untouched for anything else |

If Monday goes perfectly, the accurate state is: **Q3 closable, Q1 freshly evidenced, everything else
unchanged.** That is a good outcome and should not be overstated.

---

## 8. After Monday — the roadmap that remains

1. **File the Q3 note** (same day, while the spend state is fresh).
2. **Read the new run's `quoteErrorCode` mix.** With per-row codes now recorded, this run has no
   35/37 ambiguity. If it shows a different refusal profile, that is genuinely new information.
3. **Obtain the W12 reference figure.** This is the only outstanding item no amount of IRR execution
   can produce, and it is what stops W12 from being reconciled.
4. **Decide the W-30 verb** separately, if you want it changed at all. It is not urgent; it is
   recorded so it is not forgotten.

---

## 9. Standing constraints honoured by this bundle

- **No U7 execution** — the scripts are prepared, not run.
- **No market-data or vendor request** — nothing here was executed.
- **No vendor spend** — preflight and close are structurally spend-free; only the READ script spends,
  and only when an operator presses it.
- **No code change to the valuation engine** — the bundle adds tooling and documentation only.
- **Nothing reopened** — `DUV-14/15/12/6/13` and the Q1 reconciliation stand as merged.
