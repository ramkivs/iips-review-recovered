# W12 — Valuation methodology: current-state re-verification (2026-12-11)

| Field | Value |
|---|---|
| **Document ID** | `W12-CURRENT-STATE-2026-12-11` |
| **Date** | `2026-12-11` |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) |
| **Base** | `arena/89059f91-iips-review-recovered` @ `ef43f55e` |
| **Type** | Status re-verification. **No decision taken. No threshold set. No production logic changed.** Documentation only. |
| **Supersedes (figures only)** | The measured coverage figures in `W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md` §2. That document's reasoning and its historical record stand unchanged. |
| **Status** | **W12 PARTIALLY COMPLETE — NOT ACCEPTED.** A2/A3/A9 decided at policy level (2026-12-08). **A12, A13, A14 remain outstanding.** W20 remains `BLOCKED` / `THETA_M_UNESTABLISHED`. |

> This record exists because the 2026-12-06 assessment measured **1/65** identity qualification and
> **₹11,836** of qualified value. Both figures are now wrong. An acceptance review that read the
> 2026-12-06 numbers today would conclude W12 was further from closure than it is — and would draw
> the wrong conclusion about θM, because the *reason* A14 is blocked has changed.

---

## 1. What moved, and what did not

### 1.1 Moved: A15 (whole-portfolio actual valuation) — 1/65 → 33/65

| | 2026-12-01 (published) | 2026-12-11 (this run) |
|---|---|---|
| Execution | `STL-08-W13-20261201T164928Z` | `STL-08-W13-20261211T051058Z` |
| Positions | 65 active | 65 active |
| Valued (`VALUED`) | **1** (Infosys) | **33** |
| Unvalued | **64** `IDENTITY_UNRESOLVED` | **32** `OBSERVATION_UNREADABLE` |
| `identityUnresolved` | 64 | **0** |
| Observed market value | ₹11,836.00 | **₹226,402.05** |
| Stored active market value (reference) | ₹479,438.10 | ₹479,438.10 |
| `observedCoverageOfStored` | 2.47 % | **47.22 %** (labelled partial) |
| `observedTotalIsPartial` | `true` | `true` |
| θM / W20 gate | `UNESTABLISHED` / `BLOCKED` | `UNESTABLISHED` / `BLOCKED` |

**The 32 unvalued rows are not an identity failure.** They are `RATE_LIMITED` — the vendor returns
HTTP 429. Per-row evidence: `{"error":{"code":"RATE_LIMITED","message":"Dhan rate limit exceeded",
"identityFailure":false,"connectionAttempted":true}}`, with `identityState RESOLVED` and
`seedSet NSE_EQ`. Step 04 makes one quote and one freshness call per resolved identity with no
retry and no delay (the W-29 boundary), so 65 × 2 = 130 calls exhaust the vendor allowance after
roughly 33 rows.

This matters for W12 because the *character* of the unvalued population changed. On 2026-12-01 the
64 were **unidentified** — nothing was known about them. Today the 32 are **identified and
throttled**; their identities are resolved, and their broker-stored quantities and values are
present in the same capture.

### 1.2 Not moved

| | requirement | status |
|---|---|---|
| A12 | Final choices reflect actual data | **Not performed.** D1/D2/D3 are decided at policy level; no numeric parameter has been selected from actual data. |
| A13 | Published W12 evidence package | **None.** No W12 work item in the publication index. |
| A14 | θM established and met | **Unestablished.** W20 `BLOCKED`. See §3. |
| A1, A4–A11 | formula, currency, timestamps, partial disclosure, vectors, withheld outcomes | Unchanged, implemented and tested. |

---

## 2. Decisions: current position

Recorded in `W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md` (owner policies of 2026-12-06
entered as the formal register). Restated here only so this record is self-contained:

| # | question | position |
|---|---|---|
| **D1** | coverage denominator | **DECIDED (policy)** — full eligible population; missing/stale data is never excluded from it |
| **D2** | missing / stale treatment | **DECIDED (policy)** — missing stays unavailable, never zero; stale is never used as current |
| **D3** | value-weighting vs count-weighting | **DECIDED (policy)** — publish both side by side, no silent switch. The numeric switch threshold is **unset**. |

`W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md` §2 carries a row asserting the denominator rule
is still "a W12 decision". That row is superseded by the 2026-12-08 record on this point.

### 2.1 Known drift: the shipped report still says the decisions are open

`frontend/server/investment/positionValuation.ts` (`OPEN_W13_METHODOLOGY_DECISIONS`, lines 166–170)
publishes three strings verbatim into **every** W13 report, including
`STL-08-W13-20261211T051058Z`:

1. `'W12 denominator policy for coverage: … the final denominator rule is a W12 decision.'`
   — **stale.** D1 was decided 2026-12-08.
2. `'W12 stale-concession valuation: … whether any STALE observation may ever be valued is undecided.'`
   — **stale.** D2 was decided 2026-12-08.
3. `'W12 value-weighting vs count-weighting threshold (GD-4): not decided …'`
   — **half-true.** The weighting *policy* is decided; the numeric threshold genuinely is not.

**Not changed in this record.** Correcting the strings alters published report content and is
therefore a governance-visible change, not a documentation fix. It is listed here as a defect to be
resolved deliberately.

---

## 3. A14 — why θM is blocked, and what the reason has become

### 3.1 The gate has one route, not two

`W20-MONETARY-COVERAGE-GATE-SYNTHETIC-IMPLEMENTATION-2026-11-24.md` describes two ways to
establish monetary coverage: an exact ratio `N/D`, and a conservative bound `N/U`.

**The implementation supports only `N/D`.** In `w20MonetaryCoverageGate.ts`:

```
const denominatorExact = !malformedValued && unknownInE === 0 && eligible.length > 0;
```

`unknownInE` is the count of eligible rows whose exposure is unknown. A single unknown row makes
`denominatorExact` false → `denominator` null → reason `DENOMINATOR_INDETERMINATE` → `BLOCKED`.
There is no `upperBound` / `U` path anywhere in the file (verified by search: zero occurrences).

So the 2026-12-06 assessment's statement that the `N/U` route "is not constructible" was, and
remains, **literally correct for a stronger reason than it gave**: the route does not exist in the
code. It is not merely that no per-row bound could be supported — no bound would be consulted.

### 3.2 What must be true for the gate to open

All of the following, simultaneously:

1. `eligible.length > 0` and no malformed valued rows;
2. **`unknownInE === 0`** — every eligible row valued, with a known exposure;
3. a single reporting currency and `mixedCurrencies` false;
4. a non-null, positive `denominator`;
5. **θM established** — currently `null` in production, so `THETA_M_UNESTABLISHED` is always pushed.

Condition 2 is the binding constraint today. At 33 valued / 32 unvalued, `unknownInE = 32`, so the
gate cannot open **regardless of θM**. Raising θM alone changes nothing.

### 3.3 Correction to the route I flagged as newly available

I suggested that because the 32 are identified-and-throttled rather than unidentified, broker-stored
values might now support a per-row upper bound and make `N/U ≥ θM` evaluable.

**That route is not open in the current implementation.** Two independent reasons:

- the gate implements only `N/D` (§3.1), so no bound would be used even if one existed;
- more fundamentally, a broker-stored value is **not** a qualified observation under the W06/W13
  definition (resolved identity + quote present + freshness `GOOD` + eligible). Using a non-qualified
  stored value to construct `U` would place unqualified exposure into a Section K gate input, and
  A10 requires unqualified exposure never to enter the numerator. Whether a labelled,
  explicitly-non-qualified bound may enter a *denominator-side* bound is a methodology question that
  has **not** been decided and should not be assumed.

Activating `N/U` would therefore require (a) an owner decision permitting a non-qualified bound, and
(b) an implementation change to the gate. Neither is proposed here.

### 3.4 Therefore

- **θM cannot be meaningfully established at n = 33.** Setting a number while 32 rows carry unknown
  exposure and the denominator is indeterminate would produce a threshold that no run could reach.
- **The Dec-6 assessment's advice stands: do not adopt a threshold at low n.** At 33/65 the ratio is
  not computable, so the advice now applies to the *denominator*, not the numerator.
- The only path to A14 that requires no new decision is **complete valuation of the eligible
  population on one capture** — i.e. fixing the rate-limit exhaustion, not the methodology.

---

## 4. What is genuinely outstanding, in dependency order

| # | item | nature | who |
|---|---|---|---|
| 1 | Complete the 65-position measurement (`observedTotalIsPartial` → false) | operational: vendor throttling at 33 rows | owner authorisation for pacing / caching / retry boundary |
| 2 | Establish θM from a complete actual run | methodology: numeric decision on real distribution | owner |
| 3 | A12 — select final choices from actual data | methodology: confirmation pass | owner |
| 4 | A13 — publish the W12 evidence package | publication: sealed, hash-verified | owner authorisation |
| 5 | Correct `OPEN_W13_METHODOLOGY_DECISIONS` | code: published report text | ordinary change, needs a decision on wording |
| 6 | Decide whether a non-qualified `U` bound may exist (would require gate change) | methodology + code | owner |

Item 1 blocks 2, 3 and 4. Nothing in W12 can be accepted while the measurement is partial.

---

## 5. Provenance of the figures in §1

| Figure | Source | Class |
|---|---|---|
| 33 valued / 32 unvalued / 0 unresolved; ₹226,402.05; 47.22 %; `observedTotalIsPartial: true` | `STL-08-W13-20261211T051058Z` (`checks.json`, `w13-valuation-report.json`) — operator host | ACTUAL |
| 33 `COVERAGE_GOOD` / 32 `COVERAGE_UNKNOWN`; `irrCommit e0de25c0` | `STL-04-W06-20261211T050537Z` | ACTUAL |
| 1/65; ₹11,836.00; 2.47 %; ₹479,438.10 | `W12-ACTUAL-DATA-COVERAGE-2026-12-06.md` §2 — published `STL-08-W13-20261201T164928Z` | ACTUAL (historical) |
| `RATE_LIMITED` / HTTP 429 per-row bodies | per-row `quote-response.json` under the 04-W06 package | ACTUAL |
| Gate arithmetic; absence of an `N/U` path | `frontend/server/investment/w20MonetaryCoverageGate.ts` @ `ef43f55e` | SOURCE (read this pass) |
| 18/18 V1–V18; 17/17 V19–V24 | test files | SYNTHETIC — not coverage evidence |

---

## 6. Addendum — `STL-04-W06-20261211T092952Z` (recorded 2026-12-11, after this record's figures)

This record's headline figures (§1.1: 33 valued, ₹226,402.05, 47.22 %, `observedTotalIsPartial: true`)
come from `STL-08-W13-20261211T051058Z` and are **unchanged and still the last W13 valuation**. A newer
**W06 measurement** now exists and it changes the picture on identity coverage and moves it *backwards*
on measurement volume. It is recorded here because leaving it out would be selective.

| | `STL-04-W06-20261211T050537Z` (§1.1 source) | `STL-04-W06-20261211T092952Z` (this run) |
|---|---|---|
| Result | PASS | PASS, `FailedChecks {}`, `ManifestVerifyOk true` |
| In-scope rows | 65 | 65 |
| Identities resolved | 65 | **65** |
| Data calls | 130 | **130** (`calls == 2 × attempted`, boundary exact) |
| Pacing | none (burst) | 20 identities / 60 000 ms, 4 windows, **149 091 ms** waited |
| `COVERAGE_GOOD` | 33 | **28** |
| `COVERAGE_UNKNOWN` | 32 | **37** |
| Rows refused `RATE_LIMITED` | 32 | **35** |
| Rows `NOT_CONFIGURED` | 0 | **0** |
| Other quote errors | 0 | **2** |
| Served roster / listing map | ASK correction **absent** (one row 1-of-65 short) | `86b717c0…` / `14d87cbd…`, 65 issuers / 65 securities / 66 listings — **correction present, 65/65** |

Two facts follow, and they pull in opposite directions:

1. **Identity coverage is now complete.** The ASK/BSE row resolves. The 64/65 → 65/65 blocker is
   closed, and the cause was a different checkout serving port 8787 (resolver `e98f5c42`, one commit
   before the fix), not data and not the roster.
2. **Measurement coverage got worse, not better.** Slowing the request rate did **not** raise the
   count of answered positions: 28 < 33. The run spent 130 calls and 149 seconds of deliberate waiting
   to obtain 28 answers. The vendor refused from the 29th contact in that run.

**Therefore the Dec-6-era route "insert a delay between requests" is falsified as a complete fix.**
Pacing is necessary (it removed the within-second burst) and insufficient (it does not bound a
per-run contact budget). The observed behaviour is consistent with a budget that refusals also
consume: refused calls are not free, so issuing 65 calls into a throttled endpoint leaves less for
the next attempt, not more.

A refusal budget (`-MaxRefusedQuotes`, default 3) is now in step 04 so a refused call is not paid for
repeatedly — see runbook `05-W06.md` §9. It does **not** close item 1; it prevents item 1 from being
made worse. What remains true:

- **W12 is still PARTIALLY COMPLETE — NOT ACCEPTED.** A12, A13, A14 outstanding.
- **W06 is still IN PROGRESS / NOT COMPLETE / NOT ACCEPTED.** Its best measured run is 33/65; the
  newest is 28/65. Neither is a complete 65-position measurement.
- **θM remains `UNESTABLISHED`; W20 remains `BLOCKED`.** `unknownInE` is 37 on this run, not 32.
- **47.22 % remains a labelled partial numerator, not a coverage ratio**, and must not be updated
  from this run: no W13 valuation has yet consumed these observations.

### 6.1 Provenance

| Figure | Source | Class |
|---|---|---|
| 65/65 resolved; 130 calls; 28 `COVERAGE_GOOD` / 37 `COVERAGE_UNKNOWN`; 35 `RATE_LIMITED`, 0 `NOT_CONFIGURED`, 2 other; roster `86b717c0…`, listing map `14d87cbd…`, 65/65/66; pacing 4 windows / 149 091 ms | `STL-04-W06-20261211T092952Z` (`result.json`, `checks.json`, `w06-observation-summary.json`, per-row `quote-response.json`) — operator host | ACTUAL |
| `irrCommit 75b0d9b9`, `irrDirty true` | same `result.json` | ACTUAL — the measurement ran on a tree that carried the listingMapVersion fix but **not** the `api-serving-tree`, `api-market-data-transport` or refusal-budget changes (`90f592ac`, `48a89f51`, `e95aac37`); those were not exercised by this run |
| Served-identity digests being *content* digests, not file SHA-256 pins | `w06-identity-root-diagnose.ts` | SOURCE |

---

## 7. Superseding decisions (recorded 2026-12-13)

This section **supersedes** the corresponding bullets in §6 and does not rewrite them: the §6 figures
were correct for the measurement they describe, and are left intact deliberately so the record shows
what was known when.

**Two items changed, and neither is a change of measurement.**

### 7.1 θM is established: `θM = 1`

§6 bullet: *"θM remains `UNESTABLISHED`; W20 remains `BLOCKED`."* — **superseded.**

θM was never a figure waiting on data. It was unset because no one had examined what the gate can
actually compute. It computes a ratio **only** when `denominatorExact` holds, which requires
`unknownInE === 0`. When it holds, `valued ≡ eligible`, so numerator and denominator are the same sum
of gross exposure — the ratio is **exactly `1.0` by construction**. When it does not hold, the gate
returns `DENOMINATOR_INDETERMINATE`; it does not return a smaller ratio.

So `θM > 1` fails every real portfolio, `θM < 1` cannot open a gate that has no partial-coverage path,
and `θM = 1` is the only value that is both achievable and meaningful — *complete monetary coverage*.

**Recorded decision: `θM = 1`, established 2026-12-13.**

This does **not** adopt a threshold at low n. Nothing here is derived from n; `unknownInE === 0` was
already required for a ratio to exist at all, so θM = 1 adds no new condition.

### 7.2 W20 has a runner — it was previously unevaluable, not merely blocked

`evaluateMonetaryCoverageGate` had **no caller anywhere in the tree** — no route, no report, no CLI.
The gate had never been executed against a real capture, so "W20 is `BLOCKED`" and "W20 cannot be
evaluated at all" were indistinguishable in practice.

`server/investment/cli/w20-gate.ts` (merged 2026-12-13) supplies the caller. It reuses unchanged
`createPortfolioValuationSources`, `createInProcessValuationReaders` and `measurePositionValuation` —
the same path the route uses — persists the `PositionValuationReport` **before** gating, and separates:

| Mode | Does | Spend |
|---|---|---|
| `run --out <dir>` | one measurement, persisted, then gated | normal read cost |
| `replay --report <json> [--thetaM <n>]` | gate any saved report at any θM | **zero** |

The distinction matters because it means the θM decision never needs to be made before the data is
seen, and never needs to be paid for twice.

A structural-property test suite pins the consequence that made this workstream immovable: **the ratio
is exactly `1.0` when the denominator exists and absent otherwise — there is no intermediate value.**
W20 cannot be advanced by iterating on scripts or by re-running; the only lever is `unknownInE === 0`
on a single capture. A *passing* replay over a complete report was verified end to end; so was a
`DENOMINATOR_INDETERMINATE` over a partial one.

### 7.3 What is still open, unchanged

§6 is right about the things that matter, and this section does not soften them:

- **W12 remains PARTIALLY COMPLETE — NOT ACCEPTED.** A12, A13, A14 outstanding.
- **The binding constraint on W12/W20 is coverage**: every eligible holding valued on **one** capture.
  θM established and the runner existing do not supply coverage; only a read can.
- **47.22 % remains a labelled partial numerator**, not a coverage ratio.
- **W06 is not reopened here.** §6's "IN PROGRESS / NOT COMPLETE" and the 2026-12-01 closure refer to
  *different propositions* under one label — bounded measurement acceptance (closed) versus coverage of
  the 65-position population (not met, and now a W12/A14 concern). See run sheet `20-…` §6d. That
  labelling question is an owner matter and blocks nothing.
