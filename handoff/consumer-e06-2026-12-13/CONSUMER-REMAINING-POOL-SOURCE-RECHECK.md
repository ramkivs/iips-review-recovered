> **Update:** A fuller existing extract contains the Britannia revenue rows. The later [43-field reconciliation](CONSUMER-POOL-43-PARTIAL-RECONCILIATION.md) supersedes this note’s narrower Britannia limitation.

# Consumer: source-row checks for the remaining three pool records

**Partial checks only; E-06 remains NOT ENTERED.** This pass uses the already-uploaded, hash-pinned layout extract and existing 14-record pool. No scan, new upload, original PDF reread, gate or state change occurred.

## Nestlé FY26 — both populated metrics

The checker locates the consolidated FY25 and FY26 P&L rows, checks their year columns and units, and confirms that the FY26 comparative matches the FY25 current amount for all four terms. With Decimal arithmetic on the printed ₹ million values:

| Term | FY25 | FY26 |
|---|---:|---:|
| Revenue from operations | 202,015.6 | 231,546.0 |
| Profit before tax | 43,161.2 | 45,641.3 |
| Finance costs | 1,360.0 | 1,583.1 |
| Depreciation and amortisation | 5,399.2 | 6,992.3 |

The resulting **EBITDA margin 23.4150881466%** and **FY26 revenue growth 14.6178809953%** both match the candidate. The comparison uses FY25 as the prior year for FY26; the 15-month FY24 comparative printed in the FY25 statement is **not** used as a 12-month growth denominator. Timing, interpretation, original PDF bytes and full record audit are not established by these matches.

## Britannia FY25 and FY26 — twelve source terms

For the four annual statements FY23–FY26, the checker independently selects the labelled **PBT, finance-cost and depreciation** rows in the consolidated P&L panel by year-column coordinates. All **12 current terms** match the corresponding values in the pinned local seals; **9 consecutive-year comparative checks** also match. The FY25 and FY26 seals are independently pinned and linked to the current pool. These are term comparisons, not 12 separately audited records.

The extracted layout places the Britannia revenue label on a row without numerical cells. Consequently this pass **does not claim to re-derive either complete EBITDA margin, revenue growth, resilience, debt/EBITDA or ROIC** for those two records. No revenue amount was guessed from a nearby row. Their financial source scope, timing, classifications and absence of estimates remain open.

Together with the prior ten-record partial ledger and the separate Dabur FY25 check, all 14 existing records now have **some** source-row or arithmetic work. Depth differs substantially: Britannia has only the partial term checks above. This is not 14 audited observations, a complete 43-input re-derivation, 100% agreement, or a selected dataset. The four-record minimum sample remains proposed and not precommitted before earlier exploratory work.

## Reproduction and safeguards

`scripts/consumer_remaining_pool_source_recheck.py` verifies the layout, pool and Britannia seal hashes; checks year order, scope/unit signals, row labels, column positions and comparative continuity; and writes no gate files. Results are in `consumer-remaining-pool-source-recheck.json`. Five new and 14 related Python tests passed, including changed comparisons, reversed year columns, missing labels, changed candidate/seal values and changed input pins. Extracted coordinates and reported PDF hashes remain operator-supplied; they are not original PDF bytes or independent source admission.
