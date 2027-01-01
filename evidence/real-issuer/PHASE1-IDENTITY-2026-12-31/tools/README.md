# Operator tooling: industry classifications for the Phase 1 packs

The identity loader expects every pack security to carry a verified NSE 4-tier
`industryClassification` in `eligible-roster.json`. It does **not** read a separate mapping
file, and it refuses assessability (`INDUSTRY_CLASSIFICATION_UNVERIFIED`) while the field is
`null`. This tooling turns your NSE extract into exactly what the loader expects — you supply
only a `Basic_Ind_Code` per company; the four tier names are derived from the pinned taxonomy,
never typed by hand, so a typo'd tier name cannot enter the roster.

## Files

| File | What it is |
|---|---|
| `prepare-industry-classification.py` | The tool (Python 3, standard library; `taxonomy` mode also needs `pdfplumber` + `pypdf`) |
| `nse-taxonomy-reference.csv` | 197 rows: `Basic_Ind_Code` → macroEconomy / sector / industry / basicIndustry, parsed from the pinned July-2023 NSE structure PDF (sha256 `8ae58cbd…f8b`) and cross-checked against an independent census of every code printed in that document |
| `company-industry-mapping.template.csv` | One row per pack security (24): ISIN, issuer, listings and status prefilled; `basicIndCode` and `classificationAsOf` blank for you to fill |
| `validate-identity-intake.py` | Fail-closed local pre-check for staged identity source dirs: loader structure, NSE 4-tier taxonomy join, BSE scrip join (`bseScripCode === symbol`), cross-source duplicate claims, optional published-set shrink guard. Run it before `provision-identity --preflight`; exit `2` = refused |
| `OPERATOR-INTAKE-CHECKLIST.md` | The eight scaffold sectors, required pack layout, intake sequence, lock-file re-pin conventions, and provision commands |

## Steps

1. **Get the codes.** From your NSE scrip-master / industry-classification extract, take the
   `Basic_Ind_Code` for each company (join on ISIN). Note the extract's vintage date.
2. **Fill the template.** In `company-industry-mapping.template.csv`, fill `basicIndCode`
   (e.g. `IN010301004`) and `classificationAsOf` (the vintage, `YYYY-MM-DD`) on every row you
   want classified. Rows whose `securityStatus` is `OUT_OF_SCOPE` or `INELIGIBLE`
   (Atul Auto, SML Mahindra, TMPV, TMCV) may stay blank; `ASSESSABLE` rows may not, unless you
   deliberately pass `--allow-incomplete`. Do not edit the other columns.
3. **Stage.** From this directory:

   ```
   python3 prepare-industry-classification.py apply \
     --mapping <your-filled-copy>.csv --out ../staging-classification
   ```

   The script validates everything before writing anything (unknown/missing/duplicate ISINs,
   codes not in the pinned taxonomy, malformed dates) and exits `2` writing nothing on any
   defect. On success it stages one directory per sector: updated `eligible-roster.json`,
   verbatim `listing-map.json` / `corporate-actions.json`, and a regenerated `digests.json`
   (SHA-256 + byte pins recomputed over the staged bytes; the `taxonomySource` pin is preserved).
4. **Review, then admit.** Spot-check a few staged classifications against your extract
   (the tier names come from `nse-taxonomy-reference.csv` — check your code is in there).
   Copy each staging sector's files over the committed pack directory and commit roster +
   digests together. **Test change:** `identityGovernedFields.test.ts` pins the classified
   count per pack (consumer 8, technology 4, materials 6, auto 2 — every ASSESSABLE security
   classified); update those counts in the same commit as any backfill so the pin stays
   honest. Counts, pins and the taxonomy assertion must stay green.
5. **Verify.** Load the updated packs (the test suite does this) — every `ASSESSABLE` security
   should now resolve past the industry gate. BSE scrip codes (`bseScripCode` in
   `listing-map.json`) are a separate admission item and are not touched by this tool.

## BSE scrip listings (`prepare-bse-listings.py`)

A pack security with no BSE listing cannot resolve BSE observations, and a BSE listing without
its governed `bseScripCode` (which must equal its governed symbol) refuses assessability as
`BSE_SCRIP_UNVERIFIED`. `prepare-bse-listings.py` admits the missing BSE rows from an
operator-filled sheet: per security it needs the six-digit BSE scrip code, the BSE trading
group (`A`/`B`), the governed series, the BSE listing-page URL evidencing the code, and the
staging-anchor `effectiveFrom` date. The shipped `bse-scrip-mapping.template.csv` is prefilled
with the operator-supplied 2026-12-31 admission (11 codes, all BSE Group A, exchange listing-page
URL per row; the four non-assessable auto rows are blank by design).

Governed-series convention (owner decision, 2026-12-31): `series: "EQ"` for all admitted BSE
rows, matching the nine pre-existing BSE rows in these packs (`IN:BSE:500209:EQ:EQUITY` and the
eight consumer rows); the BSE group letter is recorded in `sourceRef` as provenance, so it stays
auditable without splitting the convention. The loader's BSE vocabulary is `{A, B, EQ}`; a
non-`EQ` series is accepted by the tool with a warning.

Admission flow mirrors the industry flow: review the prefilled sheet, run `apply` (fail-closed:
bad code/group/series/URL/date, duplicates, or a second BSE row for an already-listed security
all refuse with exit 2 and nothing written), copy the staged `listing-map.json` + `digests.json`
over the pack dirs, and update the BSE-count expectations in `identityGovernedFields.test.ts`
(Technology 1→4, Materials 0→6, Auto 0→2) in the same admission commit.

Provenance note: Shree Cement (`500387`) and NALCO (`532234`) enter with exchange-native BSE
listing-page evidence (code, ISIN and Group A on the page), so they are sourced assertions, not
bare ones. The Persistent (`533179`) and Vedanta (`500295`) canonical pages were verified live at
template build time — ISIN, scrip code and Group A all present on the page.

## Notes

- Nothing here flips a routing flag or touches `EngineRegistry.ts`. Classification only makes
  securities assessable; sector promotion remains the Phase 2 flag decisions.
- Regenerating `nse-taxonomy-reference.csv` (`taxonomy` mode) re-verifies the PDF sha256 pin
  first and refuses an unpinned document. If NSE publishes a newer structure vintage, update
  the pin deliberately, re-run, and reconcile tier-name changes before re-applying.
- Table columns in step 2 are machine-read: keep the header row and column order intact.
