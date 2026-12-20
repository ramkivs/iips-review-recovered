# SEC Q2 FY27 standalone: eight-field research mapping

**Research only — not admitted, scored, or an operational source contract.** [SEC Exhibit 99](https://www.sec.gov/Archives/edgar/data/1144967/000119312526424680/d166042dex99.htm), accession 0001193125-26-424680, contains both consolidated and standalone tables, followed by a standalone news release and a separately labelled consolidated section. Do not extract by value or row label without preserving section and column. SEC [index](https://www.sec.gov/Archives/edgar/data/1144967/000119312526424680/0001193125-26-424680-index.htm) reports October 19 filing and acceptance, not a verified exact dissemination time. This mapping does not authenticate bytes or prove a complete revision history.

| Candidate field | SEC exhibit standalone location and reporting | Important remaining condition |
|---|---|---|
| ROA | Analytical ratios: average-assets ROA **0.45%, not annualized**, Q2 column. | Not equivalent by declaration to 1.78% presentation figure; precise numerator, average and annualization method and permitted scoring basis unresolved. |
| ROE | No Q2 ROE identified in the reviewed standalone results/news-release sections. | 13.5% appears in the separately sourced issuer presentation; its timing and exact methodology remain unresolved. Do not back-calculate an admitted value. |
| NIM | Standalone news release: **3.16% total assets; 3.32% interest-earning assets**. | Different denominators; exact averaging and period convention require governance. Do not use 3.32% as total-assets NIM. |
| CASA | Standalone news release: **31.6% of total deposits as of September 30**, end-of-period. | Not the average-deposit ratio; end-of-period amounts in release are rounded. Verify exact definition/precision before admission. |
| GNPA | Analytical ratios and release: **1.11% of gross advances** at September 30; release also provides a different agriculture-excluded ratio. | Agriculture-excluded 0.87% is not the stated all-advances measure. Aligned scope and methodology required. |
| NNPA | Analytical ratios and release: **0.37% of net advances** at September 30. | Net and gross denominator definitions differ; conditional ordering proof in primary-source methodology is not universal. |
| CET1 | Standalone news release: **17.1%** at September 30, Basel III context. | Published precision is one decimal; risk-weighted asset basis and comparison/rounding need governance. |
| CAR | Standalone analytical table: **18.87%**, release rounds to **18.9%**, as of September 30. | Same metric as reported but different published precision; do not confuse it with Tier 1 CAR 17.2%. |

## CASA calculation trap

Release reports end-of-period current and savings deposits of ₹3,356bn and ₹7,163bn, with total deposits ₹33,274bn. These rounded figures give roughly 31.61%, consistent with the reported 31.6%. The release separately reports **average** CASA ₹9,712bn and average deposits ₹31,664bn; their ratio is roughly 30.67%, not the published end-of-period ratio. They are distinct series, not interchangeable inputs. `test_p2_sec_casa_basis.py` checks only arithmetic on manually transcribed, rounded figures; it cannot establish exact underlying values or independently parse/authenticate a source.

## Outstanding work

Use an authorized, policy-compliant source capture and immutable byte/metadata provenance; establish independent dissemination chronology, complete historical discovery and correction/rollback handling. Verify source-specific use rights and operational policy. Resolve return/denominator methodology and rounding, map all eight values at the correct as-of time and scope, and test integrated quarterly W10/W11 without changing frozen engine rules. The provisional 135-day freshness policy is design/test only. These findings do not alter P2's blocked status or enable `prepareQuarterlyBanking`.
