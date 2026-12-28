# Common BSE snapshot for Phase 1 review

The user delegated the date and venue choice. For this **current-review snapshot**, use BSE `ClsPric` at EOD **2026-12-11** (Friday), a verified session before the session's review date of 2026-12-13; no claim is made that later special sessions did not occur. This date is before the requested 2026-12-24 ceiling. BSE's daily response records trade and business date 11 December and positive activity for each security; it is direct session evidence rather than an inferred holiday substitution. This choice is for a common cross-bank valuation date: it is **not** a historical as-of for each quarter and must not be used to backtest those quarters. Earlier financial periods can be reviewed as components of the common snapshot only after their own publication, basis and provenance checks. No claim is made that all components pass those checks.

On 2026-12-13 the selected parsed text of [BSE's daily CSV](https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_20261211_F_0000.CSV) showed:

| Bank | ISIN / BSE code | ClsPric, INR | Volume | Trades |
|---|---|---:|---:|---:|
| AU SFB | INE949L01017 / 540611 | 957.15 | 113897 | 5026 |
| HDFC Bank | INE040A01034 / 500180 | 868.60 | 1344351 | 18780 |
| ICICI Bank | INE090A01021 / 532174 | 1676.05 | 287697 | 8355 |
| SBI | INE062A01020 / 500112 | 1140.20 | 229779 | 8058 |

There are **four distinct market observations**, linked in the explorer to four quarterly labels per bank for this single snapshot. They are not sixteen independent dates. These are `ClsPric`, not `SttlmPric` or NSE close. They are reference leads and do not change the 16 missing/withheld candidate values. `PHASE-1-BSE-20261211-EXCHANGE-TEXT.csv` manually transcribes four complete selected parsed rows. Its SHA-256 is a hash of that local excerpt only, not the exchange file. The full exchange bytes, byte hash and exchange-file uniqueness have not been captured or verified. Observation occurred after the selected as-of; `retrieved_later` is explicit and no historical possession is implied. Securities' same-share/BVPS links, corporate actions, source-file adjustment basis, and filing publication/document provenance remain unverified. Matching ISIN/code/ticker and session activity in an excerpt are evidence but do not prove continuity or absence of corporate actions.

The previous March 30 rows remain separate quarter-end *references*, not the selected snapshot. No period-specific substitution or financial arithmetic is performed. Candidate admission and formal qualification remain withheld pending row-specific evidence; this is not a determination that every row is disqualified. Engine registration, scoring, routing and Phase 2 are unchanged.

Reproduce the machine-readable data with `python3 handoff/banking-v3-blueprint/local-sidecar/phase1_bse_snapshot_review.py --repo . --output <new-file>` and regenerate the explorer with `PYTHONPATH=/tmp/iips-phase1-pdf-libs python3 handoff/banking-v3-blueprint/local-sidecar/phase1_row_assessment.py --repo . --output <new-directory>`. The comparator validates the excerpt pin, security identifiers, BSE/date/session, price range and activity, but cannot independently authenticate its manual transcription or prove absence of other rows. See `PHASE-1-BSE-CLOSE-REVIEW.md` for the earlier branch file comparison.
