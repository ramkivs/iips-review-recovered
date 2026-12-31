# Phase 1 identity pack — technology (2026-12-31)

E06 frozen Technology set (12 records, 4 issuers; IT-services reference subject per registry contract). BSE row included only for Infosys, whose BSE scrip 500209 is evidenced in its ingest roster and the WI2 BSE Bhavcopy extract; no BSE scrip for the other three issuers is evidenced in-repo, so no BSE row is fabricated for them.

## Coverage (fail-closed)

- Issuers: 4 (4 ELIGIBLE, 0 EXCLUDED with reasons preserved in `eligible-roster.json`).
- Securities: 4. Listings: 5 (1 BSE rows, every one carrying governed `bseScripCode` equal to its symbol).
- **Industry classification: 0/4 verified.** No NSE 4-tier industry-classification master exists in this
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
