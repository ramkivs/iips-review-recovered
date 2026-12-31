# Phase 1 identity pack — materials (2026-12-31)

E06 frozen Materials set (17 records, 6 issuers). NSE listings from structured ingest rosters; no BSE scrip code for any of the six is evidenced in-repo, so BSE rows are omitted rather than invented (fail-closed).

## Coverage (fail-closed)

- Issuers: 6 (6 ELIGIBLE, 0 EXCLUDED with reasons preserved in `eligible-roster.json`).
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
