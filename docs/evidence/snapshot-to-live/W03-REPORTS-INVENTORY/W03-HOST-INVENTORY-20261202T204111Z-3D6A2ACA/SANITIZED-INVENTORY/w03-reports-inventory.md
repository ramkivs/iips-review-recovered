# W03 Reports inventory - sanitized summary

- Schema: `iips.w03.reports-inventory.summary/v1`
- Outcome: **INVENTORY_COLLECTED**
- Evidence eligibility: **HOST_INVENTORY_SUBJECT_TO_REVIEW** (never an acceptance)
- Consumer observation: 2026-12-02T20:41:11.994Z to 2026-12-02T20:41:12.534Z
- Store: READ / ROWS_ENUMERATED
- Read-only method: VERIFIED_PRIVATE_COPY; source opened by SQLite: false; WAL: NOT_PRESENT; source identical after run: true; private copy removed: true
- Rows: 4 total, 4 persisted, 0 unreadable; chains: 4 (0 broken); owner partitions: 1

| Report type | Producer class (repository model) | Classification | Versions | Chains | Head version | Revision recorded | Matches captured portfolio and revision |
|---|---|---|---|---|---|---|---|
| Executive | TRANSIENT_UNLESS_OPERATOR_PERSISTED | PERSISTED | 1 | 1 | 1..1 | 0 | 0 |
| Portfolio Summary | TRANSIENT_UNLESS_OPERATOR_PERSISTED | PERSISTED | 1 | 1 | 1..1 | 0 | 0 |
| Investment Committee | DECLARED_NOT_PRODUCED | NOT_PRESENT | 0 | 0 | - | 0 | 0 |
| Allocation Recommendation | DECLARED_NOT_PRODUCED | NOT_PRESENT | 0 | 0 | - | 0 | 0 |
| Sector Dashboard | DECLARED_NOT_PRODUCED | NOT_PRESENT | 0 | 0 | - | 0 | 0 |
| investment.company-assessment | PERSISTED_ONLY | PERSISTED | 1 | 1 | 1..1 | 0 | 0 |
| investment.holding-disposition | PERSISTED_ONLY | PERSISTED | 1 | 1 | 1..1 | 1 | 0 |
| investment.change-report | PERSISTED_ONLY | NOT_PRESENT | 0 | 0 | - | 0 | 0 |

## Reconciliation against the captured revision: RECONCILED_AGAINST_CAPTURE

- Exact-capture SHA-256: c5dd51f51025e3e17e3b798164c6b8078fa5487392d8f0dfd96be9bb7c79eda3
- Captured revision: 1
- PORTFOLIO_AND_REVISION_MATCH: 0
- PORTFOLIO_MATCH_OTHER_REVISION: 1
- PORTFOLIO_MATCH_REVISION_NOT_RECORDED: 0
- OTHER_PORTFOLIO_REFERENCE: 2
- NO_PORTFOLIO_REFERENCE: 1
- NOT_EVALUATED: 0
- Artifacts carrying the captured provenance digest: 0

## Sealed API replay

- none: this inventory was not taken from a sealed API-response package.

## Limitations

- This is an inventory of persisted artifact METADATA. Report content was not read.
- TRANSIENT_ONLY and the producer classes are statements about the repository source, not host observations: a transient report leaves nothing on disk to enumerate.
- Linkage is established only by the portfolio component of an artifact scope and by provenance.portfolioRevision. Nothing is inferred from time, type, issuer or holdings.
- A portfolio and revision match shows what the artifact records. It does not show that the artifact was computed from the captured holdings.
- The copy is one point-in-time state of the store. Artifacts persisted after it are not included.
- Consumer observation times are this utility's clock. Stored instants are values the store holds. They are different facts.
- Rows of every owner partition in the store are counted. The Reports transport serves one declared owner only.
- evidenceEligibility is never an acceptance. W03 is accepted only after review.
