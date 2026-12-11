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
