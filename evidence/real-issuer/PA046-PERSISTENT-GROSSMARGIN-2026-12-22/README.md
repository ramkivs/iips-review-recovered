# PA 046 (`grossMargin`) value-path proof — Persistent Systems Ltd, staged for operator input (2026-12-22)

**Status: STAGED, AWAITING_OPERATOR_INPUT.** No filing is in this repository, this sandbox has no
network route to filing sources, and **no number, ratio or Schedule III inference is staged anywhere in
this bundle**. This bundle is the nomination, the extraction contract and the guard-verification record
that the value-path proof must satisfy when the operator supplies the extract.

## 1. Nomination (approved 2026-12-21, PA 046)

| Role | Issuer | Identifiers |
| :--- | :--- | :--- |
| **Primary** | Persistent Systems Ltd | BSE `533179`, NSE `PERSISTENT` |
| **Backup** | HCL Technologies (HCLTECH) | NSE `HCLTECH` (confirm BSE code at intake) |

Purpose: prove PA 046's **value path** for `grossMargin` on a real issuer — a disclosed gross-margin
figure that resolves to `RESOLVED` with unit `PERCENT`, provenance at or above `OPERATOR_ENTERED`, and
a source reference — as opposed to the NA/withheld path already verified for Infosys (§3).

## 2. The question this proof must settle — by inspection, not by rule

The audited Ind AS statement of account for the chosen period must be read to answer, from the
issuer's own presentation:

1. Does the issuer present a **direct** cost line on the face of the P&L or in its principal notes —
   `COST_OF_REVENUE` / `COST_OF_SERVICES` (or the issuer's exact caption) — that can serve as the
   gross-margin denominator input **as disclosed**?
2. Or does the issuer present a **gross profit** figure directly (then gross margin is that figure
   over revenue, arithmetic only)?
3. If neither exists in the issuer's own presentation, the answer is **absence**: `TM_GROSS_MARGIN_PCT`
   stays `MISSING` for that issuer. **No Schedule III nature-of-expense grouping, no functional-cost
   reclassification, no derived substitute is permitted** — `mapping.ts` already encodes this
   ("Schedule III does not report functional COGS, so undisclosed issuers remain `MISSING`
   (`FIELD_METRIC_ABSENT`) rather than approximated"), and the frozen engine bands whatever arrives.

The inspection is an operator act against the source document; this bundle does not perform it and does
not pre-judge its outcome.

## 3. Guards already verified in this wave (evidence)

| Guard | Where verified | Result |
| :--- | :--- | :--- |
| Unit is `PERCENT` (canonical `TM_GROSS_MARGIN_PCT`, range −100…100) | `mapping.ts` `grossMargin` declaration (`engineUnit`, `sourceUnit`, `dataQuality`); frozen `technology-calibration-1.0.0.json` bands in PERCENT | Declared and consistent; no unit conversion path exists that could silently rescale. |
| Provenance floor | `dataQuality`: `validation=VALID`, `sourceClass at or above OPERATOR_ENTERED` | Enforced inside `resolveMetric` canonical validation (any record below the floor refuses with its own code). |
| Infosys NA/withheld guard (no derivation) | `A1-INFOSYS-SUBSEGMENT-2026-12-22/runs/06-verification.txt` (4/4 `PA046 grossMargin guard` checks) | `MISSING`/`STALE`, `value=null`, no derivation code — Infosys never receives a derived gross margin. |
| Non-blocking of the rest of the wave | same file | The PA 049 flip and B1 rulings are independent of `grossMargin`; it remains a blocker until a disclosure arrives (correct fail-closed behaviour). |

## 4. Extraction contract (`intake-request.json`)

When the operator supplies the audited Ind AS extract, record in `intake-request.json` (then ingest as a
new evidence bundle — never by editing this one):

- issuer identity (CIN/ISIN/BSE/NSE, matched to the admitted roster),
- period (`periodStart`/`periodEnd`, `ANNUAL`, `CONSOLIDATED`, `AS_FILED`), filing reference and
  `filedAt`, auditor and opinion,
- the **verbatim captions** for revenue and for the direct cost line(s) or gross profit, with the
  numbers as presented (scale: INR crore as reported) and the source page/note reference,
- a SHA-256 of the source extract,
- the derived `TM_GROSS_MARGIN_PCT` arithmetic shown explicitly (numerator, denominator, rounding) —
  or an explicit `ABSENT` verdict with the reason (neither caption exists), which is a valid outcome.

On arrival: run `qualifyIssuerToEngines` for the Persistent roster entry and expect `grossMargin`
`RESOLVED` with unit `PERCENT` (value path) or `MISSING` with `FIELD_METRIC_ABSENT` (absence path) —
never anything in between.

## 5. Boundaries

No corpus staging, no calibration change (`technology-calibration-*` untouched), no v3 engine/corpus
work, no Schedule III guessing, no numbers in this bundle, nothing installed, REL-1 and S4-R2/S4-R3
unmodified. HCLTECH remains the backup nomination only until the operator picks the filing.

## 6. Operator answer received — ABSENT verdict (2026-12-22)

The operator performed the §2 inspection against the stored copy of Persistent's FY25-26 audited
consolidated Ind AS statement: **NEITHER caption exists** — expenses are presented by nature, with no
cost of revenue/services line and no gross profit line. `intake-request.json` is now
`ANSWERED_ABSENT`; the extract as supplied (verbatim lines, no derived figure, page caveat carried)
is recorded in `operator-answer.md`. This is `acceptableOutcomes[1]` — the absence path — so **no new
evidence bundle and no qualification re-run are owed**: nothing was ingested, and `grossMargin`
correctly remains `MISSING` (`FIELD_METRIC_ABSENT`) for by-nature presentations. The backup
(HCL Technologies) was inspected too and answers the same way; the backup path is closed.

Open item (PA decision, recorded in `operator-answer.md` §Consequences): whether by-nature Ind AS
issuers should carry an explicit NOT_REPORTED/NA applicability rule for `grossMargin` instead of a
permanent `MISSING` blocker. Not ruled in this bundle.

## 7. Ruling executed — PA 046 Option A (2026-12-22)

The escalated PA decision from §6 was ruled **Option A** and implemented the same day: an explicit
metric-scoped `METRIC_ABSENT` applicability rule makes by-nature non-disclosure
(`FIELD_METRIC_ABSENT` probe miss) resolve `NOT_APPLICABLE` with `FIELD_METRIC_NOT_REPORTED`, while
disclosed values keep the PERCENT unit, provenance and range guards (see `operator-answer.md`
§ "Ruling received"). Evidence: `w10-pa046-grossmargin.test.ts` (6), D1 harness 32/32, real-dataset
w11exec refusal set 10 → 9, reconciliation **A → G** (115 | 71 | 33 | 11), tracker §16.612.
No ingest happened here (absence needs none); `technology-calibration-*` and REL-1 untouched.
