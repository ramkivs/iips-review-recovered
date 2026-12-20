# W11 EOD source-leaf experiment — fictional only

## New finding

The previous [parent-record prefilter](P5-W11-EOD-BRIDGE-FIXTURE.md) is **insufficient** even if the caller supplies correct parent dates. In a controlled annual fictional W11 test, the period container remains the original public filing but its `NET_PROFIT` observation refers to a fictional filing dated the next day. The parent-only bridge allows it, and W11 returns ROA 2 and composite 69.7 rather than the original 1 and 65.1. This proves the synthetic bypass for that test input, not that any actual portfolio or real source was affected.

## Narrow guard experiment

`w11_leaf_guard_fixture.ts` adds pre-execution date/rights **assertion** checks to present and disclosed-nil source leaves inside periods and metric observations. It rejects unsupported non-filing source leaves, unknown/ambiguous evidence, future leaf dates and any populated period `derived` map because its dependency lineage is not inspected. Tests show it withholds the future profit leaf and a future metric-observation leaf, refuses unsupported derived inputs, and still executes the original fictional fixture. Ten tests across both fixture helpers pass.

This is intentionally conservative and incomplete, **not a production fix**: source IDs, publication dates, rights and classifications remain caller assertions; forged, mislabeled or overwritten values can pass. Period-end metadata alone cannot prove which cell was used. The guard doesn't reconcile source bytes to values, bind period, source scope and issuer to actual documents, validate lineage on all dataset representations, consider price/corporate actions, establish completeness of history, or implement real quarterly W11 scoring. Derived values are refused rather than traced; unknown branches and all other sectors need independent coverage. The code retains an annual closing-balance test opt-in solely to reach current W11, not an approved HDFC methodology. Neither helper is imported in production.

## Verification

From `iips-platform`: `./node_modules/.bin/tsx --test ../handoff/hdfc-bank-pilot-2026-12-13/test_w11_leaf_guard_fixture.ts ../handoff/hdfc-bank-pilot-2026-12-13/test_w11_eod_prefilter_fixture.ts` — **10/10** passing. No real HDFC data or protected dataset modified.
