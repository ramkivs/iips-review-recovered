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
   digests together. **Expected test change:** `identityGovernedFields.test.ts` currently
   asserts that all pack classifications are still `null`; update that gap assertion in the
   same commit as the backfill (it exists to keep the gap honest, and it will fail by design
   once real classifications land). Counts, pins and the taxonomy assertion must stay green.
5. **Verify.** Load the updated packs (the test suite does this) — every `ASSESSABLE` security
   should now resolve past the industry gate. BSE scrip codes (`bseScripCode` in
   `listing-map.json`) are a separate admission item and are not touched by this tool.

## Notes

- Nothing here flips a routing flag or touches `EngineRegistry.ts`. Classification only makes
  securities assessable; sector promotion remains the Phase 2 flag decisions.
- Regenerating `nse-taxonomy-reference.csv` (`taxonomy` mode) re-verifies the PDF sha256 pin
  first and refuses an unpinned document. If NSE publishes a newer structure vintage, update
  the pin deliberately, re-run, and reconcile tier-name changes before re-applying.
- Table columns in step 2 are machine-read: keep the header row and column order intact.
