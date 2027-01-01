# Phase 1 identity packs — Consumer / Technology / Materials / Auto (2026-12-31)

Committed evidence packs under the governed identity schema (`IIPS_INVESTMENT_IDENTITY_V1` with Phase 1
extensions: `bseScripCode`, `industryClassification`). Each sector directory carries `eligible-roster.json`,
`listing-map.json`, `corporate-actions.json`, `digests.json` (SHA-256 pins) and a provenance `README.md`.

## Taxonomy authority (pinned)

`nse-industry-classification-structure-2023-07.pdf` — NSE Indices Ltd., *Industry Classification Structure*,
July 2023 vintage (23 pp.; sha256
`8ae58cbd10d7dd5184d76cfec6486f91c019026c8de329432b69c54ff7235f8b`). It is the **structure** document:
Macro Economic Sector → Sector → Industry → Basic Industry codes and definitions (e.g. `IN010203001`
Cement & Cement Products; `IN010301004` Iron & Steel; `IN020101001` Passenger Cars & Utility Vehicles).
Verified by text search: **zero company names occur in the document** — it pins the vocabulary, not the
assignments. Every pack's `digests.json` records this pin under `taxonomySource`.

## Coverage and remaining admission steps

- Identity (CIN / ISIN / exchange listings / BSE scrip where evidenced): committed per sector — see each
  sector README. Consumer 8 issuers/8 securities/16 listings; Technology 4/4/8; Materials 6/6/12;
  Auto 7 issuers/6 securities/8 listings (P3A exclusions preserved; TMPV/TMCV successors staged EXCLUDED).
- Industry classification: **every ASSESSABLE security verified in all packs** (20/20: Consumer 8/8,
  Technology 4/4, Materials 6/6, Auto 2/2; Auto's four non-assessable securities carry `null` by design).
  Assignments are the operator-supplied, checksum-pinned company→Basic_Ind_Code mapping recorded in each
  pack's `eligible-roster.json` (`classificationAsOf: 2026-12-31`; per-pack counts in `digests.json`
  under `industryClassification`) against the pinned taxonomy above. A security without the field still
  refuses assessability by name (`INDUSTRY_CLASSIFICATION_UNVERIFIED`) — by design, not by omission.
- BSE scrip rows exist for every pack issuer (Consumer 8, Technology 4, Materials 6, Auto 2 = 20 BSE
  listings), each carrying governed `bseScripCode` equal to its symbol.
- These are committed evidence packs. Copying one into an operator data directory is a separate, explicit
  admission act; the runtime loader and resolver gates above are what will judge it.

## Scaffold sectors (not admitted)

Eight further sector directories — `insurance`, `capital-markets`, `healthcare`, `hospitality`, `energy`,
`utilities`, `industrials`, `telecom` — carry the same file layout as **empty, fail-closed placeholders**
(`status: SCAFFOLD_NOT_ADMITTED` in their `digests.json`). The loader refuses empty rosters/listings, and
the two lock tests enumerate only the admitted packs above, so scaffolds confer no coverage. Banking has
no scaffold (parked). Operator intake, validation, lock re-pin conventions, and the
preflight/execute/verify sequence are in `tools/OPERATOR-INTAKE-CHECKLIST.md`; the local pre-check is
`tools/validate-identity-intake.py`.
