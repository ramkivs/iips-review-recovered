# 22 — W20 residual: the two rows that never resolve

**Date:** 2026-12-14 (UTC)
**Basis:** two saved valuation reports, both read-only. **No market-data request was made for
this document and nothing was spent.**
**Status:** W20 remains `BLOCKED`. This narrows *why*, and removes the remaining effort-shaped
explanations.

---

## 1. The finding

Across the two captures available, the unvalued identities are **the same two rows**:

| capture | `evaluatedAt` | unvalued | which rows |
|---|---|---|---|
| run B round 6 | `05:28:46Z` | **2** | `g2:36`, `g2:51` |
| run C round 2 | `05:44:44Z` | **65** | every row, 63 as `NOT_VALUED_STALE` |

The intersection — rows that failed in **both** captures — is exactly `g2:36` and `g2:51`.

Sixteen minutes apart, the population's state changed completely: in run B, 63 rows were
`freshnessVerdict: GOOD` and 2 failed; in run C, **all 65** failed, 63 of them on freshness
alone. That is the decay curve documented in doc 21.

Those two rows failed in **both**. A condition that persists unchanged while the entire rest of
the population swings from served to stale is not a timing artefact and not freshness decay. It
is **attached to two specific instruments.**

That is the whole point. A residual that stayed fixed while every other row changed state is
not a timing artefact, not freshness decay, and not a budget exhaustion curve. It is a
**persistent condition attached to two specific instruments.**

---

## 2. The two rows, identified

Both are `RESOLVABLE` in the identity roster
(`docs/integration/W12-IDENTITY-ROSTER-RESOLUTION-64-2026-12-08.md`), and every run reports
`identityUnresolved: 0`. **Mapping is not implicated** — the requests were dispatched.

| row | ISIN | symbol | resolution | failure in run B r6 | failure in run C r2 |
|---|---|---|---|---|---|
| `g2:36` | `INE157H01023` | KMSUGAR | `PFC`, `L15421UP1971PLC003492` | `RATE_LIMITED` | `INSTRUMENT_NOT_IN_RESPONSE` |
| `g2:51` | `INE170V01027` | SALASAR | `PFC`, `L23201UP2001PLC209751` | `RATE_LIMITED` | `RATE_LIMITED` |

Both were dispatched in both runs. `identityUnresolved: 0` in both runs. So these are
**instrument failures, not identity failures.**

---

## 3. What each row's failure actually says

### `g2:36` — KMSUGAR

Failure code is **not stable across the two runs**: `RATE_LIMITED` in one,
`INSTRUMENT_NOT_IN_RESPONSE` ("Dhan response contains no quote for the requested instrument in
segment NSE_EQ") in the other.

The second code is a **vendor-side absence**, not a rejection and not a mapping failure. The
request was formed and dispatched against a resolved identity; the response simply contained no
quote for that instrument.

Historical note, and it is only a note: the B04 assessment recorded this ISIN as
`UNMAPPED_IDENTIFIER` / "absent in current corpus" on 2026-11-06. The roster has since resolved
it, and `identityUnresolved: 0` confirms the mapping now exists. **So the earlier quarantine is
not the current cause** — but a scrip that was outside the vendor corpus in November and
returns no quote in December is the same shape of problem twice.

**Not established:** whether KMSUGAR is suspended, illiquid, newly listed, or omitted from the
vendor feed. Nothing in the repository says which, and this document does not guess. It names
the one place the answer lives: the instrument's trading status at the vendor.

### `g2:51` — SALASAR

`RATE_LIMITED` in **both** captures, including the capture where only two rows failed. When 63
of 65 rows were served successfully, this row was still refused.

A rate limit that refuses the same row while 63 others succeed is **not** a global quota being
exhausted evenly. Either the row is issued after a budget is spent — which
`ROUNDS.ps1`'s per-identity sequential dispatch would explain — or the vendor treats it
differently for another reason.

**Not established:** which. There is **no vendor-call counter** in any output (only per-identity
attempt counts), so a claim about *when* in the sequence this row is dispatched is currently
unverifiable from the artefacts.

---

## 4. What this removes

Three explanations are now closed by evidence rather than argument:

| explanation | why it is closed |
|---|---|
| "exhausted vendor budget" | withdrawn previously; 63 rows were served, and the residual was unchanged across a full GOOD→STALE swing |
| "identity / mapping defect" | `identityUnresolved: 0` in every run; both rows `RESOLVABLE` in the roster |
| "freshness decay is the wall" | freshness decay explains the *63-row* swing between run B and run C, and explains it exactly. It does **not** explain `g2:36` and `g2:51`, which failed identically at the start and the end of that swing |

Freshness and the residual are **two different walls**, and they had been conflated. Freshness
governs whether the 63 come back `VALUED`; it has no bearing on these two.

---

## 5. What would actually open the gate

`unknownInE === 0` requires **all 65** identities to return `GOOD` on **one** capture. Two
routes remain, and both are cheap relative to what has already been spent:

**Route 1 — instrument diagnosis (read-only, spends nothing).**
Answer two questions from sources that already exist:
- KMSUGAR: its trading status on the exchange at the capture times.
- SALASAR: whether the vendor treats it differently, and where in a 65-identity sequence it is
  dispatched.

Both are questions about the world, not about the code. Neither needs a capture.

**Route 2 — accept a bounded labelled partial.**
Record 63/65 as a fact with its caveat. This is a **record, not a ratio**: the gate's ratio is
`1.0` by construction or absent, so a partial never yields a smaller number. Stating "63 of 65
valued; two instruments refused or absent; both named" is honest and complete. Stating "coverage
96.9%" would be a fabricated percentage for a gate that does not compute one.

---

## 6. What this does not claim

- Not that W20 is satisfied. It is not; `unknownInE` was 2 at best.
- Not that the vendor is at fault. KMSUGAR's absence and SALASAR's refusal are *facts about the
  responses*, not findings about cause.
- Not that another capture would fail. It might return 65/65 if both rows are transient per
  session. What the evidence shows is that **across two captures they were not**, and that
  more rounds did not move them.
- Not that these two are the only blockers forever. They are the blockers *observed*, twice.
