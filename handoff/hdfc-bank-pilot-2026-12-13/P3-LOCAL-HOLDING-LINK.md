# P3 — local HDFC holding-to-score link

For the owner's personal-use pilot, `local_hdfc_holding_score.ts` links a manually supplied domestic equity ISIN to the P2 local provisional HDFC score. It accepts only `INE040A01034` (case and surrounding whitespace normalized). A missing, incorrect or different ISIN, a ticker/scrip alone, and NYSE `HDB` all refuse without a score. The match returns `LOCAL_ISIN_MATCH` with an explicit warning: **the user's actual holding, ownership, exchange/listing and effective dates have not been verified**. It does not connect to a broker, portfolio store, API or frontend, and does not change production identity resolution, annual W10/W11 or the disabled quarterly route. It does not establish that the user owns HDFC shares.

If the owner's portfolio shows that exact ISIN, run locally from the repository root:

```sh
cd iips-platform
./node_modules/.bin/tsx ../handoff/hdfc-bank-pilot-2026-12-13/local_hdfc_holding_score.ts INE040A01034
```

The result includes the existing **69.6 / 100 provisional local score**, its eight ratios, neutral-pillar and methodology caveats, and the historical availability limitation. This is a command-line connection, not a portfolio screen or actual owner-bound holdings integration. The 13 December 2026 date remains the score's fixed historical pilot EOD, not a current live valuation. No data is sent or written by this command. Supplying the known public ISIN in tests is an example, not evidence of a holding.

New tests cover an exact manual match and refusal of missing, wrong, malformed, ticker-only, BSE-code-only and ADS-only identifiers, and verify the live quarterly boundary remains disabled. Together with the local score and existing identity-resolver regression suites **35/35 tests passed**. Strict local typecheck and platform typecheck passed. The existing identity-resolver tests use synthetic fixtures; they do not validate the actual HDFC holding.

## Next practical step

Connect this local-only result to an actual user-supplied holding or local portfolio view, with the same caveats and without enabling a shared, automated or distributed route. That requires access to the local portfolio data or a user-provided row/ISIN; do not infer ownership from this sample. A governed effective-dated roster is not necessary to use the simple manual local match, but is required before claiming a fully resolved exchange/listing or silently linking a real portfolio row.
