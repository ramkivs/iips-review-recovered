# Phase 1 closeout and local-fetch list

## Done
- Rechecked the 38-file source snapshot and the two HDFC sidecar sizes and SHA-256 values. All nine rows are `CONFIRMED_IN_RESULTS_FILING` and remain `WITHHELD`; the original worklist and run remain unchanged.
- Reclassified the 16 mismatch documents without changing their `PENDING_MANUAL_CHECK` verdict: three HDFC pointer letters, one ICICI text-parity candidate with extra cover, **one AU press-release candidate**, and 11 candidate PDFs not found on the branch. All 92 affected rows remain withheld.
- Important correction from searching every tracked branch blob by size and hash: the candidate named `AU_SFB_Q3FY26_Results_NSE.pdf` is already present at `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q3FY26_2025-12-31/AU_SFB_Q3FY26_PressRelease.pdf`. Its seven-page body identifies itself as a press release; the separate 16-page intake results filing identifies itself as a board-meeting outcome/results filing. Matching hash to the release inventory does not authenticate the exchange origin or make them identical documents.

## Missing and why
- The 12 unverified market **rows** refer to **three distinct CSV files**, four bank rows per file; not 12 distinct files. `local_fetch_manifest.csv` lists all three filenames, source-path and URL claims, dates, expected hashes and affected row numbers. No expected byte size was supplied.
- Eleven candidate PDFs remain absent from the branch; their release asset names, claimed Windows paths, sizes, hashes, quarters and affected row numbers are in that same manifest. The earlier count of 12 was before finding the AU bytes under a different filename.
- Matching these files would check byte consistency, not by itself prove the exchange download, capture time, BSE calendar, corporate actions, security continuity, or appropriate as-of selection. No claim is made that a filename or claimed Windows path is currently accessible.
- The source summary says `RESTAMPED_NSE_SAME_FILING`, but the template says `PENDING_MANUAL_CHECK` for all 16. The discrepancy is not adjudicated. Corporate-actions coverage, calendar-open record and authenticated capture timing remain not evidenced. Phase 1 admission remains false.

All file hashes are SHA-256. Source local paths, timestamps, URLs and release-inventory hashes are claims, not independently authenticated evidence. New run timestamps use the environment clock and are not trusted timestamps. No scoring, routing, calibration or frozen V1 changes were made.
