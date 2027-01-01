# Phase 1 identity pack — capital-markets (SCAFFOLD, not admitted)

**Status: SCAFFOLD_NOT_ADMITTED.** This directory is fail-closed scaffolding for the
Capital Markets sector pack. It carries the exact file layout of the admitted packs
(Consumer / Technology / Materials / Auto) but **zero records**: `eligible-roster.json`
and `listing-map.json` are empty placeholders the identity loader refuses
(`EMPTY_ROSTER_ISSUERS` / `EMPTY_LISTING_MAP`), so nothing here can be provisioned or
resolved until operator intake fills evidenced records. Do not add this directory to
`identityGovernedFields.test.ts` (`SECTORS` / `EXPECTED`) or to the
`phase1-bridge-coverage-lock.test.ts` pins (`PINS`) until the admission commit that
fills it — see `../tools/OPERATOR-INTAKE-CHECKLIST.md`.

## Required layout (compatible with `provision-identity.ts` / `sources.ts`)

Each operator source directory handed to `provision-identity.ts --source` must contain:

| File | Required content |
|---|---|
| `eligible-roster.json` | `schemaVersion: "IIPS_INVESTMENT_IDENTITY_V1"`, non-empty `rosterLabel` (must not self-classify as synthetic), `issuers[]`, `securities[]` |
| `listing-map.json` | `schemaVersion: "IIPS_INVESTMENT_IDENTITY_V1"`, non-empty `entries[]` |
| `corporate-actions.json` | `schemaVersion: "IIPS_INVESTMENT_IDENTITY_V1"`, `actions[]` (`[]` = no action evidenced in reviewed sources, **not** a completeness attestation) |
| `digests.json` | Evidence-pack pins only (provision ignores it): `PHASE1-IDENTITY-DIGESTS/1` with `files` SHA-256+byte pins over the three JSON files and the pinned `taxonomySource` |

Issuer rows: `issuerId` (`IN:CIN:<valid CIN>` or `IN:EQISIN:<valid ISIN>`, matching the
key fields), `legalName`, `cin`, `equityIsin`, `issuerKeyBasis`, `sector` (exact canonical
name: `"Capital Markets"` for this pack), `subSegment`, `status` (`ELIGIBLE`|`EXCLUDED`),
`statusReason` (required when `EXCLUDED`), `foreignIssuer`.

Security rows: `securityId` (`IN:ISIN:<isin>`), `issuerId`, `isin` (valid ISIN check
digit), `instrumentType` (`EQUITY`), `status` (`ASSESSABLE`|`OUT_OF_SCOPE`|`INELIGIBLE`),
`industryClassification`. Every `ASSESSABLE` security must carry a valid NSE 4-tier
classification — `taxonomy: "NSE_INDUSTRY_CLASSIFICATION"`, `classificationAsOf`, and the
four tier names from the pinned taxonomy (`../tools/nse-taxonomy-reference.csv`) — or
resolution refuses `INDUSTRY_CLASSIFICATION_UNVERIFIED`. Use
`../tools/prepare-industry-classification.py` (fill `basicIndCode` only; tier names are
derived, never hand-typed).

Listing rows: canonical `listingId` `IN:<EXCHANGE>:<SYMBOL>:<SERIES>:<INSTRUMENT>`,
`securityId`, `issuerId`, `exchange`, `symbol`, `series`, `instrumentType`,
`effectiveFrom`, `effectiveTo`, `sourceRef`. Every BSE row must carry governed
`bseScripCode` equal to its six-digit symbol, or BSE resolution refuses
`BSE_SCRIP_UNVERIFIED` — use `../tools/prepare-bse-listings.py`. Series must be valid
for its exchange (NSE: `EQ|BE|BZ|N1|W1|SM|IT|MT`; BSE: `A|B|EQ`, admission convention
`EQ`).

## Intake sequence

1. Fill `eligible-roster.json` / `listing-map.json` from evidenced sources (annual-report
   listing tables, NSE/BSE listing pages, structured ingest rosters); keep
   `corporate-actions.json` empty unless an action is evidenced.
2. Run `../tools/prepare-industry-classification.py template`, fill `basicIndCode` per
   ISIN from your NSE extract, `apply` into a staging dir outside the packs root.
3. Run `../tools/prepare-bse-listings.py template`, fill scrip rows, `apply` likewise.
4. Validate the staged source(s) locally:
   `python ../tools/validate-identity-intake.py --source <staging-dir> --published-dir H:\IIPS\runtime\iips-data\investment\identity`
   (fix every `REFUSED` line; warnings are for operator review).
5. In the same admission commit as the filled pack bytes: extend `SECTORS`/`EXPECTED`/
   classified counts in `iips-platform/tests/investment/identityGovernedFields.test.ts`
   and add the exact pin in `iips-platform/tests/regression/phase1-bridge-coverage-lock.test.ts`
   (`PINS`, SS16.695). Regenerate `digests.json` pins over the final bytes.
6. Provision only with **all** sources (previously admitted packs included — provision
   publishes the merged set whole): `--preflight`, then `--execute`, then
   `--verify-only --probe`. See `../tools/OPERATOR-INTAKE-CHECKLIST.md` for commands.
