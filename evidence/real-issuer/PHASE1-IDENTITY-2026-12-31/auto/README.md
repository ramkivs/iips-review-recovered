# Phase 1 identity pack — auto (2026-12-31)

P3A Wave-3A Auto rows carried forward verbatim (Hyundai, Maruti ELIGIBLE; Tata Motors pre-demerger, Atul Auto, SML Mahindra EXCLUDED with P3A reasons preserved), plus TMPV/TMCV demerger-successor rows staged EXCLUDED from the same P3A bhavcopy evidence. No corporate-action record is asserted: the demerger effective date and successor ratio are not evidenced in-repo.

## Coverage (fail-closed)

- Issuers: 7 (2 ELIGIBLE, 5 EXCLUDED with reasons preserved in `eligible-roster.json`).
- Securities: 6. Listings: 6 (0 BSE rows, every one carrying governed `bseScripCode` equal to its symbol).
- **Industry classification: 0/6 verified.** No NSE 4-tier industry-classification master exists in this
  repository, so every security carries `industryClassification: null` (UNVERIFIED) and the resolver refuses
  assessability with `INDUSTRY_CLASSIFICATION_UNVERIFIED`. Supplying a checksum-pinned operator classification
  file is the remaining admission step; no tier is inferred from names, sectors or descriptions.
- `corporate-actions.json` asserts no actions: an empty array here means only that no action is evidenced in the
  reviewed in-repo sources for this pack, not a completeness attestation.

## Provenance

Per-field evidence is in each listing's `sourceRef` (annual-report listing tables with page pins and file
SHA-256, NSE Bhavcopy closes with zip SHA-256 pins, structured ingest rosters, or the P3A custody pack).
`digests.json` pins the SHA-256 of the three pack files. This pack is committed evidence; copying it into an
operator data directory is a separate, explicit admission act.
