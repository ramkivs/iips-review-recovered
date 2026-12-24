# Phase 2 triage and structural-check pass

Scope: the revised inventory, supplied Phase 1 specification, OCR review, and verified intake PDFs / manifest in commit `abec96933a66b2c4733e9710a98313e8393620ca`. No inventory statuses were changed. The per-row outputs are `PHASE-2-AVAILABLE-STRUCTURAL-AUDIT.csv` and `PHASE-2-AMBIGUOUS-TRIAGE.csv`. Inventory AVAILABLE denotes identified filing evidence, **not** candidate structural AVAILABLE, authenticated publication, or qualification.

## Bank-quarter heatmap

Each cell is AVAILABLE / AMBIGUOUS / MISSING out of 12 fields.

| Bank | Q3 FY26 | Q4 FY26 | Q1 FY27 | Q2 FY27 |
|---|---:|---:|---:|---:|
| HDFC Bank | 3 / 8 / 1 | 3 / 8 / 1 | 0 / 11 / 1 | 3 / 8 / 1 |
| ICICI Bank | 4 / 7 / 1 | 4 / 7 / 1 | 4 / 7 / 1 | 4 / 7 / 1 |
| SBI | 0 / 11 / 1 | 0 / 11 / 1 | 0 / 11 / 1 | 0 / 11 / 1 |
| AU SFB | 0 / 11 / 1 | 0 / 11 / 1 | 0 / 11 / 1 | 0 / 11 / 1 |
| **Total** | | **25 / 151 / 16** | | |

Every one of the 16 MISSING rows is `marketClose`, one per bank-quarter; no other row has MISSING status. An AMBIGUOUS row is unresolved, not proven missing or disclosed. No bank-quarter is complete.

## Audit of 25 inventory-available rows

**0 of 25 can be established as candidate-ready; all 25 are blocked on required provenance/structural inputs.** This is a readiness failure, not a claim that all 25 values are false, that their dates are invalid, or that an actual candidate implementation rejected them. No complete candidate observation or fixed calendar-date EOD as-of was provided, and the CSV records neither source publication date nor observation date. Consequently publication ≥ period end, observation ≥ publication, and both ≤ as-of cannot be established, and the structural checks cannot be run to completion. Publication and observation dates may exist in the PDFs or other admissible evidence; they were not established by this inventory. A hash, source reference and locator also need to be supplied as claims in each eventual candidate observation.

The audit CSV lists all 25 exact bank/quarter/field keys, values, scope, period end, PDF/physical page, SHA-256 and blockers. Its status `BLOCKED_NOT_EVALUATED` intentionally distinguishes absent evidence / no submitted observation from a demonstrated invalid date. The two ICICI Q4 capital rows have an additional explicit caveat: their current supporting presentation is Q1 FY27, so it is eligible only if its established publication date falls on or before the selected as-of.

Partial checks, **not an end-to-end pass**:

- All 25 inventory values are decimal strings within the specified precision, use percentage units, have standalone scope labels, nonempty paths and physical-page locators; CASA/GNPA/NNPA values are in 0–100 and the capital ratios are nonnegative. Quarter-end dates are recorded in the manifest. These checks do not independently establish that an observation object pins the same issuer, scope, period and basis as the intended run.
- For the seven bank-quarters with available GNPA and NNPA, the recorded NNPA does not exceed GNPA. For the four ICICI bank-quarters with both capital ratios available, recorded CET1 does not exceed CAR. Other cross-field pairs are not fully available and are not adjudicated.
- The 25 rows reference 10 unique PDFs. The manifest has SHA-256 values for all 10; each was recomputed against its Git blob in `abec9693`, matched, and is included as lowercase in the audit CSV. This supports a hash claim, not publication authenticity, source rights, date of observation, restatement completeness or W11 qualification. Manifest `SourceUrl` and `ContentChecked` were blank. No external source or publication-date claim was invented.

## Ranked ambiguous-row triage

The groups below are **mutually exclusive routing categories**, assigned in priority order: any row still marked machine-identified goes to A even if it may later have another issue. Counts sum to 151. They are working hypotheses from inventory notes, not proof of disclosure or a full root-cause diagnosis. Row-level membership appears in the triage CSV.

| Rank | Primary triage category | Rows | Next question |
|---:|---|---:|---|
| 1 | A. Unverified machine-identified source reference | 86 | Resolve actual value, page, period, unit, scope and denominator: SBI 40, AU 40, HDFC 6. These are not all necessarily scanned or OCR failures. AU CET1 has no qualifying disclosure established by the prior search. |
| 2 | D. ROA / ROE conventions | 16 | For HDFC and ICICI, prove reported quarterly annualisation and respective average total-assets / average-equity conventions. |
| 3 | G. Gross-advances growth scope / basis | 12 | HDFC and ICICI (four each), SBI (four): confirm reported YoY gross advances, prior-year denominator, consistent scope and comparable basis. |
| 4 | C. HDFC capital | 8 | Four CET1 and four CAR: establish RWA/basis and whether profits are included; do not infer treatment. |
| 5 | E. NIM | 8 | HDFC and ICICI (four each): establish reported quarterly annualisation and average IEA denominator. HDFC's currently cited total-assets NIM is not the candidate IEA input. |
| 6 | H. Cost-to-income | 8 | HDFC and ICICI (four each): establish matching-quarter operating expense / operating income definitions; HDFC core costs and Q3 labour-code adjustment require review. |
| 7 | I. Book value per share | 8 | Four ICICI and four AU: prove common book equity per ordinary share, share class, capital composition and scope; ICICI table's label alone says book value, not per share. |
| 8 | F. ICICI end-period CASA | 4 | Confirm candidate denominator, standalone scope and source/period eligibility; not average CASA. |
| 9 | B. HDFC Q1 scanned NNPA | 1 | Visually verify numerical cell, column and net-advances denominator; line confidence is not a digit check. |

NPA basis is a cross-cutting issue, not an extra disjoint row count: ICICI available NPA rows use advances-based ratios, not customer-assets ratios including credit substitutes. Other unverified NPA rows in A must be reviewed before basis can be assigned. Likewise, period/scope and annualisation issues may overlap the primary groups; they are not added again.

## Smallest next batch and hard limit

The closest inventory rows are the four ICICI bank-quarters, each with four AVAILABLE, seven AMBIGUOUS and one MISSING. A lower bound for **one** complete bank-quarter is therefore adjudication of its seven ambiguous fields plus a qualifying sourced market-close record and all required provenance/structural checks. There is no extraction-only batch within the allowed 43 PDFs that can be guaranteed to complete a quarter: a date-aligned market close has not been established there, and it is not permissible to invent one or use a manual portfolio value. A qualifying external market source would need separate authorization and appropriate as-of/share-class/corporate-action evidence.

A focused first batch is **ICICI Q3 FY26**, seven field targets: `roa`, `roe`, `nim`, `casa`, `growth`, `efficiency`, `bookValuePerShare`. Start with its Presentation physical pp10, 13 and 15 (ratio table, end-period deposits and advances respectively), then inspect any supporting pages among the allowed PDFs that actually establish the missing numerator/denominator, annualisation, share-class and period conventions. These pages are a starting set, not a claim that they resolve all seven; the presentation's book-value label and NIM denominator are known limitations. In parallel establish publication and observation dates for all 11 financial observations, select one valid as-of, and submit the hash/source/locator and matching issuer/scope/period claims. Separately obtain one eligible market close for the same as-of and share class with corporate-action reference. The source may not exist in the permitted corpus or a field's required definition may remain undisclosed; therefore neither seven extractions nor these pages guarantee completion. ICICI Q3 avoids relying on the later-quarter Q4 capital presentation but still needs all date checks.

No calibration, score, thresholds, weights, engine, registry, routing, frontend or pilot snapshot changes are part of this pass.
