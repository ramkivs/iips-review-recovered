# Phase 1 closeout — additive run

## Done

- Nine HDFC missing-document rows are CONFIRMED_IN_RESULTS_FILING and remain WITHHELD. This refresh builds on the prior closeout; it does not change the original 20261229T065517Z snapshot or the frozen worklist.
- Classified all 16 mismatch files while preserving PENDING_MANUAL_CHECK for each and WITHHELD on affected rows. Three HDFC candidates are pointer letters, and one ICICI candidate has 59/59 normalized extracted pages matching with an extra cover.
- Investigated the current branch: the AU Q3 FY26 candidate hash matches the existing intake file `AU_SFB_Q3FY26_PressRelease.pdf`. It is a 7-page press-release filing, whereas the original 16-page results filing starts with a board-outcome letter. This is a different-document-type lead, not a resolved edition or authenticated filing join. It covers two mismatch rows.

## Missing and why

- **Three distinct BSE CSV files**, not twelve: each file covers four banks, making twelve claims. The March file is already present and checked. `local_fetch_manifest.csv` lists the three exact filenames, claimed paths, hashes and quarters.
- **Eleven candidate PDF bodies**, not twelve: one of the twelve was found on this branch as described above. The manifest gives exact asset names, expected sizes/hashes and claimed Windows paths. These hashes and paths are source-inventory claims; an exchange-archive file with a different hash must not be silently substituted.
- Calendar-open proof, corporate-action/security continuity, source authentication and capture timing remain open. A local copy/hash match alone cannot close these gates. Source clocks and dissemination dates are claims; the assessment-date discrepancy is preserved.

## Status

All nine HDFC rows, 92 mismatch rows and 16 market rows remain WITHHELD. The mismatch source summary says RESTAMPED_NSE_SAME_FILING, but all 16 templates say PENDING_MANUAL_CHECK; no verdict was invented. `phase1_admission_ready` remains false; scoring, routing, calibration and frozen V1 are unchanged. The manifest excludes its own hash.

## Operator receipt added

The attached `phase1_local_fetch_verification_receipt.csv` reports all 14 requested files exist on the operator's machine and match their expected hashes. It covers 11 PDFs (57 mismatch rows) and three BSE CSVs (12 market rows). The source files themselves were not supplied to this environment; these are receipt claims, not independently checked source bytes. The local-fetch manifest's three BSE sizes have been backfilled from the reported sizes, not independently verified.

The receipt records `size_match=False` for the three BSE files; their previous expected-size fields were blank, so these are not successful size comparisons. That field remains unchanged in the archived receipt; the false values are not represented as successful size comparisons. The 11 PDF entries report `size_match=True`. Edition/doc-type, BSE calendar, corporate-action/security-continuity and authenticated timestamp gates remain open; all affected rows remain WITHHELD and admission remains false.

## Follow-up 14-of-14 operator check

`phase1_manifest_check_14_of_14.csv` reports `exists=True`, `size_match=True`, and `hash_match=True` for all 14 entries. The receipt's 14 unique type/filename pairs match this run's fetch manifest. This receipt contains pass/fail flags, not actual byte counts or hashes. It is an operator report; the 14 source files were not read in this environment. The prior receipt, including its three `size_match=False` entries, remains preserved unchanged.

Calendar, corporate-action/security-continuity, authenticated timing and mismatch edition/document-type checks remain open. Phase 1 admission remains false.
