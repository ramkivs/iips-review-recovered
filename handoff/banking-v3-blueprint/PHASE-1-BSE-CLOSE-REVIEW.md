# BSE cash-market reference review

The earlier assertion that the Windows store was necessary to find any close data was wrong. The branch already contained a complete BSE-format daily file. This review makes four of its rows visible in the offline explorer; it does not admit them as study inputs or change the engine.

## Source and reconciliation

- Local file: `handoff/consumer-e06-2026-12-13/reviews/_sources/BhavCopy_BSE_CM_0_0_0_20260330_F_0000.CSV`, SHA-256 `5197f95457d4171433eb10af00b3c4c2dd424354aaa5971f309e5fea8e97b6a0`. It was added by commit `e2f60e9af6681982cb50183f29ce7f2fd00d0c9b`; `scripts/push-ihcl-evidence.ps1` separately records this same local hash and size. Neither proves direct exchange capture.
- Independently inspected [BSE's parsed CSV response](https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_20260330_F_0000.CSV), observation date 2026-12-13. Its header and each complete bank row were compared field-for-field to the local rows. The small exchange-text CSV in this directory is a **manual transcription of parsed response text**, not the original downloaded bytes; its SHA is not a full BSE-file hash. Parsed responses establish neither original-file byte identity nor prior possession.
- Each row has matching BSE security code, ISIN and ticker, CM/STK/A/F1, the same trade and business date, positive volume and trades, and a positive `ClsPric` between its low and high. These checks do not independently establish continuous security identity or an adjustment policy.

| Bank | ISIN / BSE code | Local CSV line | BSE ClsPric ₹ | BSE SttlmPric ₹ | NSE third-party close ₹ |
|---|---|---:|---:|---:|---:|
| AU SFB | INE949L01017 / 540611 | 3219 | 842.75 | 842.70 | 842.70 |
| HDFC Bank | INE040A01034 / 500180 | 88 | 731.80 | 731.55 | 731.55 |
| ICICI Bank | INE090A01021 / 532174 | 2144 | 1205.20 | 1205.90 | 1205.90 |
| SBI | INE062A01020 / 500112 | 53 | 979.80 | 979.40 | 979.40 |

The BSE `SttlmPric` happens to match the separately sourced NSE mirror `ClsPric` for these four rows; this does **not** make it the BSE `ClsPric`. The venue must be pinned, never silently swapped. The NSE mirror remains a third-party reference, not an authenticated exchange copy.

The local **NSE holiday circular** (not a BSE open-day record; `handoff/consumer-e06-2026-12-13/reviews/Exchange_Trading_Calendar_2026.pdf`, SHA-256 `aa97e0afc0ce394097f2fc62631c68e3c2e4c7c23541ed35f21d9fc06b0dcacb`) lists 31 March 2026 as a holiday. It is evidence for a calendar review, not a substitute for proving this is the study's required as-of. The March 30 trade predates quarter end and the later earnings publications. No row-specific as-of or venue selection, historical capture, corporate-action coverage and same-share/adjustment join has been established. As-of ceiling 2026-12-24 is a ceiling, not a pinned date. Rows remain **reference leads**, not scored values. Failure to admit under this incomplete review is not proof a row fails all eligibility conditions.

The 2026-12-24 BSE-format file on the branch was not used to infer a study as-of; the 2025-05-30 file was not modified. BSE's parsed text for other dates was reachable but only a subset of rows was examined, so those partial observations were not promoted. The Windows close store is not needed to establish these four local references, but has not been joined or assessed here.

## Reproduction

`PYTHONPATH=/tmp/iips-phase1-pdf-libs python3 handoff/banking-v3-blueprint/local-sidecar/phase1_row_assessment.py --repo . --output <new-directory>` regenerates the explorer when `pypdf` is installed. The BSE comparator runs inside that build and fails closed for a changed local file, mismatching transcription, duplicate identities, invalid trading activity or incorrect exchange/date. `phase1_bse_close_review.py --repo . --output <new-json>` produces the standalone reconciliation. Tests: `PYTHONPATH=/tmp/iips-phase1-pdf-libs python3 -m unittest discover -s handoff/banking-v3-blueprint/local-sidecar -p 'test_phase1*'`.

The repository contains a release/intake date claim of 2026-12-28, later than this session's 2026-12-13 review date. It remains flagged as an unverified future claim, not treated as proof of capture or backdated to this review. The historical pilot date, review date and study ceiling are separate concepts.
