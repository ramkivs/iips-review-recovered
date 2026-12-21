# Isolated Banking input-contract and flow spike

## What was built

`banking_inputs_candidate.py` is an isolated, synthetic-only experiment for the eight fields: ROA, ROE, NIM, CASA, GNPA, NNPA, CET1 and CAR. It explicitly checks a candidate standalone issuer and quarter, candidate period/denominator convention, percentage units, required fields, duplicates, SHA-shaped source identifiers, caller-supplied verification flags, publication chronology, the provisional 135-day design window and relevant existing range/cross-field constraints. Missing, future, stale, mixed-scope and otherwise invalid records are withheld. `banking_pilot_candidate.py` composes the earlier synthetic quarter selector and this check; no scoring or live integration occurs.

The ROA/ROE annualized average-balance and NIM interest-earning-assets basis strings are **proposed design fixtures**, not findings that a specific HDFC disclosure meets them and not an approved mapping or calibration. ROA/ROE have no new invented numeric range. Exactly 0 is accepted as a numeric value if source evidence genuinely supports it; absence never becomes 0. GNPA/NNPA and CET1/CAR comparisons follow the current shared contract. Required eight-field coverage is a candidate for a complete Banking screen, not a change to frozen engine neutral defaults.

**Meaning of pass:** `SYNTHETIC_STRUCTURE_ONLY` says only the caller's test objects met the prototype's shape and simple consistency rules. A string shaped like a SHA is not a computed hash; the code does not fetch or authenticate documents, verify rights or inspect the content. Boolean flags are caller assertions, not verification. The selected filing reference is not cryptographically linked to field sources, which can be different documents with independently supplied provenance. The selector does not establish upstream completeness, detect every restatement or validate quarter form/start/end. These must all be solved by governed ingestion and a versioned application path, not treated as solved by this spike. No output constitutes HDFC data, qualification, certification, score, investment recommendation, or production policy.

## Tests

Run in this folder:

`PYTHONDONTWRITEBYTECODE=1 python -m unittest -v test_banking_freshness_candidate test_banking_quarter_selector_candidate test_banking_inputs_candidate test_banking_pilot_candidate`

**33/33 passed**: eight freshness, nine selector, eleven field-contract and five composed-flow tests. All fixtures and source flags are fictional. They cover boundary dates, no-lookahead, scope/period mismatch, future source, duplicate/missing inputs, source/rights placeholders, ratio basis and units, cross-field inconsistency and missing/invalid numeric values. The seven separate TS tests exercise W10 and frozen-engine band behavior, also synthetic.

## Remaining work / safety boundary

- Verify original HDFC financial source bytes and availability metadata under permitted access; independently establish source use/redistribution rights. Establish the exact ROA/ROE averaging/annualisation and NIM conventions rather than assuming the fixture basis strings. Obtain calibration and scope decisions before a production score.
- Implement a real source manifest and immutable source-to-observation binding; account for revisions, related documents, actual quarterly boundaries, corporate actions and full source availability coverage. Link source and filing timestamps independently and check no-lookahead across every leaf.
- Integrate a versioned scope-aware quarterly path with the real qualifier/execution, privacy-safe owner-bound holding and storage/display; add complete end-to-end and cross-sector regression tests. Current selector/input experiments are not those integrations. P2 remains BLOCKED and P3 IN PROGRESS.
