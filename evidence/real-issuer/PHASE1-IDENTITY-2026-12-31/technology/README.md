# Phase 1 identity pack — technology (2026-12-31)

E06 frozen Technology set (12 records, 4 issuers; IT-services reference subject per registry contract). BSE listings are carried for all four issuers (Infosys 500209 from its ingest roster and the WI2 BSE Bhavcopy extract; Persistent 533179, HCL Technologies 532281 and Tech Mahindra 532755 admitted 2026-12-31 per `digests.json`).

## Coverage (fail-closed)

- Issuers: 4 (4 ELIGIBLE, 0 EXCLUDED with reasons preserved in `eligible-roster.json`).
- Securities: 4. Listings: 8 (4 BSE rows, every one carrying governed `bseScripCode` equal to its symbol).
- **Industry classification: 4/4 verified.** Every security carries a verified NSE 4-tier
  `industryClassification` in `eligible-roster.json` (`classificationAsOf: 2026-12-31`; count recorded in
  `digests.json` under `industryClassification.classified`).
  The governing taxonomy is pinned at `../nse-industry-classification-structure-2023-07.pdf` (NSE Indices
  Ltd., July 2023 vintage; sha256 `8ae58cbd…` recorded in `digests.json`): Macro Economic Sector → Sector →
  Industry → Basic Industry, matching this schema's tier fields exactly. The document defines the structure
  and definitions only — it contains no company-level assignments — so the assignments are the
  operator-supplied, checksum-pinned company→Basic_Ind_Code mapping recorded in the roster. No tier is
  inferred from names, sectors or business descriptions.
- `corporate-actions.json` asserts no actions: an empty array here means only that no action is evidenced in the
  reviewed in-repo sources for this pack, not a completeness attestation.

## Provenance

Per-field evidence is in each listing's `sourceRef` (annual-report listing tables with page pins and file
SHA-256, NSE Bhavcopy closes with zip SHA-256 pins, structured ingest rosters, or the P3A custody pack).
`digests.json` pins the SHA-256 of the three pack files. This pack is committed evidence; copying it into an
operator data directory is a separate, explicit admission act.
