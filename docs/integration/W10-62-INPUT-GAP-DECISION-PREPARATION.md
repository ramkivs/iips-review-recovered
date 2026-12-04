# W10 critical path: itemised evidence and decision preparation

Tracking: [IRR #690](https://github.com/ramkivs/iips-review-recovered/issues/690). Baseline: main `196bbf39`. This is a preparation document, NOT an authority act or a changed qualification.

## Inventory and classification method

Authoritative registry: `iips-platform/src/investment/qualification/mapping.ts`; generated matrix: [W10 mapping](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md), pinned by the W10 mapping suite. Extraction of REQUIRED identity-table rows gives **115 required = 53 MAPPED/DERIVED + 44 UNMAPPED + 18 CONFLICT = 53 supported + 62 blocked**. These are engine-field pairs across 13 engines, not 62 missing Infosys observations. The full 115-row inventory is below.

Classification is a conservative review disposition: S = source identification/evidence missing (no governed canonical source); M = methodology authority unresolved (explicit conflict, undefined meaning/scale/denominator or undeclared transform). S+M preserves both causes. Exact registry rationale is reproduced per row; this is not a licensing audit. No row has an evidenced licensing blocker or a proven implementation defect in this review; rights remain to be established for any proposed new source. No existing authorised-evidence-only resolution has been demonstrated for these 62. Do not silently infer one.

## Exact 62 blocked inputs

| Engine | Field | Status | Classification | Authoritative evidence / transformation |
|---|---|---|---|---|
| sector.insurance | `IM-003` | **UNMAPPED** | S | [matrix L247](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical APE metric; none — no mapping authorized (no canonical APE metric) |
| sector.insurance | `IM-004` | **CONFLICT** | M | [matrix L248](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): IID operating metric 'IM_VNB_MARGIN' in operatingMetrics.csv (calibration conflict: the canonical unit/scale/direction does not match this input); none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.insurance | `IM-007` | **UNMAPPED** | S+M | [matrix L251](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical Insurance expense-ratio metric; frozen transform is undeclared; none — no mapping authorized (no canonical Insurance expense-ratio metric; frozen transform is undeclared) |
| sector.capital-markets | `CM-001` | **CONFLICT** | M | [matrix L277](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): IID operating metric 'CM_AUM' in operatingMetrics.csv (calibration conflict: the canonical unit/scale/direction does not match this input); none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.capital-markets | `CM-002` | **UNMAPPED** | S+M | [matrix L278](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical AUM-growth metric; the frozen consumption treats the field as an AUM scale; none — no mapping authorized (no canonical AUM-growth metric; the frozen consumption treats the field as an AUM scale) |
| sector.capital-markets | `CM-005` | **UNMAPPED** | S | [matrix L281](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical Capital Markets recurring-revenue metric; none — no mapping authorized (no canonical Capital Markets recurring-revenue metric) |
| sector.capital-markets | `CM-006` | **UNMAPPED** | S | [matrix L282](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no sector-bound Capital Markets market-share metric; none — no mapping authorized (no sector-bound Capital Markets market-share metric) |
| sector.healthcare | `HC-007` | **CONFLICT** | S+M | [matrix L317](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical receivables proxy; the frozen scoring reads the field in two opposing directions; none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.healthcare | `HC-012` | **UNMAPPED** | S | [matrix L322](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical Healthcare recurring-revenue metric; none — no mapping authorized (no canonical Healthcare recurring-revenue metric) |
| sector.healthcare | `qualityFlag` | **UNMAPPED** | S | [matrix L323](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — the dataset contract has no clinical-quality declaration field; none — no mapping authorized (the dataset contract has no clinical-quality declaration field) |
| sector.hospitality | `businessModel` | **UNMAPPED** | S | [matrix L353](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — the dataset contract has no ownership-model field; none — no mapping authorized (the dataset contract has no ownership-model field) |
| sector.hospitality | `revparGrowth` | **UNMAPPED** | S | [matrix L357](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical RevPAR-growth metric; revenue growth is not RevPAR growth; none — no mapping authorized (no canonical RevPAR-growth metric; revenue growth is not RevPAR growth) |
| sector.hospitality | `gopMargin` | **UNMAPPED** | S | [matrix L358](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical GOP metric; none — no mapping authorized (no canonical GOP metric) |
| sector.hospitality | `ebitdaMargin` | **CONFLICT** | M | [matrix L359](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): normalized annual period: derived EBITDA (canonical derivation) and as-filed revenue from operations, same period and scope; none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.hospitality | `feeMix` | **UNMAPPED** | S | [matrix L360](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical fee-mix metric; none — no mapping authorized (no canonical fee-mix metric) |
| sector.hospitality | `demandQualityMix` | **UNMAPPED** | S | [matrix L361](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical demand-quality metric; none — no mapping authorized (no canonical demand-quality metric) |
| sector.hospitality | `roic` | **CONFLICT** | S+M | [matrix L363](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical ROIC metric; frozen consumption doubles the value and applies RevPAR-growth bands; none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.energy | `productionGrowth` | **UNMAPPED** | S | [matrix L397](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical production-volume metric or series; none — no mapping authorized (no canonical production-volume metric or series) |
| sector.energy | `liftingCost` | **CONFLICT** | M | [matrix L398](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): IID operating metric 'EM_LIFTING_COST' in operatingMetrics.csv (calibration conflict: the canonical unit/scale/direction does not match this input); none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.energy | `roce` | **CONFLICT** | S+M | [matrix L403](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical ROCE metric; frozen consumption applies production-growth bands; none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.energy | `transitionMix` | **UNMAPPED** | S | [matrix L404](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical transition-mix metric; none — no mapping authorized (no canonical transition-mix metric) |
| sector.energy | `fcfYield` | **CONFLICT** | S+M | [matrix L405](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical FCF-yield metric; frozen consumption applies production-growth bands; none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.energy | `evEbitda` | **CONFLICT** | S+M | [matrix L406](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical EV/EBITDA metric; frozen consumption applies leverage bands; none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.utilities | `rateBaseGrowth` | **UNMAPPED** | S | [matrix L443](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical rate-base-growth metric; none — no mapping authorized (no canonical rate-base-growth metric) |
| sector.utilities | `ffoDebt` | **UNMAPPED** | S | [matrix L445](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical FFO metric; operating cash flow is not FFO; none — no mapping authorized (no canonical FFO metric; operating cash flow is not FFO) |
| sector.utilities | `omEfficiency` | **UNMAPPED** | S+M | [matrix L446](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical O&M-efficiency metric; denominator not declared; none — no mapping authorized (no canonical O&M-efficiency metric; denominator not declared) |
| sector.utilities | `saidi` | **UNMAPPED** | S | [matrix L448](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical SAIDI metric; none — no mapping authorized (no canonical SAIDI metric) |
| sector.utilities | `peRatio` | **CONFLICT** | S+M | [matrix L453](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical P/E metric; frozen consumption applies leverage bands; none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.consumer | `priceContribution` | **UNMAPPED** | S | [matrix L494](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical price/volume decomposition metric; none — no mapping authorized (no canonical price/volume decomposition metric) |
| sector.consumer | `brandLoyalty` | **UNMAPPED** | S | [matrix L495](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical brand-loyalty metric; none — no mapping authorized (no canonical brand-loyalty metric) |
| sector.consumer | `marginResilience` | **UNMAPPED** | S | [matrix L496](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical margin-resilience index; none — no mapping authorized (no canonical margin-resilience index) |
| sector.consumer | `fcfYield` | **CONFLICT** | S+M | [matrix L498](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical FCF-yield metric; frozen consumption uses revenue-growth bands; none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.consumer | `peRatio` | **CONFLICT** | S+M | [matrix L503](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical P/E metric; frozen consumption applies leverage bands; none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.consumer | `roic` | **CONFLICT** | S+M | [matrix L504](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical ROIC metric; frozen consumption applies revenue-growth bands; none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.industrials | `archetype` | **UNMAPPED** | S | [matrix L542](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — the dataset contract has no archetype field; none — no mapping authorized (the dataset contract has no archetype field) |
| sector.industrials | `evEbitda` | **UNMAPPED** | S | [matrix L546](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical EV/EBITDA metric; EV requires market data and a W07-guarded net-debt side; none — no mapping authorized (no canonical EV/EBITDA metric; EV requires market data and a W07-guarded net-debt side) |
| sector.industrials | `roce` | **UNMAPPED** | S+M | [matrix L547](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical ROCE metric; capital-employed definition is not fixed; none — no mapping authorized (no canonical ROCE metric; capital-employed definition is not fixed) |
| sector.industrials | `backlog` | **CONFLICT** | M | [matrix L548](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): IID operating metric 'IN_ORDER_BOOK' in operatingMetrics.csv (calibration conflict: the canonical unit/scale/direction does not match this input); none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.industrials | `aftermarketShare` | **UNMAPPED** | S | [matrix L550](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical aftermarket-share metric; none — no mapping authorized (no canonical aftermarket-share metric) |
| sector.industrials | `fcfYield` | **UNMAPPED** | S | [matrix L551](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical FCF-yield metric; none — no mapping authorized (no canonical FCF-yield metric) |
| sector.industrials | `orderGrowth` | **UNMAPPED** | S | [matrix L552](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical order-growth metric; none — no mapping authorized (no canonical order-growth metric) |
| sector.industrials | `projectRiskExposure` | **UNMAPPED** | S | [matrix L554](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical project-risk metric; none — no mapping authorized (no canonical project-risk metric) |
| sector.technology | `archetype` | **UNMAPPED** | S | [matrix L594](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — the dataset contract has no archetype field; none — no mapping authorized (the dataset contract has no archetype field) |
| sector.technology | `evRevenue` | **UNMAPPED** | S+M | [matrix L599](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — the field’s denominator is not declared; EV needs market data and a guarded net-debt side; none — no mapping authorized (the field’s denominator is not declared; EV needs market data and a guarded net-debt side) |
| sector.technology | `fcfYield` | **UNMAPPED** | S | [matrix L600](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical FCF-yield metric; none — no mapping authorized (no canonical FCF-yield metric) |
| sector.technology | `grossMargin` | **UNMAPPED** | S+M | [matrix L603](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical gross-margin metric and no unambiguous COGS composition; none — no mapping authorized (no canonical gross-margin metric and no unambiguous COGS composition) |
| sector.technology | `rdIntensity` | **UNMAPPED** | S | [matrix L604](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical R&D metric or line item; none — no mapping authorized (no canonical R&D metric or line item) |
| sector.technology | `customerConcentration` | **UNMAPPED** | S | [matrix L605](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical customer-concentration metric; none — no mapping authorized (no canonical customer-concentration metric) |
| sector.technology | `usageGrowth` | **UNMAPPED** | S | [matrix L607](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical usage-growth metric; none — no mapping authorized (no canonical usage-growth metric) |
| sector.telecom | `TL-002` | **CONFLICT** | M | [matrix L650](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): IID operating metric 'TL_SUBSCRIBERS' in operatingMetrics.csv (calibration conflict: the canonical unit/scale/direction does not match this input); none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.telecom | `TL-005` | **CONFLICT** | M | [matrix L653](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): assessment `buildCapitalStructure` grossDebt observation (period-aligned, declared-nil aware) and the same period’s derived EBITDA; none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.telecom | `TL-006` | **UNMAPPED** | S | [matrix L654](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical FCF-yield metric; none — no mapping authorized (no canonical FCF-yield metric) |
| sector.telecom | `TL-007` | **UNMAPPED** | S+M | [matrix L655](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical network-quality metric; the index scale is not declared; none — no mapping authorized (no canonical network-quality metric; the index scale is not declared) |
| sector.auto | `AU-001` | **UNMAPPED** | S | [matrix L683](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical production-volume line item or operating metric exists; none — no mapping authorized (no canonical production-volume line item or operating metric exists) |
| sector.auto | `AU-002` | **CONFLICT** | M | [matrix L684](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): IID operating metric 'AU_CAPACITY_UTILISATION' in operatingMetrics.csv (calibration conflict: the canonical unit/scale/direction does not match this input); none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.auto | `AU-006` | **UNMAPPED** | S | [matrix L688](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical R&D line item and no canonical operating metric; none — no mapping authorized (no canonical R&D line item and no canonical operating metric) |
| sector.auto | `AU-007` | **UNMAPPED** | S | [matrix L689](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical network-size metric; none — no mapping authorized (no canonical network-size metric) |
| sector.materials | `MM-001` | **UNMAPPED** | S | [matrix L717](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical commodity-price-index metric; none — no mapping authorized (no canonical commodity-price-index metric) |
| sector.materials | `MM-002` | **UNMAPPED** | S | [matrix L718](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical production-volume metric; none — no mapping authorized (no canonical production-volume metric) |
| sector.materials | `MM-004` | **UNMAPPED** | S+M | [matrix L720](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — no canonical ROCE metric; band basis is not declared; none — no mapping authorized (no canonical ROCE metric; band basis is not declared) |
| sector.materials | `MM-007` | **CONFLICT** | M | [matrix L723](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): IID operating metric 'MM_COST_POSITION' in operatingMetrics.csv (calibration conflict: the canonical unit/scale/direction does not match this input); none — no transformation makes the available source equal to this input’s calibrated meaning |
| sector.materials | `MM-008` | **UNMAPPED** | S | [matrix L724](W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md#7-the-matrix): none established — the field does not declare its multiple; no canonical valuation metric; none — no mapping authorized (the field does not declare its multiple; no canonical valuation metric) |

Classification counts: {'S': 36, 'M': 9, 'S+M': 17} (62 total).

## Minimum itemised PO/PA decision package

Each blocked engine/field row above is a separate decision candidate, not a batch approval. For each S row, source/evidence steward must supply exact definition, issuer/period/scope, provenance artifact + digest/location, rights/licence grant and restrictions, units/scale, validation/freshness and closed-contract compatibility. PO verifies acquisition/rights; PA decides whether a canonical contract extension is authorised. For each M row, PA must resolve the specific reproduced semantic/calibration conflict or explicitly defer it. Under the current frozen boundary no engine/threshold change is permitted; a remedy requiring one remains blocked for a separately scoped authority act. S+M requires both. Unsupported absence is not zero.

Decision log per engine/field must contain: evidence references, current versus proposed semantics, precise requested authority, affected contracts, alternative of retaining refusal, accountable PO/PA, dated decision reference, implementation scope and validation/rollback plan. Missing evidence and decisions remain PENDING; this document grants none. Source rights, cost and credential needs for new sources are unresolved, not approved. The table is the exact candidate register; it is not yet a complete approval-ready package because proposed source evidence and authority decisions do not exist here.

## Repository-local rerun constraint

`07-w10-mapping-qualify.ps1` currently emits literal authorisedInputs=53, unauthorisedInputs=62, requiredInputs=115 and a negative sufficiency check (around lines 349–363). These are a census of record, not dynamically evaluated issuer readiness. A future authorised mapping change alone cannot make this wrapper sufficient. A separately tested, fail-closed evidence-derived summary contract is needed before claiming an improved census: preserve issuer/security/portfolio/capture/revision binding, provenance and manifest verification; derive counts from authoritative qualified evidence, never HTTP 200 or operator-supplied counts. Changing constants is not a legitimate fix. No runtime code is changed by this preparation PR.

## Host execution plan (conditional, not executed)

Owner-host evidence supplied in conversation: W09 STL-06-W09-20261203T200358Z; W10 STL-07-W10-20261203T200755Z; W11 STL-09-W11-20261203T201021Z. Operator reports package PASS and manifests verified; W10 NOT SUFFICIENT; W11 REFUSAL_RECORDED with executions=[]. Arena did not inspect G: or independently verify these packages. Full report details not reproduced are not independently established.

Retain capture `28298bb7-49df-4247-9eab-b5991216a75d`, portfolioRevision 5. Re-capture only if selected revision changes or capture validation fails (W11 runbook §18). Before rerun, operator must verify selected latest Step-06 remains that capture/revision and preserve prior packages. W10 AsOf is actual operator UTC run date, not a fabricated future date; frozen W11 dataset basis remains its runbook default 2024-06-30.

```powershell
Set-Location C:\tmp\iips-review-recovered\tools\windows\snapshot-to-live
powershell.exe -NoExit -ExecutionPolicy Bypass -File .\07-w10-mapping-qualify.ps1 -AsOf ((Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')) -CaptureId 28298bb7-49df-4247-9eab-b5991216a75d -PortfolioRevision 5
```

This command may record another negative verdict today; defer until evidence/implementation changes warrant a rerun. It is not an authorisation operation.

W11 actual prerequisites are authoritative in [runbook 10](../snapshot-to-live-runbooks/10-W11.md) §§3/5/6/11/15: latest PASS, manifest-verified packages 02-W03,04-W06,05-W05,06-W09,07-W10; exact capture + matching sanitized summary, unique INFY row and issuer/security/portfolio binding; successful exact qualify response; bound W10 authorisedInputs >= requiredInputs; installed platform dependencies; suite/runner exit zero and strict complete actual-report checks. A 2xx response or aggregate structural count is not issuer qualification. Do not run while NOT SUFFICIENT. W05 remains COMPLETE/ACCEPTED §16.383: no reopen or rerun is authorised or proposed. Verify existing required packages; if the actual-mode package gate cannot be met, stop and seek owner disposition rather than rerun W05.

Only AFTER all gates are demonstrably met, the authoritative opt-in command is:

```powershell
powershell.exe -NoExit -ExecutionPolicy Bypass -File .\09-w11-execution.ps1 -AttemptActualExecution
```

## Owners, dependencies and critical path

- PO/PA (@ramkivs accountable): item-level source/rights and methodology decisions; no blanket 62-input approval.
- IRR implementer (Arena/local repo): investigate legitimate evidence/qualification defects, propose evidence-derived W10 summary with tests only after its authoritative input contract is settled; PR review, no automatic merge.
- Windows operator: private exact capture and upstream package verification, W10 rerun and gated W11 actual command; no credentials/private capture publication.
- W03/B02: bounded inventory COMPLETE per tracker §16.385, actual-data acceptance review remains owner act. Existing evidence must be checked for the selected execution; W04 census is not a substitute for W03.
- IPD counterpart: [PR #261](https://github.com/ramkivs/iips-production-market-data/pull/261), MERGED as `e7f2794262e66b8575a5e9549b783aececbecd81`; [issue #254](https://github.com/ramkivs/iips-production-market-data/issues/254), CLOSED completed. The [Principal closure record](https://github.com/ramkivs/iips-production-market-data/issues/254#issuecomment-7423831461) records the deployment-scoped dispositions, also published in IPD `docs/integration/IPD-LIMITATION-B-C-PRINCIPAL-RISK-ACCEPTANCE-AND-CLOSURE-2026-12-04.md` at that merge commit.
- Exact IPD dispositions: **B ACCEPTED AND CLOSED — LOCAL SINGLE-USER NON-PRODUCTION SCOPE**; **C ACCEPTED AND CLOSED — INTERIM ARTIFACT PROVENANCE — LOCAL SINGLE-USER NON-PRODUCTION SCOPE**. These are Principal residual-risk acceptances for the current personal Windows laptop, not technical remediation. B technical result remains **NOT_CLOSED** (DACL check failed); C technical result remains **PASS — INTERIM**, `bindsRunningProcess: false`, operator-attested, not cryptographic attestation or `ipdBuildOnWire`. Host evidence remains operator-reported, not independently inspected by Arena. The acceptance is void outside the declared deployment; restrictive-DACL requirements for expanded deployments remain.
- This completed IPD dependency disposition does **not** authorise or resolve any of the 62 W10 inputs, establish W10 sufficiency, authorise W11 actual execution, or grant W11 acceptance. IRR owns the remaining input/qualification and execution gates.
- Principal: formal W11 acceptance after required actual-data/IPD evidence; refusal PASS is not acceptance. W09/W10 technical PASS is not qualification sufficiency.
- Critical path: evidence and per-item authority → governed contract/mapping implementation + validated evidence-derived summary → sufficient capture-bound W10 → actual W11 → acceptance review. IPD B/C is dispositioned by the scoped acceptance above, not by full technical closure. W11 remains **OPEN**; no W10/W11 execution was performed for this documentation change. W14 W11 leg remains blocked; W20 θM remains a separate unresolved gate.

## Full 115-input authoritative required inventory

| Engine | Field | Mapping status | Matrix line |
|---|---|---|---|
| sector.banking | `BM-001` | **DERIVED** | 215 |
| sector.banking | `BM-002` | **DERIVED** | 216 |
| sector.banking | `BM-003` | **MAPPED** | 217 |
| sector.banking | `BM-004` | **MAPPED** | 218 |
| sector.banking | `BM-005` | **MAPPED** | 219 |
| sector.banking | `BM-006` | **MAPPED** | 220 |
| sector.banking | `BM-014` | **MAPPED** | 221 |
| sector.banking | `BM-015` | **MAPPED** | 222 |
| sector.insurance | `IM-001` | **MAPPED** | 245 |
| sector.insurance | `IM-002` | **MAPPED** | 246 |
| sector.insurance | `IM-003` | **UNMAPPED** | 247 |
| sector.insurance | `IM-004` | **CONFLICT** | 248 |
| sector.insurance | `IM-005` | **MAPPED** | 249 |
| sector.insurance | `IM-007` | **UNMAPPED** | 251 |
| sector.capital-markets | `CM-001` | **CONFLICT** | 277 |
| sector.capital-markets | `CM-002` | **UNMAPPED** | 278 |
| sector.capital-markets | `CM-004` | **MAPPED** | 280 |
| sector.capital-markets | `CM-005` | **UNMAPPED** | 281 |
| sector.capital-markets | `CM-006` | **UNMAPPED** | 282 |
| sector.healthcare | `HC-001` | **MAPPED** | 311 |
| sector.healthcare | `HC-004` | **DERIVED** | 314 |
| sector.healthcare | `HC-007` | **CONFLICT** | 317 |
| sector.healthcare | `HC-012` | **UNMAPPED** | 322 |
| sector.healthcare | `qualityFlag` | **UNMAPPED** | 323 |
| sector.hospitality | `businessModel` | **UNMAPPED** | 353 |
| sector.hospitality | `occupancy` | **MAPPED** | 354 |
| sector.hospitality | `revpar` | **MAPPED** | 356 |
| sector.hospitality | `revparGrowth` | **UNMAPPED** | 357 |
| sector.hospitality | `gopMargin` | **UNMAPPED** | 358 |
| sector.hospitality | `ebitdaMargin` | **CONFLICT** | 359 |
| sector.hospitality | `feeMix` | **UNMAPPED** | 360 |
| sector.hospitality | `demandQualityMix` | **UNMAPPED** | 361 |
| sector.hospitality | `debtEbitda` | **DERIVED** | 362 |
| sector.hospitality | `roic` | **CONFLICT** | 363 |
| sector.energy | `segment` | **MAPPED** | 395 |
| sector.energy | `productionGrowth` | **UNMAPPED** | 397 |
| sector.energy | `liftingCost` | **CONFLICT** | 398 |
| sector.energy | `reserveReplacement` | **MAPPED** | 399 |
| sector.energy | `ebitdaMargin` | **DERIVED** | 400 |
| sector.energy | `debtEbitda` | **DERIVED** | 402 |
| sector.energy | `roce` | **CONFLICT** | 403 |
| sector.energy | `transitionMix` | **UNMAPPED** | 404 |
| sector.energy | `fcfYield` | **CONFLICT** | 405 |
| sector.energy | `evEbitda` | **CONFLICT** | 406 |
| sector.utilities | `segment` | **MAPPED** | 441 |
| sector.utilities | `rateBaseGrowth` | **UNMAPPED** | 443 |
| sector.utilities | `ffoDebt` | **UNMAPPED** | 445 |
| sector.utilities | `omEfficiency` | **UNMAPPED** | 446 |
| sector.utilities | `saidi` | **UNMAPPED** | 448 |
| sector.utilities | `ebitdaMargin` | **DERIVED** | 450 |
| sector.utilities | `debtEbitda` | **DERIVED** | 452 |
| sector.utilities | `peRatio` | **CONFLICT** | 453 |
| sector.consumer | `segment` | **MAPPED** | 491 |
| sector.consumer | `revenueGrowth` | **DERIVED** | 493 |
| sector.consumer | `priceContribution` | **UNMAPPED** | 494 |
| sector.consumer | `brandLoyalty` | **UNMAPPED** | 495 |
| sector.consumer | `marginResilience` | **UNMAPPED** | 496 |
| sector.consumer | `fcfYield` | **CONFLICT** | 498 |
| sector.consumer | `ebitdaMargin` | **DERIVED** | 501 |
| sector.consumer | `debtEbitda` | **DERIVED** | 502 |
| sector.consumer | `peRatio` | **CONFLICT** | 503 |
| sector.consumer | `roic` | **CONFLICT** | 504 |
| sector.industrials | `subsegment` | **MAPPED** | 541 |
| sector.industrials | `archetype` | **UNMAPPED** | 542 |
| sector.industrials | `ebitdaMargin` | **DERIVED** | 543 |
| sector.industrials | `revenueGrowth` | **DERIVED** | 544 |
| sector.industrials | `debtEbitda` | **DERIVED** | 545 |
| sector.industrials | `evEbitda` | **UNMAPPED** | 546 |
| sector.industrials | `roce` | **UNMAPPED** | 547 |
| sector.industrials | `backlog` | **CONFLICT** | 548 |
| sector.industrials | `bookToBill` | **MAPPED** | 549 |
| sector.industrials | `aftermarketShare` | **UNMAPPED** | 550 |
| sector.industrials | `fcfYield` | **UNMAPPED** | 551 |
| sector.industrials | `orderGrowth` | **UNMAPPED** | 552 |
| sector.industrials | `operatingMargin` | **DERIVED** | 553 |
| sector.industrials | `projectRiskExposure` | **UNMAPPED** | 554 |
| sector.technology | `subsegment` | **MAPPED** | 591 |
| sector.technology | `archetype` | **UNMAPPED** | 594 |
| sector.technology | `ebitdaMargin` | **DERIVED** | 596 |
| sector.technology | `revenueGrowth` | **DERIVED** | 597 |
| sector.technology | `debtEbitda` | **DERIVED** | 598 |
| sector.technology | `evRevenue` | **UNMAPPED** | 599 |
| sector.technology | `fcfYield` | **UNMAPPED** | 600 |
| sector.technology | `recurringRevenuePct` | **MAPPED** | 601 |
| sector.technology | `nrr` | **MAPPED** | 602 |
| sector.technology | `grossMargin` | **UNMAPPED** | 603 |
| sector.technology | `rdIntensity` | **UNMAPPED** | 604 |
| sector.technology | `customerConcentration` | **UNMAPPED** | 605 |
| sector.technology | `capexIntensity` | **DERIVED** | 606 |
| sector.technology | `usageGrowth` | **UNMAPPED** | 607 |
| sector.telecom | `TL-001` | **MAPPED** | 649 |
| sector.telecom | `TL-002` | **CONFLICT** | 650 |
| sector.telecom | `TL-003` | **DERIVED** | 651 |
| sector.telecom | `TL-004` | **DERIVED** | 652 |
| sector.telecom | `TL-005` | **CONFLICT** | 653 |
| sector.telecom | `TL-006` | **UNMAPPED** | 654 |
| sector.telecom | `TL-007` | **UNMAPPED** | 655 |
| sector.telecom | `TL-008` | **DERIVED** | 656 |
| sector.auto | `AU-001` | **UNMAPPED** | 683 |
| sector.auto | `AU-002` | **CONFLICT** | 684 |
| sector.auto | `AU-003` | **DERIVED** | 685 |
| sector.auto | `AU-004` | **DERIVED** | 686 |
| sector.auto | `AU-005` | **MAPPED** | 687 |
| sector.auto | `AU-006` | **UNMAPPED** | 688 |
| sector.auto | `AU-007` | **UNMAPPED** | 689 |
| sector.auto | `AU-008` | **DERIVED** | 690 |
| sector.materials | `MM-001` | **UNMAPPED** | 717 |
| sector.materials | `MM-002` | **UNMAPPED** | 718 |
| sector.materials | `MM-003` | **DERIVED** | 719 |
| sector.materials | `MM-004` | **UNMAPPED** | 720 |
| sector.materials | `MM-005` | **DERIVED** | 721 |
| sector.materials | `MM-006` | **MAPPED** | 722 |
| sector.materials | `MM-007` | **CONFLICT** | 723 |
| sector.materials | `MM-008` | **UNMAPPED** | 724 |
| sector.materials | `subsegment` | **MAPPED** | 725 |
