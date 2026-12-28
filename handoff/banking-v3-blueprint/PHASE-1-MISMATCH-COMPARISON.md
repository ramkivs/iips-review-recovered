# Phase 1 — compare the three mismatched PDF pairs

This review-only script reads the three different-byte candidate PDFs and `receipts.json` from the existing `G:\iips-research\phase1-nse-receipts-NEW` run, and their original intake PDFs and manifest from the repository. It verifies the hashes of both sides against the receipt and cross-checks candidate URL and intake digest claims against the manifest. It reports page counts, text-extraction availability, selected navigation terms and equal normalized text pages. It does not modify PDFs or admit an input. The report is a navigation aid, not an automatic notice/presentation classification, proof of provenance, source timing, scope or financial correctness. Graphs, scans and non-extractable text require visual review.

## Windows PowerShell

Requires Python 3.10+ and `pypdf`. The script does not access the network; if `pypdf` is not installed, install it separately (`python -m pip install pypdf`) where permitted. Save `phase1_compare_mismatched_pdfs.py` into the repository root, open PowerShell in that root and run:

```powershell
python .\phase1_compare_mismatched_pdfs.py --repo . --receipts G:\iips-research\phase1-nse-receipts-NEW --output G:\iips-research\phase1-mismatch-comparison-NEW
```

The output directory must not already exist. The tool writes `comparison.md` and `comparison.json` there. It fails rather than substituting files if receipt identities, digests, sizes or manifest claims do not match. Keep reports outside Git unless requested. Examine both versions and the actual filing link before any evidence decision; none of the three is automatically preferred.
