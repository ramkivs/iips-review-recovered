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
  sector README. Consumer 8 issuers/16 listings; Technology 4/5; Materials 6/6; Auto 7 issuers/6 securities/6
  listings (P3A exclusions preserved; TMPV/TMCV successors staged EXCLUDED).
- Industry classification: **0 verified in all packs.** Remaining step is an operator-supplied,
  checksum-pinned company→Basic_Ind_Code mapping (e.g. NSE scrip-master extract) against the pinned
  taxonomy above. Until then the resolver refuses assessability by name
  (`INDUSTRY_CLASSIFICATION_UNVERIFIED`) — by design, not by omission.
- BSE scrip rows exist only where a primary source evidences the code (all 8 Consumer issuers; Infosys).
  Materials/Auto BSE rows await evidenced scrip sources.
- These are committed evidence packs. Copying one into an operator data directory is a separate, explicit
  admission act; the runtime loader and resolver gates above are what will judge it.
