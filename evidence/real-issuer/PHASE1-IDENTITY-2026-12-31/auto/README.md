# Phase 1 identity pack — auto (2026-12-31)

P3A Wave-3A Auto rows carried forward verbatim (Hyundai, Maruti ELIGIBLE; Tata Motors pre-demerger, Atul Auto, SML Mahindra EXCLUDED with P3A reasons preserved), plus TMPV/TMCV demerger-successor rows staged EXCLUDED from the same P3A bhavcopy evidence. No corporate-action record is asserted: the demerger effective date and successor ratio are not evidenced in-repo.

## Coverage (fail-closed)

- Issuers: 7 (2 ELIGIBLE, 5 EXCLUDED with reasons preserved in `eligible-roster.json`).
- Securities: 6 (2 ASSESSABLE, 2 OUT_OF_SCOPE, 2 INELIGIBLE). Listings: 8 (2 BSE rows — Hyundai 544274,
  Maruti 532500 — every one carrying governed `bseScripCode` equal to its symbol).
- **Industry classification: 2/6 verified — both ASSESSABLE securities classified.** Hyundai Motor India
  and Maruti Suzuki carry a verified NSE 4-tier `industryClassification` in `eligible-roster.json`
  (`classificationAsOf: 2026-12-31`; count recorded in `digests.json` under
  `industryClassification.classified`); the four non-assessable securities (Atul Auto, SML Mahindra,
  TMPV, TMCV) carry `industryClassification: null` by design.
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
