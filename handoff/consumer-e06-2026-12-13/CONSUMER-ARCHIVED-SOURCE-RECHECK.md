> **Update:** Direct group-level classification evidence for Avenue and Jubilant has now been located. See [original-PDF admission findings](CONSUMER-ORIGINAL-PDF-ADMISSION-FINDINGS.md).

# Consumer E-06 — evidence branch received and source rows rechecked

The user supplied evidence branch `evidence/consumer-e06-2026-12-13`, commit `b7359b0b09c171a611e42b9604bf33d41b7528a3`. It was fetched without switching the Arena working branch. All **30 archived PDFs** were read directly from the Git commit and matched the existing recorded SHA-256 values. The two CSVs were already in the workspace and verified in the earlier source inventory. This establishes byte identity against the existing pins, not independent authorship or source admissibility.

A separate direct-PDF pass using PyMuPDF read the actual consolidated P&L pages for the proposed four-record sample and the HUL growth presentation. Decimal calculations from those rows agree with all **nine candidate metric values**; eight are direct P&L row-and-arithmetic matches, and the ninth (HUL FY26 price contribution) remains **conditional** on the scope and precision of the displayed 5%/4% figures. Dabur's displayed year-on-year comparative rows match across the four FY23–FY26 statements. These are actual original-PDF row checks, not merely replays of the previously supplied text extracts.

| Record | PDF-page checks | Results |
|---|---|---|
| Avenue FY25 | Annual report PDF p196 | EBITDA margin 7.7691905310% matches |
| Dabur FY25 | FY23 p355, FY24 p411, FY25 p346 | EBITDA margin 22.8207391653%, growth 1.2824884856%, resilience 0.9887804305 match |
| Dabur FY26 | Same plus FY26 p412 | EBITDA margin 23.0035542734%, growth 5.0105507483%, resilience 0.9900673993 match |
| HUL FY26 | Annual report p184; results presentation p6 | EBITDA margin 24.1282496743% matches; 20% residual matches printed rates, conditionally |

Original Avenue p201 was also read: it identifies the holding company as primarily engaged in organised retail and defines the group as holding company plus subsidiaries. Original Jubilant p106 describes the consolidated Group's Domino's position; the previously disputed p79 does not establish the Group's primary activity. These are source findings, not an automatic admission of either classification. The existing HUL FY25 restatement difference is not silently changed by these sample checks.

The sample was proposed after exploratory reviews, the input denominator and eligible lookback are not settled, and full classification, timing, no-estimate and missing-field dispositions have not been verified for the population. The row checks do not constitute four completed record audits, a 100% independent audit agreement or a freeze. **E-06 remains NOT ENTERED.** The receipt of the PDFs removes the prior source-byte access blocker, not the other evidence or implementation work.

`scripts/consumer_archived_sample_recheck.py` fetches blobs from the pinned Git commit, verifies all PDF hashes, reads seven PDF pages directly, checks row labels/year comparatives and independently calculates the nine metrics. Run after the evidence commit is fetched and PyMuPDF is installed: `python -B scripts/consumer_archived_sample_recheck.py`. It writes JSON to stdout. Two tests passed, including refusal of modified source bytes. Local temporary PDF copies and PyMuPDF installation are in excluded `.cache`; the 615 MiB source archive was not duplicated into this working branch.
