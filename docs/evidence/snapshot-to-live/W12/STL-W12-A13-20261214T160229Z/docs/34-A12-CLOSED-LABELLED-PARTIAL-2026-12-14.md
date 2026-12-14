# 34 — A12 closed as a labelled partial: 63 of 65 on its face, D1 monetary NOT MET

**Date:** 2026-12-14 (UTC)
**Status:** **CLOSED — LABELLED PARTIAL**, by owner ruling.
**Accepted run:** `w13-report-5-w20-mxmu13vz-6d726ef2f913.json` — **run B, round 6**, the 63/65 capture.
**Predecessors:** doc 28 (derivation + seal) · doc 29 (confirmation record, first run) · doc 33 (final state, D3 confirmed in engine) · `W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md` (D1/D2/D3 policy).

---

## 1. The ruling

The owner directed that **A12 closes as a labelled partial**. It is recorded here as closed, with the
partial character stated on its face rather than in a footnote:

> **63 of 65 eligible positions valued on one captured revision.** Two rows are unvalued
> (`g2:36` `ISIN:INE157H01023:EQ`, `g2:51` `ISIN:INE170V01027:EQ`). `identityUnresolved` = **0**.
> `observedTotalIsPartial` = **true**. **D1's monetary clause is NOT MET.** No coverage percentage
> or ratio is asserted.

This is a **disposition of the requirement**, not a finding that D1 was satisfied. Closing A12
does not move W20, which remains `BLOCKED / DENOMINATOR_INDETERMINATE`.

---

## 2. The run, verified from the report bytes

The report was re-hashed and read directly for this record; every figure below is taken from the
executed bytes, not from an earlier narrative.

| | |
|---|---|
| report file | `w13-report-5-w20-mxmu13vz-6d726ef2f913.json` |
| **report SHA-256** | `39ad4390a180ff5dabecd14ff17b414e7171cb08b44bc6a87ee7aba5d1564b4c` |
| schema | `iips.w13.position-valuation/v1` |
| portfolioId | `DHAN_PORTFOLIO` |
| revision | **5** |
| capturedAt | `2026-12-03T10:53:25.230Z` |
| provenanceDigest | `b381ad2ac919e4fe737e34da8649f18321397d3b01abc228fd281bc43d2a210c` |
| evaluatedAt | `2026-12-14T05:28:46.429Z` |

The digest matches the one recorded in doc 29 §1 for the run A12 cites, so the bytes read here are
the bytes A12 was derived from and no others.

| population fact | value |
|---|---|
| positions | 65 |
| active | 65 · inactive 0 |
| **valued** | **63** — every one `freshnessVerdict: GOOD` |
| **unvalued active** | **2** — both `OBSERVATION_UNREADABLE / RATE_LIMITED` in this saved report |
| `identityUnresolved` | **0** |
| unvalued rows carrying a non-null observed exposure | **0** (null, never zero) |
| `observedMarketValueTotal` | **600,098.37** (INR) |
| `storedActiveMarketValue` | 479,438.10 |
| `observedCoverageOfStored` | 125.17 — a **labelled partial** numerator, not a coverage ratio |
| `observedTotalIsPartial` | **true** |

The two unvalued rows **remain in the population** with a null exposure. Nothing was excluded,
dropped or zeroed.

---

## 3. D1, D2, D3 — policy, evidence, conclusion

| decision | policy (2026-12-08) | evidence from the accepted run | conclusion |
|---|---|---|---|
| **D1 — denominator** (population clause) | denominator is the full eligible population; missing/stale data never excluded | 65 rows present, 65 declared, 0 inactive → eligible = 65. Unvalued rows present with **null** exposure | **HONOURED** |
| **D1 — denominator** (monetary clause) | the denominator equals the population's complete monetary total | `observedTotalIsPartial = true`; 2 of 65 rows unvalued, so no complete observed total exists | **NOT MET** |
| **D2 — stale observations** | no stale concession; a stale observation is never valued | stale observations priced: **0**; verdicts among priced rows: `GOOD` | **HONOURED** |
| **D3 — weighting** | both weightings published side by side, no silent switch | engine: `positionValuation.ts:106` `observedShareOfValuedPct`, `:168` `observedValuedSubtotal` beside `storedWeightPercentage`. The saved report predates that fix and carries only `storedWeightPercentage` | **SATISFIED IN ENGINE** — cited against source and tests, not against this report |

The D3 citation is deliberately the weaker one. It is labelled as such wherever it appears and is
not presented as equivalent to a report-level confirmation.

---

## 4. What closing A12 as a labelled partial does and does not do

**Does:**

- records A12's disposition so the W12 completion inventory stops carrying it as open;
- fixes the fact A12 stands on: **63 of 65**, two named rows, null-not-zero, `identityUnresolved: 0`;
- lets A13 cite this record as the A12 record in the published package.

**Does not:**

- satisfy D1's monetary clause — that remains **NOT MET**;
- turn 63/65 into a percentage, a ratio, or a coverage figure — the W20 gate admits no partial ratio;
- open the W20 gate — **`BLOCKED / DENOMINATOR_INDETERMINATE`**, unchanged;
- reopen W06 — W06 is COMPLETE / ACCEPTED (`05-W06.md:3`) and is not touched by this record;
- change θM — **θM = 1**, settled 2026-12-13 (`W12-CURRENT-STATE-2026-12-11.md` §7.1), unchanged;
- assert why the two rows are unserved — that attribution is docs 27 and 32 (vendor omits the key;
  the mapping chain is sound at all eleven links). On this saved report both rows read
  `RATE_LIMITED`; the per-row `INSTRUMENT_NOT_IN_RESPONSE` reading for `g2:36` is the run C /
  probe evidence of docs 24/27, and is not re-derived here.

---

## 5. Supersession of two pending rows in doc 33 §5

Doc 33's "What remains" table is left as the historical record. Two of its five rows are now
settled elsewhere and are not pending:

| doc 33 §5 row | current state |
|---|---|
| **A12 close** — "vendor serves `INE157H01023` or a labelled-partial decision" | **CLOSED as a labelled partial by this record (doc 34).** The vendor path is not taken. |
| **IPD one-liner** — "record `Object.keys(segmentBlock)` on `INSTRUMENT_NOT_IN_RESPONSE`" | **WITHDRAWN.** Owner ruling: Dhan security identifiers stay inside the provider boundary; no new IPD diagnostic. The sanctioned route to the same evidence is the raw HTTP capture of `W20-SUPERSEDES-IPD-PROMPT-2026-12-14.md` §2 — and the capture decision is deferred. |

The other three rows of doc 33 §5 are unchanged: A13 publish (now proceeding — see doc 35),
the W20 gate (same wall), and the optional `g2:51` probe (informational only).

---

## 6. Disposition

| item | state |
|---|---|
| **A12** | **CLOSED — LABELLED PARTIAL**, 63 of 65 on its face, **D1 monetary NOT MET** |
| **A13** | publish proceeding on this record — scope in doc 35 |
| **A14 / W20** | **`BLOCKED / DENOMINATOR_INDETERMINATE`** — unchanged; carries the one open clause of D1 |
| **θM** | **1**, settled, unchanged |
| **W06** | COMPLETE / ACCEPTED, unchanged |
| accepted run | `w13-report-5-w20-mxmu13vz-6d726ef2f913.json`, sha256 `39ad4390…` |

**One wall, two labels.** A12's only unmet clause and W20's blocked gate are the same two unvalued
rows. Closing A12 as a labelled partial records the fact honestly; it does not move the wall.
