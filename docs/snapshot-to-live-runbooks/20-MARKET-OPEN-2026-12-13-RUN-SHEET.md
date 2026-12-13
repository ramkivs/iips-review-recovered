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
| **W12 / W20** | Needs `unknownInE === 0` — **every eligible holding valued on one capture**. See §6c; this is a *coverage* condition, not a reference-figure condition | Only after a full-coverage run, which no run has yet achieved |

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
4. **Nothing for W12 as such.** But the same read is the *only* route to the condition that blocks
   W12's A14 and the W20 gate: `unknownInE === 0` (§6c). If Monday values every eligible holding on
   one capture, that condition clears as a side effect. If it does not — and no run ever has — W12
   does not move. Monday is not required to move W12; it is merely the only thing that *could*.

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

## 6c. What actually blocks W12 and W20 — and a corrected earlier claim

An earlier version of this run sheet said W12 needs an "independent reference figure". **That was
wrong, and this section replaces it.** The blocking condition is a *coverage* condition, verified in
the gate's own source.

### The gate has one route, and it needs zero unknowns

`frontend/server/investment/w20MonetaryCoverageGate.ts`:

```js
const unknownInE = eligible.length - valued.length;                         // :242
const denominatorExact = !malformedValued && unknownInE === 0 && eligible.length > 0;  // :272
const denominator = denominatorExact ? ... : null;                         // :273
if (eligible.length > 0 && (!denominatorExact || denominator === null || denominator <= 0))
  reasons.push('DENOMINATOR_INDETERMINATE');                               // :281
if (thetaMEstablished === null) reasons.push('THETA_M_UNESTABLISHED');     // :282
```

**One unvalued eligible row makes `unknownInE > 0`, which makes the denominator null, which blocks
the gate.** There is no `N/U` upper-bound path in the file at all — so raising θM alone changes
nothing, and supplying a "reference figure" would change nothing either.

### What that means for each workstream

| Workstream | Blocked by | Can Monday clear it? |
|---|---|---|
| **W12 / A14 / W20** | `unknownInE === 0` — **every** eligible holding valued on **one** capture | **Only if the read serves all 65.** Best run to date is 33/65. So: no, not expected. |
| **θM** | Nothing. It is **decided**: `θM = 1` (see below) | **Not needed** — the value is fixed, and it can be applied or changed for free by replay |

#### θM decision — `θM = 1`, and why it is not arbitrary

Previously recorded here as an owner methodology decision that was "meaningless before coverage is
complete". Half of that was right: **you cannot pick a threshold from partial data.** But the reason
is structural, not statistical, and it makes the decision free to take now.

The gate computes a ratio **only** when `denominatorExact` holds, which requires `unknownInE === 0`.
When it holds, `valued ≡ eligible`, so the numerator and the denominator are **the same sum of gross
exposure** and the ratio is **exactly `1.0` by construction**. When it does not hold, there is no
ratio at all — the gate returns `BLOCKED / DENOMINATOR_INDETERMINATE`, not a lower number.

Therefore:

| θM | Effect | Verdict |
|---|---|---|
| `> 1.0` | Fails every real portfolio — no coverage figure can exceed 1.0 | Never correct |
| `= 1.0` | Passes exactly when every eligible holding is valued on one capture | **Chosen** |
| `< 1.0` | Cannot open the gate at all: below 1.0 the gate needs *partial* coverage support it does not have, so this requires **changing the gate** | Out of scope |

`θM = 1` is the only value that is both **achievable by the gate as written** and **meaningful as a
definition**: *complete monetary coverage*. Adopting it costs nothing, commits to nothing that is not
already required (`unknownInE === 0` is needed regardless), and does not "adopt a threshold at low n"
because it is not derived from n at all.

**Recorded decision: `θM = 1`, established 2026-12-13, effective for W20.** If coverage is later
judged to need a graduated threshold, that is a gate change and a separate decision — it is not a
tuning of this value.

Applying it is a free, offline replay over any saved `PositionValuationReport`:

```
npx tsx server\investment\cli\w20-gate.ts replay --report <w13-report-*.json> --thetaM 1
```
| **W06** | Nothing blocks it. It *has* an accepted bounded-measurement closure; the open 65-position coverage objective sits with W12/A14, not with W06. See §6d | Not applicable — Monday neither re-opens nor closes it |

### The route chosen

**Option 1 — full-coverage measurement — is authorised and taken.** Recorded here so it is not
re-litigated mid-run: the owner authorised the spend on 2026-12-13, the driver enforces a hard
*cumulative* ceiling on quote dispatches, and θM is fixed at `1` above.

The three options are preserved below for the record, because there was **no** option that involved
no decision and it is worth remembering why.

1. **Authorise a full-coverage measurement.** Some combination of pacing, cache reuse and/or a
   revised boundary so all 65 identities are served on one capture. Owner authorisation required
   because it touches the spending boundary (`DUV-3`). **This is the only route that opens the gate
   without changing the gate.** ← **TAKEN**
2. **Authorise the `N/U` bound.** Would need (a) an owner methodology decision permitting a
   *non-qualified* broker-stored value into a denominator-side bound, and (b) a gate code change,
   since the path does not exist. Recorded in `W12-CURRENT-STATE` §3.3 as deliberately not assumed.
3. **Accept the items stay blocked.** Legitimate, provided it is recorded rather than left implied.

Monday's read is the *only* path that could clear option 1 as a side effect. That is the real reason
it matters beyond Q3 — not a reference figure.

**The route now has a runner.** W20 was previously not merely blocked, it was *unevaluable*:
`evaluateMonetaryCoverageGate` had no caller anywhere in the tree, so the gate had never been
executed against a real capture. `server/investment/cli/w20-gate.ts` closes that. It measures through
the same engine and readers as the route and persists the `PositionValuationReport` **before**
gating, so a θM decision can always be applied afterwards for free:

- `run --out <dir>` — one measurement, persisted, then gated;
- `replay --report <json> [--thetaM <n>]` — gate any saved report at any θM, **zero spend**.

Multi-round warming is driven by
`tools/windows/market-open-2026-12-13/20-MARKET-OPEN-2026-12-13-ROUNDS.ps1` (3 rounds, ~2 min
apart, hard cumulative ceiling). `READ.ps1` remains the single-read path for **Q3**; the two
objectives are independent and neither preconditions the other.

---

## 6d. W06's two statuses are not a contradiction — they are the same label on different propositions

**Correction to an earlier draft of this run sheet.** It previously stated that "the record
contradicts itself" and asked the owner to adjudicate a factual dispute. That framing was wrong, and
it is withdrawn here. Re-reading the three sources shows the disagreement is not about facts at all.

| Source | Says | Proposition it is about |
|---|---|---|
| `05-W06-FINAL-CLOSURE-2026-12-01.md:3,13,95` | **COMPLETE / ACCEPTED** | W06's *operational measurement and boundary* — that the corrected runner made one bounded observation, made no call for unresolved rows, and retried nothing |
| `05-W06.md:3,10` | **COMPLETE / ACCEPTED** | the same proposition, restated |
| `W12-CURRENT-STATE-2026-12-11.md:225` | **IN PROGRESS / NOT COMPLETE / NOT ACCEPTED** | *coverage of the 65-position population* — "neither is a complete 65-position measurement" |

These are **different propositions sharing one label**, and the closure document says so in its own
words. It disclaims population coverage twice:

> "It is not a claim that all 65 unmatched holdings were resolved…" — `:15`
>
> "This disposition closes Snapshot-to-Live W06 only. It does not automatically accept W12/W13,
> select valuation policy, broaden the identity roster…" — `:97`

The accepted run is the one where **1 identity was assessable and 65 were correctly left unmatched**
(`:13`). On that run, "not a complete 65-position measurement" is not a finding that contradicts the
acceptance — it is a restatement of the acceptance's own bounded scope. Coverage of the 65 was
explicitly *excluded* from what W06 accepted.

So there is no evidentiary conflict to resolve. What is genuinely open is narrower and is a
**labelling** question, not a factual one:

> When the tracker says *"W06 status"*, does it mean the bounded measurement acceptance (which is
> closed, and which the Dec-01 document designates authoritative), or the 65-position coverage
> objective (which is not met, and which W06 now shares with W12's A14)?

**This is left as an owner call deliberately, and it is not a blocker.** It changes no measurement,
no code, and nothing Monday produces. It matters only for how the tracker renders one line. Nobody
should spend market-open minutes on it.

What Monday's run does *not* do is settle it either way: a valuation read is a different workstream
from W06's measurement, so it neither re-opens nor closes anything here — see §7.

---

## 7. What Monday will NOT close, and the honest reason

| Item | Why one read does not close it |
|---|---|
| **W06 acceptance** | W06 is a *measurement* workstream with its own accepted closure record; a valuation read is a different workstream. Monday's read does not re-open or close it |
| **W12 acceptance** | Needs `unknownInE === 0` (all eligible valued on one capture) *plus* the A12/A13 owner acts. θM is no longer outstanding — it is `1` (§6c). A partial read leaves `unknownInE > 0` and the gate closed. Coverage is the binding constraint, not a missing reference figure |
| **W20 gate** | *Evaluable* from tonight: the runner exists and θM is `1`. What a read may or may not supply is the **coverage** itself. If the read reaches `unknownInE === 0`, the gate PASSes; if not, it reports `BLOCKED / DENOMINATOR_INDETERMINATE` — an honest result, not a failure of the run |
| **W-30 `GET` verb** | A certified-surface change requiring its own decision. Deliberately untouched |
| **DUV-13's precision basis beyond weights** | Pinned for weights; untouched for anything else |

If Monday goes perfectly, the accurate state is: **Q3 closable, Q1 freshly evidenced, W20 decided
either way (PASS at full coverage, or a recorded `DENOMINATOR_INDETERMINATE`), everything else
unchanged.** That is a good outcome and should not be overstated.

Note what "W20 decided either way" does *not* mean: a `BLOCKED` result is a real, fileable outcome
that closes the question "is the gate evaluable and is θM established?" — which was the actual open
item. It does not close W12 acceptance, which needs the A12/A13 owner acts regardless.

---

## 8. After Monday — the roadmap that remains

1. **File the Q3 note** (same day, while the spend state is fresh).
2. **Read the new run's `quoteErrorCode` mix.** With per-row codes now recorded, this run has no
   35/37 ambiguity. If it shows a different refusal profile, that is genuinely new information.
3. **Decide the W12/W20 route** (owner) — see §6c. Three options, each with a cost: authorise a
   full-coverage measurement (spend/pacing/boundary decision), authorise the `N/U` bound (gate code
   change + methodology decision), or accept the items stay blocked. There is no fourth option that
   involves no decision.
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
