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

## 3. What the unvalued holdings actually are — CORRECTED

An earlier draft of this document said the residual was "vendor refusal", inferred from two
rows carrying `readError.code = RATE_LIMITED` in the best report. **That was wrong**, and it
was wrong because it generalised from 2 rows to a cause. Reading the failure codes across all
runs gives three distinct failure modes, not one.

### 3.1 Run B, round 6 (best capture, 63/65)

| Count | Status / code |
|---|---|
| 63 | `VALUED` — every one `freshnessVerdict: GOOD` |
| 2 | `OBSERVATION_UNREADABLE / RATE_LIMITED` |

`identityUnresolved: 0`. All 65 identities resolved.

### 3.2 Run C, round 2 (0/65 — the collapse)

| Count | Status / code |
|---|---|
| 63 | **`NOT_VALUED_STALE`** — observation retrieved, `readError: null` |
| 1 | `OBSERVATION_UNREADABLE / INSTRUMENT_NOT_IN_RESPONSE` |
| 1 | `OBSERVATION_UNREADABLE / RATE_LIMITED` |

`rateLimited: true` in the measurement block, but only **one** row actually carries
`RATE_LIMITED`. The other 63 are **freshness rejections**.

### 3.3 Why `NOT_VALUED_STALE` is a different wall

From `positionValuation.ts:332-339` and `dhanFreshnessRoutes.ts:90-100`:

```
IPD verdict   age <= threshold       -> GOOD     -> IRR SNAPSHOT
              threshold < age <= 2x  -> STALE    -> IRR STALE
              age > 2x threshold     -> UNAVAILABLE (suppressed)

positionValuation.ts:  verdict === 'STALE' ? 'NOT_VALUED_STALE'   // no concession authorised
```

IRR's freshness route documents `STALE` as "concession active, still usable", but the
**valuation engine refuses it**. The quote arrived; the valuation declined it on age.

**This is why repeated rounds cannot converge.** A retry re-reads the same observation and
reaches the same verdict. It is not a spending problem and not a rate-limit problem.

### 3.4 The window is minutes, and the run's own numbers show it

From run B's valued observations, `asOf` to `receivedAt` spans **-2 s to +373 s**. By run C:

- round 1 evaluated `05:36:41Z`, roughly 12 minutes after run B's observations;
- round 2 came 480 s later — by then the observations had crossed into `STALE`;
- all 63 became `NOT_VALUED_STALE`.

**A capture can only be fully `GOOD` inside a window of a few minutes.** Multi-round warming
runs *against* that window: each round makes the previous round's observations older, and the
later the round, the more likely it reads stale data.

This also explains run B's shape — 63 at round 6, then flat — better than saturation does.
## 4. What this establishes

1. **Single-capture completeness was not reached in any configuration tried.** Best single
   capture: 63/65 (run B round 6); run C round 1 reached 62/65 in one pass.
2. **Repeated rounds converge and then saturate.** Gains were +17, +9, +5, +1, +3, 0, 0. The
   residual is 2–3 holdings, not a gradually-shrinking tail to zero.
3. **There are three distinct failure modes, not one.** `RATE_LIMITED` (vendor refusal),
   `NOT_VALUED_STALE` (freshness rejection), and `INSTRUMENT_NOT_IN_RESPONSE`. Identity
   resolution failed on none of them (`identityUnresolved: 0`).
4. **Round 2 of run C valued nothing because the observations had gone stale**, 480 s after a
   round that valued 62. This is now established from the failure codes, not inferred. An
   earlier draft attributed it to exhausted vendor budget; that explanation is **withdrawn** —
   the quotes were retrieved successfully and rejected on age.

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

## 6. The vendor budget is no longer the open question

An earlier draft of this document made the vendor token budget the load-bearing unknown, on the
theory that run C's collapse was an exhausted quota. **The failure codes disproved that** (§3.2):
63 of 65 quotes were retrieved successfully and rejected on freshness. The budget would not have
explained a single one of them.

The budget remains **unrecorded**. It is a legitimate gap in the record — nothing in the system
can read it — but it is no longer blocking the interpretation of these runs. Record it if a
future run needs it; do not hold this document open for it.

`ROUNDS.ps1` currently prompts for it before the SPEND acknowledgement, which the owner cannot
satisfy manually. **That prompt should be removed or made skippable**, since the measure is
unavailable and the question it was meant to answer has been settled another way.

## 6a. Qualification — a caveat that outranks the coverage number

Every valued observation in the best capture carries:

```
providerQualification : SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED
sourceClassification  : CANONICAL_MARKET_DATA
freshnessVerdict      : GOOD
```

All 63 of 63. There is no subset with a live-qualified marker.

**Consequence:** even if a capture reached `unknownInE === 0` and the gate returned `PASS` at
`ratio = 1.0`, that ratio would be computed entirely over observations the system itself labels
**not live-qualified**. The arithmetic would be satisfied; the qualification would not be.

This does not change the gate's behaviour — the gate does not read
`providerQualification`, and nothing here says it should. It changes what a `PASS` would
**mean**, and it must be stated whenever this measurement is cited:

> A W20 `PASS` would assert complete *monetary coverage*, not live-qualified valuation.
> `dhanFreshnessRoutes.ts:105` records the same limit at the mapping boundary: IPD `GOOD`
> maps to IRR `SNAPSHOT`, **never** `LIVE`.

## 7. Consequence for W20 / W12

- **W20 remains `BLOCKED`, `DENOMINATOR_INDETERMINATE`.** θM is settled at 1; coverage is not.
- **No partial ratio exists and none may be published.** 63/65 is a labelled partial numerator,
  not a coverage percentage.
- **The binding constraint is 2–3 identities that do not return `GOOD` on a single capture**
  (`RATE_LIMITED` + `INSTRUMENT_NOT_IN_RESPONSE`), not methodology, not identity mapping, not θM.
- **A `PASS` would mean complete monetary coverage, not live qualification.** Every valued
  observation is `SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED` (§6a).
- **W12 acceptance is unchanged** — A12/A13 remain owner acts, and a read does not supply them.

## 8. Recommended next step

**One single capture, as early in the freshness window as possible. No repeats.**

The earlier recommendation here was "one single round after the budget resets". The budget was
the wrong constraint (§6). The real constraint is **age**, and it inverts the warming design:

- Every round makes the next round's observations older, so rounds 2..N read progressively
  staler data. That is not a neutral cost — it is a systematic disadvantage.
- Run C demonstrates it: round 1 valued 62/65, round 2 valued 0/65, purely on freshness.
- The window in which a capture can be fully `GOOD` is a few minutes (§3.4).

So the correct shape is **one capture, taken while the observations are fresh**, not a sequence.
`READ.ps1` is the script that does this; `ROUNDS.ps1` and its multi-round warming design should
not be used again for this purpose. It is retained only because it produced runs A–C.

### What would actually be needed to open the gate

`unknownInE === 0` on one capture requires **all 65 identities to return `GOOD`** inside a single
read. Today a single read returns 62–63 `VALUED` and the rest as `RATE_LIMITED` or
`INSTRUMENT_NOT_IN_RESPONSE`. That is 2–3 short.

Two honest routes, neither of which is "try again":

1. **Instrument coverage.** `INSTRUMENT_NOT_IN_RESPONSE` is an identity the vendor did not return
   for. That may be a delisting, a series mismatch, or a subscription gap — it needs diagnosis,
   not retries.
2. **Accept a bounded, labelled partial.** 63/65 with `identityUnresolved: 0` and three named
   failure modes is a defensible engineering result. It does **not** open W20, and it does not
   become a coverage percentage.

Neither route is a matter of spending more. That is the finding.
