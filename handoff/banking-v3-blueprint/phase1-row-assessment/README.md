# Phase 1 row evidence explorer

Open `index.html` locally. Filter by bank, quarter or input, and expand a row for its individual evidence, dates, checks and outstanding review. `assessment.json` is the detailed machine-readable export; `assessment.csv` is a flatter extract. This is a review aid, not a scorer, qualification decision or a replacement for the source documents.

The 192 rows preserve the existing input review: 160 numerical reported leads, 16 ambiguous and 16 missing. The script independently checks local file hashes, PDF page bounds, exact-key matches to the provenance backfill, simple numeric checks, and pair ordering where scopes are reported alike. Hash/page matches establish byte consistency and that a page exists, **not** that the claimed value or basis is correct. A filename-correlated release asset and its declared hash are compared separately; matching metadata is not a verified filing attachment or independent authentication. The 16 market candidate values remain unpopulated. Exported Windows rows and third-party references are shown as claims, not exchange-certified closes. No calculation converts them into inputs.

The 23 publication-date matches are operator/backfill claims matched on bank, quarter, field, PDF path and page; they are not verified publication or retrieval events. Both the stated 2026-12-24 ceiling and the historical 2026-12-13 pilot comparison are shown separately. Some earlier review notes describe dates differently; do not use their narrative alone to infer that a source existed at either cutoff. A disclosure date, a locally consistent hash and a later capture do not prove the document was available or captured at the historical pilot. Future-dated or incorrectly recorded claims should be resolved against independent sources before use.

**Important limitation:** `candidate_eligible: false` means nothing has been promoted by this review. Common flags mark scope, basis and authentication as *not adjudicated*, not independently proven false for every row. They cannot support a claim that every numerical lead fails the full contract. Review the source content and establish filing-to-document provenance, scope, period, basis and timing individually before any admission. Missing and ambiguous values remain withheld for their own stated reasons. AU Pillar III leads lack locally verified raw PDF bytes and physical-page locators; SBI and other missing inputs remain missing. Pair-order checks do not establish comparable bases. A targeted Windows export is now linked; the full store and source capture blobs were not independently accessed.

Reproduce from the repository root using Python 3 and `pypdf` (for example `python -m pip install pypdf`), writing to a **new** output directory:

```sh
python handoff/banking-v3-blueprint/local-sidecar/phase1_row_assessment.py \
  --repo . --output /tmp/banking-assessment
PYTHONPATH=handoff/banking-v3-blueprint/local-sidecar python -m unittest discover \
  -s handoff/banking-v3-blueprint/local-sidecar -p 'test_phase1*.py'
```

The output directory must not already exist; this avoids overwriting an earlier review. Only the financial and market observations present in the review are assessed; the four-bank, four-quarter coverage here does not constitute approval of four comparable quarters or proof of the required distinct archetypes. No scoring, routing, adapters, qualification gates or Phase 2 data are changed.

## ICICI exchange-text cross-check and date warning

Fourteen ICICI Q1/Q2 leads have additional, row-specific semantic corroboration against an exchange-hosted presentation. See `../PHASE-1-ICICI-EXCHANGE-TEXT-REVIEW.md` and the expandable row details. This verifies neither the exchange PDF's bytes nor an attachment-to-local-hash join. It resolves some reported labels, periods and bases, not overall eligibility.

The review date is **2026-12-13**, whereas the supplied 2026-12-24 study ceiling is still in the future. Intake run claims after the review date are explicitly flagged and cannot establish completed past captures; the later-dated release claims likewise require independent date reconciliation. Earlier statements treating December 24 or 28 as already elapsed should not be relied on. The pilot date is a calendar date and does not by itself establish an intraday cutoff.

The subsequent `../PHASE-1-ALL-ROWS-SOURCE-PASS.md` describes the all-row token checks, 65 additional issuer/exchange text corroborations, individually evaluated evidence states, and why no study as-of is established. `PASS` for text-derived period, scope or definition refers to the independently cited text and does not assert that those source bytes match the local file. Page token checks do not prove that a number belongs to the correct row or column. Use the field-specific notes and gate results together.

The four Q4FY26 `marketClose` rows now also display independently compared BSE parsed-text references. See `../PHASE-1-BSE-CLOSE-REVIEW.md` for provenance, venue distinctions and eligibility limitations. These are not admitted closes.

A separate common BSE snapshot reference dated 2026-12-11 is linked to all 16 quarterly market rows; it is four prices repeated as review context, not 16 observations or point-in-time quarter prices. See `../PHASE-1-COMMON-SNAPSHOT-REVIEW.md`.

Eleven issuer-hosted share-count component leads are shown on selected BVPS rows. They are not proven denominators. See `../PHASE-1-ISSUER-SHARE-COUNT-REVIEW.md`.

For a fail-closed, review-only way to acquire and compare the 14 NSE candidate attachment bodies on a network-enabled machine, see `../PHASE-1-PROVENANCE-RECEIPTS.md`. This tool does not authenticate filing links or past capture.

Operator-supplied NSE receipt claims now link to 69 rows; see `../PHASE-1-NSE-RECEIPTS-REVIEW.md`. The three mismatched PDF bodies were subsequently supplied and hash-checked; the other remote bodies and claimed clock are not independently verified. No admission gate changes.

Three different-byte candidate comparisons are linked to 17 rows. The PDF bodies were subsequently supplied; direct same-extractor comparison and the 52 exported Windows close claims are detailed in `../PHASE-1-WINDOWS-EVIDENCE-REVIEW.md`. No candidate was admitted.

The HDFC Q4 artifact review is available in the explorer's top-level disposition panel and on HDFC Q4 rows. The presentation gap is resolved at the artifact-identification level only; neither PDF is admitted. Q4/Q2 BVPS comparison and fail-closed HDFC market-coverage flags are review-only; see `../PHASE-1-HDFC-Q4-ARTIFACT-REVIEW.md`.

The FY26 annual reports on `evidence/banking-ar-intake-raw` have been indexed as unadmitted Q4 BVPS contexts for all four banks. SBI’s ₹512.31 is contextual evidence, not a populated candidate value. See `../PHASE-1-BANKING-FY26-ANNUAL-REVIEW.md`.

All 16 BVPS rows have a separate source-check block; 12 have a cited local page and token check, while SBI's four joined values remain missing. See `../PHASE-1-QUARTERLY-BVPS-SOURCE-AUDIT.md`. Token matches are not column, scope or provenance proof.

The 160 non-BVPS/non-price rows include inline review-only field definitions and issuer-specific caveats; see `../PHASE-1-FIELD-DEFINITIONS-ONE-PASS.md`. No gate or input was altered.
