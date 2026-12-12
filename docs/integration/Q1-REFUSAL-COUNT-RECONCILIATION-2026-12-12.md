# Q1 — the 35-vs-37 refusal discrepancy: reconciliation against 65 expected holdings

**Date:** 2026-12-12
**Nature:** Independent **read-only** investigation. No code, data, report or decision record was modified. No vendor request was made, no market-data call was issued, and U7 was not executed.
**Verdict on Q1:** **RESOLVED as a measurement conflation — both figures are correct, but they count different things.** Neither is a population count. Q1 is *not* closed here; this report supplies the evidence and the recommendation, and closing remains an owner act.

---

## 1. Executive conclusion

**35 and 37 are not competing estimates of one quantity. They are two different outcome counts over the same 65-row population, and the difference between them is exactly 2 rows.**

The disputed run is `STL-04-W06-20261211T092952Z`. Its census is recorded in-repo at
`docs/integration/W12-CURRENT-STATE-2026-12-11.md:191-200` and `:235`:

| Outcome | Rows |
|---|---|
| `COVERAGE_GOOD` (an observation was served) | **28** |
| `COVERAGE_UNKNOWN` (no observation) | **37** |
| — of which refused `RATE_LIMITED` | **35** |
| — of which `NOT_CONFIGURED` | 0 |
| — of which other quote errors | **2** |
| In-scope rows | 65 |
| Identity-resolved | 65 |
| Attempted (2 calls each) | 65 (130 calls, boundary exact) |

Two arithmetic identities settle it:

```
28 GOOD  + 37 UNKNOWN                        = 65   ✓ partitions the population
35 RATE_LIMITED + 0 NOT_CONFIGURED + 2 other = 37   ✓ partitions the UNKNOWN rows
```

So:

- **35 = rows the vendor refused with `RATE_LIMITED`.** Correct for the claim *"how many rows did the vendor refuse on rate?"*
- **37 = rows that produced no observation, for any reason.** Correct for the claim *"how many rows failed to yield an answer?"*
- **28 = rows actually served.** Correct for *"how many positions did this run measure?"*
- **"37 refusals" is correct for nobody.** No record supports 37 rate-limit refusals.

Neither figure differs from 65 because **neither is a population** — they are disjoint partitions *of* the 65. The expected population (65 active positions, revision 5) is the denominator throughout and is never in doubt.

**Root cause of the confusion.** In the *earlier* run `STL-04-W06-20261211T050537Z`, refusals and UNKNOWN rows happened to be the **same number** (32 = 32, no "other" errors). "Refused" and "not served" were then interchangeable, and the prose used them interchangeably. In the later run they **diverged by 2**, and the prose kept using "refused" for what had become "not served". Nothing in the data changed meaning; the language did not follow the data.

---

## 2. Source of each figure, traced

### 2.1 The 35

| Location | Text | Class |
|---|---|---|
| `tools/windows/snapshot-to-live/04-w06-quote-freshness-measure.ps1:121-123` | "STL-04-W06-20261211T092952Z paced at 20 identities / 60000 ms … and the vendor STILL **refused 35 of 65 rows with RATE_LIMITED**: contacts 1-28 were served, contacts 29-65 were refused." | Header prose (comment block) |
| `tools/windows/snapshot-to-live/STL-SCRIPTS-W06.Tests.ps1:567-570` | "the vendor STILL refused **35 of 65 rows**: the first 28 contacts were served, the 29th-65th were refused." | Test comment (W06-27) |
| `docs/integration/W12-CURRENT-STATE-2026-12-11.md:235` | "…35 `RATE_LIMITED`, 0 `NOT_CONFIGURED`, 2 other…" sourced to `result.json`, `checks.json`, `w06-observation-summary.json`, per-row `quote-response.json` | **Provenance table — the closest thing to a primary source in this checkout** |
| `docs/integration/W12-RUNBOOK-STATUS-2026-12-11.md:110-112` | "the vendor still refused **35 of 65 rows**. It also recorded 0 `NOT_CONFIGURED` rows and **2 other quote errors**." | Narrative restatement |

**What 35 includes:** exactly the rows whose `quoteErrorCode` resolved to `RATE_LIMITED` (vendor HTTP 429 → `mapIpdFailureToHttpStatus`). It excludes the 2 rows that failed for another reason.

### 2.2 The 37

| Location | Text | Class |
|---|---|---|
| `tools/windows/snapshot-to-live/04-w06-quote-freshness-measure.ps1:679-681` | "STL-04-W06-20261211T092952Z: 65/65 identities resolved, 130/130 calls, boundary exact – and **37 of 65 rows published COVERAGE_UNKNOWN, 35 of them because the vendor refused with RATE_LIMITED**." | **Code-adjacent comment. The decisive statement: it names both figures as different quantities in one sentence.** |
| `tools/windows/snapshot-to-live/STL-SCRIPTS-W06.Tests.ps1:529-531` | "**37 of 65 rows published COVERAGE_UNKNOWN, 35 of them because the vendor refused with RATE_LIMITED**." | Test comment (W06-26), same wording |
| `docs/integration/W12-CURRENT-STATE-2026-12-11.md:196-197` | `COVERAGE_GOOD` 28 / `COVERAGE_UNKNOWN` **37** | Table, per-run |
| `docs/integration/W12-CURRENT-STATE-2026-12-11.md:239` | "**`unknownInE` is 37 on this run**, not 32." | Downstream consumer of the UNKNOWN count |

**What 37 includes:** every row with category `COVERAGE_UNKNOWN` — i.e. 35 `RATE_LIMITED` + 2 other quote errors. The same 65-row population; a wider set.

### 2.3 The third figure hiding in the same sentence: 28

`tools/windows/snapshot-to-live/04-w06-quote-freshness-measure.ps1:657-660` states the distinction
that the two disputed sentences failed to make:

> "IDENTITY coverage and MEASUREMENT coverage are two facts. Identity coverage is whether the served
> roster resolves each in-scope holding; measurement coverage is whether the run obtained an answer
> for each. STL-04-W06-20261211T092952Z had **65/65 identities and 28/65 measurements** – the identity
> check alone would have called that complete."

**28** is served / measured. It is the quantity that matters for valuation and it is recorded
unambiguously in three places (`W12-CURRENT-STATE:195`, `W12-RUNBOOK-STATUS:110`, and the script
comment above).

---

## 3. Record-level comparison of the two populations

| | **Population A — "35"** | **Population B — "37"** |
|---|---|---|
| Definition | rows refused **on rate limit** | rows that **produced no observation** |
| Category | `COVERAGE_UNKNOWN` with `quoteErrorCode = RATE_LIMITED` | `COVERAGE_UNKNOWN`, any `quoteErrorCode` |
| Row count | 35 | 37 |
| Membership | ⊂ B | A ∪ {2 other quote errors} |
| **In A but not B** | — (A is a strict subset of B) | |
| **In B but not A** | | **2 rows whose quote failed for a non-rate reason** — *not identified individually in any record available in this checkout* |
| Both exclude | 28 `COVERAGE_GOOD` rows, 0 `NOT_CONFIGURED`, 0 identity-unresolved | same |
| Stage | quote/measurement outcome | quote/measurement outcome |
| Population base | 65 in-scope | 65 in-scope |

**The record-level difference is exactly two rows, and those two rows are unnamed in the corpus.**
That is the sharpest remaining gap (§6, G1).

A note on the range statement "contacts 1–28 served, 29–65 refused": it is **right as a count** (37)
and **wrong as a classification** (only 35 of those 37 were refused). It also implies a clean
sequential boundary at contact 29. Given 2 non-rate failures in the data, the true per-row sequence
is not recoverable from the prose, and the claim "contacts 1–28 served" is very likely a *count*
restated as a *range* rather than an observed contiguous block.

---

## 4. Reconciliation against all 65 expected holdings

The population is 65 **active positions** in `DHAN_PORTFOLIO` at revision 5
(`W12-CURRENT-STATE:27` "65 active"; `W06-SCOPE-IDENTITY-AND-STATUS-2026-12-09.md:11` "revision 5, 65
holdings"). Every row below sums to 65 with no remainder:

| # | Stage / outcome | Count | Source |
|---|---|---|---|
| 1 | **Expected holdings** (active, revision 5) | **65** | W09 capture / rev 5 |
| 2 | In scope for W06 | 65 | `W12-CURRENT-STATE:192` |
| 3 | Identity **resolved** | **65** (0 unresolved) | `W12-CURRENT-STATE:193`, script `:657` |
| 4 | **Attempted** (calls issued) | **65** — 130 calls = 2 × 65, boundary exact | `W12-CURRENT-STATE:194` |
| 5 | **Served / successful valuation input** (`COVERAGE_GOOD`) | **28** | `W12-CURRENT-STATE:195` |
| 6 | **No observation** (`COVERAGE_UNKNOWN`) | **37** | `W12-CURRENT-STATE:196` |
| 6a | — **refused** (`RATE_LIMITED`) | **35** | `W12-CURRENT-STATE:197`, `:235` |
| 6b | — transport unconfigured (`NOT_CONFIGURED`) | **0** | `:198` |
| 6c | — other quote errors | **2** | `:199` |

**Checks:**

- `5 + 6 = 28 + 37 = 65` ✓ — the outcome partition is complete.
- `6a + 6b + 6c = 35 + 0 + 2 = 37` ✓ — the UNKNOWN partition is complete.
- `6a + 5 = 35 + 28 = 63 ≠ 65` ✗ — **this is the arithmetic tell.** Anyone combining "35 refused"
  with "28 served" is two rows short, and those two rows are exactly 6c. The header prose pairs
  35 with 28 and never accounts for the shortfall; `W12-CURRENT-STATE` does.

**Which count is correct for which claim:**

| Claim the record wants to make | Correct figure | Wrong figure and why |
|---|---|---|
| "How many of the 65 did the vendor refuse on rate?" | **35** | 37 over-counts by the 2 non-rate errors |
| "How many of the 65 yielded no observation?" | **37** | 35 under-counts; it hides 2 rows that failed for other reasons |
| "How many of the 65 were successfully measured?" | **28** | neither 35 nor 37 |
| "How many were not served?" | **37** | 35 is the subset that was *refused*, not the set that was *not served* |
| "37 refusals" | **unsupported** | no record claims it, and the data contradicts it |
| "Coverage is 37/65 = 56.9%" | **wrong** | `COVERAGE_UNKNOWN` is explicitly "NOT a coverage ratio" (script `:742`) |

**None of these is a population of holdings.** Every one is a per-row *outcome* over the same 65. The
65 is never contradicted, and nothing has gone missing from the portfolio.

---

## 5. Do the counts represent different stages, rules or outcomes?

**Different outcomes at the same stage — not different stages.**

| Distinction asked for | Finding |
|---|---|
| **Different stages?** | **No.** Both are W06 *quote measurement* outcomes on one run, one capture, one revision. Neither is a W13 valuation figure. |
| **Different eligibility rules?** | **No.** Eligibility is identical: 65 in-scope, 65 identity-resolved, 0 excluded. The row set is the same 65 for both. |
| **Different classifications?** | **Yes — this is the whole of Q1.** 35 is a *reason* classification (`RATE_LIMITED`); 37 is a *status* classification (`COVERAGE_UNKNOWN`). |
| **Different exclusions?** | **No.** Nothing is excluded from either; 37 simply includes 2 rows 35 does not classify. |
| **Different processing outcomes?** | **Yes.** "Refused" and "no observation" are different outcomes that *coincided* on the earlier run and diverged on this one. |

**The earlier run corroborates the mechanism.** `STL-04-W06-20261211T050537Z`
(`docs/integration/W06-RATE-LIMIT-AND-UNKNOWN-CONFLATION-2026-12-11.md:4,31`) recorded
**33 GOOD / 32 UNKNOWN / 32 RATE_LIMITED / 0 other**. There, refusals == UNKNOWN exactly, which is
precisely why the two terms were used interchangeably and why the conflation caused no visible harm
until the later run split them. The conflation defect is documented independently in that same file
(§3 table: three distinct facts collapse into `COVERAGE_UNKNOWN`).

---

## 6. Evidence gaps and unresolved questions

| # | Gap | Consequence |
|---|---|---|
| **G1** | **The 2 non-rate quote errors are unnamed.** No record in this checkout states their `quoteErrorCode`. | The 37 cannot be broken out beyond "35 + 2 other". The *record-level* reconciliation of those two rows — which the brief explicitly asks for — **cannot be completed**: the rows are identified as a count, not as identities. |
| **G2** | **The raw package `STL-04-W06-20261211T092952Z` is not in this checkout.** Confirmed by search: no `STL-04-W06-*` directory, no `w06-observation-summary.json`, no per-row `quote-response.json`. `PORTFOLIO-VALUATION-SCREEN:644` states the same. | Every figure above rests on a **derived record** (`W12-CURRENT-STATE`, classed `ACTUAL` there and sourced to that package) rather than the artifact itself. The package stores per-row `quoteErrorCode` (script `:737-742`), so it *would* close G1 — it simply is not here. |
| **G3** | **"contacts 1–28 served, 29–65 refused" is unverified as a sequence.** With 2 non-rate failures present, the contiguous-range reading is not safe. | The derived *count* 37 stands; the claimed *ordering* does not. Statements depending on "the first refusal was at contact 29" (design `:646`, plan `:312`) rest on the range reading. **The first-refusal figure 29 is therefore also less certain than the documents imply** — it is a boundary of a count, not an observed transition. |
| **G4** | **The 2 other errors might predate the throttling wall.** If they occur among contacts 1–28, the served count is still 28 but the "no refusals before 29" premise fails harder. | Cannot distinguish without per-row data. |
| **G5** | **"28" is overloaded elsewhere.** Design `:876` warns that `DEGRADED` at 28/65 is *W13 positions valued*, a different quantity from W06's 28 served, coinciding numerically. | Unchanged by this investigation, but a live trap: `28` now names three things (W06 served, W13 valued, contacts served). Any future reconciliation must state which. |
| **G6** | **Related, separate denominator artifact (already fixed).** `W06-SCOPE-IDENTITY-AND-STATUS-2026-12-09.md:32-39`: the coverage route once served `counts.observed = 66` for a 65-holding capture (65 `DHAN_PORTFOLIO` + 1 inactive `PERSONAL-…` row). | Not part of Q1 and does not affect 35/37, but it is the other historical "wrong denominator" in this area. Recorded so it is not re-confused with Q1. |

**Unresolved question worth stating plainly:** Q1 asked "how many were refused?" The corpus answers
that (35) and answers "how many were not served?" (37), but has **never published the two rows that
separate them**. Until it does, a reader who needs the *rows* — not the counts — still cannot get them
from this checkout.

---

## 7. Recommendation

1. **Adopt both figures with their correct labels everywhere, and retire the bare phrase "refused
   of 65".** Canonical wording for this run:

   > 65 in scope · 65 identity-resolved · 130 calls (boundary exact) · **28 served** ·
   > **37 no observation** (**35 refused `RATE_LIMITED`**, 0 `NOT_CONFIGURED`, **2 other**).

   This is a text correction in three places (`04-w06-quote-freshness-measure.ps1:121-123`,
   `STL-SCRIPTS-W06.Tests.ps1:567-570`, `docs/snapshot-to-live-runbooks/05-W06.md:93-96`). **Not
   made here — this pass is read-only.**
2. **Mark Q1 as evidence-resolved but owner-open.** The evidence now explains the discrepancy
   completely; what remains is an owner act to accept the explanation and close the item. This
   report does not close it.
3. **Name the 2 rows before relying on "37".** Retrieve `w06-observation-summary.json` (or the
   per-row `quote-response.json` files) from `STL-04-W06-20261211T092952Z` on the operator host and
   record their `quoteErrorCode`. That converts G1 from a gap into a fact and is the only remaining
   record-level step. **No new vendor call is needed** — the package already holds the per-row codes,
   so this is a file read, not a spend.
4. **Downgrade the confidence attached to "first refusal at contact 29"** until G3 is resolved, or
   restate it as "28 of 65 were served", which is supported regardless of ordering. Design `:646` and
   plan `:312` both lean on the 29.
5. **Do not let 28 stand unqualified.** Wherever W06's 28 appears, tag it `W06 served`; wherever
   W13's 28 appears, tag it `W13 valued` (G5).
6. **Do not re-run the measurement to settle this.** Q1 is a *recording* question already answered by
   existing records; a fresh run would spend vendor budget and, per `W06-RATE-LIMIT-…:31`, would risk
   confounding Q3.

**Nothing here changes any computation.** The valuation path consumed W13's 33 valued positions, not
W06's counts; the weights, totals and suppression rules delivered earlier are unaffected.

---

## 8. Provenance of this report

Read-only inspection of: the W06 measurement script and its Pester tests; the W06 runbook and closure
record; the W06 scope/identity/status, rate-limit-conflation and identity-root-divergence records; the
W12 current-state and runbook-status records; and the valuation design document's §8.1 and §13 Q1
entries. **No file was modified.** No vendor or market-data request was issued. U7 was not executed.
