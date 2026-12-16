# Consumer staged batch — focused page findings

**Status: partial candidate review; E-06 NOT ENTERED; existing pool remains 14 observations, 43 local values and 3/7 provisional crossings.** No new observations, seals, freeze or gate/state changes. The uploaded page-extract report SHA-256 is `fc2e95e093307bac502c7df13de2f9b0ac12a7041a5aedc87ac80977a88e99ee`. Its 13 source metadata entries and 64 page selections match the embedded manifest. The Windows extractor rehashed the source bytes; Arena inspected the extracted text and coordinates, not the original PDFs. Source interpretation and independent input audit remain unfinished.

## P/E — newly identified candidates, neither yet admitted

**Emami FY25 + 2025-05-30 BSE close: 31.617057× arithmetic candidate.**

- FY25 consolidated P&L, annual-report PDF p305, owners' profit **₹80,646.81 lakh**, i.e. ₹806.4681 crore; audited statement dated 16 May 2025.
- Annual-report PDF p340 gives **436,500,000** equity shares at 31 March 2025; May 16 exchange-results cover p1 separately declares ₹2 dividend on 436,500,000 shares, confirming a same count on that date.
- The staged BSE report's 30 May row matches symbol `EMAMILTD`, ISIN `INE548C01032`, close **₹584.15**. Raw arithmetic: ₹25,498.1475 crore / ₹806.4681 crore = **31.617057×**, below 32×. This is a new material lead and differs from the user-reported preliminary screen; no cause for the discrepancy is assumed.
- Important availability issue: the annual report was published after the May price. The 16 May results cover says audited consolidated results were approved and enclosed, but the focused extraction mistakenly selected only pages 1–8 and missed the consolidated financial results table. The actual pre-price filing's owners' profit must be read and reconciled before using the annual-report number as information known on 30 May. This omission is our extraction-plan error, not a missing filing.
- The previously saved `nse_actions.csv` (raw SHA `0f2ff46d3697d4cd2f3e3dc4607d2b7ec0635e85d8506c7ec5315764e5f9bf69`) includes Emami's 22 May ₹2 dividend; its completeness and action coverage for 31 March–30 May need to be established. Historical buybacks in AR p341 ended before the assessment period. Confirm no unadjusted intervening share-changing action, correct security/class, fresh filing/price and source eligibility; then exercise `PE_RATIO_X` against a provenance-linked record. A dividend alone should not be invented as a share adjustment. At 31.62× the cushion to 32× is small, so especially avoid treating rounded results or stale shares as exact.

**ITC FY25 + 2025-05-30 BSE close: 15.050814× arithmetic candidate.**

- AR p251/298 reports ₹34,746.63 crore FY25 consolidated profit attributable to owners (total operations); p287 shows 12,514,119,781 closing ordinary shares. Staged BSE row identifies ITC, ISIN `INE154A01025`, price ₹417.90. Computed market cap ₹522,965.065648 crore / ₹34,746.63 crore = **15.050814×**.
- The annual report itself is later than 30 May; the 22 May audited-results cover says consolidated results were released, but extraction again selected only results pp1–8, which include standalone results, **not the consolidated table**. The time-eligible consolidated owners' profit and closing share count require direct verification against the May filing. Corporate actions and the Consumer classification remain unresolved. The total owners' profit includes a large discontinued-operation/demerger component; p251 shows a ₹15,016.01 crore total discontinued profit and p8 of the May filing relates to standalone cash flows, not a consolidated breakdown. Document the effect; do not silently substitute continuing profit or assume the transaction may be ignored. P/E uses as-filed owners' earnings under the existing contract, but the specific scope/classification and price/share basis must be evaluated.
- These two candidates do **not** overturn the user's pre-screen as an established finding until the different bases, dates and documents are reconciled. They merit targeted verification, not immediate gate counting.

## Godrej Consumer FY24 leverage

Consolidated AR pp469–470 / 515–516 show: current borrowings ₹3,154.64 crore, lease liabilities ₹35.83 + ₹31.73 crore, non-current borrowings and current maturities presented as dashes; PBT ₹198.23 crore, finance ₹296.37 crore and D&A ₹240.96 crore. A PBT-plus-finance-plus-D&A proxy is ₹735.56 crore, so partial-component scenario ₹3,222.20 / ₹735.56 = **4.380608×**. It is not W07 gross debt while the two dash components have not been bound to an admissible explicit nil disclosure. Note 24's visible components ₹3.88 + ₹3,150.77 = ₹3,154.65, whereas the printed total is ₹3,154.64: a ₹0.01 crore discrepancy that cannot be silently corrected. The 2024 P&L includes exceptional items net **−₹2,476.86 crore**; EBITDA proxy therefore includes that effect under the stated arithmetic. Review scope and treatment; neither replacing it with pre-exceptional EBITDA nor treating dashes as zeros is permitted without basis.

## Emami resilience

The extracted FY22–FY25 consolidated statements give margins **32.200665%, 27.136319%, 27.576574%, 28.389608%**, if all three printed D&A rows are summed as D&A. `FieldResolver` replay gives **0.930629**. FY23's comparative FY22 revenue is 318,722.28 lakh, versus the original FY22 statement's 319,203.28 lakh; the second scenario gives **0.929947**, not <0.8. FY23/FY24 statements label a line **amortisation and impairment**; inclusion of an unspecified impairment as canonical D&A has not been established. Thus these are sensitivities, not admissible values or a completed source audit. Source files p207, p250, p287 and p305 respectively; years use INR lakh consistently.

## Godrej price contribution

FY24 results release PDF p3 explicitly says **consolidated organic volume +7%** and **consolidated reported revenue +6%**. They are the same annual consolidated entity but not necessarily the same growth basis (organic vs reported), so do not treat them as a matching pair without reconciliation. Even naïvely combining 6% and 7% would be negative, not an above-30% crossing.

## Next technical checks (no new acquisition)

Read the missing consolidated result pages in the already archived 16 May Emami and 22 May ITC releases, verify date-appropriate owners' profits and equity counts, and confirm action coverage to 30 May. The first extraction took only the first 8 pages; fix that locally rather than re-download or overwrite anything. Resolve Godrej's dashes and subtotal discrepancy only with source-supported facts. If a P/E candidate passes these checks, build a new local, provenance-bound Consumer observation and independently audit inputs before counting a threshold crossing. Four existing V-09 gap families remain open in the active pool; source-hash replay is not an independent audit.
