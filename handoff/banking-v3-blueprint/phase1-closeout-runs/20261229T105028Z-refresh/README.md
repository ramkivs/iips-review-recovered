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
