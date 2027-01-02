# Banking V3 Q2 FY27 rebound — delegated local test-use decision

**Decision identifier:** `O3`
**Decision date:** 2027-01-02

> **ADMITTED AS CANDIDATE INPUT FOR LOCAL PERSONAL USE**

The operator requested and delegated preparation and admission of the four-bank Q2 FY27 evidence for this single-user, non-production local test, rebound to the Phase 7 successor-rebuild base dataset. This records that delegation for the exact candidate input below; it is an operator assertion, not an independent verification of third-party rights or of any source document. It does not assert that the data has been installed.

Prior record pinned: `docs/integration/IID-O3-BANKING-V3-Q2-LOCAL-DECISION-2026-12-13.md` (`sha256:1fe5ed079c332266e262deb4a6cac53e7c1a6622def9827faadd6ba6330925a4`). The rebound delta is byte-identical to the input admitted there except `baseDatasetVersion`, updated from `sha256:4ec0741e2a1683c9ed4b2b062071f6a03ae779aed5dc37f82c517b785bd30b9f` to `sha256:caa84089ded8577afaef3a17abfc7897b16141297071fb311b2881fc2abcdfc5` so the delta binds to the successor-rebuild base. Periods, evidence and source-basis definitions are unchanged.

| Input | Exact input digest |
| --- | --- |
| `banking-v3-q2fy27-delta.json` | `sha256:21b08b8a5a5cf95d10bca0d00e507cfde477c9f0393e713e7feb56e58f2debaa` |

Only the exact input above is admitted. A changed file requires a fresh decision. Existing input decisions and their restrictions remain in force. The input remains operator-supplied and all source, scope, timing and mask caveats travel with its evidence. The operator reported that the intake RunAt dates were the PDF download times; they are preserved as date-only where timezone is unknown. Some supplied capture and existing decision dates postdate the session date; this record does not resolve that clock conflict or claim historical possession. `retrievedLater` remains unchanged.

This decision does not admit or promote securities, declare corporate-action coverage, identify a consumer pin, establish a backup, change an identity source, guarantee a score, or provide financial validation. OWNER_LOCKED_V3 is an owner-locked, previously unverified engineering calibration. Missing or unsupported inputs remain masked; no V1 fallback is authorized.

Restrictions: Local personal use only; Single user; local host only.; No commercial or production deployment.; No SaaS, multi-user, hosted or service-bureau use.; No redistribution; No re-licensing or transfer.
