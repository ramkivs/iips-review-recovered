# W12 evidence package — A13 (STL-W12-A13-20261214T160229Z)

## Face facts — a labelled partial

> **63 of 65 eligible positions valued on one captured revision** (`DHAN_PORTFOLIO`, revision 5).
> `identityUnresolved` = 0. `observedTotalIsPartial` = true. **D1 monetary is NOT MET.**
> **W20 remains `BLOCKED / DENOMINATOR_INDETERMINATE`.** θM = 1 (settled 2026-12-13).

The two unvalued rows remain in the population with a null exposure. No coverage percentage or
ratio is asserted: the W20 gate admits no partial ratio.

## What this package contains

- `docs/W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md` — the D1/D2/D3 methodology decision record
- `docs/W12-CURRENT-STATE-2026-12-11.md` — the current-state record
- `docs/34-A12-CLOSED-LABELLED-PARTIAL-2026-12-14.md` — the A12 close record
- `output/w13-report-5-w20-mxmu13vz-6d726ef2f913.json` — the accepted valuation report (sha256 `39ad4390a180ff5dabecd14ff17b414e7171cb08b44bc6a87ee7aba5d1564b4c`)
- `output/w20-gate-replay-mxngodbb.json` — gate replay over that report (BLOCKED / DENOMINATOR_INDETERMINATE, θM 1)
- `output/A12-CONFIRMATION-RECORD.md` — the A12 confirmation record
- `output/A12-parameters.json` / `.txt` — the derived A12 parameters
- `output/w12-synthetic-vectors-vitest.json` — synthetic-vector test evidence (18/18)
- `checks.json`, `result.json`, `execution.json`, `manifest.json`, `manifest-verify.json`

## What this package does NOT claim

- That D1's monetary clause is satisfied — it is NOT MET on this run.
- That W20 passed — it is BLOCKED / DENOMINATOR_INDETERMINATE.
- That the two unvalued rows are explained here — see the W20 attribution records (docs 27, 32) cited below.
- Any coverage ratio or percentage.

## Earlier December evidence — cited by reference

The package scope is the accepted run only. Earlier December records are cited, not copied:

- `docs/integration/W12-RUNBOOK-STATUS-2026-12-11.md` §Item 4 — the A13 requirement
- `docs/snapshot-to-live-runbooks/27-W20-FINAL-RECORD-2026-12-14.md` — W20 final record (63 of 65, two named rows)
- `docs/snapshot-to-live-runbooks/32-W20-CLOSING-ATTRIBUTION-2026-12-14.md` — the eleven-link attribution chain
- `docs/snapshot-to-live-runbooks/33-A12-FINAL-STATE-2026-12-14.md` — A12 final state before the labelled-partial close
- `docs/snapshot-to-live-runbooks/35-A13-PUBLISH-PACKAGE-2026-12-14.md` — this package's scope and publication steps

## Verify it

Recompute every digest in `manifest.json` (`manifest-verify.json` records the publisher's own check):
each listed file must be present and its SHA-256 equal to the manifest entry.
