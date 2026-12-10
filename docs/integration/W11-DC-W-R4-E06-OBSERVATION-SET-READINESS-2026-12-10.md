# W-R4 / `E-06` — observation-set reconciliation for `W11-DC` readiness

**Work item:** `W11-DC` certification readiness · **Criterion:** `E-06` · **Gate:** `PA-W11-VER-01`
**Date:** 2026-12-10 · **Candidate basis:** `main@9696d993`
**Outcome: `E-06` NOT SATISFIED — GATE NOT ENTERED. 0 of 32 required observations accepted.**

---

## 1. What was asked, and what the specification actually permits

The task was to assemble real-issuer `operatingMetricRecords` evidence: 12 hospitality, 12 consumer and 8 healthcare issuers, each with issuer identity, fiscal-year coverage, band coverage, source provenance and supporting document hashes.

§5.1 of the gate specification defines what an observation **is**, and voids the entire set for any single instance of:

- estimated, interpolated, extrapolated or filled-forward values;
- synthetic or modelled figures presented as issuer data;
- vendor- or aggregator-derived values with no primary document behind them;
- `G-3`-kind TRI/vendor data;
- duplicate issuer-period pairs;
- the programme's own base observations or worked examples.

**Zero observations can be produced without primary documents.** Producing 32 would have required exactly the content §5.1 voids, and a fabricated set would not merely be useless — it would have to be *withdrawn and re-audited* once detected, and it would have represented a certification gate as enterable on nothing. This document records the position instead.

## 2. What is genuinely held

| Sector | Floor | Accepted | Held (partial) | Documents | Identities verified |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `sector.hospitality` | 12 | **0** | 1 | 0 of 48 | 0 of 12 |
| `sector.consumer` | 12 | **0** | 0 | none held | 0 |
| `sector.healthcare` | 8 | **0** | 0 | none held | 0 |
| **Total** | **32** | **0** | **1** | — | **0** |

### 2.1 The single held observation is real, sealed, and still does not count

`IHCL-FY2026-OBSERVATION-01` is a genuine governed record — operator-extracted from an archived Integrated Annual Report 2025-26, sealed under `HOSP-OBS-SEAL-V1` with document-set digest `155757271d62c82d…`, schema-validated, and it closed `BLOCKER-EVIDENCE-01`.

It carries **7 of 9** inputs (`occupancy`, `revpar`, `revparGrowth`, `ebitdaMargin`, `roic`, `debtEbitda`, `feeMix`) and is a **PARTIAL** verdict. It does not count toward the floor: it cannot exercise 8 of 8 band families on both sides of every threshold, and one observation cannot satisfy the "≥2 business models" or the "≥1 NA observation" clauses.

Both archived source documents are present and hash-verified:

| Document | SHA-256 (prefix) |
| :--- | :--- |
| `IHCL-Annual-Report.pdf` | `6c6e745bacbde99c…` |
| `IHCL-Annual-Report-FY2025.pdf` | `478a6dc0ff2d502c…` |

## 3. Why the set could not be completed here

Three independent blockers, any one of which is sufficient:

1. **No primary documents are reachable.** The repository holds **four** PDFs in total, all IHCL. Exchange and issuer sources are unreachable from this environment — `bseindia.com`, `nseindia.com`, `ihcltata.com` and `sec.gov` all return HTTP `000`.
2. **`operatingMetricRecords` is 0** on the installed dataset, so no governed dataset can supply the inputs either.
3. **No candidate rosters exist** for consumer or healthcare, and the hospitality roster records **all 12 candidates as `NOT OBTAINED`** with `identityVerified: 0`. The requirement cannot even be scoped to named issuers for two of the three sectors.

The hospitality intake ledger states this independently and in the repository's own words: *"No primary issuer document is obtainable in this environment."*

## 4. What would satisfy `E-06`

For each of the three sectors, at the specified floor:

- a governed record per issuer carrying identity (LEI or equivalent), fiscal period, source documents with SHA-256, mapper and engine versions, inputs as mapped, outputs as scored, and every refusal or `NOT_APPLICABLE` decision;
- **band coverage:** every band family exercised on **both sides of at least one threshold** — 8 of 8 hospitality, 9 of 9 consumer, 4 of 4 healthcare;
- **≥2 fiscal years** per sector;
- sector clauses: ≥2 hospitality business models and ≥1 NA observation; ≥4 of 6 consumer segments and ≥1 `MARGIN_RESILIENCE_INDEX` end-to-end; ≥2 healthcare clinical standings plus the `HC-007` and `HC-012` paths;
- a **frozen dataset digest** over the complete set before adjudication, with an independent verifier re-deriving **≥20 %** of mapped inputs at **100 %** agreement (`V-09`).

## 5. What was built

| Path | Purpose |
| :--- | :--- |
| `evidence/real-issuer/W-R4-OBSERVATION-SET-2026-12-10/observation-set-reconciliation.json` | Machine-readable reconciliation: floors read from the gate, per-sector held/missing, the held observation and its digests, the blocker list and the acceptance conditions. Sealed with the repository's canonical `stableStringify` digest. |
| `iips-platform/scripts/w11-wr4-readiness-check.ts` | Proves the reconciliation states the floors correctly, counts only what is genuinely held, and claims **no** observation it cannot evidence. |

The checker does **not** collect observations and does **not** adjudicate the gate. It reads the floors from the gate specification rather than restating them, so the artifact and the gate cannot drift apart silently.

## 6. Validation

| Check | Result |
| :--- | :--- |
| `w11-wr4-readiness-check` | **PASS — 18 checks** |
| Negative control (claim 12 accepted observations) | **FAIL as intended** — digest and claim both caught |
| `w11-de-check` | **PASS — 104** — 0 of 3 engines entered |
| `w11-dc-check` | **PASS — 95** |
| `w11-dd-check` | **PASS — 174** |
| `w10-reconciliation-check` | **PASS** — 116 rows · G 67 / A 37 / R 12 |

## 7. What this does not claim

No observation was created. No engine is certified, verified, qualified or routable. The gate remains **NOT ENTERED**, **0 of 3** engines, each **7 / 8**, sole blocking criterion **`E-06`**. Nothing here moves the posture.

Two pre-existing baseline failures are recorded, not repaired and not caused here: `w11-dh-check` fails 2 of 74 (`the registry still contains no v3 entry`, `the v2.0.0 entries remain PENDING_VERIFICATION`), reproducing identically with a clean tree.

**Next free tracker line: §16.530.**
