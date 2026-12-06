# W11-DG — Source-Access Enablement and the First Hospitality Issuer Pilot

**Status: ACCESS MEASURED AND BLOCKED. Pilot `BLOCKED_ACCESS` — 0 documents obtained, 0 identities verified, 0 observations. No fixture was used as evidence, and `W-R4` / `PA-W11-VER-01` `E-06` remain open.**

| Field | Value |
| :--- | :--- |
| Work item | `W11-DG` |
| Date | `2026-12-04` |
| Pilot issuer | **Indian Hotels Company Limited** (slot 1 of the `W11-DF` intake list) — *selected, not verified* |
| Probe artifact | `docs/integration/artifacts/w11-dg-2026-12-04/source-reachability.json` — digest `e2286b4d9aad978fcebf9387ee86a008144d8c99a82b981d6392e42275e24bfe` |
| Pilot artifact | `docs/integration/artifacts/w11-dg-2026-12-04/pilot-result.json` — digest `796f28b5956d91541f034dfae3845a65da9b9de5fd17339c228cea05d10992fa` |
| Pilot bundle | `evidence/real-issuer/W11-DG-HOSPITALITY-PILOT-2026-12-04/` — `identity/`, `documents/`, `observations/`, each empty with a README stating what belongs there |
| Enforced by | `scripts/w11-dg-check.ts`, `tests/regression/w11-dg-source-access.test.ts` |
| Reproduce | `npx tsx scripts/w11-dg-reachability.ts` then `npx tsx scripts/w11-dg-pilot.ts` |

---

## 1. What was asked, and what happened

The work item asked for one real hospitality issuer, identity-verified from authoritative evidence, with its annual reports obtained for the admissible window, archived and hashed, then run through period alignment, engine mapping, validation and audit.

**The identity step could not be taken, so the rest could not follow.** No regulator, exchange or issuer site answers from this environment, and the pilot correctly reports `BLOCKED_ACCESS` rather than degrading into a partial result. The measurement that establishes this is machine-recorded, timestamped and re-runnable (§2), because "we could not obtain documents" is only a finding if the attempt is reproducible.

---

## 2. Which sources are actually reachable

Probe: `HTTP GET`, `redirect: manual`, 8-second abort, `user-agent: iips-governance-probe/1.0`, twelve targets in three classes.

| Class | Target | Result |
| :--- | :--- | :--- |
| Control | `registry.npmjs.org` | **200** |
| Control | `pypi.org` | **200** |
| Control | `api.github.com` (Node `fetch`) | transport failure — `UNABLE_TO_VERIFY_LEAF_SIGNATURE` |
| Identity | `www.gleif.org` | `ECONNRESET` |
| Identity | `api.gleif.org` (LEI records) | `ECONNRESET` |
| Identity | `www.mca.gov.in` (CIN master data) | `ECONNRESET` |
| Document | `www.nseindia.com` (annual reports) | `ECONNRESET` |
| Document | `www.bseindia.com` (announcements) | `ECONNRESET` |
| Document | `www.sec.gov` (EDGAR) | `ECONNRESET` |
| Document | `www.indianhotels.com/investors` | `ENOTFOUND` |
| Document | `www.eihltd.com/investors` | `ECONNRESET` |
| Document | `www.lemon-tree-hotels.com/investors` | `ENOTFOUND` |

**Summary: controls 2 / 3, identity 0 / 3, documents 0 / 6.** Verdict, derived from those statuses rather than asserted: *NO ISSUER OR IDENTITY SOURCE REACHABLE — controls answer, every issuer-document and identity source refuses the connection.*

Three distinctions the artifact keeps, because they change who has to act:

- **A control answers**, so the environment has a network. The conclusion is about **egress policy** — an allowlist grant — and not about connectivity. A dead network would be an operator infrastructure issue; a filtered one is a permission.
- **`ECONNRESET` is a refusal, `ENOTFOUND` is a name that does not resolve.** Both are blocked, but a resolver problem at the issuer's own domain is not the same as a proxy refusing a market-data host.
- **GitHub is reachable to `curl`, `git` and `gh` but not to Node's `fetch`** (the sandbox proxy's CA is not in Node's trust store). Recorded separately in `toolchain`, because "GitHub is blocked" would be false and would misdirect the fix.

**Mirror check.** On the only reachable document host, a repository search for `annual report indian hotels` returned **0 results**. Even a hit would have been inadmissible as `THIRD_PARTY_MIRROR` without a Gate Owner chain-of-custody attestation: a hash proves the file did not change after download, **not** that the issuer published it.

---

## 3. The pilot issuer, and why it is still only a candidate

**Indian Hotels Company Limited** — slot 1 of the twelve-candidate intake list, selected because it is the largest listed Indian hospitality group and the most likely to disclose occupancy and RevPAR in a results release. It was chosen on structure, not on any figure: **no figure was obtainable**, so nothing about its financials informed the selection.

What is *not* established, and must not be read into the above:

- **No LEI.** `api.gleif.org` is unreachable, so the identifier could not be obtained and was not guessed. The `W11-DF` contract rejects a non-LEI-shaped value (`LEI_NOT_RECORDED`) and the pilot rejects a missing source (`LEI_SOURCE_MISSING`).
- **No CIN, no registered office, no corporate status.** `mca.gov.in` is unreachable; an identity asserted from memory is `IDENTITY_EVIDENCE_UNRESOLVED`.
- **No document.** Neither annual report, no results release, no presentation. The four documents the observation contract requires are listed in the bundle READMEs and in `W11-DF`'s `missing-observation-ledger.json`.

Naming the issuer is therefore a statement about *intent to acquire*, and the pilot artifact says exactly that: `identityVerified: false`.

---

## 4. Access prerequisites

Nine blocked sources, each recorded in `prerequisites` with the grant it needs and what it unblocks.

| Source | Needed grant | Granted by | What it unblocks |
| :--- | :--- | :--- | :--- |
| `api.gleif.org` | egress allowlist, HTTPS/443, read-only | operator / environment owner | **LEI verification** — the identity step, without which nothing downstream is admissible |
| `www.gleif.org` | as above | operator | human cross-check of the LEI record |
| `www.mca.gov.in` | as above | operator | CIN and registered-office evidence |
| `www.nseindia.com` | as above | operator | annual reports and results releases (primary archive) |
| `www.bseindia.com` | as above | operator | announcements, annual reports |
| `www.sec.gov` | as above | operator | 20-F/6-K filings for issuers with US listings |
| issuer IR sites (`indianhotels.com`, `eihltd.com`, `lemon-tree-hotels.com`) | as above | operator | **issuer-primary** documents — the only class that needs no attestation at all |

**Minimum viable grant to unblock the pilot:** one identity source (`api.gleif.org`) **and** one document source (the pilot issuer's own investor-relations site). Everything else improves coverage; those two are the gate.

If egress cannot be granted, the alternative is **operator-supplied documents**: the operator downloads the two annual reports and the results release, places them in the bundle, and records provenance as `ISSUER_PRIMARY` with the retrieval date and URL. That path needs no network at all — and it is the path the `W11-DF` bundle was built for.

---

## 5. What the pilot does when material appears

No code change is needed. `scripts/w11-dg-pilot.ts` reads the bundle and runs the state machine:

```
NOT_STARTED ──(identity + documents)──▶ INCOMPLETE ──(observation)──▶ INADMISSIBLE / ADMISSIBLE
     │                                     ▲
     └──(access denied, nothing obtainable)┴──▶ BLOCKED_ACCESS
```

Rules that make it more than a checklist:

1. **Provenance is classified, not assumed.** `ISSUER_PRIMARY` and `REGULATOR_ARCHIVE` are admissible; `THIRD_PARTY_MIRROR` needs a named Gate Owner attestation. A code host is a mirror.
2. **Identity must rest on a document in the bundle** and carry its own source URL; otherwise `IDENTITY_EVIDENCE_UNRESOLVED` / `LEI_SOURCE_MISSING`.
3. **Both fiscal years must be present as annual reports** — one year is not a window (`ANNUAL_REPORT_MISSING`).
4. **Every archived file is re-hashed** on each run (`DOCUMENT_FILE_HASH_MISMATCH`).
5. **The observation is validated and independently audited** before the status can reach `ADMISSIBLE`; an absent observation is `INCOMPLETE`, never "admissible pending".

Run today: `BLOCKED_ACCESS`, `received: identity false · documents 0 · observation false`, with the three finding codes and a next step that names the grant to seek.

---

## 6. Current result, stated without softening

| Element | Result |
| :--- | :--- |
| Pilot issuer | Indian Hotels Company Limited — **selected**, identity **not verified** |
| Authoritative identity evidence | **none obtained** (0 of 1 LEI records; 0 of 1 CIN records) |
| Source documents | **none obtained** (0 of 4 required; 0 of 2 annual reports) |
| Document hashes | **none** — nothing archived, so nothing to hash |
| Admissible fiscal years | **none** (`FY2025`, `FY2026` both absent) |
| Observations produced | **0** |
| Audit result | **not attemptable** (no record to sample) |
| `PA-W11-VER-01` `E-06` | **unsatisfied** — unchanged |
| `W-R4` | **open** — unchanged |

No fixture was substituted for any of these. The three `W11-DF` self-test fixtures remain what they were: proof that the machinery runs, rejected on every path with `SYNTHETIC_RECORD`, and excluded from `pilot-result.json` by an explicit check.

---

## 7. Validation

| Check | Result |
| :--- | :--- |
| `npm run typecheck` | clean |
| `npm test` | **790 / 790** (+19) |
| `npm run test:iid` | **1850 / 1850** |
| `w11-dg-check` | **PASS** (56) |
| `w11-dg-source-access` | **19 / 19** |
| `w11-df-check` | **PASS** (67) |
| `w11-de-check` | **PASS** (94) |
| `w11-dd-check` | **PASS** (111) |
| `w11-dc-check` | **PASS** (89) |
| acceptance / `np12-n4` | **45 / 45**, **51 / 51** |
| `w10-reconciliation-check`, `w11-da-b5-check`, `lint:rosters` | **PASS**, **PASS (122)**, **PASS** |
| `git diff --check` | clean |

---

## 8. Boundaries

No certification, no registry entry, no routing activation, no live qualification, no release. No engine, calibration, mapping or ratified score changed. No synthetic figure entered any artifact. No `G-3` content. The gate's state of record was not touched: no role filled, no candidate frozen, no observation recorded.

PR **#699** remains **OPEN** and **unmerged**.

---

## 9. The exact next step

**Grant egress to `api.gleif.org` and to one issuer investor-relations host** — or have the operator place the four documents in `evidence/real-issuer/W11-DG-HOSPITALITY-PILOT-2026-12-04/documents/` with their retrieval metadata.

Then, in order: `w11-dg-reachability.ts` (re-measure) → verify the LEI and write `identity/identity.json` → archive the documents and write `documents/manifest.json` → map the nine inputs and seal `observations/observation.json` → `w11-dg-pilot.ts` (expect `ADMISSIBLE`) → `w11-de-check.ts` (expect `E-06` still unsatisfied until twelve issuers exist).

One admissible observation is not a corpus, and the pilot says so in its own next step. The floor stays at twelve.
