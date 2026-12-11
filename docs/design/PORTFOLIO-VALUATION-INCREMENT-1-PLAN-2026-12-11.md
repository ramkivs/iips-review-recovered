# Portfolio Valuation Screen — Implementation Plan, Increment 1

| Field | Value |
|---|---|
| **Document ID** | `PORTFOLIO-VALUATION-INCREMENT-1-PLAN-2026-12-11` |
| **Date** | 2026-12-11 (UTC) |
| **Design baseline** | `9614d6a6` (R8) — **accepted**. Acceptance record `26e660d7`. |
| **Design reference** | `docs/design/PORTFOLIO-VALUATION-SCREEN-2026-12-11.md` |
| **Status** | **PLAN ONLY — no code in this document.** Implementation planning stage, authorized by the design acceptance. |
| **Operating model** | Single user, local Windows workstation, loopback only. Proportionate engineering: one user, no multi-tenant concerns, no deployment. |

This plan does not re-open the design. Where it departs from the design's own phasing, the reason is stated and evidenced against the current code.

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
| Same, but a *prior successful* observation exists and is still within threshold | Row is `NOT_VALUED_STALE` with its own `asOf` and P2 presentation — **never** `VALUED` |
| Assert `stored.currentPrice` never appears in any `observation` object | Structural assertion over the whole envelope |

**Existing coverage to extend, not duplicate:** `positionValuation.test.ts:227` already proves `OBSERVATION_MISSING` keeps the stored value as a revision fact. The new tests add the *failure-path* and *envelope-wide* assertions.

**Completion criteria:** the four tests pass; a mutation (temporarily making the view read `stored.currentPrice` on failure) causes at least one to fail — proving the test has teeth.

**Effort:** 1 d. **Dependency:** Unit 1 (for the batch-failure variant).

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

**Test first.** This is where A15–A19 and the three-dimension split land.

| Test | Expected outcome |
|---|---|
| 3-holding fixture: valued / stale / unresolved | Envelope matches §4.3; three dimensions populated independently (§12) |
| Exchange ladder: rung 1, rung 2, unresolved | `exchangeSource` per row; `rowsByExchangeSource` aggregate present **and sums to the row count** |
| C5: no code path drops `exchangeSource` | Structural assertion over all rows |
| Partial total: `unvaluedActive > 0` | `observedTotalIsPartial: true`, count stated numerically |
| Mixed currency | single total `null`; `observedShareOfValuedPct` all `null` (DUV-12) |
| Aggregate reconciles with visible rows | Sum of rounded per-row values equals the total (DUV-13) |
| **A17 invariants** (Appendix C) | Every active holding appears exactly once; `NOT_REQUIRED` ⟺ unresolved/inactive; `NOT_ATTEMPTED` ⟹ `NOT_VALUED_UNKNOWN` |

**Completion criteria:** all seven pass; the Appendix C cross-tabulation is asserted as a table, not spot-checked.

**Effort:** 2–3 d. **Dependency:** Units 1–3, **and `DUV-2` + `DUV-11` decided** (§5).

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
| A documented read-only procedure | Uses the new route against `DHAN_PORTFOLIO` at its current revision |
| The four counters recorded per read | `identitiesAttempted`, `identitiesServed`, `identitiesRefused`, `identitiesNotAttempted` (A16) |
| A results template | Satisfies §8.6's evidence requirement so the run produces a citable note |
| **No acceptance claim** | The plan states, and the template repeats, that a screen read is not acceptance evidence (`DUV-9`) |

**Completion criteria:** the owner can execute the procedure and file a note without engineer involvement. Q3 stays open until they do.

**Effort:** 0.5 d. **Dependency:** Unit 6.

---

## 3. Files and modules

| File | Action | Unit |
|---|---|---|
| `frontend/server/market-data/dhanTrace.test.ts` | **Extend** — ring-retention describe block; export the helper | 1 |
| `frontend/server/investment/positionValuation.test.ts` | **Extend** — B9a failure-path tests | 2 |
| `frontend/server/investment/portfolioValuationReaders.ts` | **New** | 3 |
| `frontend/server/investment/portfolioValuationReaders.test.ts` | **New** | 3 |
| `frontend/server/investment/portfolioValuationView.ts` | **New** | 4 |
| `frontend/server/investment/portfolioValuationView.test.ts` | **New** | 4 |
| `frontend/server/investment/portfolioValuationContamination.test.ts` | **New** — B9b/B9c | 5 |
| `frontend/server/investment/portfolioValuationTransport.ts` | **New** | 6 |
| `frontend/server/investment/portfolioValuationTransport.test.ts` | **New** | 6 |
| `frontend/server/executive-transport.ts` | **Modify** — one mount, exact path | 6 |
| `docs/snapshot-to-live-runbooks/…` | **New** — Phase 4 procedure | 7 |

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

### 5.1 Blocking this increment

| ID | Question | Blocks | Consequence of deferring |
|---|---|---|---|
| **DUV-2** | May the stored holding row supply `exchangeSegment` (`STORED_HOLDING_ROW`, non-authoritative)? | Unit 4 | With "governed only", the screen shows 1 of 65 valued. Must be decided **before** the ladder is coded, and the five containment prohibitions (§5.2.1) enforced by test |
| **DUV-11** | How is the default portfolio selected? | Unit 4 | A1 has no entry point |
| **DUV-3** | `POST` or `GET` for a read that spends? | Unit 6 | Route shape undecided |

`DUV-1` (where the screen lives), `DUV-4` (cost basis), `DUV-5` (sector), `DUV-6` (weights), `DUV-12`, `DUV-13` affect **later** increments and do not block this one.

### 5.2 Carried open, unchanged ownership

| | Question | Owner | What closes it |
|---|---|---|---|
| **Q1** | 35 vs 37 refused | Owner, via the `STL-04-W06` package | Per-row outcomes from the package |
| **Q3** | Is 25 identities safe? | Owner, §8.6 decreasing-count runs | Repeated measurement; **do not raise `-IdentitiesPerWindow`** |
| **Q4** | Stable per-holding identifier | IPD | Only if IPD exposes one; `holdingKey` collision fallback stands until then |
| **Q7** | Does the vendor count a batch as 1 contact or *n*? | Post-array-route measurement | Cannot be established before such a route exists |

**Q4 has a concrete consequence for increment 1:** `holdingKey` (§4.3.2) needs the ordinal disambiguator fallback because two lots can collide. Unit 4 must implement and test that fallback, not assume uniqueness.

---

## 6. Acceptance criteria for increment 1

Increment 1 is complete when **all** of the following hold:

1. **Units 1–6 tests pass**, and each unit's completion criteria (§2) are met.
2. **`npm run typecheck`, `npm test`, `npm run build` and the browser-bundle verifier pass.** No new W18 failure, because no route is registered in `App.tsx` in this increment.
3. **A mutation check is recorded** for B9a and B9c: deliberately breaking the guard makes the corresponding test fail. A test that cannot fail is not evidence.
4. **No production file outside the listed set is modified.** Specifically `positionValuation.ts` and `quoteConsumptionBoundary.ts` are byte-identical to the baseline.
5. **The route serves a correct envelope for a synthetic 3-holding portfolio with zero vendor calls.**
6. **The secret-scan test passes** — no token, daemon URL, trace id or raw payload in the response body.
7. **B-group cases (B2/B3/B8) are recorded as deferred with the reason** (§1.3), not silently skipped.

---

## 7. Recommended first increment

**Recommendation: Units 1, 2 and 4a-b, in that order — not the whole of increment 1.**

Concretely, the first thing to build is:

1. **Unit 1** — ring-retention helper (0.5 d).
2. **Unit 2** — B9a no-fabrication tests (1 d).
3. **Unit 4, restricted** — the view for a *fixed synthetic* portfolio: identity tuple, exchange ladder with the `exchangeSource` label, and the three-dimension projection. No route, no readers, no UI (2 d).

**Then stop and demonstrate.** That is roughly **3.5 days** and it delivers the three properties that cannot be recovered from later:

- **A ring observation that is provably intact** — without it, every later "no dispatch occurred" claim is unsound.
- **Proof that a stored broker price can never become a market observation** — the highest-consequence failure identified in the design, tested with a mutation check that demonstrates the test has teeth.
- **The envelope shape, with `exchangeSource` and the three dimensions** — the two things eight review cycles converged on, validated before anything is built on top.

**What completing it delivers:** a demonstrated, tested server-side contract that the screen can be built against with confidence, and a decision record proving the two riskiest design properties hold. It does not deliver a screen, and does not claim coverage or acceptance.

**Why not the full increment:** Units 3 and 5–6 depend on `DUV-2`, `DUV-11` and `DUV-3`. Building the composition layer before those are answered risks rework in the one place where a wrong shape is expensive to unpick. The first increment produces a decision-ready artifact at low cost while those are resolved.

---

## 8. Effort summary

| Unit | Effort | Blocked by |
|---|---|---|
| 1 — Ring retention | 0.5 d | — |
| 2 — B9a | 1 d | Unit 1 |
| 3 — Readers | 1–1.5 d | Units 1–2 |
| 4 — View | 2–3 d | `DUV-2`, `DUV-11` |
| 5 — B9b/B9c | 1.5–2 d | Units 1, 4 |
| 6 — Route | 1 d | `DUV-3` |
| 7 — Phase 4 prep | 0.5 d | Unit 6 |
| **Total increment 1** | **8–10 d** | |
| **Recommended first slice** (1 + 2 + 4a-b) | **3.5 d** | Units 1, 2 unblocked |

Estimates are for one engineer familiar with the repository, and exclude review.
