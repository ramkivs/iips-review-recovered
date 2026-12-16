# Consumer E-06 — 14-record disposition reconciliation

**Status: local-seal reconciliation, not a source audit or gate admission.** The full existing pool was replayed from the verified local candidate/revision/supplement chain. For each observation, the new inventory binds the active base digest and, where applicable, the supplement digest; checks the active supplement points to that base; reconciles all seven Consumer metric fields against the pinned 14-record / 43-value pool; and keeps the recorded withholding reason for every absent metric. It does not create or amend a gate artifact.

| Active metric | Present candidate values | Missing candidate values |
|---|---:|---:|
| EBITDA margin | 14 | 0 |
| Revenue growth | 10 | 4 |
| Margin resilience | 9 | 5 |
| Debt / EBITDA | 4 | 10 |
| ROIC | 4 | 10 |
| Price contribution | 1 | 13 |
| P/E | 1 | 13 |
| **Total** | **43** | **55** |

All 55 missing fields have a recorded local reason. These reasons are **claims to examine**, not proof that evidence cannot exist. No missing field was converted to zero or genuine NA, and supplement-provided fields are not incorrectly counted as missing just because the earlier base had withheld them. No-estimate status across the set remains unknown.

The local base records identify **12 classifications as `PILOT_ASSUMPTION` and two as `PROVISIONAL_PAGE_SIGNALS`**. Those labels are not source-admitted classifications. The data also explicitly label two HUL PBT source terms as operator carryovers: FY23 (used in the FY25 record) and FY26. A carryover is a transcription route, **not by itself proof of an estimate or a mistake**. Independent labelled-row checks already match the FY26 amount, while the FY23 continuing-versus-total perimeter remains unresolved; neither has completed a full record audit.

`consumer-pool-disposition-inventory.json` contains the per-record field statuses, reasons, base/supplement links, classifications and operator-carryover flags. To reproduce locally, run `cd iips-platform && ./node_modules/.bin/tsx scripts/consumer-pool-disposition-inventory.ts`. The tool replays the prior pinned pool and verifies its existing local artifact chain. It does not open the original Windows PDFs, establish point-in-time availability, validate reasons against source pages, or independently prove classifications or no-estimate status.

The four-record sample's nine source-extract arithmetic matches remain partial, not a precommitted independent audit. The source-byte-bound dataset, a functional Consumer source-admission verifier and gate freeze writer, and the governance interpretation of the audit denominator remain unfinished. **E-06 stays NOT ENTERED.**

Twenty targeted TypeScript tests passed, including the new reconciliation's rejection of a changed metric, a supplement bound to the wrong base, and an unaccounted active input; platform typecheck passed. No gate/state file was changed.
