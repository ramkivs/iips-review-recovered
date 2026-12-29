# Banking Phase 1 — intake candidate URL and NSE record reconciliation

Review-only, later-captured metadata. These are **same URL path, different host** leads, not exact URLs, not proof that either hostname resolves to the same attachment, not evidence that the candidate URL produced the local PDF, and not a publication/capture authentication. CandidateUrls were recorded for `ALREADY_PRESENT` files, so they are search leads rather than verified download provenance. No dates are admitted into the input overlay.

| Intake issuer / period / type | NSE record ID | Intake candidate URL | Claimed NSE record URL |
|---|---|---|---|
| HDFC_Bank / Q3FY26 / Results | 106499909 | https://nsearchives.nseindia.com/corporate/HDFCBANK_17012026150829_SEResultReg3017012026.pdf | https://nsearchives.nseindia.in/corporate/HDFCBANK_17012026150829_SEResultReg3017012026.pdf |
| HDFC_Bank / Q4FY26 / Presentation | 106593483 | https://nsearchives.nseindia.com/corporate/HDFCBANK_18042026153755_SE_Intimation_earningcall_presentation.pdf | https://nsearchives.nseindia.in/corporate/HDFCBANK_18042026153755_SE_Intimation_earningcall_presentation.pdf |
| HDFC_Bank / Q2FY27 / Results | 106821066 | https://nsearchives.nseindia.com/corporate/HDFCBANK_17102026135520_OutcomeofBMResults_17oct2026.pdf | https://nsearchives.nseindia.in/corporate/HDFCBANK_17102026135520_OutcomeofBMResults_17oct2026.pdf |
| ICICI_Bank / Q1FY27 / Presentation | 106702626 | https://nsearchives.nseindia.com/corporate/ICICI2022_18072026163744_NSEBSE_InvestorPresentation.pdf | https://nsearchives.nseindia.in/corporate/ICICI2022_18072026163744_NSEBSE_InvestorPresentation.pdf |
| SBI / Q4FY26 / Results | 106614424 | https://nsearchives.nseindia.com/corporate/SBIN_08052026140049_Results_Q4_080526.pdf | https://nsearchives.nseindia.in/corporate/SBIN_08052026140049_Results_Q4_080526.pdf |
| SBI / Q4FY26 / Presentation | 106614459 | https://nsearchives.nseindia.com/corporate/SBIN_08052026142836_Presentation.pdf | https://nsearchives.nseindia.in/corporate/SBIN_08052026142836_Presentation.pdf |
| SBI / Q1FY27 / Results | 106730855 | https://nsearchives.nseindia.com/corporate/SBIN_07082026134346_FR.pdf | https://nsearchives.nseindia.in/corporate/SBIN_07082026134346_FR.pdf |
| SBI / Q1FY27 / Presentation | 106730893 | https://nsearchives.nseindia.com/corporate/SBIN_07082026135619_Presentation.pdf | https://nsearchives.nseindia.in/corporate/SBIN_07082026135619_Presentation.pdf |
| SBI / Q2FY27 / Results | 106841577 | https://nsearchives.nseindia.com/corporate/SBIN_03112026134649_FR_DSC.pdf | https://nsearchives.nseindia.in/corporate/SBIN_03112026134649_FR_DSC.pdf |
| SBI / Q2FY27 / Presentation | 106841606 | https://nsearchives.nseindia.com/corporate/SBIN_03112026135925_Presentation.pdf | https://nsearchives.nseindia.in/corporate/SBIN_03112026135925_Presentation.pdf |
| AU_SFB / Q3FY26 / PressRelease | 106502331 | https://nsearchives.nseindia.com/corporate/SUMIT1_20012026172126_SE_Filing_Press_Release_Disclosure.pdf | https://nsearchives.nseindia.in/corporate/SUMIT1_20012026172126_SE_Filing_Press_Release_Disclosure.pdf |
| AU_SFB / Q4FY26 / Results | 106601197 | https://nsearchives.nseindia.com/corporate/SUMIT1_27042026162647_BM_Outcome.pdf | https://nsearchives.nseindia.in/corporate/SUMIT1_27042026162647_BM_Outcome.pdf |
| AU_SFB / Q4FY26 / Presentation | 106601221 | https://nsearchives.nseindia.com/corporate/SUMIT1_27042026163933_Investor_Presentation_Disclosure.pdf | https://nsearchives.nseindia.in/corporate/SUMIT1_27042026163933_Investor_Presentation_Disclosure.pdf |
| AU_SFB / Q1FY27 / Presentation | 106710907 | https://nsearchives.nseindia.com/corporate/AUBANK_25072026133942_Investor_Presentation_Submission.pdf | https://nsearchives.nseindia.in/corporate/AUBANK_25072026133942_Investor_Presentation_Submission.pdf |

No exact URL equality found. The 14 path-level leads require independent attachment-to-local-byte verification; a same-hash exchange-named asset also does not identify the source URL. Record classification is not validated by matching path. The separate HDFC Q2FY27 NSE-labelled presentation is a notice, not the presentation. Refer to `PHASE-1-EVIDENCE-RUN-REVIEW.md` for 15 same and 17 differing release-vs-intake hashes, and prior false positives.
