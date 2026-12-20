# P9 — single-user local offline decision

**Decision: complete.** The user chose the existing offline HDFC viewer for personal use on their own system. It reads a locally selected holding JSON and uses a fixed manually reviewed HDFC Bank standalone Q2 FY27 calculation. It is not a current quote or a continuously updating score. No production, distribution, or shared/live deployment is in scope. Source authentication and exhaustive revision-history work are permanently out of scope for this tool, not outstanding gates. This decision does not assert those checks were performed.

## Use

1. Download the updated offline viewer from the **Score breakdown download** preview. Open the downloaded HTML locally, then select the existing private holding JSON. The JSON is not needed by the download service and should remain private.
2. Read **69.6/100** as the provisional 13 December 2026 EOD result for reported standalone Q2 FY27 ratios. The view explains the individual bands and weighted contributions.
3. If you later manually review an actual correction for that same quarter and cutoff, use the optional local revision procedure in `P5-LOCAL-MANUAL-REVISIONS.md`. It only considers versions supplied to it. Do not assume it will discover corrections. The viewer does not automatically update for a new quarter.

## Interpretation

- Quarterly use of the frozen Banking thresholds is unvalidated; three pillars (growth, operating efficiency and valuation) are neutral 50, not measured. The displayed price does not affect the score.
- The score is historical, figures and dates are manually supplied, and CASA availability on the score date is uncertain. ROA, ROE and IEA NIM are used as reported; their exact averaging and annualisation conventions remain unknown; no extra annualisation is applied.
- The holding snapshot is non-live, its quote time unknown, and it does not establish the holding or price at the score date.
- The viewer does not use W11. If using the separate W11 path for local historical backtests, its known future-restatement lookahead issue can affect historical results.

The P0–P9 personal offline roadmap is complete. Earlier broader exploration and status logs remain historical records, not a list of work required for this decision.
