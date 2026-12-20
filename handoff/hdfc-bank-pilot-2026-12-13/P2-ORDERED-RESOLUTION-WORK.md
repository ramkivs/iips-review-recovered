# P2 ordered pending-work execution

## 1. Scope — working design choice

Following the user's direction to proceed in the recommended order, use a **standalone-bank assessment as the pilot's working design**, with consolidated-group results separately labelled as context. This follows the earlier recommendation; it does not assert a final policy owner's approval, alter W10's consolidated default, certify the engine or activate routing. If consolidated information is missing, do not fabricate it. Do not label bank-only capital or NPA ratios as consolidated, and do not calculate a bank/group blended composite.

The eight-field EOD experiment `banking_eod_contract_candidate.py` implements this separation **only in isolated synthetic design tests**. It rejects a conflicting issuer, consolidated input, different period, missing/duplicate field, unknown date, stale period, incompatible basis, cross-field failure or unasserted rights/evidence. All eight metrics use the same quarter end; individual publications can be on different dates no later than the EOD assessment. It reuses the 135-day quarterly design window and does not synthesize intraday timestamps. `SYNTHETIC_STRUCTURE_ONLY` is not qualification or score: flags are caller assertions, not proof of source integrity or rights.

## 2. Returns and calibration — recommendation advanced, not resolved

**Later primary-source finding:** the bank explicitly labelled its Q1 FY24 standalone ROA/ROE as annualised, and its FY26 annual report described NIM as a percentage of average assets. These are historical-period evidence, not proof of Q2 FY27's precise basis. See [primary-source methodology](P2-PRIMARY-SOURCE-METHODOLOGY-2026-12-13.md), including the qualified RBI NPA-ratio algebra.

Use issuer-reported standalone returns as **candidates only** when duration, annualisation, denominator averaging, profit/equity perimeter and publication date are substantiated; otherwise withhold. Compare those precise definitions against frozen v1 bands before deciding whether a new version and calibration are needed. No quarterly calculation or score may be inferred from an unannualized rounded result, or by substituting year-end balances for average balances.

Issuer [Q2 FY27 earnings presentation](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/about-us/financial-results/2026-2027/quarter-2/q2fy27-earnings-presentation.pdf) shows reported quarterly ROA/ROE under a standalone presentation; the issuer's [financial results](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/about-us/financial-results/2026-2027/quarter-2/financial-results-for-the-quarter-ended-sep-30-2026.pdf) label the quarterly average-assets ROA **not annualised**. A third-party analysis describes the presentation's returns as annualised, but that is not sufficient to verify the issuer's precise ROA/ROE average methodology, annualisation convention or numerator/perimeter, nor to license the input. Retain as leads only. Original bytes, extraction, date, entitlement and ratio details remain unverified. Do not treat a foreign-ADS/US GAAP vendor return as the Indian standalone figure.

Required next checks for each return: duration; profit type and attributable perimeter; definition and frequency of averaging assets/equity; annualisation factor; rounding precision; original/revised source and public date; exact relation to calibration bands. If any is missing, withhold that field and the complete score. The current annual W10 path has no reported ROA/ROE canonical metric; it cannot be changed by a scope flag.

## 3–5. Sources, integration and disclosure — still open

No licensed provider has been selected, contracted or tested; the [source review](LICENSED-SOURCE-CANDIDATES.md) identifies concrete coverage/rights and version-history limitations. Before actual data entry verify access, permitted collection/use/display, byte integrity, original versus restated versions and publication **dates**. No intraday feature is in scope. Current W10's date lookahead/restatement limitation, standalone selection issue and annual-only mapping remain uncorrected; no production policy was altered. Score/UI must separately identify fixed-neutral pillars and unsupported governance. P2 remains BLOCKED pending these items.

## Tests

`PYTHONDONTWRITEBYTECODE=1 python -m unittest -v test_banking_eod_freshness_candidate test_banking_eod_contract_candidate` → **16/16 passed** with fictional inputs. This covers end-of-day publication boundaries, scope/issuer separation, 135-day threshold, ratio basis, missing values and rights placeholders. It is not an end-to-end source-backed assessment or evidence that the sample conventions fit HDFC.
