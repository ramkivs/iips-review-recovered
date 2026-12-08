# W11-DR — `PA-W11-SCORE-02`: Formal Methodology Decision for `CM-001` AUM Bands

**This is formal policy authority. It converts the `W11-DQ` proposal into binding method for one input.**

| | |
| :--- | :--- |
| **Authority action ID** | `IRR-W11-SCORE-02-CM001-AUM-BANDS-2026-12-08` |
| **Instrument** | `PA-W11-SCORE-02` |
| **Deciding authority** | **Ramki** — sole owner, sole user, Principal / Program Authority |
| **Date (UTC)** | 2026-12-08 |
| **Decision class** | Methodology + calibration values for **one input** |
| **Input in scope** | `sector.capital-markets::CM-001` only |
| **Supersedes** | nothing: `PA-W11-SCORE-01` (three W11-DD ladders) is untouched and does not extend here |
| **Builds on** | `PA-PH-A-08` (method, `INR_CRORE`/`QAAuM` basis, `§5.2(3)` override), `PA-B4-NA-02` (non-AMC `NA`) |
| **Proposal basis** | `W11-DQ-SD3-CAPITAL-MARKETS-AUM-BAND-PROPOSAL-2026-12-08.md` §5.1 (recommended option, accepted) |

---

## 1. The decision, verbatim

The Program Authority approves the recommended Capital Markets AUM scoring methodology for `CM-001`:

| AUM (`INR_CRORE`) | Score |
| :--- | ---: |
| `< 50,000` | **40** |
| `50,000` to `< 2,00,000` | **60** |
| `2,00,000` to `< 5,00,000` | **75** |
| `≥ 5,00,000` | **90** |

**Thresholds are lower-inclusive, upper-exclusive.** `50,000` scores **60**, not 40. `2,00,000` scores **75**.
`5,00,000` scores **90**. The exact values above are the decision; no illustrative figure from
`W10-PHASEA-QGAP2-QGAP3` §6.1, and no other alternative from `W11-DQ` §8.1, may be substituted.

## 2. What is authorised

1. **`CM-001` band boundaries and scores** exactly as §1, on `CM_AUM` in `INR_CRORE`.
2. **A `v3.0.0` Capital Markets calibration** carrying `CM-001`, and the engine/loader needed to consume it.
3. **The `CM-001` mapping transition** `CONFLICT → MAPPED` (direct operating-metric read of `CM_AUM`; no formula, so
   `MAPPED` is the correct registry status — the same as `CM-004`, `CM-005` and `CM-006`. `DERIVED` is reserved for a
   row that names a closed derivation, which `CM-001` does not.)
4. **Non-AMC `NOT_APPLICABLE` for `CM-001`** on the enumeration already approved by `PA-B4-NA-02` and already
   implemented as `NA_SUBSECTORS` — `brokerage`, `broking`, `investment-banking`, `infrastructure`, `exchange`,
   `depository`, `distribution-wealth`, `wealth-management`, `wealth` — with `franchise = 100% CM-006`.
   This is the one-line confirmation `W11-DQ §6` asked for: **the `PA-B4-NA-02` enumeration is confirmed as the
   enumeration for `CM-001`.** No new subsegment is created, and no subsegment is removed.

## 3. What is explicitly NOT authorised

- **No other Capital Markets row.** `CM-002`, `CM-003`, `CM-004`, `CM-005`, `CM-006`, `CM-007`, `CM-008` keep their
  current mappings, bands and behaviour. `CM-002`'s existing `NA` treatment is untouched.
- **No other sector.** The seven other `v3.0.0` sectors are untouched; no telecom, energy, utilities, insurance,
  industrials, auto or consumer calibration or band changes.
- **No certification.** This is a **methodology and calibration decision**. It is **not** a certification, not a
  registration, not a routing eligibility, and not a qualification readiness finding. The engine ships
  `PENDING_VERIFICATION`, `liveQualificationAllowed: false`, `routedEligible: false`.
- **No `EV-3` certification.** The evidence corpus behind the bands is `W11-DQ`'s 46-AMC single-quarter corpus.
  It is **not** the SEBI-primary-filing corpus `EV-3` requires. **This decision does not certify `EV-3`**, does not
  seal it, and does not represent it as complete. The five boundary-adjacent issuers and the three-year
  primary-filing requirement remain outstanding exactly as `W11-DQ §7` records them.
- **No live qualification.** No dataset is admitted, no issuer is scored in production, no observation is claimed.
- **No change to `PA-W11-SCORE-01`.** That instrument ratified the three W11-DD ladders only. `CM-001` must **not**
  cite it, because it did not cover this row. The materials calibration already follows this rule; Capital Markets
  follows it here.

## 4. Rationale recorded with the decision

The authority is recorded, not merely asserted, so the reasoning survives:

- **The numbers come from evidence, not preference.** `W11-DQ` derived them from a 46-AMC `QAAuM` corpus whose
  industry total reproduces the reported ~₹67.4 lakh crore to <0.1%, with every figure recomputing from the
  published Appendix A.
- **The boundaries sit on observed discontinuities.** ₹5,00,000 separates the top four houses holding 48.7% of
  industry assets; ₹2,00,000 sits on the largest body gap (1.71×, rank 8→9); ₹50,000 sits on the 1.44× gap at
  rank 21→22 and above the ₹31,866 cr median.
- **No new score value enters the programme.** `40 / 60 / 75 / 90` is the existing house ladder, already live in
  `CM-001`'s own `bandShare`, in the consumer and hospitality `v3.0.0` calibrations, and in `MM-004`. Only the
  threshold structure is new, which is the same shape of decision `PA-W11-SCORE-01` accepted for CM-R4 and HM-R1.
- **The alternative was worse.** The §6.1 illustrative figures would award 90 to 8 houses holding 71.3% of assets,
  compressing the signal exactly as the defective `bandShare` did. They remain unapproved and unused.

## 5. Effect

| Dimension | Before | After this decision |
| :--- | :--- | :--- |
| `CM-001` methodology | method approved, values withheld (`PA-PH-A-08 §14.1`) | **values approved** |
| `CM-001` implementation | blocked | **authorised** (§2) |
| `CM-001` mapping | `CONFLICT` | authorised to move to `MAPPED` |
| `EV-3` | incomplete | **incomplete — unchanged** |
| Certification | none | **none — unchanged** |
| `G-3` | 2 of 12 | 2 of 12 at the moment of decision; becomes 3 of 12 only on implementation + reconciliation |

**The decision does not itself move any count.** Counts move only when implementation and reconciliation evidence
exist, per the standing rule that no item is marked complete without implementation and supporting evidence.

---

**Recorded:** this instrument is the formal authority for `CM-001` band values. Anything implemented under it must
cite `PA-W11-SCORE-02` / `IRR-W11-SCORE-02-CM001-AUM-BANDS-2026-12-08`.
