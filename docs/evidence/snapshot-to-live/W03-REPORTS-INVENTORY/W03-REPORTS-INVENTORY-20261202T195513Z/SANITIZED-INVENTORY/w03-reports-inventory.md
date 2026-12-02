# W03 Reports inventory - sanitized summary

- Schema: `iips.w03.reports-inventory.summary/v1`
- Outcome: **INVENTORY_COLLECTED**
- Evidence eligibility: **NOT_EVIDENCE_NOT_A_WINDOWS_HOST** (never an acceptance)
- Consumer observation: 2026-12-02T19:55:13.911Z to 2026-12-02T19:55:13.916Z
- Store: READ / ROWS_ENUMERATED
- Read-only method: VERIFIED_PRIVATE_COPY; source opened by SQLite: false; WAL: null; source identical after run: null; private copy removed: null
- Rows: 4 total, 4 persisted, 0 unreadable; chains: 4 (0 broken); owner partitions: 1

| Report type | Producer class (repository model) | Classification | Versions | Chains | Head version | Revision recorded | Matches captured portfolio and revision |
|---|---|---|---|---|---|---|---|
| Executive | TRANSIENT_UNLESS_OPERATOR_PERSISTED | PERSISTED | 1 | 1 | 1..1 | 0 | 0 |
| Portfolio Summary | TRANSIENT_UNLESS_OPERATOR_PERSISTED | PERSISTED | 1 | 1 | 1..1 | 0 | 0 |
| Investment Committee | DECLARED_NOT_PRODUCED | NOT_PRESENT | 0 | 0 | - | 0 | 0 |
| Allocation Recommendation | DECLARED_NOT_PRODUCED | NOT_PRESENT | 0 | 0 | - | 0 | 0 |
| Sector Dashboard | DECLARED_NOT_PRODUCED | NOT_PRESENT | 0 | 0 | - | 0 | 0 |
| investment.company-assessment | PERSISTED_ONLY | PERSISTED | 1 | 1 | 1..1 | 0 | 0 |
| investment.holding-disposition | PERSISTED_ONLY | PERSISTED | 1 | 1 | 1..1 | 1 | 1 |
| investment.change-report | PERSISTED_ONLY | NOT_PRESENT | 0 | 0 | - | 0 | 0 |

## Reconciliation against the captured revision: RECONCILED_AGAINST_CAPTURE

- Exact-capture SHA-256: 1e10442aad1fc599b137dc1073379141d039a7be76913fbed9b9652404ef6884
- Captured revision: 4
- PORTFOLIO_AND_REVISION_MATCH: 1
- PORTFOLIO_MATCH_OTHER_REVISION: 0
- PORTFOLIO_MATCH_REVISION_NOT_RECORDED: 0
- OTHER_PORTFOLIO_REFERENCE: 2
- NO_PORTFOLIO_REFERENCE: 1
- NOT_EVALUATED: 0
- Artifacts carrying the captured provenance digest: null

## Sealed API replay (the Reports surface a finished host execution served)

- Package: W15 / STL-10-W15-20261128T103428Z
- Status: **VERIFIED**
- Manifest: SHA-256 `1e10442aad1fc599b137dc1073379141d039a7be76913fbed9b9652404ef6884`; 6 of 9 entries recomputed and matched before replay; 3 listed file(s) absent under the disclosed publication policy (`*.log`, `LOCAL-ONLY-DO-NOT-PUBLISH/`)
- Served: 4 artifacts, 4 chains, 1 owner partition(s)
- Served report types: Executive, Portfolio Summary, investment.company-assessment, investment.holding-disposition
- Reports owner declared by `GET /api/reports/context`: true
- Comparison basis: portfolio and revision recorded; the digest is not on the wire
- Replayed at: 2026-12-02T19:55:13.912Z

## Limitations

- This is an inventory of persisted artifact METADATA. Report content was not read.
- TRANSIENT_ONLY and the producer classes are statements about the repository source, not host observations: a transient report leaves nothing on disk to enumerate.
- Linkage is established only by the portfolio component of an artifact scope and by provenance.portfolioRevision. Nothing is inferred from time, type, issuer or holdings.
- A portfolio and revision match shows what the artifact records. It does not show that the artifact was computed from the captured holdings.
- The copy is one point-in-time state of the store. Artifacts persisted after it are not included.
- Consumer observation times are this utility's clock. Stored instants are values the store holds. They are different facts.
- Rows of every owner partition in the store are counted. The Reports transport serves one declared owner only.
- evidenceEligibility is never an acceptance. W03 is accepted only after review.
