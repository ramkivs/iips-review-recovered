# Consumer E-06 — source-path progress

**E-06 remains NOT ENTERED.** No selected dataset, completed independent audit or gate freeze is claimed. This pass uses the existing extracts; it does not require another scan or upload.

## Update: Dabur FY26 candidate presence and document date

The replay now verifies the stored local-seal digest against the pinned candidate and records a draft disposition for each of the seven active families. The three re-derived fields are **present candidates**. The remaining four are **missing candidates**, with the existing local-seal reasons: debt/EBITDA (unverified debt components), ROIC (unverified capital and tax), price contribution (no verified consolidated growth pair), and P/E (no verified market evidence). None is classified as a genuine NA. This narrows the disposition work to independent validation of those existing reasons; it does not assert that a source disclosure cannot exist or that any metric is zero.

The FY26 statement extract is signed **7 May 2026**. That date is evidence of the statement's signing date, not proof of when the annual report or its contents were published. The record's `staples`/`multi-brand` classification is explicitly still a **pilot assumption**. The derivation replay, draft dispositions and signature-date reading remain partial evidence and do not create an audit seal or admit the record.

## Update: full populated-input and output replay for Dabur FY26

The same source-extract chain now re-derives **all three populated inputs** through their actual Consumer `FieldResolver` mappings—not only resilience—and sends the resulting six-decimal values through the actual V3 score engine. EBITDA margin **23.003554%**, revenue growth **5.010551%**, and margin resilience **0.990067** agree with the candidate to the resolver's six-decimal precision; the full engine result, including all six pillars and output NA list, matches the candidate-input replay, including composite **82.5**. This comparison pins the 14-record pool and refuses changed mappings, input sets, source rows and score disagreements.

This is a stronger **mechanical full-populated-input and output replay** for one record—not a completed independent record audit. The exact missing pieces are: independent acceptance of the source extracts/underlying PDF bytes and statement interpretation; support for the group's `staples`/`multi-brand` classification; source eligibility and full lookback; independent validation of the draft missing-field dispositions and their evidentiary basis; and no-estimate review. The output engine NA list does not settle the input dispositions. The `2026-09-30` resolver clock is hypothetical and does not establish filing availability.

## Dabur FY26: actual derivation replay from source-extract rows

The four previously uploaded consolidated statements for FY23–FY26 already had their printed PBT, finance-cost, depreciation and revenue rows checked in `consumer_record_audit_filing_check.py`. A new replay now takes those **rechecked rows**, runs the platform's canonical `deriveLineItems` EBITDA derivation for each year, then feeds those resulting EBITDA observations and revenues into the actual `FieldResolver` `MARGIN_RESILIENCE_INDEX` path. This is a direct chain from the uploaded source extract through both implementation steps—not merely a replay of a sealed candidate value.

- Decimal re-derivation: **0.9900673992697092**.
- Actual resolver output, rounded by the resolver to six decimals: **0.990067**.
- Candidate value: **0.9900673992697092**; consistent with the resolver's precision.

The source refs, page numbers and per-year values are in `consumer-dabur-source-resilience-replay.json`. This **strengthens the resilience-path evidence** but does not itself satisfy the gate: the original PDF bytes were operator-verified on Windows, not read in Arena; the hypothetical resolver clock is not publication evidence; source interpretation and completeness of the eligible lookback have not been independently accepted. The FY23 statement includes an FY22 comparative, so the four-year series is not automatically proven to be the complete set of up to five eligible years. No later restated or comparative amount is backdated.

## Jubilant: stronger group-level activity evidence

The already-uploaded FY25 annual report **p106**, within the consolidated business-combination note, says the acquisition “has strengthened the Group's position as a leader for Domino’s in emerging economies.” It also identifies a wholly owned subsidiary of the parent holding **94.06% of DPEU** at 31 March 2025. This is direct support for **group-level involvement**, not the disproved p79 Russian-subsidiary locator or merely brand-name proximity.

It does not by itself establish the entire consolidated group's principal activity, complete its segment classification audit, or resolve the discontinued-operation EBITDA perimeter. Those remain open. The strengthened source evidence is included in the updated `consumer-critical-source-review.json` and [critical source findings](CONSUMER-CRITICAL-SOURCE-FINDINGS.md).

## Checks and remaining hard boundary

The new path has tests for correct source-row replay, order invariance, missing terms, duplicate or non-consecutive years and malformed source references; both replay tests and the E-06/V-09 boundary test passed. Three critical-source, four Jubilant and five Emami checks also passed; platform typecheck passed.

The 14 observations remain the working pool. The actual E-06 admission, independent sample audit and Consumer-specific freeze integration remain unfinished. There is no claim that the above diagnostics turn source extracts into verified PDF bytes or a full record audit.
