# 63-issuer annual-report/XML review — installation checklist

## Current state

- **REVIEW_ONLY_NOT_ADMITTED_NOT_INSTALLED**. No canonical value was accepted, no dataset was installed, and no portfolio or Windows data root was written.
- The field evidence and scoped diff contain **3050** rows at the original grain. The issuer disposition file contains **63** rows, including the two PDF-only issuers.
- The technical candidate is review-only and partial; it is not an installation package. Canonical value columns in the disposition and diff files are blank throughout; the technical CSV contains no canonical values.
- Raw XML member names and SHA-256 hashes are in `raw_xml_manifest.csv`; raw element text and context attributes remain in `field_dispositions_3050.csv`.

## Review outputs

- `all_value_review_normalization.csv`: every supplied field row, with raw and normalized review values kept separate.
- `scoped_technical_candidate.csv`: technically filtered review values only; **not for installation**.
- `scoped_diff_3050.csv`: supplied extract versus that review candidate for every original field key; this is not a live-dataset diff.
- `field_dispositions_3050.csv`: exact field, scope, statement, revision, scale, rendered-provenance, gate, and admission dispositions.
- `issuer_dispositions_63.csv`: all request rows, including PDF-only GRAUWEIL and JPL.
- `raw_xml_manifest.csv` and `run_summary.json`: source identity, counts, and output hashes.

## Remaining gates — do not bypass

1. Resolve the governed sector population export and exact roster-count agreement. Current request states include 58 governed-population-required rows and 5 row-sector-present rows; no IPD-exported `sector-population.json` was found in the reviewed workspace/upload trees.
2. Resolve GRAUWEIL and JPL as PDF-only sources. Do not infer an XML instance, a filing date, or a selected scope. GRAUWEIL's exact filing time and JPL's filing/publication date remain unresolved.
3. Reconcile the 713 `NO_TAG_MAPPING`, 70 `NOT_REPORTED`, 12 `ZERO_PLACEHOLDER`, and 1 `CONFLICTS_WITH_PUBLISHED` field rows. Blank and missing values are not zero.
4. Resolve the hardened missing-input flags (6 issuers), all rendered non-PASS checks, the seven conflicting rendered-version issuers, and the 61 request rows whose recorded extract hash references the non-preferred alternate pack. Do not prefer either rendered version or pack without evidence.
5. Preserve the XML rounding label for review scaling. The request/XML scale mismatches affect 27 issuers; `decimals` is precision only and is never a multiplier. Rounded zero facts are not canonical zeros. Preserve and resolve the 6 contract sign-rule warnings without flipping signs.
6. Complete all applicable PNL, BS, and CF statements and validate the roster identity, selected scope, revision, filing date, and source hashes. The two extra rendered extracts for INFY and RATEGAIN are outside this request and were not used.
7. Build a separate complete, verified candidate package only after the gates above are resolved. The technical CSV in this directory must not be passed to the installer.

## Commands for the owner

Regenerate these review artifacts without network or dataset writes:

```bash
cd /home/user/iips-review-recovered
python scripts/iid_63_issuer_review.py \
  --uploads /tmp/arena-coding-uploads \
  --evidence-root outputs/iid-financial-evidence-source-2026-12-26 \
  --output outputs/iid-63-issuer-review-2026-12-26 --overwrite
```

Run the focused checks (not the full suite):

```bash
cd /home/user/iips-review-recovered
python -m unittest scripts/test_fill_xbrl_v2_review.py scripts/test_iid_63_issuer_review.py -v
cd iips-platform && npm run typecheck
cd ../frontend && npm run typecheck && npm run build
```

The owner runs the full-suite gate and reports its result; it was not run by this review:

```bash
cd /home/user/iips-review-recovered/frontend
npm run test:ci
node .ci/assert-tests.js .vitest-report.json
```

For the platform suites, the owner should run and retain the TAP summaries and guards used by CI:

```bash
cd /home/user/iips-review-recovered/iips-platform
npm run test:unit
npm run test:integration
npm run test:iid
npm run test:regression
```

Only after a complete verified package exists, the installer syntax is:

```bash
cd /home/user/iips-review-recovered/iips-platform
npx tsx src/investment/cli/install-verified-dataset.ts \
  --candidate-dir <verified-candidate-root> --data-dir <owner-data-root> \
  --expect-version sha256:<64-lowercase-hex>
```

That command is intentionally **not run** for this review. The candidate directory above must be a complete verified dataset package, not `scoped_technical_candidate.csv`.
