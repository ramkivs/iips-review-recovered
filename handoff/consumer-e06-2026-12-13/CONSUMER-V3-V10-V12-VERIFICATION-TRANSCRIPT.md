# Consumer v3 — V-10/V-12 verification transcript

## Result and scope

**V-12:** shared-input component checks executed on all available governed metrics in the frozen 14. A **10-point higher v3 valuation rung** was observed for HUL FY25, attributable to the documented replacement of v1's leverage bands with v3's dedicated P/E bands. Thus an unqualified claim that no shared component increases is **false**. It is a documented band-binding difference, not proof of composite inflation or non-inflation. Four other same-binding families match for every available value, and ROIC differences are documented below. No v1 full composite or quality pillar was calculated and no prohibited v1-only value was supplied.

**V-10:** a provisional real-data-extract resolver replay produces `INVALID` / `FIELD_OUT_OF_RANGE` for positive PBT. It is **not a verified primary-source refusal transcript**: the original PDF bytes and publication timing could not be reverified, and the test harness uses explicitly simulated filing/as-of dates. A pinned real negative/zero-PBT case could not be retrieved or executed in this pass. V-10 real-source evidence remains open; do not admit either case into the frozen cohort.

No gate, registry, engine, calibration, frozen dataset or Hospitality state is modified. This evidence does not certify Consumer or grant routing. See `CONSUMER-V3-V04-V13-ADJUDICATION-DISPOSITION.md` for the formal V-12 disposition and `CONSUMER-V3-V10-V12-SOURCE-LEADS.md` for source leads.

## V-12 — exact bindings and observed component outputs

Commands, from `iips-platform`:

```sh
./node_modules/.bin/tsx scripts/consumer-v12-shared-check.ts > ../handoff/consumer-e06-2026-12-13/consumer-v12-shared-components.json
sha256sum ../handoff/consumer-e06-2026-12-13/consumer-v12-shared-components.json
```

Frozen input SHA `c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703`; v1 calibration `2c25fa39cb85f4202eafb0f57c08996aa4c6cd0619c7f462f3a8ca118833b0c9`; **current** v3 calibration `1c74ec38f3f47bb53c1e9f879cc0117be2e0b664624695082e07c6b7c56c6461`. Output JSON SHA `fa64b4576b9ef5c9e66d0ab32356f68f7d8d8726104112ad8743c37cbd297721`. This does not claim equivalence to candidate-era calibration `f232d9d05c93d33127fc1ad69df66e742c459fb1de5cb85a5a0706fe5f2411f9`.

The script explicitly allowlists seven shared fields, invokes each version's actual band method on identical observed numbers and runs v3 on only those fields. It does not call v1's full scorer or supply `brandLoyalty` or `fcfYield` to either engine. The JSON contains every record ID, input value, exact v1/v3 binding, both rungs and delta, all v3 pillar outputs/NA flags and the directly computable v1 pillars. Missing values are omitted rather than defaulted. The frozen values retain the evidence qualifications in the disposition, including P/E action-screen completeness and source-scope limits; this check is not a new source audit.

| Shared input | v1 band → current v3 band | Available | Equal | v3 higher | v3 lower |
|---|---|---:|---:|---:|---:|
| EBITDA margin | `CM-001` → `CM-001` | 14 | 14 | 0 | 0 |
| Revenue growth | `CM-002` → `CM-002` | 10 | 10 | 0 | 0 |
| Price contribution | `CM-006` → `CM-006` | 1 | 1 | 0 | 0 |
| Margin resilience | `CM-008` → `CM-008` | 9 | 9 | 0 | 0 |
| Debt/EBITDA | `CM-003` → `CM-003` | 4 | 4 | 0 | 0 |
| ROIC | `CM-002` → `CM-005` | 4 | 2 | 0 | 2 |
| P/E | `CM-003` → `CM-009` | 1 | 0 | 1 | 0 |

There are 43 metric observations. All 38 observations in the five unchanged-binding families match. The only changed-binding differences are:

- HUL FY25 P/E **51.835968**: v1 leverage band **30**, v3 valuation band **40**, Δ **+10**. This is a documented correction of the inappropriate v1 leverage binding, not an undocumented change; do not conflate the component increase with a measured composite delta.
- Asian Paints FY25 ROIC **17.689614020375817** and FY26 **17.95623976474107**: v1 growth band **90**, v3 ROIC band **75**, Δ **−15** each. Both have EBITDA band 75; computed comparable profitability is **79.5 → 75.0**.
- Britannia FY25/FY26 both have computed comparable profitability **79.5 → 79.5**. For records missing either profitability component, no v1 profitability is asserted. Growth, risk and valuation directly equal their individual band outputs when present; v3 quality can renormalise its two shared quality components, but no v1 quality is asserted because brand loyalty is unavailable and prohibited. Numeric zero placeholders in v3 must be read with the accompanying `notApplicable` flags.

This is finite frozen-input evidence, not an exhaustive all-input proof, a full paired score table, or proof of no composite inflation. No shared component increase other than the one documented P/E result was observed in this pool. The original V-12 literal paired-composite pass condition remains unproven; the scoped disposition and further V-13 evidence apply.

## V-10 — provisional extract-based resolver transcript

An existing page-extraction artifact `reviews/consumer_staged_focused_pages.review.json` has SHA `fc2e95e093307bac502c7df13de2f9b0ac12a7041a5aedc87ac80977a88e99ee`. It records an earlier source SHA `bdc4c329bf37ad248654f03f318cb3b41e4227e5e1a9fa3f8cd4b69bfd279553` for `docs/GODREJ_CONSUMER/FY2023-24/ANNUAL_REPORT/AR_24538_GODREJCP_2023_2024_16072024221759.pdf`, PDF pages 469–470. **That source PDF was not present to rehash in this pass:** the recorded source hash is historical provenance, not a fresh verification. The extract records consolidated FY24 PBT 198.23, finance 296.37, tax 758.78, equity 12,598.57 and cash 402.78, in INR crore. The issuer's [ESG factbook](https://www.godrejcp.com/uploads/GCPL_ESG_Factbook_L_1d2f8e8c19.pdf), section 5.1, separately displays PBT 198.23 and taxes 758.78; the page viewer provided parsed text but not downloadable source bytes or a fresh PDF hash.

The following is an actual resolver execution on the five values in the **prior extract**, not a claim the PDF was reverified. To allow the test harness to select the period, `filedAt: 2024-08-01` and `asOf: 2024-08-02` are **simulated harness metadata**, not source-publication evidence. Inputs are converted from crore to INR consistently, closing-balance policy is enabled, and the prior extract itself—not a fictitious PDF hash—is the observation reference. Source publication, timing and qualification remain unverified.

```sh
cd iips-platform
./node_modules/.bin/tsx scripts/consumer-v10-godrej-extract-probe.ts > ../handoff/consumer-e06-2026-12-13/consumer-v10-godrej-provisional-extract.json
```

Output SHA `c74e6c56d682e4a113df2073b03a8d68a16d90838a66e0d0b46fc7e4a3bb880d`:

```text
field: sector.consumer / roic
outcome: INVALID
value: null
codes: FIELD_OUT_OF_RANGE
note: the effective tax rate (3.827776) implied by TAX_EXPENSE ÷ PROFIT_BEFORE_TAX at 2024-03-31 is outside [0, 1]; the ruling authorises no statutory fallback.
```

This exercises the **positive-PBT** branch, not `PBT ≤ 0` or NIL. The refusal precedes gross-debt calculation, so it does not establish or assume that the reported borrowings dashes are nil.

The issuer factbook URL and the earlier quarterly-results URL were attempted with `curl -I -L --connect-timeout 8 --max-time 15`; both failed with curl error 35 (`SSL_ERROR_SYSCALL`) in this environment. The page viewer previously rendered the factbook but failed to fetch the quarterly document. Its negative-Q4-PBT search snippet remains unverified: no exact-byte hash, reliable period mapping or resolver transcript exists for it here. No fabricated zero PBT, NIL period, tax, finance, equity or cash values were introduced to force a refusal.

## Tests and protected state

```sh
cd iips-platform
./node_modules/.bin/tsx --test scripts/consumer-v12-shared-check.test.ts scripts/consumer-v3-exit-extra.test.ts scripts/consumer-v3-adjudication-probe.test.ts tests/investment/w11-db-batch5-implementation.test.ts
npm run typecheck
```

**44 tests passed; typecheck passed.** These are targeted runs, not the full platform suite or the V-13 clean-environment log. Post-run frozen SHA remained `c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703`; the gate builder returned **ENTERED — ADJUDICATION PENDING**, **8 / 8**, certified/registry-eligible/routing-eligible all false, and all 13 formal exit statuses `NOT ADJUDICATED`. Protected tracked-file diff was empty.

To finish V-10, obtain and rehash exact primary PDFs, verify publication date and complete period/scope, then rerun using real filing/as-of metadata; independently source a qualifying negative or zero PBT and requested unavailable/NIL examples. V-08/V-09, real V-10, scoped V-12 assessment and V-13 remain open; no exit is granted here.
