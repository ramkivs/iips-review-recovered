# Primary-source methodology investigation — P2

## New issuer evidence: historical annualisation and asset-based NIM

1. The bank's [Q1 FY24 earnings presentation](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/financial-results/2023-2024/quarter-1/q1fy24-earnings-presentation.pdf), executive summary, explicitly calls its **June 2023 standalone RoA 2.1% and RoE 17.3% “annualised”**. This establishes how the issuer labelled those **historical** returns. It is not a definition of Q2 FY27 returns and does not identify the exact annualisation factor, average sampling frequency, or equity components. The 1 July 2023 merger further limits assuming unchanged methodology across periods.
2. The issuer's [FY26 integrated annual report](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/annual-reports/2025-26/reports/HDFC_Bank_IR26.pdf), MD & CEO message, describes **FY26 NIM 3.34% as a percentage of average assets**. That is annual total-assets NIM, not proof of how Q2 FY27 IEA-NIM's average or annualisation was calculated.
3. The [Q2 FY27 presentation](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/about-us/financial-results/2026-2027/quarter-2/q2fy27-earnings-presentation.pdf) reports standalone RoA 1.78% and RoE 13.5% for the quarter, but the retrieved passages do **not** state the exact return numerator, average calculation or annualisation convention. The [quarterly standalone filing](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/about-us/financial-results/2026-2027/quarter-2/financial-results-for-the-quarter-ended-sep-30-2026.pdf) expressly labels its 0.45% average-assets RoA **not annualized**. These figures are not interchangeable. Do not multiply a rounded 0.45% to manufacture the more precise presentation metric.

All three are issuer-site web text extracts, not independently byte-pinned/historically available or licensed ingested inputs. Historical labelling is useful context, **not sufficient proof of current method**; no input, score or policy is approved. HDFC Bank's subsidiary HDB Financial Services' separate ROE definitions must not be attributed to the bank.

## RBI NPA arithmetic — a more precise finding

The [RBI Commercial Banks directions, previous version updated July 1, 2026](https://www.rbi.org.in/Scripts/NotificationPreVersion.aspx?id=13146&Histid=274) direct banks to use [Annex I](https://rbidocs.rbi.org.in/rdocs/content/pdfs/164MD27012026_ANN1.pdf). The Annex gives gross advances = standard advances + gross NPAs; gross ratio = gross NPAs / gross advances; net advances = gross advances less the listed deductions (i)–(v); net NPAs = gross NPAs less the **same listed deductions**; net ratio = net NPAs / net advances. The source is the version linked from RBI's July 2026 archive, before the September quarter end; this extract has not been independently byte-pinned, and application, rounding and specific bank reconciliation still require review.

For the algebraic domain **0 ≤ D ≤ G ≤ A and A − D > 0**, where A is gross advances, G gross NPAs and D the same deduction on both, the difference is:

`G/A − (G−D)/(A−D) = D(A−G) / [A(A−D)] ≥ 0`.

Thus NNPA ratio ≤ GNPA ratio **under those explicit aligned assumptions**, even though the denominators differ. Different denominators alone do **not** disprove the inequality. Monotone rounding at a common precision preserves the ordering. This strengthens the rationale for the candidate check and corrects the earlier incomplete explanation that merely pointed to different denominators. It does not establish that a given vendor's data, an HDFC input or a differently scoped/defined ratio actually meets the assumptions; mismatched precision, definitions, dates or scopes still require verification and owner review. No production rule was changed and no automatic approval follows.

`test_p2_rbi_npa_math.py` checks the equality and order across a small exhaustive fictional integer domain, a common-rounding example, a zero-denominator refusal and a deliberately mismatched-deduction example. The last is **only a mathematical counterexample to applying the proof when assumptions differ**, not a claim of regulatory compliance or a real bank scenario. Four math tests and nine EOD-contract tests pass.

The historical [RBI 2009 circular](https://www.rbi.org.in/scripts/BS_CircularIndexDisplay.aspx?Id=5290) had additional listed deduction items and must not be silently used as the September 2026 formulation. Historical or other-jurisdiction definitions cannot substitute for the specific as-of reporting framework.

## Remaining independent work

Find primary-source Q2 FY27 return and IEA-NIM exact formulas or other authoritative, time-aligned evidence; verify as-filed source availability, original-versus-revised history and permitted uses; obtain appropriately authorized source coverage. Any source/policy/activation decision stays separate from this investigation. Existing user-provided PAT and NIM visual checks are resolved; no new images are needed for those checks.
