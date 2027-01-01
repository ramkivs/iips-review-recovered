# Operator intake checklist — remaining Phase 1 identity-pack sectors

Fail-closed scaffolding for the eight non-Banking sectors that have no admitted pack
yet. **No flag flips, no calibration changes, no invented records.** A pack becomes
real coverage only when evidenced rows are filled here, the two lock tests are
re-pinned in the same commit, and `provision-identity` publishes the merged set.

## 1. The eight sectors (exact)

Canonical sector names are the `SectorName` union in
`iips-platform/src/investment/contracts/operatingMetrics.ts`. Admitted packs
(Consumer, Technology, Materials, Auto) and Banking (parked, owner-gated on
security-master AUTHORIZED — pinned absent by the bridge lock) are excluded:

| Pack slug (directory) | Canonical `issuer.sector` | Status |
|---|---|---|
| `insurance` | `Insurance` | SCAFFOLD_NOT_ADMITTED |
| `capital-markets` | `Capital Markets` | SCAFFOLD_NOT_ADMITTED |
| `healthcare` | `Healthcare` | SCAFFOLD_NOT_ADMITTED |
| `hospitality` | `Hospitality` | SCAFFOLD_NOT_ADMITTED |
| `energy` | `Energy` | SCAFFOLD_NOT_ADMITTED |
| `utilities` | `Utilities` | SCAFFOLD_NOT_ADMITTED |
| `industrials` | `Industrials` | SCAFFOLD_NOT_ADMITTED |
| `telecom` | `Telecom` | SCAFFOLD_NOT_ADMITTED |

Each scaffold directory under `../` (`insurance/`, `capital-markets/`, …) carries the
admitted-pack layout with zero records: `eligible-roster.json` (empty
`issuers[]`/`securities[]`), `listing-map.json` (empty `entries[]`),
`corporate-actions.json` (`actions: []`), `digests.json` (pins over those placeholder
bytes, `status: SCAFFOLD_NOT_ADMITTED`), and a `README.md` with the per-sector field
spec. The loader refuses empty rosters/listings, so scaffolds cannot be provisioned
or resolved by accident.

## 2. Required pack layout (provision-identity / sources.ts compatible)

One operator source directory per pack, handed to
`iips-platform/src/investment/cli/provision-identity.ts --source`:

- **`eligible-roster.json`** — `{schemaVersion: "IIPS_INVESTMENT_IDENTITY_V1",
  rosterLabel: <non-empty, never containing "synthetic">, issuers[], securities[]}`.
  - Issuer: `issuerId` (`IN:CIN:<valid CIN>` with matching `cin`, or
    `IN:EQISIN:<valid ISIN>` with matching `equityIsin`), `legalName`, `cin`,
    `equityIsin`, `issuerKeyBasis`, `sector` (exact canonical name above),
    `subSegment`, `status` (`ELIGIBLE`|`EXCLUDED`), `statusReason` (**required when
    EXCLUDED** — exclusions are pinned by ID in the bridge lock), `foreignIssuer`.
    An issuer declaring `equityIsin` must own a security with that ISIN.
  - Security: `securityId` = `IN:ISIN:<isin>` (valid ISIN check digit), `issuerId`
    (must exist **in the same source dir**), `instrumentType: "EQUITY"`,
    `status` (`ASSESSABLE`|`OUT_OF_SCOPE`|`INELIGIBLE`), `industryClassification`.
    Every `ASSESSABLE` security must carry a valid NSE 4-tier
    `industryClassification` (`taxonomy: "NSE_INDUSTRY_CLASSIFICATION"`,
    `classificationAsOf: YYYY-MM-DD`, four non-empty tier names ≤128 chars drawn from
    the pinned taxonomy) — otherwise resolution refuses
    `INDUSTRY_CLASSIFICATION_UNVERIFIED`. Non-assessable securities may carry `null`.
    Present-but-malformed refuses the whole file.
- **`listing-map.json`** — `{schemaVersion: "IIPS_INVESTMENT_IDENTITY_V1", entries[]}`
  (non-empty). Entry: canonical `listingId` `IN:<EXCHANGE>:<SYMBOL>:<SERIES>:<INSTRUMENT>`,
  `securityId`, `issuerId` (must match the owning security), `exchange`, `symbol`,
  `series`, `instrumentType`, `effectiveFrom` (real date; staging anchor dates are
  labelled as such in `sourceRef`, never claimed as listing dates), `effectiveTo`
  (`null` or ≥ `effectiveFrom`; windows of one listing must not overlap), `sourceRef`
  (per-field provenance). Series must be valid **for its exchange**: NSE
  `EQ|BE|BZ|N1|W1|SM|IT|MT`; BSE `A|B|EQ` (admission convention: governed `EQ`, BSE
  group letter recorded in `sourceRef`).
  - **BSE scrip join:** every BSE row carries governed `bseScripCode` = its six-digit
    `symbol` (the symbol *is* the scrip code). Missing → resolution refuses
    `BSE_SCRIP_UNVERIFIED`; on an NSE row or ≠ symbol → the loader refuses the file.
    One scrip code per security; a second BSE row refuses.
- **`corporate-actions.json`** — `{schemaVersion: "IIPS_INVESTMENT_IDENTITY_V1",
  actions[]}`. `[]` is permitted and means only "no action evidenced in the reviewed
  sources" — not a completeness attestation. Records under any other key are refused
  by provision (they would be silently dropped).
- **`digests.json`** — evidence-pack pins only (provision ignores extra files):
  `schema: "PHASE1-IDENTITY-DIGESTS/1"`, `files` SHA-256+byte pins over the three JSON
  files, `taxonomySource` pin (sha256
  `8ae58cbd10d7dd5184d76cfec6486f91c019026c8de329432b69c54ff7235f8b`), per-pack
  `industryClassification` / `bseListings` counts. Regenerate over final bytes at
  admission; `identityGovernedFields.test.ts` verifies pins byte-for-byte.

Merge rules that shape the commands below: provision concatenates **all** `--source`
dirs and publishes the merged set whole into `<data-root>/investment/identity`.
Duplicate `issuerId`/`securityId`/ISIN/listing-window/`actionId` across sources is
refused **even when identical** — source dirs must be disjoint. Omitting a previously
admitted pack from `--source` would *replace* published coverage with the smaller
merged set.

## 3. Intake sequence (per sector)

Evidence first (annual-report listing tables, NSE/BSE listing pages, structured
ingest rosters). Never infer CIN/ISIN/scrip/`Basic_Ind_Code` from names.

1. Fill the scaffold's `eligible-roster.json` / `listing-map.json` from evidenced
   sources. Keep `corporate-actions.json` at `actions: []` unless an action is
   evidenced (then record it under `actions` with `sourceRef`).
2. **NSE 4-tier join:** from this directory,
   `python prepare-industry-classification.py template --packs .. --out <copy>.csv`,
   fill `basicIndCode` (from your NSE extract, joined **by ISIN**) +
   `classificationAsOf` on every `ASSESSABLE` row, then
   `python prepare-industry-classification.py apply --mapping <copy>.csv --out <staging>`
   (`--out` must be outside the packs root). Tier names come from
   `nse-taxonomy-reference.csv` — never hand-type them. Exit `2` = fix and re-run;
   nothing is staged on defect.
3. **BSE scrip join:** `python prepare-bse-listings.py template --packs .. --out <copy>.csv`,
   fill `scripCode` (6 digits), `bseGroup` (`A`/`B`), `series` (`EQ` convention),
   `sourceUrl` (https BSE listing page evidencing code+ISIN), `effectiveFrom`
   (staging anchor), then `apply` likewise. Refuses second BSE rows, duplicate
   scrips, and malformed fields.
4. **Local validation (before any provision run):**
   ```
   python validate-identity-intake.py --source <staging-dir> \
     --published-dir H:\IIPS\runtime\iips-data\investment\identity
   ```
   Fix every `REFUSED` line. Review `WARNING`s (non-`EQ` series, missing venue
   listing). The `--published-dir` guard refuses if the candidate drops any
   already-published issuer/security/listing. (Validate the **full intended
   `--source` list** — previously admitted packs plus the new staged dir.)
5. **Admission commit (same PR as the filled pack bytes):**
   - Copy staged `eligible-roster.json` / `listing-map.json` / `corporate-actions.json`
     + regenerated `digests.json` + updated `README.md` (counts, provenance, remove
     SCAFFOLD status) into the sector directory.
   - `iips-platform/tests/investment/identityGovernedFields.test.ts`:
     add the slug to `SECTORS`; add `EXPECTED[slug] = {issuers, securities, listings, bse}`;
     add the classified count to the `expectedClassified` map and the header comment
     (classified = every `ASSESSABLE` security; non-assessable may stay `null`).
     If the pack stages `EXCLUDED` issuers/successors, pin them with explicit
     assertions like the `auto` block. The BSE assertion (`bseScripCode === symbol`)
     then applies automatically.
   - `iips-platform/tests/regression/phase1-bridge-coverage-lock.test.ts`:
     add a `PINS[slug]` entry — `issuersTotal`, `securitiesTotal`, `listings` (exact),
     `eligibleIssuers` (exact ID set), `excludedIssuers` (exact ID set, `[]` if none),
     `nonAssessableSecurities` (`[{isin, status}]`, `[]` if none). Leave the Banking
     pinned-absent test untouched. Append the growth note to tracker §16.695
     (`IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md`) in the
     same PR.
   - Run: platform `npm run test:regression` (bridge lock), the governed-fields test,
     and `npm run typecheck`. All must be green before provisioning.
6. **Provision** (from `iips-platform`; `--data-root` target is always
   `H:\IIPS\runtime\iips-data`, i.e. `…\investment\identity`). Include **every**
   previously admitted pack dir (`consumer`, `technology`, `materials`, `auto`) plus
   the new sector dir(s) — disjoint, or the merge refuses:
   ```
   npx tsx src/investment/cli/provision-identity.ts --preflight \
     --source ..\evidence\real-issuer\PHASE1-IDENTITY-2026-12-31\consumer \
     --source ..\evidence\real-issuer\PHASE1-IDENTITY-2026-12-31\technology \
     --source ..\evidence\real-issuer\PHASE1-IDENTITY-2026-12-31\materials \
     --source ..\evidence\real-issuer\PHASE1-IDENTITY-2026-12-31\auto \
     --source ..\evidence\real-issuer\PHASE1-IDENTITY-2026-12-31\<slug> \
     --data-root H:\IIPS\runtime\iips-data --as-of <YYYY-MM-DD> --report <preflight.json>
   ```
   Read the report: counts must be ≥ the currently published set (25 issuers /
   24 securities / 44 listings for the four admitted packs), plan must show only the
   expected `REPLACED`/`UNCHANGED` files, **0 refusals**. Any shrink or refusal →
   stop; `--preflight` writes nothing.
7. **Execute + verify** (only after a clean preflight):
   ```
   npx tsx src/investment/cli/provision-identity.ts --execute <same --source list> \
     --data-root H:\IIPS\runtime\iips-data --as-of <YYYY-MM-DD> --probe --report <execute.json>
   npx tsx src/investment/cli/provision-identity.ts --verify-only --probe \
     --data-root H:\IIPS\runtime\iips-data --as-of <YYYY-MM-DD> --report <verify.json>
   ```
   `--execute` stages and swaps atomically with rollback on failure; `--verify-only
   --probe` re-reads the published dir and exercises resolution. Confirm observed /
   resolved / assessable counts include the new sector and unresolved rows are only
   the expected ones (e.g. deliberately excluded securities). Spot-check one new
   holding end-to-end (the Phase 2 CLI) if the sector has runtime evidence.

## 4. Stop conditions (any one aborts the admission)

- Validator or preflight refusal of any kind; counts shrink vs the published set.
- An `ASSESSABLE` security without a taxonomy-reference classification, or a BSE row
  without `bseScripCode === symbol`.
- `EXCLUDED` issuer without `statusReason`, or an `ASSESSABLE` security under an
  `EXCLUDED` issuer.
- Duplicate identity claims across `--source` dirs (provision refuses even identical
  records — fix the source list, never edit published bytes).
- `digests.json` pins drift from the committed bytes (regenerate; never hand-edit a
  pin to match).
- Anything requiring a flag flip, calibration change, or Banking pack — out of scope
  for this scaffolding; Banking stays parked.
