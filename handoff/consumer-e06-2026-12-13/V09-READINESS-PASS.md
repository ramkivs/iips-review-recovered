# Consumer V3 — action, valuation and audit-readiness pass

**Status: E-06 NOT ENTERED.** The existing local candidate pool is unchanged at 14 observations, 43 engine metric inputs and 3/7 provisional family crossings. The two new P/E cases are candidates outside the pool. No formal selection, Consumer freeze, scope/precision clearance, independent V-09 audit or gate edit occurred.

## Corporate action screen — evidence versus proof

The pre-existing NSE ex-date CSV is pinned at `0f2ff46d3697d4cd2f3e3dc4607d2b7ec0635e85d8506c7ec5315764e5f9bf69`: 339 rows, all parseable dates, overall dates 4 March–30 June 2025. It was previously supplied as an all-equities ex-date screen for March–June 2025. Matching the two symbols gives:

- `EMAMILTD`: 22 May 2025 special cash dividend ₹2/share. No other Emami symbol row in this file.
- `ITC`: 28 May 2025 cash dividend ₹7.85/share. No other ITC symbol row in this file.

Neither described event by itself changes the share count. The available CSV has **symbols, not ISINs**, is ex-date-oriented and lacks a self-contained exchange query receipt or complete coverage proof for effective dates and issuer/security-level events. It does not independently establish that no share-changing ESOP allotment, buyback, split or other effective event occurred between 31 March and 30 May. In particular the relevant range starts at the **share-count instant** 31 March, not merely the 16/22 May filing date. This is a favorable screen, not a confirmed complete corporate-action history. ITC's 1 January hotels demerger and the Q4 ESOP shares are before 31 March and already reflected in the reported closing share count; future/post-period allotments are not inferred.

**Remaining input:** coverage of all issuer and security share-changing events effective `(2025-03-31, 2025-05-30]`, including ESOP allotments, from date-bounded issuer or exchange filings/action history; cross-check security identity. A complete user-provided source record may supply this; an ex-date-only list must not be silently treated as complete. This is a data-evidence requirement, not an approval ceremony.

## Exact P/E basis under Consumer mapping

`PE_RATIO_X` is the ratio of R-6 eligible INR price × positive **period-end closing ordinary shares** to positive same-period consolidated `NET_PROFIT_ATTRIBUTABLE_TO_OWNERS`, as filed/restated. It refuses diluted or weighted-average shares as a closing-share replacement, missing/ambiguous equity, stale prices, inadmissible sources, nonpositive earnings and unadjusted recorded share-changing events. The price is on 30 May; the timely Emami and ITC audited consolidated result disclosures are 16 and 22 May respectively. Direct 30 May BSE cash/STK identity, symbol, scrip, date and close matched the local pinned raw CSV. Full classification, action completeness and independent source audit have not been established.

| | Emami candidate | ITC candidate |
|---|---|---|
| Count at 31 March 2025 | **436,500,000** shares; the May 16 dividend disclosure also states this count. | **12,514,119,781** shares; FY25 results explicitly say the closing paid-up ₹1 share capital reflects Q4 ESOP allotments. |
| Share price 30 May | ₹584.15 | ₹417.90 |
| Denominator for the reported candidate | May 16 consolidated FY25 **₹80,646 lakh attributable to equity holders of parent** = ₹806.46 crore. | May 22 consolidated FY25 **₹34,746.63 crore attributable to owners, total operations**, including discontinued. |
| `PE_RATIO_X` arithmetic, empty-adjusting-action assumption | **31.617374×** | **15.050814×** |

No ITC continuing-earnings P/E is labelled 15.050814×. User's ₹19,732.74 crore continuing owners' profit produces **26.502405×** using the exact closing count; this is an alternative scope diagnostic, not automatically a substitute for total owners' earnings. ITC's total contains the disclosed ₹15,128.81 crore net demerger exceptional gain and should not be described as recurring. The base P/E resolver consumes the supplied consolidated owners' earnings and does not remove the gain automatically; whether a Consumer record mixing that denominator with other operating inputs is comparable must be recorded and checked, not silently changed.

For Emami, the 16 May filing prints ₹80,646 lakh while the later annual report prints ₹80,646.81 lakh. The timely release is the basis above. The release's integer precision is issuer-disclosed; its rounding convention and the reason it differs by ₹0.81 lakh from the later amount are not established by the supplied text. It is not honest to call the difference nearest-integer rounding without evidence. We found no explicit rule that categorically equates an issuer-disclosed rounded number with an imputed observation, nor one conclusively resolving derived-ratio precision for V-09. Preserve original precision and evaluate this technical ambiguity; no fresh independent audit is implied.

The engine's six segment labels are scoring inputs; neither stock's classification is established merely by an exchange row, company name, or plausible business label. In particular ITC is diversified and needs a source-supported consolidated Consumer/staples or other appropriate classification, not a mechanical FMCG-label inference. Neither issuer is a sealed member of the 14-observation pool. There is no technical basis to mark P/E crossing counted yet.

## Remaining gap recheck

- **Debt/EBITDA:** current pool's four values remain 0.360311–0.528956×. Godrej FY24 partial-components / PBT-based proxy gives ~4.380608×, but note 21/24 use dashes for non-current borrowings/current maturities and the printed cash-credit + unsecured subtotal differs by ₹0.01 crore from the stated total. This does not provide separately admissible W07 components. Jubilant FY25 scenario ~2.668–2.695× remains withheld for overdraft/held-for-sale and scope alignment. Neither is an accepted crossing.
- **Price contribution:** HUL's 20% local input is the only current pool value, itself requires rounded-disclosure / price-plus-mix review. Godrej FY24 uses **consolidated organic volume growth 7%** and **reported revenue growth 6%**, not established same growth basis; naïve residual is negative, not >30%. Marico India-only candidates remain outside consolidated scope.
- **Margin resilience:** nine populated active-pool inputs all exceed 0.8; lowest Asian Paints FY25 0.893817. Emami source-derived scenario `FieldResolver` gives 0.930629 or 0.929947 depending on the FY22 comparative-revenue basis. FY23/24 statements combine impairment and amortisation, so the underlying canonical D&A and restated/as-filed alignment are not adjudicated; these are not admitted values. Neither scenario is <0.8.
- **P/E:** the two new diagnostics are below 32×, but absent admission/action/precision/coverage they cannot yet be included in the active pool crossing count. No selection made.

## V-09 input audit preparation and execution boundary

`v09-input-audit-plan.json` is an **exploratory deterministic plan**, not an audit or a dataset selection. Its population is the current **43 populated engine metric values**, not 43 underlying raw filing cells. It chooses one hash-ranked value per populated family, then fills by the same hash ordering to `ceil(20% × 43) = 9` (20.93% of these engine metric values). The nine are two Asian Paints revenue-growth values, Asian Paints debt/EBITDA, Britannia revenue-growth/ROIC/EBITDA margin, and HUL margin resilience/P-E/price contribution. For each sampled derived input the auditor must independently source-read **all underlying terms**, periods, notes, units, line labels and actual computed derivation, not just compare rounded output or count the number of PDF hashes.

A further independent audit plan must be bound to the **eventual selected dataset**; if records/values are added or removed or selection/freeze changes, rebuild and precommit the sample. The current plan is not a substitute for the Hospitality-specific audit code or proof that the denominator here is accepted for final V-09. Independent method and complete population of underlying inputs must be established against the chosen Consumer dataset. No extra person/approval ceremony is required by PA-01, but independence of the re-derivation and 100% agreement are technical checks that cannot be invented.

We executed `consumer_v09_preflight.py` on **two** selected Asian Paints revenue-growth values using Decimal arithmetic, checking products + services + other operating revenue and total income − other income, comparative-year agreement, and matching the active pool. Both arithmetically match (within 1e-10 percentage point); this reuses the **same** bridge trace used to construct those corrections and **is not an independent PDF reread**. It does not audit the other seven values or the source terms. Therefore **0 inputs are claimed independently audited; agreement is not yet measurable**, not 2/9 or 100%. The original archive PDFs are only on the user's Windows `G:` drive and are not available inside Arena. A fresh, independent extraction from the actual selected sources and comparison against fixed expected values is still required.

## Tests and deliverables

- Replayed the two P/E scenarios through live `FieldResolver`: `31.617374` / `15.050814`; no source/review or gate mutation.
- Replayed the Emami resilience sensitivities: `0.930629` / `0.929947`.
- Tested that the proposed sample remains stable when the observation list is reordered, has 9/43 with zero audited, and refuses an extra injected metric. The plan is not a freeze or sampling approval.
- Saved the fixed sample at `v09-input-audit-plan.json`, arithmetic-only preflight at `v09-preflight.json`, and generators under `scripts/consumer_v09_input_audit_plan.py` and `scripts/consumer_v09_preflight.py`.
