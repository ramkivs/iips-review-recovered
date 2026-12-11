# W12 — Outstanding work: plain-English status report (2026-12-11)

| Field | Value |
|---|---|
| **Document ID** | `W12-RUNBOOK-STATUS-2026-12-11` |
| **Date** | `2026-12-11` |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) |
| **Base** | `arena/89059f91-iips-review-recovered` @ `42408c9e` |
| **Source** | Expands §4 of `W12-CURRENT-STATE-2026-12-11.md` into full status entries |
| **Type** | Status report. No decision taken, no threshold set, no production logic changed. |

**Scope note.** The source document lists six outstanding items. This report covers items 1–5, the
sequence that leads to W12 acceptance. Item 6 (whether a non-qualified upper-bound may ever be used
as a monetary denominator) is not covered here: it changes the W20 gate design, is not on the
acceptance path, and needs its own methodology paper.

**Terms used, in plain English.** No abbreviation below is used before being spelled out.

- **W12** — the valuation-methodology workstream: how positions are valued, what the coverage
  denominator is, how missing and stale data is treated, and what coverage threshold must be met.
- **W13** — the step that actually computes position values from qualified market observations and
  produces the valuation report.
- **W06** — the step that measures market-data availability and freshness for each holding by calling
  the broker vendor.
- **W20** — the monetary coverage gate: the arithmetic that decides whether enough of the portfolio's
  money is covered by qualified observations to permit acceptance.
- **theta-M (θM)** — the monetary coverage threshold expressed as a number. Currently unset.
- **D1, D2, D3** — the three methodology decisions: D1 the coverage denominator; D2 the treatment of
  stale observations; D3 the choice between value-weighting and count-weighting.
- **A12, A13, A14** — requirement identifiers from the W12 completion inventory:
  A12 = final choices reflect actual data; A13 = published W12 evidence package;
  A14 = monetary threshold established and met.
- **Qualified observation** — a market quote that satisfies all four conditions: the holding's
  identity is resolved against the governed roster, a quote was obtained, the vendor's freshness
  verdict is `GOOD`, and the observation is eligible for use. Only a qualified observation may
  contribute value.
- **`observedTotalIsPartial`** — a flag on the valuation report. It is `true` whenever any active
  position is unvalued, meaning the reported monetary total covers only part of the portfolio.

---

## Item 1 — Complete the 65-position measurement

**Exact title (as recorded).** Complete the 65-position measurement (`observedTotalIsPartial` → false).

**Purpose.** Produce one valuation report in which every active position carries a qualified
observation. Until that exists, the portfolio's monetary total is explicitly a partial figure, no
coverage ratio can be computed, and no threshold can be set against real data. This single
measurement is the gate on everything else W12 needs.

**Work required.** Re-run the market-data measurement (W06) and the valuation (W13) over the same
captured portfolio, obtaining a qualified observation for all 65 active positions rather than 33.

The obstacle is vendor rate limiting, not identity resolution. Today's run resolved the identity of
every position (`identityUnresolved` = 0) and obtained quotes and freshness verdicts for 33. The
remaining 32 returned HTTP 429 with code `RATE_LIMITED`. The broker vendor's allowance is exhausted
partway through the run because the measurement step makes exactly one quote request and exactly one
freshness request per resolved identity — 65 × 2 = 130 requests — with no delay, no retry and no
refresh between them. That behaviour is deliberate and documented in the measurement step as its
consumption boundary; it is not a defect.

Consequently there is no setting to adjust. The measurement step's full parameter list contains no
delay, no retry count and no pacing option, and no `-AuthorizeLiveQuote`-style authorization flag
exists anywhere in this repository's sequence scripts. Any of the following would change the outcome,
and each is a different kind of change:

- **Slow the request rate** — insert a delay between positions and/or allow a limited retry on a 429.
  This modifies the consumption boundary itself, so it needs an explicit decision to amend that
  boundary, plus a code change with tests.
- **Cache identically repeated requests** — a quote or freshness response already obtained within the
  allowed age could be served from the evidence package instead of re-requested. Also a change to the
  boundary, and it alters what "measured live" means, so it needs the same decision.
- **Change the vendor allowance** — a commercial or account change with the data provider. No code
  change in this repository.
- **Split the measurement across several runs** — obtain 33 per run and combine. This is only viable
  if the combined set still binds to a single captured portfolio revision and a single evaluation
  time; otherwise the resulting valuation would mix observations taken at different times and could
  not be reported as one qualified total.

**Acceptance criteria.** A valuation report for the same captured portfolio in which:

- `valued` equals the number of active positions (65, not hard-coded — the number is read from the
  capture, and a differently-sized portfolio must yield the same relationship);
- `unvaluedActive` is zero;
- `identityUnresolved` is zero;
- `observedTotalIsPartial` is `false`, which the code computes as "no active position lacks a value";
- every one of the 65 valuations rests on an observation whose vendor freshness verdict is `GOOD`;
- no value was produced from a stale observation, and no unvalued position was reported as zero.

**Dependencies.** None outstanding. The captured portfolio exists (65 active positions, all identities
resolved), the market-data daemon and transport are proven working, and the 33 positions that were
measured demonstrate the path end to end. This item is the first in the sequence and blocks items 2,
3 and 4.

**Current status.** **PARTIALLY COMPLETE — 33 of 65 positions valued.** Last valuation
`STL-08-W13-20261211T051058Z`: 33 valued, 32 unvalued, 0 unresolved identities,
observed market value ₹226,402.05 against a stored reference total of ₹479,438.10,
`observedTotalIsPartial` = `true`. The corresponding measurement run
`STL-04-W06-20261211T050537Z` recorded 33 `COVERAGE_GOOD` and 32 `COVERAGE_UNKNOWN`, where the 32
`COVERAGE_UNKNOWN` are throttled requests rather than missing data.

**Update, same day — `STL-04-W06-20261211T092952Z`.** A newer *measurement* now exists and it changes
this item on both axes. It is not yet consumed by a valuation, so the 33 / ₹226,402.05 / 47.22 %
figures above stand as the last valuation.

- **Identity coverage is now complete: 65 of 65**, with the served roster version and listing-map
  version both matching the governed set (65 issuers / 65 securities / 66 listings). The one row that
  failed for two days — ASKAUTOLTD on BSE — resolves. The cause was never the data: a different
  checkout was serving the API port.
- **Measurement coverage did not improve. It fell from 33 to 28.** This run *did* pace — 20 identities
  per 60 000 ms, four windows, 149 091 ms of deliberate waiting — and the vendor still refused 35 of
  65 rows. It also recorded 0 `NOT_CONFIGURED` rows and 2 other quote errors.

**What this means for the four routes in "Work required" above.** The first route, *slow the request
rate*, is now measured and **falsified as a complete fix**: pacing changed the shape of the failure
(slow, deliberate, still refused) without raising the number of answered positions. It is necessary
and not sufficient. The remaining route that needs no owner decision is *split the measurement across
several runs*, and it is only viable if the combined set still binds to one captured portfolio
revision and one evaluation time — otherwise it breaches the time-alignment requirement A5.

A refusal budget is now built into the measurement step (`-MaxRefusedQuotes`, default 3): once the
vendor refuses repeatedly, the remaining positions are recorded as **not attempted with zero calls**
instead of being sent to be refused. That does not close this item. It stops the item from being made
worse, and it stops a partial run from being readable as a complete one.

**Action or decision required from you.** Choose which of the four routes above to take, and
authorise live vendor calls for the resulting run. If the choice is to amend the consumption boundary
(either the first or second route), that decision is required before any code change is written,
because the boundary is a governed property of the design and not an implementation detail. If the
choice is the fourth route, confirm that a combined multi-run total is acceptable for the purposes of
this acceptance, since mixing evaluation times would otherwise breach the time-alignment principle
already fixed as requirement A5.

---

## Item 2 — Establish the monetary coverage threshold

**Exact title (as recorded).** Establish theta-M from a complete actual run.

**Purpose.** The monetary coverage gate cannot reach a verdict without a threshold. Establishing
theta-M means fixing the number that qualified monetary coverage must reach, and it must be derived
from what the real portfolio data actually looks like — not chosen in advance and then justified.

**Work required.** Two distinct pieces of work:

1. Compute the achievable coverage from a complete measurement and observe the real distribution.
   This cannot begin until item 1 is complete, because a distribution derived from 33 of 65 positions
   describes the measured subset, not the portfolio.
2. Record the resulting number as a governance decision, in a decision record of the same form as
   `W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md`, stating the value, its derivation, and the
   data it was derived from.

**Acceptance criteria.** A recorded decision that names a specific numeric theta-M; states the
actual-data evidence it was derived from and the date of that evidence; and is accompanied by a
valuation run in which the gate reports `thetaM.status` as established rather than
`UNESTABLISHED`, with the gate reaching a determinate verdict.

**Dependencies.** **Blocked by item 1.** No threshold can be responsibly set from a partial
measurement.

There is a second dependency that is easy to miss and is worth stating plainly: **setting theta-M
alone does not open the gate.** The gate requires that the coverage denominator be exactly
computable, and that in turn requires every eligible position to carry a known monetary exposure.
With 32 positions unvalued and their exposures unknown, the denominator is indeterminate and the gate
reports `DENOMINATOR_INDETERMINATE` and `BLOCKED` regardless of what theta-M is set to. This was
verified in the gate's source this pass. So item 1 is not merely a prerequisite in sequence; it is a
prerequisite in arithmetic.

**Current status.** **NOT STARTED — and cannot be started.** The gate currently reports
`THETA_M_UNESTABLISHED` and `BLOCKED`. The valuation step does accept a threshold value on its
command line, but the step records that path explicitly as an injected test parameter, so using it
to make the gate pass would be fabricating the decision this item exists to make. It must not be used
that way.

**Action or decision required from you.** Defer until item 1 is complete. When it is, the decision
required is: approve a specific numeric threshold, on the basis of the observed distribution from
that complete run. The source document's standing advice applies and I would not depart from it —
do not adopt any threshold while the measurement is partial, and do not adopt one at a low count of
valued positions.

---

## Item 3 — Confirm the final methodology choices against actual data

**Exact title (as recorded).** A12 — select final choices from actual data.

**Purpose.** The three methodology decisions are decided in policy but not confirmed against real
data. A policy says "the denominator is the full eligible population"; it does not say what that
works out to on this portfolio, nor whether the resulting arithmetic behaves as intended when applied
to 65 real positions rather than synthetic vectors. This item converts a policy set into confirmed,
evidenced choices.

**Work required.** A confirmation pass over the complete measurement and valuation, checking each
decided policy against the actual numbers:

- **D1, the denominator** — confirm the full eligible population is the population actually used, that
  nothing was excluded, and that the denominator the report computes equals that population's
  monetary total.
- **D2, stale observations** — confirm that no stale observation contributed value in the actual run,
  that stale rows stayed in the population with a null value rather than being dropped or zeroed, and
  that the vendor's stale-concession flag was echoed but not acted upon.
- **D3, weighting** — confirm both weightings were published side by side and that no silent switch
  between them occurred.

The output is a written record — a confirmation record, not a new decision. It should state, for each
of the three, the policy, the observed evidence from the named run, and the conclusion.

**Acceptance criteria.** A written confirmation record that cites a specific complete run by execution
identifier; states for each of D1, D2 and D3 the evidence examined and the conclusion reached; and
identifies no discrepancy. Any discrepancy found becomes a defect to resolve before W12 can be
accepted, not a note to be recorded and passed over.

**Dependencies.** **Blocked by item 1**, because a confirmation against a partial measurement would
confirm only the measured subset. It benefits from item 2 but does not depend on it: the weighting
threshold and the denominator confirmation are independent questions.

**Current status.** **NOT STARTED.** The policy decisions are recorded as of 2026-12-08. No
confirmation against actual data exists. Note that as of `42408c9e` every valuation report now states
these decisions correctly — the report text previously and wrongly described them as still undecided,
which would have made this confirmation pass contradictory to read.

**Action or decision required from you.** Defer until item 1 is complete. The action then required is
to review and accept the confirmation record I would draft — specifically, to confirm that the policy
set as written is what you intend it to mean when applied to the real portfolio, since that is the
last point at which a policy reading can be corrected cheaply.

---

## Item 4 — Publish the W12 evidence package

**Exact title (as recorded).** A13 — publish the W12 evidence package.

**Purpose.** In this programme, publication is how a workstream becomes auditable: a sealed, hashed
package on the evidence branch, with an entry in the publication index, from which every claim can be
re-derived against a fixed tree. W12 has design documents and code, but no published package, so
nothing about W12 can currently be independently re-verified — including its synthetic claims.

**Work required.** Assemble and seal a W12 evidence package containing the artefacts that support the
W12 conclusions: the methodology decision record, this current-state record, the confirmation record
from item 3, the valuation report and gate output from the complete run, and the test evidence for
the synthetic vectors. Then record its hashes, add a W12 entry to the publication index, and push to
the evidence branch.

**Acceptance criteria.** A package at a `W12` path under the published evidence tree, carrying a
manifest whose every listed file is present and hash-matched; a publication index that names W12
among its work items; and a defined base reference from which the package contents can be checked.
Following the existing publication pattern, integrity must be verifiable by a reader who was not
present when the package was produced.

**Dependencies.** **Blocked by items 1 and 3.** A published package that contained a partial
measurement and an unperformed confirmation would publish absence of evidence as though it were
evidence. It is conventionally the last step before acceptance.

**Current status.** **NOT STARTED — nothing published.** The publication branch
`evidence/stl-w02-w12-publication` carries packages for the other workstreams; its work-item list
does not include W12, and no `W12` path exists under the published evidence tree. This has been
verified twice independently: by the 2026-12-06 completion verification, and again when writing this
report.

**Action or decision required from you.** Defer until items 1 and 3 are complete. The decision then
required is authorisation to publish, and a decision on scope: whether the package should contain only
the artefacts for the accepted run, or also the earlier December evidence for comparison. I would
recommend the former with the earlier records cited by reference, so the package states one coherent
position rather than an internal history.

---

## Item 5 — Correct the methodology statements in the valuation report

**Exact title (as recorded).** Correct `OPEN_W13_METHODOLOGY_DECISIONS`.

**Purpose.** Every valuation report carries a fixed block of text describing which methodology
questions remain open. Three of its statements asserted the opposite of the governing decision
record: that the denominator was still to be decided, that stale treatment was still undecided, and
that the weighting question was not decided. All three were decided on 2026-12-08, so for every
report published after that date the text was false. Its purpose is to make a report honest about
what it cannot yet settle, and it was instead making reports contradict the governance register.

**Work required.** Replace the three statements with text that states each decision, the date it was
made, and what genuinely remains open — and only that. The published field name and its position in
the report schema must not change, because the field's meaning (what this report cannot yet settle)
is still correct; only the claims inside it were wrong. Strengthen the test so the drift cannot
return in either direction, and correct the gate test fixture, which repeated the same wrong claims
in a form that looked like real content.

**Acceptance criteria.** No published statement asserts that D1, D2 or D3 is undecided; each carries
its decision date; the genuinely open items are still stated (the numeric denominator, which needs a
complete measurement, and the weighting threshold, which needs a distribution); the field name and
schema position are unchanged; and the full investment server test suite passes.

**Dependencies.** None. This was independent of items 1–4.

**Current status.** **COMPLETE — 2026-12-11, commit `42408c9e`.** All three statements corrected;
test now asserts the property rather than the wording, so a future edit cannot silently reintroduce
the claim in either direction; gate fixture neutralised. Verified by execution rather than inference:
the full investment server suite ran green at 48 test files and 664 tests. The only remaining
occurrence of the old wording is in the master tracker's dated historical entry, which is a record of
what was true at that time and is deliberately left unedited, since rewriting historical records is
how an audit trail stops being trustworthy.

**Action or decision required from you.** **None.** Recorded here for completeness because it appeared
in the same list. If you disagree with the wording chosen, it is a text change and can be revisited
at any time without affecting any other item.

---

## Summary of what you are being asked to decide

| Item | Status | What I need from you | When |
|---|---|---|---|
| 1. Complete the 65-position measurement | 33 of 65 | Choose a route for the vendor rate limit, and authorise live calls | **Now** — this blocks everything |
| 2. Establish the monetary threshold | Not started, blocked | Approve a number once a complete run exists | After item 1 |
| 3. Confirm methodology against actual data | Not started, blocked | Review and accept the confirmation record I draft | After item 1 |
| 4. Publish the W12 evidence package | Not started, blocked | Authorise publication, and choose its scope | After items 1 and 3 |
| 5. Correct the report statements | **Complete** | Nothing | — |

Only item 1 is actionable today. The decision it needs is not a preference about pacing: it is
whether the governed rule of one call per position, with no delay and no retry, should be amended so
that all 65 positions can be measured in one run — and if so, in which of the forms set out above.
Everything else in W12 waits on that answer.
