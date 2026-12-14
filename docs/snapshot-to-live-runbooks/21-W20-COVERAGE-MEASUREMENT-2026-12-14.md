# W20 — Monetary Coverage Measurement Record

**Status: MEASURED, NOT COMPLETE.** The gate did not open. This document records what was
measured, what it establishes, and the one number that is still missing.

- Date (UTC): 2026-12-14
- Portfolio: `DHAN_PORTFOLIO` (server default, most recently updated of 2 on the binding)
- Revision: `5` — provenance digest `6d726ef2f913…`
- θM: **1** (established 2026-12-13, see `W12-CURRENT-STATE` §7.1)
- Operator: owner, at the host
- Acceptance: **none.** A run is not acceptance (`DUV-9`).

---

## 1. What the gate requires

`evaluateMonetaryCoverageGate` computes a ratio **only** when `denominatorExact` holds, which
requires `unknownInE === 0`. When it holds, numerator and denominator are the same sum and the
ratio is exactly `1.0` by construction. When it does not hold, there is **no ratio** — the gate
returns `DENOMINATOR_INDETERMINATE`, never a smaller number.

So W20 opens on exactly one condition: **every eligible holding valued on ONE capture.**

## 2. What was measured

Three runs, all against the same portfolio revision. `dispatches` is the A16
`quoteDispatches` counter, which is `calls.length` — **one attempt per eligible identity per
capture**, not a count of vendor calls. It is therefore pinned at 65 per round regardless of
caching, and cannot be used to infer cache behaviour.

### Run A — 3 rounds, `-MaxTotalTokens 150`

| Round | Dispatches | Valued | Unvalued | Gate |
|---|---|---|---|---|
| 1 | 65 | 27 | 38 | BLOCKED |
| 2 | 65 | 45 | 20 | BLOCKED |
| 3 | 65 | 54 | 11 | BLOCKED |

**Total: 195 dispatches** — the ceiling of 150 was exceeded because the pre-round check only
refused once the ceiling was *already* spent. Fixed; see §5.

### Run B — 8 rounds, `-MaxTotalTokens 600`, `-WaitSeconds 30`

| Round | Dispatches | Valued | Gain | Unvalued |
|---|---|---|---|---|
| 1 | 65 | 28 | — | 37 |
| 2 | 65 | 45 | +17 | 20 |
| 3 | 65 | 54 | +9 | 11 |
| 4 | 65 | 59 | +5 | 6 |
| 5 | 65 | 60 | +1 | 5 |
| 6 | 65 | **63** | +3 | **2** |
| 7 | 65 | 63 | **0** | 2 |
| 8 | 65 | 63 | **0** | 2 |

**Total: 520 dispatches.** Rounds 6, 7 and 8 are identical: the run **saturated at 63/65**.
Rounds 7 and 8 each spent 65 dispatches to learn nothing.

### Run C — 2 rounds, `-MaxTotalTokens 260`, `-WaitSeconds 480`

| Round | Dispatches | Valued | Unvalued |
|---|---|---|---|
| 1 | 65 | 62 | 3 |
| 2 | 65 | **0** | **65** |

**Total: 130 dispatches.** Round 2 collapsed completely: every eligible holding unvalued.
Round 2 began 480 s after round 1, i.e. **inside** the 900 s cache window, so the collapse is
not explained by cache expiry.

### Aggregate

| Run | Rounds | Dispatches | Best capture |
|---|---|---|---|
| A | 3 | 195 | 54/65 |
| B | 8 | 520 | **63/65** |
| C | 2 | 130 | 62/65 |
| **Total** | **13** | **845** | **63/65** |

## 3. What the stubborn holdings are

From the best report (`round-6`, run B), the two unvalued holdings were:

| rowId | securityId | status | `readError.code` |
|---|---|---|---|
| `g2:36` | `ISIN:INE157H01023:EQ` | `OBSERVATION_UNREADABLE` | `RATE_LIMITED` |
| `g2:51` | `ISIN:INE170V01027:EQ` | `OBSERVATION_UNREADABLE` | `RATE_LIMITED` |

`identityUnresolved: 0`. **Every one of the 65 holdings resolved to a valid identity.** The
only failure mode is a rate limit — a *transient* code, not a durable one.

This matters: it means the residual is **not** an identity, roster or mapping defect. It is
vendor-side refusal. Whether it can ever be cleared is the open question, and it cannot be
answered from these runs alone.

## 4. What this establishes

1. **Single-capture completeness was not reached in any configuration tried.** Best single
   capture: 63/65 (run B round 6); run C round 1 reached 62/65 in one pass.
2. **Repeated rounds converge and then saturate.** Gains were +17, +9, +5, +1, +3, 0, 0. The
   residual is 2–3 holdings, not a gradually-shrinking tail to zero.
3. **The residual is `RATE_LIMITED`, not a mapping failure.** `identityUnresolved: 0`.
4. **Round 2 of run C valued nothing**, inside the cache window, 480 s after a round that
   valued 62. The most economical explanation is exhausted vendor budget — **but this is not
   established by the data below**, because the budget figure was not recorded (§6).

## 5. Method corrections made during these runs

Recorded because they affect how much weight to put on the earlier runs:

- **The ceiling was not hard.** It refused only after the ceiling was already spent, so run A
  overshot 150 → 195. Now estimates a round's cost and refuses **before** spending.
- **Zero gain did not stop the run.** The saturation check required `$gain -gt 0`, so it could
  never fire on a gain of exactly 0 — the one case that matters. Runs 7 and 8 were spent
  accordingly. Now stops at `-SaturationRounds` consecutive zero-gain rounds.
- **The cache diagnostic watched the wrong counter.** It warned when `dispatches >= positions`,
  but `dispatches` counts attempts and cannot show a cache saving. Replaced with per-round gain.
- **The round cap was arbitrary (1..5).** Now 1..50, governed by the ceiling rather than a
  constant.

## 6. The missing number — RECORD THIS

> **Vendor tokens remaining before each run: __________**
> **Vendor reset time (UTC): __________**
> **Any identity read in the last 900 s? yes / no / UNKNOWN**

Nothing in the system reads the vendor budget; it must be recorded by hand. Its absence is why
§4 item 4 is stated as an unexplained observation rather than a conclusion.

**If the budget was exhausted by run A+B (715 dispatches), then run C round 1's 62 is the last
honest measurement of the day and run C round 2's collapse is explained.** If the budget was
healthy, the collapse has another cause and this document is incomplete.

## 7. Consequence for W20 / W12

- **W20 remains `BLOCKED`, `DENOMINATOR_INDETERMINATE`.** θM is settled at 1; coverage is not.
- **No partial ratio exists and none may be published.** 63/65 is a labelled partial numerator,
  not a coverage percentage.
- **The binding constraint is 2–3 `RATE_LIMITED` identities on a single capture**, not
  methodology, not identity mapping, not θM.
- **W12 acceptance is unchanged** — A12/A13 remain owner acts, and a read does not supply them.

## 8. Recommended next step

**One single round after the vendor budget resets. No repeats.**

Rationale: rounds converge then saturate, the tail is vendor refusal rather than a mapping
defect, and every additional round costs 65 dispatches for a measured gain of 0. A single
capture at a healthy budget is the only configuration that can open the gate, and it has
already been shown to deliver 62–63/65.

If a single capture at a reset budget values all 65, the gate PASSes and W20 closes. If it
delivers 62–63 again with `RATE_LIMITED` on the residual, then single-capture completeness is
**not achievable at this vendor budget** — and that is a completed finding, not an unfinished
task, because it is measurable, reproducible and not a matter of more effort.
