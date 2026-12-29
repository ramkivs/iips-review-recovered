# Banking V3 — approved standalone primary basis

The operator approves **standalone bank** as the primary Banking V3 research basis across accounting and regulatory metric families. Consolidated values are separately labelled context and must not silently replace standalone figures. A policy selection does not itself prove that an existing observation is standalone or comparable. The market-close observation is a listed ordinary-share price and is not a standalone/consolidated accounting figure.

## Family requirements

- **ROA and ROE:** issuer-reported discrete-quarter ratios, standalone scope, with stated average-assets/equity denominator and annualisation. Do not infer a quarter from FY/YTD values.
- **NIM:** standalone bank, reported period and annualisation, with explicitly comparable interest-earning-assets denominator and on/off-book and domestic/whole-bank scope. Total-assets NIM is not automatically an IEA NIM.
- **CASA:** standalone bank, period-end CASA deposits / total deposits, with compatible geographical and denominator scope; distinguish average CASA.
- **GNPA and NNPA:** standalone gross NPA / gross advances and net NPA / net advances. Customer-assets ratios are a distinct series.
- **CET1 and CAR:** standalone bank regulatory scope; correctly distinguish CET1 from Tier I and total CAR, with compatible RWA and profit/dividend treatment.
- **Growth:** reported year-on-year gross-advances growth, consistent period, scope and denominator; portfolio and advances-under-management series are not automatic substitutes.
- **Cost-to-income:** reported standalone-bank operating expense/income definitions and exclusions for the same period; core and total measures are not automatically interchangeable.
- **BVPS:** issuer-reported standalone common book equity per ordinary share for the same quarter end; record numerator, denominator, share class and corporate-action basis. No EPS-average-share proxy or derived replacement.
- **Close:** sourced unadjusted BSE close, same ordinary share and explicitly selected EOD/as-of policy; not an accounting-scope selection.

Reference: `PHASE-1-FIELD-DEFINITIONS-ONE-PASS.md`, `PHASE-1-BVPS-FIELD-DEFINITIONS-RECONCILIATION.md`, and `PHASE-2-UNSCORED-FILING-STUDY.md`. The issuer-reported definition must be retained; this policy does not convert one disclosed denominator into another.

## Admission boundary

This approval does not by itself qualify the 176 visible research leads or change the existing 16-cell masks. The current compiler requires a BVPS join and sets market date equal to as-of, with as-of no earlier than period end. It also requires capture no later than as-of. Therefore a holiday-adjusted 2026-03-30 close for 2026-03-31 and later-captured evidence require an explicitly reviewed revised contract and tests; accepting local operator batch claims is not a change to the existing compiler. The present code does not define an approved partial-score/masked-cell renormalisation contract. Do not silently renormalise, fill zero, use neutral 50 or route to a V1 fallback.

No score, admission, routing, calibration, frozen V1, original worklist or historical snapshot is changed by this policy. Phase 1 readiness stays false until the applicable candidate gates are explicitly satisfied or a separately reviewed new contract is adopted and evaluated. Three distinct archetypes and four comparable quarters per bank remain required for the relevant Phase 2 gate; masks must not silently be counted as complete observations.
