> **Subsequent update:** the three mismatched PDF bodies were later supplied and hash-checked; see `PHASE-1-WINDOWS-EVIDENCE-REVIEW.md`. The other receipt-linked bodies remain unprovided.

# NSE candidate receipt claims — Phase 1 blocker 1

The operator supplied `PHASE-1-NSE-SOURCE-RECEIPTS-CLAIMS.json`, describing a Windows run of the review-only downloader. The corresponding PDF bodies were **not** supplied for independent inspection. These are operator-supplied claims, not independently verified HTTP receipts, authenticated exchange publication or proof of historical possession.

The validator checks all 14 candidate URL/local-file pairs against the existing intake manifest, hashes all 14 local files independently, checks the supplied digest comparisons and refuses duplicate, missing, malformed or promoted claims. It does not validate the remote source bytes. The receipt claims HTTP success for all 14, with 11 claimed remote SHA-256 values equal to their independently hashed local intake PDFs and three different:

| Candidate document | Receipt's remote digest claim compared with local intake |
|---|---|
| HDFC Q4FY26 presentation candidate | Different |
| HDFC Q2FY27 results candidate | Different |
| ICICI Q1FY27 presentation candidate | Different |

The other 11 comprise HDFC Q3FY26 results, six SBI Q4FY26/Q1FY27/Q2FY27 results and presentations, AU Q3FY26 press release, AU Q4FY26 results and presentation, and AU Q1FY27 presentation. The 14 document claims link to **69 input rows** through the exact local path, not 69 independently captured documents. The three differences are not replacements and do not determine which document contains a desired value. The receipt also contains HTTP header and clock claims; neither proves publication, original capture, or that an announcement's attachment was the fetched file. Candidate paths had previously been correlated with NSE records across different hostnames; URL-path similarity is not an exact attachment-to-byte proof.

The supplied `clock_utc_claim` values are 2026-12-28, after both the historical pilot (2026-12-13) and the study ceiling (2026-12-24), and after the session assessment date. They are explicitly **untrusted and in conflict with the session review date**. Do not backdate them, treat them as trusted chronology, or infer that the URL or PDF existed at a prior cutoff solely from the claim. Clock reconciliation and independent filing attachment verification remain open. Later acquisition, if verified, is not historical possession.

The explorer shows these claims separately from local hash checks and publication/capture gates. No candidate is promoted, no input is substituted and no engine, scoring, routing or qualification policy is changed. Validator and row tests are local; no request for the PDFs or new upload is made by this review.
