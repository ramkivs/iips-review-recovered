# Consumer v3 — V-10/V-12 source leads and contract triage

## Subsequent V-12 decision

The user-directed [formal V-12 disposition](CONSUMER-V3-V04-V13-ADJUDICATION-DISPOSITION.md#v-12--formal-criterion-level-disposition-version-incompatible-contracts) supersedes the proposed further decision below: neither brand loyalty nor v1 FCF yield may be directly supplied or populated using synthetic values, proxies or defaults. Shared-input comparisons are scoped component evidence, not full-composite parity.

## Status

Two Godrej Consumer Products leads have been identified for V-10; **neither is an admitted observation or a completed resolver transcript**. One is a primary-issuer factbook with an out-of-range annual effective tax rate. The other is a search-indexed quarterly loss-before-tax figure for which the original PDF could not be fetched during this check. No exact-zero PBT, unavailable-input or NIL-period case was verified. This is a focused lead search, not an exhaustive screen.

## Lead 1: positive PBT and out-of-range effective tax rate

- Issuer and period: Godrej Consumer Products, FY ended 31 March 2024. The issuer-hosted [FY2023–24 ESG factbook](https://www.godrejcp.com/uploads/GCPL_ESG_Factbook_L_1d2f8e8c19.pdf), section 5.1, reports earnings before tax **198.23**, reported taxes **758.78**, and effective tax rate **382.78%**. Its introduction says global operations are the reporting boundary unless otherwise stated. The arithmetic 758.78 / 198.23 is approximately **3.8277758**, above the resolver's allowed 1.0 upper bound.
- What this supports: a **real-source lead** for the `FIELD_OUT_OF_RANGE` branch with positive PBT, not the non-positive-PBT branch. It is not a test execution, zero/negative-PBT example, verified audited consolidated statement, or evidence of a V-10 pass.
- Remaining checks: independently obtain and archive the exact primary PDF bytes, hash and cite page numbers; corroborate its values and units against audited consolidated annual statements; confirm scope and period; identify source-backed finance cost, total equity and cash inputs needed before the resolver evaluates the rate; establish pre-cutoff publication from dated evidence; and run actual Consumer qualification with correct policy and capture the field transcript. The fetched factbook was rendered as text only by the available page tool, so its exact PDF SHA and date of public availability were not established in this pass. Do not claim the plan's source-archive or cutoff rules are satisfied.

## Lead 2: quarterly negative PBT — unverified source

A search result indexed an issuer-domain document titled *Statement of audited financial results for the quarter and year ended March 31, 2024* at `https://www.godrejindiasaarc.com/public/uploads/financial_presentation/Quarterly_Results_Q4_2024.pdf`. Its snippet labels the consolidated quarter ended 31 March 2024 PBT as **(1,684.47) crore**, while the full-year PBT is **+198.23 crore**. The page tool failed to fetch the original document. The quarterly value is therefore **an unverified search lead**, not independently established source evidence; do not represent it as an annual loss or as an executed refusal.

Before using it, obtain and hash the original source, verify its actual table, period and consolidated scope, publication/cutoff, and the required input observations; determine whether an eligible quarterly/TTM period is accepted by the actual resolver and this criterion. Do not combine a quarter's PBT with a year's finance cost, tax, equity or cash without a documented allowed period rule. If the applicable review requires annual data, find another genuinely annual negative-PBT issuer instead.

## V-12 brand-loyalty constraint: contract, not simply missing data

The current v1 `brandLoyalty` registry row in `iips-platform/src/investment/qualification/mapping.ts` is `REQUIRED`, `UNMAPPED`, source `NONE` (no canonical brand-loyalty metric). The v1 scorer directly bands the input; v3 decommissioned it. The repository's Phase-1 source dossier `W11-P1-030` describes a repeat-purchase measure or market-share stability, identifies inconsistent methodology and no viable governed statutory source, and records restrictions on paid panel sources. `W11-DW-CM007-BRAND-LOYALTY-DECOMMISSION-2026-12-04.md` and the versioned registry disposition state that no governed comparable source exists and none may be procured under the recorded constraint.

**Practical disposition:** do not procure a commercial panel, scrape a licensed source, infer a loyalty score, change the v1 registry or treat an unrelated voluntary metric as an approved replacement. A possible public voluntary repeat-purchase disclosure is only a lead until its definition, scope, rights, timing and compatibility are assessed **and** the existing no-source/no-procurement restriction is explicitly reconciled by an authorized contract decision. The scorer accepting a number directly does not make the qualifier's `UNMAPPED` field eligible. Given that all 14 frozen records lack brand loyalty and FCF yield plus other fields, the existing unchanged-input v1 comparison remains unavailable and is not evidence of inflation.

The criterion-level contract disposition has now been recorded in the linked disposition note. Scoped shared-input verification remains to be assembled; the original frozen-set composite comparison remains unavailable. This source-leads note does not alter the criterion or grant an exception.

## Search and reproducibility limits

On 2026-12-13, searched web-indexed material for consolidated Consumer loss-before-tax and issuer FY2024 tax data, then fetched and read the factbook through the page tool. The annual board-report and quarterly-results PDFs at `godrejindiasaarc.com` returned fetch failures in this environment; their search snippets are leads only. The factbook's page-tool text is not the PDF bytes and is not a substitute for an archived, hashed primary source. No new dataset, scorer, gate or registry artifacts were written; no source lead was admitted. The cohort plan's original information cutoff and independent audit rules remain in force.
