> **Update:** The critical-segment rule is now an opt-in versioned review-snapshot policy; see [implementation](CONSUMER-VERSIONED-CRITICAL-SAMPLE.md). Legacy snapshots remain unchanged.

# Critical-segment sample and focused source extraction

**E-06 remains NOT ENTERED.** No selected dataset, gate change, source-audit pass or freeze is claimed.

## Sample blind spot addressed in code

`proposeConsumerCriticalSegmentSample` extends, without replacing or dropping anything from, the previous deterministic sampler: it also includes every record that is the sole representative of its provisional segment. It is a **new optional proposal**, not a precommitted audit or a change to existing snapshot-builder sampling. On the pinned 14-record pool it yields **10 records**, adding only Jubilant FY25 to the prior nine. The classifications themselves remain provisional. Choose and pin a sampling rule only for the actual selected population before audit.

The generated `consumer-critical-sample-proposal.json` is explicitly not gate-counted. Existing ledger and nine-record sample remain historical and unchanged. The augmentation must not be substituted into an already pinned snapshot; existing snapshot builder and transcript checker still use the original rule.

## Why a small archive extraction is necessary

The existing 20-document extract does not include the source prose for Avenue p201, Jubilant p79, or HUL FY25 annual-report p371. The local scan stores keyword coordinates, not contextual prose. The PDFs themselves exist only on the Windows archive. These precise pages are needed to progress classification, HUL source identity/perimeter, and Jubilant's continuing/total scope; asking for more PDFs would be unnecessary.

`consumer_critical_pages.py` reads **only five already pinned archive PDFs**, verifies their SHA-256 against the existing manifest before reading, extracts 13 fixed pages plus selected matching pages for HUL FY23 discontinued operations and its FY25 results release, and reports missing/failed documents instead of silently substituting. Dynamic search extracts at most 12 extra hits per scanned document and explicitly flags truncation. Full text and coordinates are produced for checking the page layout, not as an audit conclusion. The output is placed outside the archive and existing output is never overwritten. The script does not verify independent source interpretation, source publication time, or complete share-action history.

Fixed source pages: Avenue FY25 p201; Jubilant FY25 pp75,79,104–106; HUL FY25 annual report pp1,2,371; HUL FY23 annual report p141; HUL FY25 results pp1,2. Extra page searches are limited to the latter two HUL documents. PDF page numbers, not necessarily printed page numbers.

The script is served by the existing **port 8765** download preview. Its SHA-256 is `089bc7c98cb7636a09af2d59914e7d4be94573ad18c3a9fe89dc904ef2d7b288`. It requires the same PyMuPDF dependency as the prior extractor. Run against the existing `consumer_e04\docs` directory and upload `consumer_critical_pages.review.json`, even if partial. No new PDFs, copies of the archive or gate actions are requested.

## Validation

- Consumer sampler/snapshot/adapter tests: **14/14 passed**, including additive deterministic sole-segment selection and no dropped original records.
- Platform typecheck: passed.
- Python source and evidence tests: **14/14 passed**, including real synthetic PDF text extraction, partial-file handling, hash mismatch, path traversal, symlink escape and out-of-range pages.
