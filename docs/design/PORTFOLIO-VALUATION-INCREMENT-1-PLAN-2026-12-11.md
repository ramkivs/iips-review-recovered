# Portfolio Valuation Screen — Implementation Plan, Increment 1

| Field | Value |
|---|---|
| **Document ID** | `PORTFOLIO-VALUATION-INCREMENT-1-PLAN-2026-12-11` |
| **Date** | 2026-12-11 (UTC) |
| **Design baseline** | `9614d6a6` (R8) — **accepted**. Acceptance record `26e660d7`. |
| **Design reference** | `docs/design/PORTFOLIO-VALUATION-SCREEN-2026-12-11.md` |
| **Status** | **PLAN ONLY — no code in this document.** Implementation planning stage, authorized by the design acceptance. |
| **Revision** | **R11 (2026-12-12)** — `DUV-14` and `DUV-15` **decided and applied**: both surfaces kept with documented scopes; W-30's read is now operator-initiated instead of on-mount. See §13.5. |
| **Operating model** | Single user, local Windows workstation, loopback only. Proportionate engineering: one user, no multi-tenant concerns, no deployment. |

This plan does not re-open the design. Where it departs from the design's own phasing, the reason is stated and evidenced against the current code.

**R2 note.** Four owner corrections were applied and one further defect was found while applying them. The correction log is §9; nothing else in the plan is re-litigated.

---

## 1. Current-state findings

Verified against the working tree at `26e660d7`. Every claim below was read from source, not inferred from the design document.

### 1.1 The valuation engine and its vocabulary already exist and are tested

| Component | Status | Evidence |
|---|---|---|
| `positionValuation.measurePositionValuation` | **Complete**, 20 tests | `server/investment/positionValuation.test.ts` |
| Closed 9-member `PositionValuationStatus` | **Complete** | `positionValuation.ts:60-69` |
| `null`-never-zero for missing observation | **Tested** | `positionValuation.test.ts:227` — `observedMarketValue: null`, `storedMarketValue: 2400` carried as a revision fact |
| No fabricated quote for unavailable/unmapped identity | **Tested** | `quoteConsumptionBoundary.test.ts:377-395` |
| Partial-total flag and aggregation | **Complete** | `positionValuation.ts:370-420` |

**This matters for the plan:** the engine needs no work. Every unit below is *composition and presentation*, which is the design's own central claim (§0).

### 1.2 The quote boundary already batches — but at the IRR layer, not the IPD layer

This is the finding that reshapes the increment.

`consumeQuotes(identities[], deps)` (`quoteConsumptionBoundary.ts:855`) already:

- accepts **an array** of identities;
- dispatches through a **bounded worker pool** (`runBounded`, `:672-690`), default concurrency 4;
- writes results **by index** (`results[index] = await worker(...)`), so **report order is request order regardless of completion order**;
- stops dispatching on IPD `RATE_LIMITED` and marks the remainder `notAttempted: true` (`:926-940`).

So B7 (out-of-order response) is a **property of the existing mechanism**, not of a future batch route. There is no IRR-side `consumeQuotesBatch` and none is needed for increment 1.

### 1.3 The nine B-cases split into two groups with different feasibility

The design's §8.4.4 places all nine cases under "batching". Reading the code, they are **not** the same kind of thing:

| Group | Cases | Status today |
|---|---|---|
| **A — IRR-layer orchestration.** Applies to `consumeQuotes(N identities)` as it exists now. | **B1** missing, **B4** partial, **B5** malformed-for-one, **B7** out-of-order, **B9** batch-level failure, **B9a** no fabrication, **B9b** no cross-batch contamination, **B9c** recovery | **Testable now.** No production change required — these are tests to write. |
| **B — Protocol-level response integrity.** Applies only to an IPD array route that does not exist. | **B2** duplicate identity in a *response*, **B3** unexpected identity in a *response*, **B8** short *response* | **Not testable.** There is no array response to be short, duplicated or padded. |

**B2 needs care and is partly already decided.** At the IRR layer, a caller passing the same identity twice is legal — it yields two entries, one per request (that is the two-lots-of-one-security case, G11). B2's "contract violation" rule is about a **vendor/IPD response** echoing an identity twice, which cannot occur until an array route exists. Increment 1 should test the IRR-layer behaviour (two entries, correctly attributed) and **defer** the protocol rule.

**The plan therefore delivers A-group evidence in increment 1 and defers B-group to whenever an array route is proposed.** That is proportionate: writing tests against a response format that does not exist would be fiction.

### 1.4 Ring and trace infrastructure already exists — and is stronger than the design assumed

`dhanTrace.test.ts` (**13 tests**) already stands up a **synthetic loopback daemon that uses IPD's own published `DhanDiagnosticRing` and `validateTraceHeaders`**, reached through IPD's real `MarketDataTransportClient`. Its own header says one action id is proved "across the real transport, both rings and the D01 provenance — not re-implemented in a test-only fake of the client."

It already exercises:

- `evicts oldest events, keeps sequence monotonic and reports bounded stats` (`:253`);
- `correlates current, cache-hit and coalesced D01 identities without inventing a producer` (`:306`);
- `keeps the original producer action on a cache hit` (`:400`);
- `preserves each requester action id while two coalesced requests share one IPD work` (`:417`) — **this is `WORK_JOIN` vs `WORK_START` already being tested**.

**Reuse, don't rebuild.** §8.4.5's ring-retention preconditions extend this harness rather than introducing a second one.

### 1.5 What genuinely does not exist

| Missing | Consequence |
|---|---|
| No in-process `RevisionCoverageReaders` for the UI path (the CLI path uses HTTP self-calls, `w06CoverageHandoff.ts:717-790`) | The view needs readers that call `consumeQuote`/`readIpdFreshnessStatus` in process |
| No portfolio-wide valuation view or route | The composition layer is the real work |
| No screen, no route registration, no W18 entry | Phase 2+, out of scope here |
| No IRR-side "did the next read dispatch" assertion | §8.4.5's decisive check is new work, but small |

---

## 2. Proposed implementation sequence

Test-first throughout. Each unit states its failing test before its implementation.

### Increment 1 scope — decided deliberately narrow

**In scope:** the server composition layer, in-process readers, the route, and the A-group batch-integrity evidence.

**Out of scope:** the screen, route registration, W18, gain/loss, sector grouping, continuation, post-market presentation. Those are later increments and depend on owner decisions listed in §5.

Rationale: the composition layer is the only part where a design error is *silent*. Every later layer renders what it returns.

---

### Unit 1 — Ring-retention and correlation preconditions (§8.4.5)

**Test first.** Extend `dhanTrace.test.ts` with a new describe block, reusing its synthetic daemon.

| Test | Expected outcome |
|---|---|
| Record `getStats()` before and after a read; assert `evictedCount` unchanged | Fails today only if the assertion is absent; passes once written |
| Assert `resetCount` unchanged across the read | Same |
| Assert `nextSequence` advanced by ≥ the expected event count | Same |
| Assert `list()` with a `limit` smaller than the buffer truncates **without** incrementing `evictedCount` | Proves the silent-truncation trap is understood, not merely documented |
| Assert correlation by `actionId`+`workId`+`attemptId`, not by array position | Same |

**Produces:** a reusable `assertRingObservationIntact(ring, before, after)` helper used by every later unit.

**Completion criteria:** all five assertions pass against the synthetic daemon; the helper is exported for reuse; no production file changes.

**Effort:** 0.5 d. **Dependency:** none.

**This is first because every later assertion about dispatch depends on it.** Asserting "no event means no dispatch" without it would be unsound — the ring is bounded at 1,024 and oldest-evicting.

---

### Unit 2 — B9a: no fabricated valuation success

**Test first.** New tests in `positionValuation.test.ts` and the new view tests.

| Test | Expected outcome |
|---|---|
| Quote read returns `UNAVAILABLE`; position has non-null `stored.currentPrice` | `observedMarketValue` is `null`; **`storedMarketValue` unchanged and never appears as `ltp`** |
| Batch-level failure; every position has a stored price | Every row `NOT_VALUED_UNAVAILABLE` or `OBSERVATION_MISSING`; **no row `VALUED`** |
| Same, but a *prior successful* observation exists **beyond** the current eligibility threshold yet **within** the permitted stale-display window | Row is `NOT_VALUED_STALE` — **never** `VALUED`; `observedMarketValue` is `null`; the row contributes nothing to any total |
| Assert `stored.currentPrice` never appears in any `observation` object | Structural assertion over the whole envelope |

**Existing coverage to extend, not duplicate:** `positionValuation.test.ts:227` already proves `OBSERVATION_MISSING` keeps the stored value as a revision fact. The new tests add the *failure-path* and *envelope-wide* assertions.

#### 2.1.1 Exact age semantics for the stale case (corrected 2026-12-11)

The earlier wording — "still within threshold" — was ambiguous and would have produced a test that proves the opposite of what it intends. The three IPD states are disjoint and the boundaries are exact (`freshness_evaluator.js:9-60`):

| Condition | Age | IPD verdict | `eligibleForUse` | IRR status |
|---|---|---|---|---|
| Fresh / current | `age ≤ 900 s` | `GOOD` | `true` | `VALUED` — the **only** state that may be valued |
| Beyond current eligibility, within the stale-display window | `900 s < age ≤ 1800 s` | `STALE` | `false` | `NOT_VALUED_STALE` — P2, last observed, excluded from every total |
| Beyond the stale-display window | `age > 1800 s` | `UNAVAILABLE` | `false` | `NOT_VALUED_UNAVAILABLE` — P3, **no value at all** |

The test must therefore construct an observation at **`900 s < age ≤ 1800 s`** — *past* the D01 900 s threshold and *inside* the 1800 s (2× threshold) stale window. Constructing it at `age ≤ 900 s` would produce `GOOD`, and the assertion would silently test the `VALUED` path while claiming to test the stale one.

**What the test asserts:** the row's `status` is `NOT_VALUED_STALE`; `observedMarketValue` is `null`; the row is absent from `observedMarketValueTotal` and from every per-currency total; and `observation.asOf`, *if present*, equals the original observation instant and never the read instant.

#### 2.1.2 A defect found in the accepted design while specifying this test

**`positionValuation.ts:341` discards the observation on a STALE verdict.** The stale branch pushes `observation: null` alongside `observedMarketValue: null`:

```ts
entries.push({ ...base, securityId, status, observedMarketValue: null, currency: null, observation: null, ... });
```

Design §7.2 states that P2 "is renderable **today**, with no methodology change" because "`observation.asOf` is already carried on the row". **For `NOT_VALUED_STALE` rows that is not true.** The quote *was* read and its `asOf` *was* available at `:267` — it is discarded one branch later. So the "carries its own `asOf`" half of §7.2's P2 cannot be satisfied from the current engine output.

This is recorded as an **open item, not resolved here** (`P2-1`, §5.3). It does not block the status half of the test above, which is testable now. It does block any P2 *rendering* and the `asOf` assertion. Three options are on the table and the owner must choose:

| Option | Change | Cost | Consequence |
|---|---|---|---|
| **P2-1(a)** | `positionValuation.ts` carries the observation on `NOT_VALUED_STALE` (status unchanged, no valuation) | ~20 lines + 2 tests | Directly contradicts this plan's §6.4 "byte-identical" criterion; requires owner approval to touch the W13 engine |
| **P2-1(b)** | The view composes P2 from the reader layer, which retains the observation it just read | 0.5 d, no engine change | Two sources for one row's provenance; the view must prove the retained observation is the same one the verdict was computed from |
| **P2-1(c)** | Defer P2 to a later increment; increment 1 asserts only that a STALE row is never `VALUED` and never summed | 0 d | Post-close screen has no value column until the deferring increment; S12 unsatisfied until then |

**Recommendation is deliberately withheld** — this touches an accepted design statement and the W13 engine boundary, both of which are owner territory.

**Completion criteria:** the four tests pass; a mutation (temporarily making the view read `stored.currentPrice` on failure) causes at least one to fail — proving the test has teeth.

**Effort:** 1 d. **Dependency:** Unit 1 (for the batch-failure variant). The `asOf` assertion is additionally dependent on `P2-1`.

**Why this is second:** it is the single highest-consequence failure mode identified across eight review cycles. A stored broker price silently promoted to a market observation is the one bug that would make the whole screen dishonest.

---

### Unit 3 — In-process readers (`portfolioValuationReaders.ts`)

**Test first.**

| Test | Expected outcome |
|---|---|
| Readers resolve quote + freshness for 3 synthetic identities, zero vendor calls | 0 vendor dispatches (asserted via the ring helper from Unit 1) |
| Readers dedupe: two positions of one security issue **one** quote call | `consumeQuotes` receives 1 identity for 2 positions |
| A failed read returns a typed outcome, never throws | `ok: false` with a code |

**Reuses:** the dedup-map pattern from `w06CoverageHandoff.ts:717-790` (HTTP self-calls) but **in-process**, which is the design's G1 requirement — one request must not spawn 130 loopback round-trips against its own server.

**Completion criteria:** the three tests pass; a call-count assertion proves dedup; no HTTP self-call is made (assert the loopback port was never contacted).

**Effort:** 1–1.5 d. **Dependency:** Units 1, 2.

---

### Unit 4 — The view (`portfolioValuationView.ts`)

**This unit is split, because it was not unblocked as a whole.** The earlier version of this plan listed a restricted first slice containing "Unit 4" *and* described the slice as "blocked on nothing" (§7) — while this unit's own dependency line said `DUV-2` blocked it. Both statements cannot be true. The resolution is that **most of Unit 4 does not need `DUV-2` at all**, and the part that does is separable.

`DUV-2` decides **which source may supply `exchangeSegment`** — i.e. whether rung 2 (the stored holding row) may exist. It does not decide the envelope shape, the `exchangeSource` vocabulary, the per-row label, the aggregate, or the three-dimension projection. Those are properties of the ladder *structure* and can be built and tested with **governed data alone**: every row rung 1, `UNRESOLVED` for the rest.

#### Unit 4a — Unblocked: shape, ladder-rung-1, projection

Testable **now**, with no owner decision.

| Test | Expected outcome |
|---|---|
| 3-holding fixture: valued / stale / unresolved | Envelope matches §4.3; three dimensions populated independently (§12) |
| Exchange ladder rung 1 only | Every row carries `exchangeSource: 'GOVERNED_LISTING'`; `rowsByExchangeSource` present **and sums to the row count** |
| Exchange ladder unresolved | A holding with no governed listing is `exchangeSource: 'UNRESOLVED'` and `IDENTITY_UNRESOLVED`; **no market-data call made** |
| C5: no code path drops `exchangeSource` | Structural assertion over all rows |
| No default segment literal | Assert `'NSE_EQ'`/`'BSE_EQ'` never appears as a fallback — grep-style assertion over the source |
| Partial total: `unvaluedActive > 0` | `observedTotalIsPartial: true`, count stated numerically |
| **A17 invariants** (Appendix C) | Every active holding appears exactly once; `NOT_REQUIRED` ⟺ unresolved/inactive; `NOT_ATTEMPTED` ⟹ `NOT_VALUED_UNKNOWN` |
| `holdingKey` collision fallback (Q4) | Two lots of one security produce two entries with distinct keys; uniqueness asserted, not assumed |
| **DUV-13 guard (cheap):** the view does not re-round | The view passes through per-row `round2` values unchanged; total equals the sum of visible rows |

**Completion criteria for 4a:** all nine pass. No `DUV-2`, no `DUV-11`. The view is constructible from a fixed synthetic portfolio supplied directly in the test.

#### Unit 4b — Blocked on `DUV-2`: the rung-2 branch

Not written until `DUV-2` is answered. It exists so the deferred work is visible rather than assumed.

| Test | Expected outcome |
|---|---|
| Rung 2: no governed listing, stored row carries `exchange` | `exchangeSource: 'STORED_HOLDING_ROW'`, `authoritative: false`; the row is quoted |
| Rung 1 wins over rung 2 | When both exist, `GOVERNED_LISTING` — rung 2 is never consulted |
| Containment C1–C5 enforced by test | §5.2.1 prohibitions; a rung-2 segment never reaches governed identity evidence |
| Withdrawal trigger | If any of C1–C5 cannot be enforced by test, rung 2 is withdrawn and `DUV-2` becomes "(a) governed only" |

**If `DUV-2` = (a)**, 4b does not exist and the screen shows 1 of 65 valued. That is the honest outcome and 4a still ships.

#### Deferred out of increment 1: `DUV-12` and `DUV-13`

Corrected — the earlier version required "all seven" tests including two whose decisions this plan itself said affect later increments. Three separate things were conflated; they are now separated:

| Item | Status | Where it belongs |
|---|---|---|
| **Mixed-currency single total is `null`** | **Already implemented and tested** — `positionValuation.ts:381`, `positionValuation.test.ts:336-355` | Nothing to do. Not a Unit 4 test. |
| **`DUV-13` aggregate-from-rounded-rows** | **Already implemented and tested** — `:369-374` sums per-row `observedMarketValue`, each already `round2`; asserted at `:301-325` | The engine satisfies it. Only the cheap view no-re-round guard above remains, and it needs no decision. |
| **`DUV-12` mixed-currency *weights*** (`observedShareOfValuedPct`) | **Blocked** — the field does not exist yet and its shape depends on `DUV-12` (a)/(b)/(c) | **Later increment**, wherever weights are introduced. Not in the 4a criteria. |

So `DUV-12` does not block increment 1 — but only because the weights it governs are not built in increment 1. If a later increment adds weights, `DUV-12` blocks *that* increment.

**Effort:** 4a **1.5–2 d**; 4b **0.5–1 d** once `DUV-2` is answered. **Dependency:** 4a on Units 1–3 and nothing else; 4b on `DUV-2`.

**`DUV-11` is no longer a Unit 4 dependency either** — it concerns how the *screen* picks a portfolio id, which is a route/UI concern (Unit 6 and later), not how the view renders a portfolio it is handed. It was wrongly attached to the view.

---

### Unit 5 — B9b and B9c: contamination and recovery

**Test first.** Two independently constructed harnesses, identically seeded, per §8.4.5.

| Test | Expected outcome |
|---|---|
| **B9b:** run a failing batch, then a read; compare that read against the same read in a clean control run | Canonical response identical; `pendingCount` identical; **both zero** |
| Clock, `rng`, id-minters constructed **per run**, same seed | No spurious diff — the control proves the harness is sound |
| **B9c:** after a batch failure, assert `pendingCount === 0` with no concurrent request | Zero |
| **B9c:** next read's ring shows `WORK_START` (min) / `ATTEMPT_START` + non-rate-limited `ATTEMPT_END` (strong) | The expected rung, reported |
| **B9c negative control:** a read that joins settled work shows `WORK_JOIN` and the test **fails** | Proves the assertion discriminates |
| Inconclusive observation (eviction or reset detected) | **Fails as inconclusive**, never passes |

**Completion criteria:** all six pass; the negative control proves the test is not vacuous.

**Effort:** 1.5–2 d. **Dependency:** Units 1, 4.

---

### Unit 6 — The route (`portfolioValuationTransport.ts`)

**Test first.**

| Test | Expected outcome |
|---|---|
| `POST` accepted; `GET`/`PUT`/`DELETE` → `405` with `Allow: POST` | 405 |
| Missing/invalid `portfolioId` → `400`, **no IPD read issued** | Assert the port factory was never called |
| Owner context absent → `503`, no portfolio read | 503 |
| Transport unconfigured → `S5` shape, every row `NOT_CONFIGURED`, no request attempted | 0 attempts |
| Response carries `no-store` | Header assertion |
| **No credential, daemon URL, trace id or raw vendor payload in the response** | Structural scan of the serialised body |

**Completion criteria:** all six pass; the secret-scan test is written to fail if any of `token`, `127.0.0.1:` or a UUIDv4 appears in the body.

**Effort:** 1 d. **Dependency:** Units 4, 5, **and `DUV-3` (verb) decided**.

---

### Unit 7 — Phase 4 measurement preparation

**Not the measurement itself.** This unit builds the harness so the owner can run it.

| Deliverable | Detail |
|---|---|
| A documented **non-mutating** procedure | Uses the new route against `DHAN_PORTFOLIO` at its current revision. **Read-only with respect to the portfolio; the market-data side still spends** — see the qualification below |
| The four counters recorded per read | `identitiesAttempted`, `identitiesServed`, `identitiesRefused`, `identitiesNotAttempted` (A16) |
| A results template | Satisfies §8.6's evidence requirement so the run produces a citable note |
| **No acceptance claim** | The plan states, and the template repeats, that a screen read is not acceptance evidence (`DUV-9`) |

#### 7.1 "Read-only" is not the same as "free" — mandatory wording (corrected 2026-12-11)

The earlier version called this a **read-only procedure** and said nothing else. That word would mislead an operator into treating the run as spend-free.

| Dimension | Is the procedure read-only? | Evidence |
|---|---|---|
| **Portfolio state** | **Yes.** No write, no revision change, no mutation of `DHAN_PORTFOLIO` | The route is a valuation read bound to a captured revision; no write path exists in Units 3–6 |
| **Market data** | **No.** A read can dispatch quote requests and consume vendor budget | §8.1: one vendor budget token per identity per quote dispatch (`tryAcquire`, `dhan_operational_controls.js:334`). Out of the 900 s D01 window, a full-price read of 65 identities costs **65 vendor budget tokens** and **130 IPD HTTP calls** |
| **Freshness requests** | **No vendor cost**, but not zero cost | Cache-peek only — no `tryAcquire`, §13 Q2 resolved. Still 1 IPD HTTP call per identity |

**The procedure document and the results template must both state, above the first instruction:**

> This procedure makes **no portfolio mutations**. It does **not** avoid market-data spend: each run may dispatch vendor quote requests, up to one vendor budget token per identity, and may be refused once the limiter or the vendor constrains the run. A run inside IPD's 900 s window for an identity costs zero vendor tokens for that identity; a run outside it costs one. **Do not run this procedure to "check something quickly" without accounting for the spend.**

**Why this matters operationally, not pedantically:** the accepted W06 record shows the vendor refusing a large share of identities well below IPD's own limiter — the first refusal at contact 29 of 65 (§8.1, Q1). A procedure described as "read-only" invites repeated casual execution, which is exactly the pattern that would make a later measurement run *worse* and confound Q3. The procedure must also state that **repeat runs within the 900 s window are not free from the user's point of view either** — they return the same `asOf`, so a second run "to confirm" confirms nothing and cannot be used as independent evidence.

**Completion criteria:** the owner can execute the procedure and file a note without engineer involvement; the note records the four counters **and the vendor-spend qualifier above**. Q3 stays open until they do.

**Effort:** 0.5 d. **Dependency:** Unit 6.

---

## 3. Files and modules

| File | Action | Unit |
|---|---|---|
| `frontend/server/market-data/dhanTrace.test.ts` | **Extend** — ring-retention describe block; export the helper | 1 |
| `frontend/server/investment/positionValuation.test.ts` | **Extend** — B9a failure-path tests | 2 |
| `frontend/server/investment/portfolioValuationReaders.ts` | **New** | 3 |
| `frontend/server/investment/portfolioValuationReaders.test.ts` | **New** | 3 |
| `frontend/server/investment/portfolioValuationView.ts` | **New** — shape + rung 1 | 4a |
| `frontend/server/investment/portfolioValuationView.test.ts` | **New** — shape + rung 1 | 4a |
| — same two files — | **Extend** — rung 2 branch | **4b**, only if `DUV-2` ≠ (a) |
| `frontend/server/investment/portfolioValuationContamination.test.ts` | **New** — B9b/B9c | 5 |
| `frontend/server/investment/portfolioValuationTransport.ts` | **New** | 6 |
| `frontend/server/investment/portfolioValuationTransport.test.ts` | **New** | 6 |
| `frontend/server/executive-transport.ts` | **Modify** — one mount, exact path | 6 |
| `docs/snapshot-to-live-runbooks/…` | **New** — Phase 4 procedure | 7 |

**Possibly changed, owner decision only:** `positionValuation.ts` is on this list **solely** under `P2-1(a)` (§5.3). Absent that decision it is unchanged.

**Unchanged, deliberately:** `positionValuation.ts`, `quoteConsumptionBoundary.ts`, `dhanFreshnessRoutes.ts`, `dhanRevisionCoverage.ts`, `w20MonetaryCoverageGate.ts`, `w13W06IdentityHandoff.ts`, and every W06/W12/W13/W20 record. The design's §16 non-goals hold.

---

## 4. Reuse inventory — what does not need building

| Need | Existing mechanism | Avoids |
|---|---|---|
| Bounded concurrent dispatch | `runBounded` (`:672-690`) | A worker pool |
| Order-preserving results | index-keyed write (`:685`) | Re-sorting logic |
| Rate-limit stop-and-mark | shared `rateLimited` flag (`:926-940`) | Retry policy |
| Valuation + closed vocabulary | `positionValuation.ts` | A second engine |
| Ring, eviction stats, validation | IPD's `DhanDiagnosticRing` via `dhanTrace.test.ts` | A test-only ring fake |
| Synthetic daemon speaking the real wire contract | `dhanTrace.test.ts` harness | A new HTTP mock |
| Synthetic quote/freshness envelopes | `dhanSyntheticFixtures.ts` | New fixtures |
| Dedup map | `w06CoverageHandoff.ts` pattern, in-process | New dedup design |
| `null`-never-zero | already asserted (`:377-395`) | New invariant machinery |

**The only genuinely new infrastructure is the in-process reader pair and the view.** Everything else is composition or an assertion added to an existing harness.

---

## 5. Dependencies and owner decisions

### 5.1 Decisions that block something — and exactly what

Corrected. The previous version listed `DUV-2` and `DUV-11` as blocking "Unit 4" wholesale, which is what made §7's "blocked on nothing" claim false.

| ID | Question | Blocks **precisely** | Does **not** block | Consequence of deferring |
|---|---|---|---|---|
| **DUV-2** | May the stored holding row supply `exchangeSegment` (`STORED_HOLDING_ROW`, non-authoritative)? | **Unit 4b only** — the rung-2 branch and its five containment prohibitions (§5.2.1) | Unit 4a: envelope shape, ladder rung 1, `UNRESOLVED`, `exchangeSource` vocabulary, `rowsByExchangeSource`, the projection, `holdingKey` | With "governed only", the screen shows 1 of 65 valued. Must be decided before rung 2 is coded |
| **DUV-11** | How is the default portfolio selected? | **Unit 6 and the screen** — anything that must choose a portfolio id | Unit 4a *and* 4b: the view renders whatever portfolio it is handed | A1 has no entry point; the view is still correct |
| **DUV-3** | `POST` or `GET` for a read that spends? | **Unit 6** — the route verb | Nothing else | Route shape undecided; no view or reader work affected |

`DUV-1` (where the screen lives), `DUV-4` (cost basis), `DUV-5` (sector), `DUV-6` (weights) affect **later** increments and do not block this one. `DUV-12` and `DUV-13` are addressed in §2 Unit 4: the parts the engine already implements are done and tested, and `DUV-12`'s weights are not built in this increment — so it does not block it, and it *would* block whichever increment adds weights.

**Nothing in Units 1, 2, 3 or 4a is blocked by any owner decision.** That is the specific claim §7 relies on.

### 5.2 Carried open, unchanged ownership

| | Question | Owner | What closes it |
|---|---|---|---|
| **Q1** | 35 vs 37 refused | Owner, via the `STL-04-W06` package | Per-row outcomes from the package |
| **Q3** | Is 25 identities safe? | Owner, §8.6 decreasing-count runs | Repeated measurement; **do not raise `-IdentitiesPerWindow`** |
| **Q4** | Stable per-holding identifier | IPD | Only if IPD exposes one; `holdingKey` collision fallback stands until then |
| **Q7** | Does the vendor count a batch as 1 contact or *n*? | Post-array-route measurement | Cannot be established before such a route exists |

**Q4 has a concrete consequence for increment 1:** `holdingKey` (§4.3.2) needs the ordinal disambiguator fallback because two lots can collide. Unit 4a must implement and test that fallback, not assume uniqueness.

### 5.3 New open item found while specifying Unit 2 — `P2-1`

Not a design change and not resolved here; recorded so it is not discovered mid-implementation.

| Field | Value |
|---|---|
| **Item** | **P2-1 — a STALE row cannot currently carry its own `asOf`** |
| **Evidence** | `positionValuation.ts:341` pushes `observation: null` on the `NOT_VALUED_STALE` branch, discarding a quote the reader had already returned at `:267`. Design §7.2 states P2 is renderable today because "`observation.asOf` is already carried on the row" — true for `VALUED`, **false for `NOT_VALUED_STALE`** |
| **Impact** | Blocks the `asOf` half of P2 and any P2 rendering. Does **not** block the status half of the Unit 2 stale test, which asserts the row is not `VALUED` |
| **Options** | (a) execute the change in `positionValuation.ts` — touches the W13 engine and breaks §6.4's byte-identical criterion; (b) compose P2 in the view from a retained reader observation; (c) defer P2 |
| **Owner** | Owner — touches an accepted design statement and the W13 engine boundary. Recommendation withheld deliberately |

---

## 6. Acceptance criteria for increment 1

Increment 1 is complete when **all** of the following hold:

1. **Units 1–6 tests pass**, and each unit's completion criteria (§2) are met. Where a unit is split, its unblocked half must pass and its blocked half must be **absent rather than stubbed**.
2. **`npm run typecheck`, `npm test`, `npm run build` and the browser-bundle verifier pass.** No new W18 failure, because no route is registered in `App.tsx` in this increment.
3. **A mutation check is recorded** for B9a and B9c: deliberately breaking the guard makes the corresponding test fail. A test that cannot fail is not evidence.
4. **No production file outside the listed set is modified.** Specifically `positionValuation.ts` and `quoteConsumptionBoundary.ts` are byte-identical to the baseline — **unless `P2-1(a)` is chosen**, which is the only circumstance in which this criterion is amended, and then only by owner decision.
5. **The route serves a correct envelope for a synthetic 3-holding portfolio with zero vendor calls.**
6. **The secret-scan test passes** — no token, daemon URL, trace id or raw payload in the response body.
7. **B-group cases (B2/B3/B8) are recorded as deferred with the reason** (§1.3), not silently skipped.
8. **`DUV-12`'s weights were absent, not stubbed** — no `observedShareOfValuedPct` field was emitted while the decision was open, so no undecided shape was pre-committed. **Superseded by §14**, which emits them on a decided basis.

---

## 7. Recommended first increment

**Recommendation: Units 1, 2 and 4a, in that order — not the whole of increment 1.**

Concretely, the first thing to build is:

1. **Unit 1** — ring-retention helper (0.5 d).
2. **Unit 2** — B9a no-fabrication tests (1 d).
3. **Unit 4a** — the view for a *fixed synthetic* portfolio: envelope shape, exchange ladder **rung 1 and `UNRESOLVED` only**, `exchangeSource` labelling and aggregation, and the three-dimension projection. No rung 2, no route, no readers, no UI (1.5–2 d).

**Then stop and demonstrate.** That is roughly **3–3.5 days** and it delivers three properties that cannot be recovered from later:

- **A ring observation that is provably intact** — without it, every later "no dispatch occurred" claim is unsound.
- **Proof that a stored broker price can never become a market observation** — the highest-consequence failure identified in the design, tested with a mutation check that demonstrates the test has teeth.
- **The envelope shape, with `exchangeSource` and the three dimensions** — the two things eight review cycles converged on, validated before anything is built on top.

**This slice is unblocked, and that is now a precise claim.** It was previously false: it included "Unit 4" while `DUV-2` was listed as blocking Unit 4. It is true because rung 2 is now separated into Unit 4b. With `DUV-2` unanswered, every row is rung 1 or `UNRESOLVED` — which is a complete, testable ladder state, not a degraded one, and it is the state the code will be in if `DUV-2` resolves to "(a) governed only".

**What it does not need:** `DUV-2`, `DUV-11`, `DUV-3`, `DUV-12`, `DUV-13`, or any decision on `P2-1`.

**What completing it delivers:** a demonstrated, tested server-side contract that the screen can be built against with confidence, and a decision record proving the two riskiest design properties hold. It does not deliver a screen, and does not claim coverage or acceptance.

**Why not the full increment:** Unit 4b depends on `DUV-2`; Unit 6 depends on `DUV-3` and `DUV-11`. Building rung 2 or the route before those are answered risks rework in the one place where a wrong shape is expensive to unpick. The first increment produces a decision-ready artifact at low cost while those are resolved.

---

## 8. Effort summary

| Unit | Effort | Blocked by |
|---|---|---|
| 1 — Ring retention | 0.5 d | — |
| 2 — B9a | 1 d | Unit 1 (status half unblocked; `asOf` half needs `P2-1`) |
| 3 — Readers | 1–1.5 d | Units 1–2 |
| 4a — View, shape + rung 1 | 1.5–2 d | Units 1–3 |
| 4b — View, rung 2 | 0.5–1 d | `DUV-2` |
| 5 — B9b/B9c | 1.5–2 d | Units 1, 4a |
| 6 — Route | 1 d | `DUV-3`, `DUV-11` |
| 7 — Phase 4 prep | 0.5 d | Unit 6 |
| **Total increment 1** (with 4b) | **8–10.5 d** | |
| **Recommended first slice** (1 + 2 + 4a) | **3–3.5 d** | **nothing** |

Estimates are for one engineer familiar with the repository, and exclude review.

---

## 9. Correction log

### 9.1 Owner review corrections (R1 → R2)

| # | Correction | What changed | Where |
|---|---|---|---|
| **C1** | The recommended first slice was not demonstrably unblocked — it contained "Unit 4" while `DUV-2` was listed as blocking Unit 4 | **Unit 4 split.** 4a (shape, ladder rung 1, `UNRESOLVED`, projection, `holdingKey` fallback) needs no decision; 4b (rung 2, `STORED_HOLDING_ROW`, containment C1–C5) is blocked on `DUV-2`. `DUV-11` was also detached from the view — it governs how a *screen* picks a portfolio id, not how the view renders one. The first slice is now 1 + 2 + 4a and the "blocked on nothing" claim is itemised in §5.1 | §2 Unit 4, §5.1, §7, §8 |
| **C2** | `DUV-12`/`DUV-13` were deferred in §5 but required by Unit 4's "all seven" criteria | **Three things separated that had been conflated.** Mixed-currency `null` total is already implemented and tested (`:381`, `:336-355`); `DUV-13`'s aggregate-from-rounded-rows is already implemented and tested (`:369-374`, `:301-325`); only `DUV-12`'s *weights* are genuinely undecided and they are **not built in increment 1**. 4a asserts the engine is not re-rounded by the view. A new acceptance criterion requires the weight field to be absent, not stubbed | §2 Unit 4, §6.8 |
| **C3** | B9a's stale test was ambiguous — "still within threshold" could mean still eligible | **Exact age semantics stated.** The test must construct `900 s < age ≤ 1800 s` (`freshness_evaluator.js:9-60`): past the D01 threshold, inside the 2× stale window. `age ≤ 900 s` would be `GOOD` and would silently test the `VALUED` path. The three states and their exact boundaries are tabulated, and the assertion is on `status`, `observedMarketValue: null`, and exclusion from totals | §2.1.1 |
| **C4** | "Read-only procedure" for Phase 4 omitted the vendor-budget consequence | **Qualified per dimension** — portfolio state: read-only; market data: **spends**, up to one vendor budget token per identity, 65/130 at N=65; freshness: no token but 1 HTTP call each. Mandatory wording for the procedure document and template. Added the operational reason: "read-only" invites repeated casual runs, which would degrade a later measurement and confound Q3; and repeat runs inside 900 s are not independent evidence | §7.1 |

### 9.2 Raised in R2 (not an owner correction)

| # | Item | Status | Where |
|---|---|---|---|
| **P2-1** | `positionValuation.ts:341` discards the observation on a `NOT_VALUED_STALE` verdict, so a stale row cannot carry its own `asOf` — contradicting design §7.2's claim that P2 is renderable today with no change | **Open, owner decision.** Three options tabled, no recommendation given. Touches the W13 engine and an accepted design statement | §5.3 |

### 9.3 Effect on the recommendation

**Unchanged in substance, narrower in scope.** The first slice is **Units 1, 2 and 4a — 3–3.5 days** (previously stated as 3.5 d including a Unit 4 that was, in fact, partly blocked). Nothing in it requires an owner decision. The full increment remains 8–10.5 d with 4b included.

No decision was resolved by this correction pass. `DUV-2`, `DUV-3`, `DUV-11` remain open, and `P2-1` is newly open. (`DUV-12`, open at the time, was decided later — see §14.)

### 9.4 R3 — first slice implemented (`55de2a90`)

Owner decision on `P2-1`: **view-side composition**, preserving the original `asOf` as separate stale-observation provenance, without changing valuation methodology or modifying the W13 engine.

| Unit | Delivered | Tests | Evidence |
|---|---|---|---|
| **U1** ring retention | `dhanTraceObservation.ts` — admissibility verdict, truncation trap, id-based correlation, dispatch ladder | +7 (20 total) | Extends the existing synthetic daemon; no second harness |
| **U2** B9a | Failure-path and envelope-wide no-fabrication tests | +4 (24 total) | Mutation: promoting `storedCurrentPrice` fails 4 tests |
| **U4a** view | `portfolioValuationView.ts` — envelope, rung 1 + `UNRESOLVED`, `rowsByExchangeSource`, `holdingKey` collision, three dimensions | 16 new | 3 mutations, all caught |
| **P2-1** | `staleObservation` block, structural separation, `staleObservationCount` | included above | Mutation: promoting stale `ltp` fails the P2-1 test |

**`positionValuation.ts` is byte-identical** (`d8fbe784…`); `quoteConsumptionBoundary.ts` untouched. Baseline `tsc -p tsconfig.investment-server.json` had **2** pre-existing errors in files not touched here; the count is unchanged. Full server suite: **2743 passed / 165 files**. Browser-bundle gate passed.

**Two implementation findings worth recording:**

1. **Rung 2 is unrepresentable, not merely unimplemented.** The `ExchangeSource` union omits `STORED_HOLDING_ROW` while `DUV-2` is open, so no code path can produce it by accident. This is stronger than a TODO and should be preserved when `DUV-2` is answered — the union is the containment.
2. **The `holdingKey` collision fix was a real bug caught by its own test.** The first implementation suffixed only the second and later colliding rows, leaving the first with an un-suffixed key — which would have made one lot of a colliding pair look like the canonical row. Every member of a collision now carries the ordinal-derived disambiguator.

**Remaining:** U3 readers, U4b rung 2 (`DUV-2`), U5 B9b/B9c, U6 route (`DUV-3`, `DUV-11`), U7 Phase 4 prep. No owner decision was required for this slice and none was made.

### 9.5 R4 — U3 implemented (`5f733bdf`)

| Item | Delivered |
|---|---|
| **In-process readers** | `portfolioValuationReaders.ts` calls `consumeQuote` and `readIpdFreshnessStatus` directly — the same functions the routes call, one layer below HTTP |
| **Dedup** | Two lots of one security → two valued positions, **one** paid dispatch, asserted against the daemon's own request counter |
| **Dimensions** | The view accepts the boundary's own entry and treats it as authoritative; the cross-tabulation remains the documented fallback |
| **Tests** | 12 reader tests + 3 view tests |

**Two things worth preserving from this unit:**

1. **The no-self-call test was nearly vacuous.** The obvious assertion — spy on `http.request` — would have observed nothing, because the HTTP readers go through global `fetch`. The test now measures both channels and ships with a **negative control**: it drives the W06 HTTP readers through the same census and confirms the census fires. If that control ever stops firing, the zero-assertion has gone vacuous. This is B9c's logic applied to a non-B9c test, and it should be the default whenever an assertion is of the form "X did not happen".

2. **Deduplication is proven against the provider, not self-reported.** Asserting `readers.diagnostics().calls.length === 1` would only prove the reader believes it deduplicated. The test asserts the synthetic daemon received one request, which is the thing that would actually be paid for.

**Open item noticed, not resolved:** with a boundary entry whose `notAttempted` is `true` on a row the engine classified as attempted, Appendix C's invariant 3 (`NOT_ATTEMPTED` ⟹ `NOT_VALUED_UNKNOWN`) can be violated. The view reports the boundary's account rather than smoothing it, and the test records the case explicitly. This needs a design ruling on which source wins — the engine's classification or the boundary's — before U6 wires a real route. Recorded as `P2-2` below.

| ID | Item | Status |
|---|---|---|
| **P2-2** | Engine classification vs boundary `notAttempted` can disagree. Which is authoritative for the execution dimension? | **Open, owner decision.** Blocks U6 only; the view states both facts rather than choosing silently |

**Remaining:** U4b rung 2 (`DUV-2`), U5 B9b/B9c, U6 route (`DUV-3`, `DUV-11`), U7 Phase 4 prep.

### 9.6 R5 — U5 implemented (`05f83b47`)

| Item | Delivered |
|---|---|
| **B9b** | Two independently constructed, identically seeded harnesses; the next read after a failure compared against the same read in a clean control |
| **B9c** | `pendingCount === 0` isolated as a leak check only; recovery asserted at the strong rung; `WORK_JOIN` asserted absent |
| **Ring integrity** | `assertRingObservationIntact` must return `INTACT` before any dispatch conclusion |
| **Negative controls** | The observer is fed a join-only window and must not report a round-trip; a ring driven past capacity must degrade to `INCONCLUSIVE` |
| **Tests** | 10, all new |

**The finding that matters — and it changes what "B9b passes" means.**

A per-instance negative cache mutation was **not** caught by this suite. That is correct behaviour, not a gap: production constructs a reader per read, so the instance is destroyed before it could contaminate anything. When one reader was deliberately **shared** across reads, the same defect failed five tests.

So **`B9b`'s guarantee rests on per-read instantiation rather than on the readers being stateless by accident.** That is a contract, and it is now pinned by two tests: one asserts a fresh instance starts empty, the other shows a shared instance's call log growing across reads — the exact shape production must never adopt. Without this, a future refactor to a module-level singleton would silently delete the guarantee while every test still passed.

**Two framework facts confirmed the hard way** (both recorded in-file so they are not rediscovered):

- IPD's ring requires **millisecond-precision** timestamps (`…:ss.SSSZ`). One without milliseconds is **refused**, `record()` returns `null`, and the ring stays silently empty — which had made an assertion pass against an empty ring.
- `sequence` is **not** an input field on `record()`; the ring assigns it.

**`pendingCount` remains a leak check, not evidence.** Its ambiguity is now demonstrated rather than described: the counter reads `1` both while an execution runs fresh and while a second caller joins.

| ID | Item | Status |
|---|---|---|
| **P2-2** | Engine classification vs boundary `notAttempted` can disagree | **Open**, blocks U6 |
| **B9b contract** | Readers must be per-read, never a module-level singleton | **Pinned by test.** Any future singleton refactor must fail these tests |

**Remaining:** U4b rung 2 (`DUV-2`), U6 route (`DUV-3`, `DUV-11`, `P2-2`), U7 Phase 4 prep.

**Increment-1 status:** every unit that needs no owner decision is now **complete**. U4b and U6 remain, and both are blocked on decisions. The next productive step is a decision round, not code.

### 9.7 R6 — reader lifecycle pinned, `P2-2` decided and enforced (`6d2addb2`)

#### 9.7.1 The lifecycle finding: what could not be verified

The instruction was to verify that production constructs a fresh reader per read. **It cannot be verified, because no production caller exists.** At `05f83b47` the only call sites of `createInProcessValuationReaders` are tests; the route that would construct one is U6.

That is not a gap in the verification, it is the finding. "Production constructs a fresh reader per read" is neither true nor false today — it is **undecidable**, because the code that decides it does not exist yet. Pinning the contract at the constructor moves the decision from U6's discretion into the type system.

| Mechanism | Effect |
|---|---|
| `readId` required, non-empty | An unnamed instance cannot be checked for reuse, so it is **refused** rather than excused |
| `beginRead(cycle)` | Binds the instance to one read cycle. Same cycle → idempotent. Different cycle → `ReaderLifecycleViolation` (code `READER_LIFECYCLE_VIOLATION`, both cycles named) |

**A guard I wrote and then had to discard.** The first version put `readCycle` on the constructor. That guard is **unreachable**: an option can never differ from itself, so the comparison can never fire. The test written against it passed while proving nothing. Making it a **method** is what makes the violation reachable by a real caller. Recorded because it generalises: *a guard whose inputs are fixed at construction cannot detect reuse.*

#### 9.7.2 `P2-2` — decided and enforced

Owner decision, 2026-12-11:

| Dimension | Governing source | Rationale |
|---|---|---|
| **Execution status** | **Boundary** (`notAttempted`) | It alone knows whether a request was issued |
| **Valuation outcome** | **Engine** classification | It alone knows whether a qualified observation existed |
| `NOT_ATTEMPTED ⟹ NOT_VALUED_UNKNOWN` | **Enforced** | Appendix C, invariant 3 |
| Disagreement | **Explicit consistency error** | Never silently reclassified |

Because the engine's status is never overwritten, **enforcing the invariant and surfacing the disagreement are the same act.** A `NOT_ATTEMPTED` row whose engine status is anything else is served as-is and recorded as `NOT_ATTEMPTED_WITH_KNOWLEDGE`, carrying `holdingKey`, `ordinal`, both statuses and a detail string. The precedence itself is exported as `P2_2_PRECEDENCE` so the rule is readable by whoever builds the screen.

**A U3 test was corrected, not U3's code.** The prior test asserted the violating combination as an acceptable "recorded, not smoothed" case. Under the decision it is the case that must be **reported**. The test now asserts the report.

**A consistency error is not an error status.** The envelope remains valid and is still served; the disagreement is exposed to the caller rather than turning a readable report into a refusal.

| ID | Status |
|---|---|
| **P2-2** | **RESOLVED — decided and enforced.** No longer blocks U6 |

**Remaining:** U4b rung 2 (`DUV-2`), U6 route (`DUV-3`, `DUV-11`), U7 Phase 4 prep. `P2-2` is closed, so U6 now has one fewer dependency.

---

## 10. Owner decisions (2026-12-11) — R7

All three blocking decisions are now recorded. Each is applied in code and in test; none was inferred.

### 10.1 `DUV-2` — exchange identity: **governed first, stored row as labelled fallback**

**Decision.** Accept the governed-first ladder. `STORED_HOLDING_ROW` is available as a fallback for deriving `exchangeSegment`, **clearly labelled and non-authoritative**. All five containment requirements (C1–C5) are preserved, and the source is explicit in the output.

| Rung | Source | `exchangeSource` | Authoritative |
|---|---|---|---|
| 1 | `resolveIdentity` → `listingId` → `listingParts().exchange` | `GOVERNED_LISTING` | **yes** |
| 2 | the stored holding row (`holding.exchange`) | `STORED_HOLDING_ROW` | **no** |
| 3 | neither | `UNRESOLVED` | no |

Applied in U4b. The `ExchangeSource` union now contains rung 2, so the containment is enforced by type plus the C1–C5 tests rather than by omission — the design's own withdrawal trigger ("if any of C1–C5 cannot be enforced by test, rung 2 must be withdrawn") is now answered by five tests.

### 10.2 `DUV-3` — HTTP method: **`POST`**

**Decision.** `POST` for the portfolio valuation read, because it triggers market-data consumption and can spend vendor budget. Matches the existing precedent (`POST /api/dhan/quotes`; `GET /api/dhan/freshness`).

Applied in U6. `GET`/`PUT`/`DELETE` answer `405` with `Allow: POST`.

### 10.3 `DUV-11` — default portfolio: **the existing owner-context mechanism**

**Decision.** Resolve the active portfolio through the **established owner context**, not a new selection system.

Verified against the implementation — and the finding is worth stating exactly, because "existing mechanism" is ambiguous:

| Question | Verified answer |
|---|---|
| Is there a server-side owner context? | **Yes** — `ownerContextFromBinding` / `isOwnerContextEstablished` (`sources.ts:245-259`) |
| Does the server hold an "active portfolio" id? | **No.** There is no such field anywhere |
| How does the app select a portfolio today? | **The browser** lists via `GET /api/user-portfolios` and picks one. `BrokerImportCommit.tsx:92` and `PersonalPortfolio.tsx` both do this |
| Is there a stored default preference? | **No** |
| Precedent for "most recently updated" | **Yes** — `G2PortfolioSummary.lastUpdated` exists and is ordered-able |

**Interpretation applied.** The owner context establishes *whose* portfolios may be read; it does not name one. So the route resolves the active portfolio from the owner-scoped list using `lastUpdated` descending, with `portfolioId` as a deterministic tie-break. That is the existing mechanism (owner-scoped list) plus one ordering rule — **not** a new selection system, and not a stored preference. The logic lives in `portfolioValuationSelection.ts` as a pure function so it is testable without IPC, and it returns `null` rather than guessing when the list is empty or ambiguous.

`POST` accepts an optional `portfolioId`; when omitted the server resolves the default. A caller-supplied id is always honoured, so the screen's existing selector is not overridden.

---

## 11. Implementation record — U4b, U6, U7 (2026-12-11)

### 11.1 What was completed in this slice

| Unit | Deliverable | Evidence |
|---|---|---|
| **U4b** | Rung 2 in `portfolioValuationView.ts` | `resolveExchangeLadder`, three-member `ExchangeSource`, `rowsByExchangeSource` reporting all three rungs. **29/29** in `portfolioValuationView.test.ts` (was 22) |
| **U6** | `portfolioValuationSelection.ts` (**new**, pure) | `selectDefaultPortfolio` / `resolveRequestedPortfolio`; **12/12** in `portfolioValuationSelection.test.ts` |
| **U6** | `portfolioValuationTransport.ts` (**new**) | Handler + route contract; **15/15** in `portfolioValuationTransport.test.ts` |
| **U6** | Route registration in `server/executive-transport.ts` | One mount at `/api/investment/valuation`, matched before the coverage siblings; other verbs fall to the handler's `405` |
| **U7** | Phase 4 procedure + results template | `docs/snapshot-to-live-runbooks/19-PHASE-4-VALUATION-READ-PROCEDURE-2026-12-11.md` |

`positionValuation.ts` was not touched: sha256 remains `d8fbe784…38aec63`, re-verified after the
slice. No `consumeQuotes`, D01, W20, W06, W12 or W13 file changed.

### 11.2 Route contract as implemented

Precondition order, strictly enforced and each stage tested:

`verb gate (405)` → `owner context (503)` → `body (400)` → `portfolio source present (503)` →
`owner-scoped list (503)` → `selection (409)` → `portfolio read (503)` → `engine (422)` →
`view (500)` → `200`.

Tested guarantees:

| Guarantee | Test |
|---|---|
| `GET`/`PUT`/`DELETE` → `405` with `Allow: POST`, **and no list, no read, no reader construction** | 2 tests, one of which counts all three side effects at 0 |
| `no-store` on every response | 1 test |
| Owner failure precedes any read | counter on `listPortfolios` stays 0 |
| No portfolio → `409 NO_PORTFOLIOS`, body contains no `"rows":[]` | 1 test |
| Malformed body → `400`, reader never constructed | 1 test |
| Requested id honoured and reported as `REQUESTED` | 1 test |
| Requested id not on this binding → `409`, never read | 1 test |
| Rung-2 segment reaches the engine **and** stays `STORED_HOLDING_ROW` / non-authoritative | 1 test |
| No token, `127.0.0.1:`, UUIDv4, `traceId`, `correlationId` or `Authorization` in the body | 1 test |
| The four A16 counters are four distinct fields; no single `calls` field | 1 test |

### 11.3 Mutation checks (U6)

Each mutation was applied, the tests run, and the file restored byte-identically (`diff -q`
confirmed against a pre-mutation copy).

| Mutation | Result |
|---|---|
| Verb gate disabled (`if (false)`) | **2 fail** |
| `no-store` → `max-age=60` | **1 fail** |
| Rung 2 relabelled as governed before the ladder sees it | **1 fail** |
| Empty list no longer refused | **2 fail** |
| Tie-break removed (`return 0`) | **1 fail** |
| Owner precondition disabled | **1 fail** |

Six mutations, six caught. No mutation was caught by a test that would also pass without the
behaviour it claims to check.

### 11.4 One field renamed for a real reason

The portfolio read supplies a broker **exchange** (`'NSE'|'BSE'`, the shape `G2HoldingView` actually
carries), not a segment. The first draft accepted a segment, which would have made a
already-mapped `'NSE_EQ'` fail `storedRowSegmentFor` and silently fall to `UNRESOLVED` — the
rung-2 test caught exactly that on its first run. The field is now `storedRowExchange` and the
mapping happens once, in `storedRowSegmentFor`. A segment can therefore never be mapped twice or
guessed.

### 11.5 Regression evidence

| Check | Result |
|---|---|
| `server/investment/` suite | **753 passed / 53 files** |
| Full suite (`npx vitest run`, all of `frontend/`) | **3955 passed, 1 skipped** / 264 files passed, 1 skipped |
| `tsc -p tsconfig.investment-server.json` | 2 pre-existing errors only (`g10JsFreeCoverage.test.ts:87`, `iidInvestmentCoverageTransport.test.ts:30`); **0 new** |
| `tsc -p tsconfig.replay-server.json` | clean |
| `npm run verify:browser-bundle` | **passed** (4 files scanned) |
| `positionValuation.ts` sha256 | `d8fbe784…38aec63` — unchanged |

### 11.6 Remaining dependencies and next step

| Item | State |
|---|---|
| **U7 Phase 4 measurement *execution*** | Prepared, **not run**. Running it is an owner action and a spend event; it is not authorized by this increment. **Q3 stays open until the owner files the note.** |
| **`DUV-12` (weights)** | **Closed 2026-12-12 (§14).** This row records the state before that decision. |
| **`DUV-13`** | Still open; not on this increment's critical path. |
| 35-vs-37 refusal discrepancy (Q1) | **Unresolved and left unresolved.** §0 of the procedure repeats this so an operator cannot mistake a run for a resolution. |
| Browser consumption of the route | **Not implemented.** The route exists and is tested; the screen wiring is outside this increment. The procedure uses `curl` deliberately, so no unshipped UI is a prerequisite for a measurement run. |

**Next roadmap step:** U7 execution is owner-gated, so the next engineer-actionable step is the
**screen wiring** (browser consumption of `POST /api/investment/valuation`) — which needs its own
owner decision on whether weights (`DUV-12`) ship with it or after it. No further unit in the
current plan is unblocked without an owner decision.

---

## 12. Browser wiring (2026-12-11) — R9

**Status: the route is now consumed by the application. No measurement was run and no
market-data spend was triggered by this work.** U7 execution remains owner-gated (§11.6).

### 12.1 Where it was mounted, and why there

The integration point is the **existing** `/user-portfolios/:portfolioId` detail surface
(`UserPortfolioDetail.tsx`). That choice follows from `DUV-11` rather than from convenience:

| Option considered | Why not / why |
|---|---|
| A new valuation page with its own portfolio selector | **Rejected.** That is exactly the second selection mechanism `DUV-11` forbids. |
| `PersonalPortfolio.tsx` (the manual-entry editor) | **Rejected.** It is scoped to the personal prefix and is a write surface; a spending read does not belong in an editor. |
| `/user-portfolios/:portfolioId` (the G-2 read-only detail) | **Accepted.** `:portfolioId` *is* the selector's own answer — the link the operator already followed. The panel receives it as a prop and forwards it. |

Selection therefore stayed where it was: the server resolves the default when no id is present
(`MOST_RECENTLY_UPDATED` / `ONLY_PORTFOLIO`), and the caller's id wins when it is present
(`REQUESTED`). No store, no preference file, no second source of truth was added.

### 12.2 The spend gate is structural, not stylistic

`POST /api/investment/valuation` can dispatch vendor quote requests. The consequence enforced
in the browser is: **nothing calls it unless the operator presses a button.**

- The API module exports no hook and no mount-time call. `fetchPortfolioValuation` performs
  **exactly one** request and **never retries** — an automatic retry would be a second spend.
- The panel's initial state is `idle` and issues no request. The button states the cost
  before it is pressed, and is disabled while a read is in flight.
- A failed read leaves an error notice that says **"Retrying spends again"** rather than
  retrying.

This is the one property most likely to be broken by accident in future work, so it is pinned
three ways: a mount test, a **negative control** proving the same harness *does* observe a
request after one press, and a mutation check (§12.5, M4) that makes the mount test fail.

### 12.3 What the surface renders, and what it refuses to

| Rule | Enforced by |
|---|---|
| `observedMarketValue: null` renders as unavailable, never `₹0` | `valuation-no-total` branch; test asserts `₹0` is absent |
| `STORED_HOLDING_ROW` always carries "non-authoritative"; the word "governed" never appears on a rung-2 row | label + per-row "not authoritative" note; 1 test, 1 mutation |
| Weights are absent — the surface states `DUV-12` is open and renders no weight column | `valuation-weights` note; test asserts no `Weight` column |
| A stale prior observation is shown as *not current, not counted*, and never as a valued row | separate `staleObservation` line; 1 test |
| `consistencyErrors` are disclosed verbatim while the valuation is still served | notice block; 1 test |
| The four A16 counters are counts, never capacity/headroom | `valuation-counts` note; test asserts /capacity\|headroom/ absent |
| A dropped exchange rung, or weights in the payload, are **refused** at parse time | `parseValuationResponse`; 2 tests, 2 mutations |

The parse-time refusals matter more than they look: accepting a two-rung payload would render a
two-outcome ladder with no visible fault, and accepting a weights payload is precisely how a
deferred field becomes live without a decision.

### 12.4 Files and tests

| File | Action | Tests |
|---|---|---|
| `frontend/src/api/portfolioValuation.ts` | **New** — POST client, fail-closed parser, status classification | — |
| `frontend/src/api/portfolioValuation.test.ts` | **New** | **15** |
| `frontend/src/features/user-portfolios/PortfolioValuationPanel.tsx` | **New** — operator-triggered panel | — |
| `frontend/src/features/user-portfolios/PortfolioValuationPanel.test.tsx` | **New** | **16** |
| `frontend/src/features/user-portfolios/UserPortfolioDetail.tsx` | **Modify** — one mount, above Holdings | (covered by the panel tests) |
| `UserPortfolioDetail.test.tsx`, `iidWi2LinkIndependence.test.tsx`, `iidWi2aPayloadResilience.test.tsx` | **Modify** — exact button-list assertions | 0 added, 3 updated |

**31 new tests.** No server file changed. `positionValuation.ts` sha256 remains
`d8fbe784…38aec63`. `consumeQuotes`, the D01 route, the W20 gate and every W06/W12/W13/W20
record are untouched.

#### 12.4.1 Three pre-existing assertions were updated, not deleted

`UserPortfolioDetail.test.tsx`, `iidWi2LinkIndependence.test.tsx` and
`iidWi2aPayloadResilience.test.tsx` each asserted **the exact list of buttons** on the detail
surface was `['summary-refresh']`. They exist to guarantee **no mutation control** appears
there, and a market-data *read* button is not a mutation control.

Rather than relaxing them to a count (which would stop them guarding anything), each now lists
the exact two testids and the first additionally asserts `type="button"` for every control and
that **no valuation request was issued on mount**. The guard is strictly stronger than before:
it still fails if any third control appears, and it now also fails if the panel spends on mount.

### 12.5 Mutation checks (R9)

Each mutation applied, tests run, file restored byte-identically (`diff -q` confirmed).

| Mutation | Result |
|---|---|
| Client verb `POST` → `GET` | **1 fail** |
| Ladder-rung validation removed | **1 fail** |
| `DUV-12` weights guard removed | **1 fail** |
| Panel fires on mount (an unconditional `useEffect`) | **16 fail** |
| Silent retry added to the client | **2 fail** |
| Rung-2 "non-authoritative" labelling weakened | **1 fail** |

Six mutations, six caught. M4 is the important one: it is the exact regression that would turn
a stored-facts screen into a spending one.

### 12.6 Regression evidence

| Check | Result |
|---|---|
| Full suite (`npx vitest run`) | **3986 passed, 1 skipped** / 266 files passed, 1 skipped |
| `tsc -p tsconfig.json --noEmit` | **0 errors** |
| `npm run verify:browser-bundle` | **passed** (4 files scanned) |
| `server/investment/` suite | unchanged at **753 / 53 files** |
| `positionValuation.ts` sha256 | `d8fbe784…38aec63` — unchanged |

### 12.7 What this does NOT change

| Item | State |
|---|---|
| **U7 Phase 4 execution** | **Still owner-gated and unrun.** Browser wiring is not authorization to execute a valuation or spend market data. |
| **Q1 — 35-vs-37 refusal discrepancy** | **Explicitly open.** Untouched by this work. |
| **Q3** | **Explicitly open.** Closes only when the owner files a run note. |
| **`DUV-12` — weights** | **DECIDED 2026-12-12 (§14).** As written here it was open and absent; it is now emitted on the `OF_VALUED_SUBTOTAL` basis. |
| **`DUV-13`** | Open; not on this increment's path. |
| Design/architecture already accepted | Unmodified. No new route, store, configuration or abstraction. |

### 12.8 Next roadmap step

**Owner-gated:** run the Phase 4 procedure (`19-PHASE-4-VALUATION-READ-PROCEDURE-2026-12-11.md`)
and file the run note — that is what closes Q3, and it is a spend event the owner must choose.

**Engineer-actionable after a decision:** `DUV-12` (weights methodology). Until it is decided,
no unit can render a weight, and the client will refuse a payload that carries one. That is the
only remaining feature gap between the plan and a complete screen.

---

## 13. Reconciling the two implementations (2026-12-12) — R10

### 13.1 The finding

`main` carries **two** compositions over **one** valuation engine. This was not known when the
plan was written: the design's premise (§0 at `26e660d7`) was that no route or screen existed.
`a095e44f` (W-30) and PR #750 landed on `main` after design acceptance, and neither this plan nor
the design doc mentioned them.

`frontend/server/investment/positionValuation.ts` is **byte-identical** on both
(`d8fbe784…38aec63`). Nothing in this reconciliation changes it.

### 13.2 Side by side

| Dimension | **W-30 Sourced Valuation** (`main`) | **Increment 1** (this branch) |
|---|---|---|
| Route | `GET /api/user-portfolios/:id/valuation` → `{ valuation }` | `POST /api/investment/valuation` → `{ ok, view, selection, read }` |
| Route file | `server/user-portfolio/w30PortfolioValuation.ts` | `server/investment/portfolioValuationTransport.ts` |
| Verb rationale | `GET`; fetched on mount | `POST`; explicit operator press only (`DUV-3`) |
| Owner scoping | fixed `:portfolioId` in the path | owner-context precondition + server-resolved default (`DUV-11`) |
| Portfolio selection | **none** — the caller supplies the id in the URL | owner-scoped list, `lastUpdated` desc, `portfolioId` tie-break |
| Exchange resolution | stored row only (`segmentForHolding(holding.exchange)`) | three rungs: governed → stored row → unresolved (`DUV-2`) |
| Identity gates | `storedIdentityIsCoherent` + request-echo checks | same engine gates; rung-1 from `resolveIdentity` |
| Weights | emits `storedWeightPercentage` per row | **absent** (`NOT_EMITTED_DUV_12_UNDECIDED`) |
| Row id | `w30:<sha256>:<n>` | `holdingKey` = `r<revision>:sha256(...)` |
| Quote dispatch | `consumeQuotes(scopes)` — one call per read | `ValuationReaders.readQuote` per identity via `measurePositionValuation` |
| Freshness | `readFreshness` over the same batch, with `INCOHERENT_AS_OF_EVIDENCE` guard | same boundary, per identity |
| Spend observability | none in the payload | four A16 counters + `rateLimited` |
| Screen | `W30SourcedValuation` (Personal Portfolio, Broker Import) | `PortfolioValuationPanel` (`/user-portfolios/:id`) |
| Tests | 7 (`w30PortfolioValuation.test.ts`) | 100 across 7 suites + 4 end-to-end |

### 13.3 What is retained, reused, integrated, retired

**Retained, unchanged (not redesigned):**
- W-30 itself, its route, its screen and its tests. It is shipped, working, and outside this
  increment's authorization to alter.
- `positionValuation.ts`, `consumeQuotes`, the D01 freshness route, the W20 gate, and every
  W06/W12/W13/W20 record.

**Reused rather than rebuilt:**
- `createPortfolioViewProvider()` for the portfolio read (baseline `listPortfolios`/
  `readPortfolio` gap, §13.4).
- `IpcUserPortfolioPort.listPortfolios` for the owner-scoped list — the same call
  `/api/user-portfolios` uses.
- `resolveIdentity` → `listingId` → `listingParts()` for the governed exchange rung.

**Integrated (this pass):**
- The Increment 1 route now has real `listPortfolios`/`readPortfolio` dependencies
  (`portfolioValuationSources.ts`), so it is no longer mounted-and-inert.

**Deliberately NOT retired:** W-30. Retiring a shipped surface is a product decision, not an
engineering one, and it would break `PersonalPortfolio` and `BrokerImportCommit` today. See
`DUV-14`/`DUV-15` in §13.5 — these are the two genuine owner decisions this reconciliation exposes.

### 13.4 The dependency gap, closed

`frontend/server/investment/portfolioValuationSources.ts` (new) supplies the route's two ports:

| Port | Source | Reuse |
|---|---|---|
| `listPortfolios` | `IpcUserPortfolioPort.listPortfolios` over D03 v2 | narrowed to `{portfolioId, lastUpdated, revision}` so it cannot become a second summary source |
| `readPortfolio` | `createPortfolioViewProvider()` | `G2PortfolioView` → `ValuationHoldingInput`, values copied verbatim |
| governed rung | `resolveHoldingIdentities()` → `listingId` → `listingParts().exchange` | rung 1 derives from the **governed roster**, never from the stored row |

Mounted in `executive-transport.ts` alongside the existing owner precondition. A real request now
returns `200` with rows; before, it returned `503 PORTFOLIO_SOURCE_UNAVAILABLE`. Both states are
asserted — the `503` is kept as a **negative control** proving the wiring is what changed the
outcome, not a test stub.

**A finding from wiring rung 1 honestly.** The resolver narrows candidates by the observation's
own venue before choosing a listing. A BSE row against a roster holding only an NSE listing is
`AMBIGUOUS_LISTING`, not a resolved NSE listing — so rung 1 and rung 2 can never be made to
disagree about venue. That is a stronger guarantee than the design assumed, and it is now tested
(both rows of a two-venue portfolio get their own segment).

### 13.5 Owner decisions — `DUV-14` and `DUV-15` **DECIDED 2026-12-12**

Both were raised in §13 as genuine owner decisions rather than guessed at. The owner accepted
**option (c)** for `DUV-14` and **changed W-30's trigger** for `DUV-15`. Both are now applied.

#### `DUV-14` — keep both surfaces with documented scopes: **(c) ACCEPTED**

| Surface | Scope | Where it is mounted | Answers |
|---|---|---|---|
| **W-30 Sourced Valuation** | **Post-import confirmation** | `PersonalPortfolio`, `BrokerImportCommit` commit receipt | "what did the revision I just committed value at, and from what evidence?" |
| **Increment 1 Portfolio Valuation** | **Daily portfolio valuation** | `/user-portfolios/:portfolioId` | "what is this portfolio worth now, and what is fresh?" |

The responsibilities stay distinct. Nothing was merged, and neither surface was retired. Each now
**states its own scope on screen**, so an operator cannot mistake one for the other:

- W-30: `w30-scope` — "Confirms what this committed revision valued at. For a live valuation of
  the portfolio at its current revision, use the portfolio valuation on the portfolio page."
- Increment 1: `valuation-scope` — "Daily valuation of this portfolio at its current revision. To
  confirm what a specific import committed, use the sourced valuation shown after the import."

Both statements are asserted in their respective component tests, so removing or drifting from a
scope is a test failure rather than a silent documentation rot.

**What was deliberately NOT done under `DUV-14`:** W-30 was not retired, its route was not
redirected to Increment 1, its per-row `storedWeightPercentage` was not removed, and the two
payload shapes were not unified. Those would be (a) or (b), which the owner did not choose.

#### `DUV-15` — W-30's read is now operator-initiated: **APPLIED**

Before this change, `W30SourcedValuation` fetched in a **mount effect**. Since the read can
dispatch vendor quote requests, opening a portfolio spent market-data budget without being asked —
while Increment 1 refused to do exactly that under `DUV-3`. The two surfaces held contradictory
positions on the same question.

W-30 now matches Increment 1: **no request until the operator presses** "Read sourced valuation",
which states the cost before it is pressed.

| Property | Behaviour after `DUV-15` |
|---|---|
| Request on mount | **none** |
| Trigger | one button press = one request |
| Re-press | a second, deliberate request (the operator may ask twice, and each ask is priced) |
| Revision change | **withdraws** the request; the new revision needs its own press, because it is a different read |
| `report` supplied (Broker Import) | **never fetches**, pressed or not — the parent already performed an independent readback |
| Revision binding | **unchanged**; a mismatched report is withheld and explained, fetched or supplied |
| Failure | surfaced, with no stored price substituted |

**What was deliberately NOT changed under `DUV-15`:** the route is still `GET`. Changing the verb
would be a certified-surface change with its own consumers, and the decision was about *when* the
read fires, not how it is addressed. If the `GET` verb itself is later judged wrong for a spending
call, that is a separate decision and is recorded as still open in §13.7.

### 13.6 What this pass did NOT resolve

`DUV-13`, `Q1` (35-vs-37) and `Q3` remain **open and explicitly documented**. (`DUV-12` was still open at this point; it was decided on 2026-12-12 — see §14.)
Nothing in the wiring supplies evidence that resolves them. The new end-to-end test asserts that
weights are **absent from the wire** — the deferred field stays deferred. W-30's
`storedWeightPercentage` is a *stored revision fact*, not the `DUV-12` weight methodology, so it is
not evidence either way.

### 13.7 Still open after `DUV-14`/`DUV-15`

| Item | State |
|---|---|
| **`DUV-12`** — weights methodology | **DECIDED AND IMPLEMENTED 2026-12-12 — see §14.** Was open when §13.7 was written; the whole section above is that pass's record and is left intact. |
| **`DUV-13`** | **Open**; not on this increment's path. |
| **`Q1`** — 35-vs-37 refusal discrepancy | **Open and deliberately unresolved.** Neither figure is quoted as fact. |
| **`Q3`** | **Open.** Closes only when the owner files a U7 run note. |
| **W-30's `GET` verb for a spending read** | **Newly open.** `DUV-15` changed *when* the read fires, not its verb. A `GET` that can spend is the same inconsistency `DUV-3` rejected, now confined to one shipped route. Not changed here because it alters a certified surface. |
| **U7 execution** | **Open and owner-gated.** Not executed; no vendor spend in this pass. |


---

## 14. `DUV-12` — weights **DECIDED AND IMPLEMENTED 2026-12-12**

### 14.1 The decision

`DUV-12` is closed as the design's own option **(a)**, generalised: the share is published on the
`OF_VALUED_SUBTOTAL` basis, and it is suppressed — with a stated reason — wherever that basis cannot
hold.

| Requirement (owner's terms) | How it is satisfied |
|---|---|
| Weight = holding's market value ÷ total market value of **all eligible holdings** × 100 | Numerator is the row's `observedMarketValue`; the denominator is the engine's `observedMarketValueTotal`, which sums exactly the `VALUED` active holdings. Eligibility is the engine's, not the view's. |
| Same valuation snapshot and `asOf` for numerator and denominator | Both are read from ONE `PositionValuationReport`. `composeWeights` has no reader, no cache and no second call, so it cannot mix instants. The shared instant is published as `weights.asOf`, taken from `report.evaluatedAt`, and asserted equal in tests. |
| Display each holding's portfolio weight | New `Weight (of valued) / stored` column renders `observedShareOfValuedPct` at 4 dp with the stored weight beside it. |
| Resolve and test unresolved/unpriced holdings; **do not silently distort the denominator** | An unvalued or unresolved holding contributes `null` and is **excluded from the denominator**. It is never counted as zero value (which would inflate every other share) and never contributes its stored value (which would put a revision fact in an observed sum). Both are asserted, and the "stored in denominator" mutation fails 8 tests. |
| Rounding must not create misleading totals | Shares are rounded to 4 dp and SUMMED FROM THE PUBLISHED VALUES, so the total the reader can add up is the total reported. The deviation is published as `roundingResidualPct` rather than absorbed. Three equal thirds report `99.9999` and `-0.0001`, not a manufactured 100. |
| Preserve scoping, exchange rules, revision binding, operator-initiated fetching, spend controls | Untouched. `composeWeights` is a pure function over an already-produced report; it adds no reader and no request. The W-30 surface and its `DUV-15` press-to-fetch behaviour are unchanged. |

**Why the denominator is the valued subtotal and not the portfolio.** The design's `OF_VALUED_SUBTOTAL`
basis is used because the alternative — dividing by the whole portfolio — requires valuing holdings
that were deliberately not valued, and the only available substitute is the stored value. That is the
`B9a` error (a stored price becoming an observation) in a different position in the fraction. The cost
of this choice is stated on screen: while `unvaluedActive > 0` the shares **do not add to 100%**, and
the panel says so with the count rather than letting a reader believe the column is deficient.

**Mixed currencies.** `DUV-12` option (a) applied in full: `mixedCurrencies: true` ⇒ denominator
`null`, **every** `observedShareOfValuedPct` `null`, `suppressionReason: 'MIXED_CURRENCIES'`, stored
percentages retained. No cross-currency percentage is published, and the client refuses a payload that
carries a denominator while claiming mixed currencies.

### 14.2 The contract

```
row.weights      = { storedPct, observedShareOfValuedPct, basis, suppressionReason }
view.weights     = { basis, observedValuedSubtotal, currency, mixedCurrencies,
                     asOf, publishedShareSumPct, roundingResidualPct }
suppressionReason = 'ROW_NOT_VALUED' | 'MIXED_CURRENCIES' | 'NO_VALUED_SUBTOTAL'
basis             = 'OF_VALUED_SUBTOTAL'
```

`suppressionReason` is a closed vocabulary **on purpose**: a consumer cannot invent a reason for an
absent share, and an absent share cannot be rendered as `0` without contradicting the payload.

### 14.3 Tests (16 new, plus the updated ones)

`server/investment/portfolioValuationWeights.test.ts` — one test per way a weight can go believably
wrong: normal calculation, one-instant provenance, both bases side by side, unvalued excluded (not
zero), stored value excluded from the denominator, `IDENTITY_UNRESOLVED`, `POSITION_INACTIVE`,
nothing-valued, zero subtotal (no division by zero, no `NaN`/`Infinity`), empty portfolio, mixed
currencies, three-way rounding, sum-from-published, clean 100, and a share that rounds to `0` while
the holding is genuinely valued (distinguishable from `null`).

**Mutation checks** (restore verified by `diff -q` each time, all restored identical):

| Mutation | Result |
|---|---|
| Denominator includes `storedActiveMarketValue` | **8 fail** |
| Unvalued row contributes a share instead of `null` | **2 fail** |
| Mixed-currency guard removed | **1 fail** |
| `roundingResidualPct` hardcoded to 0 | **1 fail** |

### 14.4 What changed in the previously-shipped contract

The increment-1 assertions that weights were **absent** were **retargeted, not deleted** — the guard
still exists, it now protects the basis instead of a deferral:

| Assertion | Before | Now |
|---|---|---|
| Envelope marker | `weights: 'NOT_EMITTED_DUV_12_UNDECIDED'` | real `PortfolioValuationWeights` block |
| Client refusal | any weights payload refused | unknown basis, non-object, or a cross-currency denominator refused |
| Panel | stated weights were absent, rendered no column | renders the column, plus the basis, denominator and suppression reasons |
| End-to-end | asserted weights absent from the wire | asserts the basis, subtotal and `asOf` arrive, and the client still refuses a violated basis |

### 14.5 Still open after `DUV-12`

| Item | State |
|---|---|
| **`DUV-13`** precision basis | **Open, but now exercised.** `DUV-12`'s sum-from-published and residual disclosure follow `DUV-13`'s leading answer; the decision itself is not silently closed. |
| **`Q1`** 35-vs-37 | **Open.** Unchanged by this work; no evidence either way. |
| **`Q3`** / U7 execution | **Open and owner-gated.** Not executed; no vendor request in this pass. |
| **W-30 `GET` verb for a spending read** | **Open** (§13.7). Unchanged. |
| **`observedShareOfStoredPct`** | **Not built.** The design calls it a diagnostic, not a weight; building it would mix an observed numerator with a stored denominator. Left out deliberately rather than half-built. |
| **`DUV-6`** (which weight is *primary* on screen) | **Still an owner-presentation question.** Both are shown with labels, which is what `W12 D3` requires; no basis is declared primary. |

### 14.6 Next roadmap step

`DUV-12` was the last field increment 1 was leaving empty on purpose. The remaining work on this
surface is **decision-gated, not code-gated**: `DUV-13` (pin the precision basis formally), `DUV-6`
(which weight leads on screen once `DUV-13` is pinned), `Q1`, and the W-30 `GET` verb. None of these
should be started by an implementer. The next *buildable* step is a W12 reconciliation pass against
these now-published weights — but that needs a real W12 reference figure, which is the same missing
input that keeps `W12` "partially complete".

---

## 15. `DUV-6` primary weight and `DUV-13` display precision **DECIDED AND IMPLEMENTED 2026-12-12**

### 15.1 `DUV-6` — the observed weight is primary

| Requirement | How it is satisfied |
|---|---|
| Observed (current market value) weight is the primary, most prominent percentage | The cell leads with `observedShareOfValuedPct`, rendered as `<strong>` under `weight-primary-{ordinal}`. Emphasis **and** document order agree, so the prominent figure is also the first one read. |
| Stored weight retained as secondary comparison | Rendered beneath, unemphasised, under `weight-stored-{ordinal}`, prefixed `stored`. |
| Both labelled so they cannot be confused | Distinct test ids, distinct emphasis, and a disclosure that names both: the current weight is "the primary figure… each holding's present value as a share of the valued subtotal"; the stored weight is "what IPD recorded at import — a revision fact kept for comparison, not a second opinion on the current value". The column header also names the primary basis first: `Current weight (of valued) · stored at import`. |

The payload is unchanged in this respect: both fields keep equal standing in `row.weights`, because
"primary" is a **presentation** decision. A consumer that legitimately wants the stored figure is not
making an error, and encoding a hierarchy into the contract would say it was.

### 15.2 `DUV-13` — 2 dp display, full precision retained, residual at displayed precision

| Requirement | How it is satisfied |
|---|---|
| Both weights to exactly two decimal places | A single `WEIGHT_DISPLAY_DP = 2` and one `formatWeightPct` formatter serve the column, the stored comparison and the residual. Rounding happens **only** at render. |
| Full calculation precision retained internally | `observedShareOfValuedPct` is still computed at 4 dp and stored untouched. The display formatter is the only thing that rounds. |
| Do not adjust individual weights to force 100% | No largest-remainder step exists, and a test asserts equal holdings keep equal weights and that each row's weight is exactly its own numerator over the denominator. |
| Report any rounding residual transparently, at displayed precision | `displayPrecisionPct: 2` and `displayedShareSumPct` are published; `roundingResidualPct = displayedShareSumPct − 100` at 2 dp. The panel quotes the 2 dp sum and states "No weight has been adjusted to make the total tidy." |

**Why the residual moved from 4 dp to 2 dp.** Before this pass the residual was computed from the
4 dp values (`99.9999` → `−0.0001`). That is the correct arithmetic and the wrong thing to show: the
user adds up a 2 dp column, gets `99.99`, and would be told the remainder is `−0.0001`. The residual
is now computed on the basis that is displayed. The full-precision sum is **kept and still published**
as `publishedShareSumPct`, so nothing is lost — the two figures now answer different questions.

### 15.3 Contract additions (additive only)

```
view.weights.displayPrecisionPct   = 2          // the precision the UI must honour
view.weights.displayedShareSumPct  = 99.99      // sum of per-row shares rounded to displayPrecisionPct
view.weights.publishedShareSumPct  = 99.9999    // unchanged: full-precision sum
view.weights.roundingResidualPct   = -0.01      // now at displayPrecisionPct
```

No field was removed and no calculation changed. The valuation engine
(`positionValuation.ts`) is untouched by this pass, as are the denominator rules, mixed-currency
suppression and unvalued-holding treatment.

### 15.4 Tests

`portfolioValuationWeights.test.ts` — **18 tests** (2 added): one pins that the residual is reported
at display precision (`99.99 / −0.01`, with the 4 dp `99.9999` still published), one pins that no
individual weight is adjusted to force a tidy total (equal holdings stay equal; each row equals its
own numerator over the denominator), plus a 2 dp quantisation check.

`PortfolioValuationPanel.test.tsx` — **20 tests**, including: primary is `<strong>` and precedes the
stored element in document order; the stored figure is muted and labelled; neither figure's text can
be found inside the other; `33.3333` displays as exactly `33.33%`; the residual quotes `99.99%` and
never the 4 dp value; and the disclosure names primary, basis and precision.

**Mutation checks** (restore verified with `diff -q`, both restored identical):

| Mutation | Result |
|---|---|
| Stored line emphasised instead of observed (primary inverted) | **1 fail** |
| Display precision changed to 4 dp | **3 fail** |
| Residual computed from full precision instead of displayed values | **1 fail** |

### 15.5 Still open after `DUV-6`/`DUV-13`

| Item | State |
|---|---|
| **`Q1`** — 35-vs-37 refusal discrepancy | **Open.** Not touched; no new evidence. |
| **`Q3`** / U7 execution | **Open and owner-gated.** Not executed; no vendor request in this pass. |
| **W-30's `GET` verb for a spending read** | **Open** (§13.7). Not changed, as instructed. |
| **`observedShareOfStoredPct`** | **Not built**, and `DUV-6` does not now require it: the design defines it as a diagnostic, and `DUV-6` (b) is satisfied by the two published bases. |
| **W12 reconciliation** | **Blocked on input**, not on code: needs a real W12 reference figure. `W12` remains partially complete. |
| **Stored-precision parity** | `storedPct` is displayed at 2 dp to match, but IPD's stored `weightPercentage` carries its own precision. If the two ever need to reconcile *textually*, that is a new question, not a defect of this pass. |

### 15.6 Next roadmap step

The valuation surface now has **no undecided field and no undecided presentation**. Everything left
is either owner-gated (`Q3`/U7), evidence-gated (`Q1`, W12 reconciliation), or a certified-surface
change nobody has asked for (W-30's `GET` verb). The honest next step is therefore **not more code on
this screen**: it is to obtain a W12 reference figure so the published weights can be reconciled
against an independent source, which is the same missing input that keeps `W12` partially complete.
