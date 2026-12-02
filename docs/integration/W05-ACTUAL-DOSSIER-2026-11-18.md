# W05 actual dossier — real-issuer source/rights, filing/period/basis, coverage, dataset digests

**Date:** 2026-11-18 (UTC; dossier baseline)
**Branch:** `arena/9852cfbf-iips-review-recovered` (from `main` `a55ce12f`, the merge of IRR PR #598)
**Status:** At the 2026-11-18 baseline and the 2026-11-29 evidence snapshot below, W05 was **IN PROGRESS — NOT ACCEPTED**. The current authoritative disposition is **COMPLETE — ACCEPTED** by explicit Principal decision; see §11 and `docs/integration/W05-PRINCIPAL-ACCEPTANCE-RECORD-2026-11-23.md`. This is the review's item-3 deliverable: the actual W05 dossier from the committed real-issuer evidence (`evidence/real-issuer/`) and operator-supplied broker evidence, with the item-1 provisioning plan (§6) inside it. It states what exists and what remains unverified. At the original baseline, per-source entitlement and retention were unverified; subsequent D1 verdicts cover four Infosys sources (§2.1), while other sources remain unverified and fail closed. The W04 revision-1 reconciliation exists (§8), but no financial-coverage figure is established (see `W05-W04-RECONCILIATION-2026-11-18.md`).

> **Evidence snapshot 2026-11-29 (branch `arena/e48e8c34-iips-review-recovered`; status recorded at that time).** Evidence through
> 2026-11-29 is incorporated in place; the 2026-11-18 baseline text above and in §1–§7 is preserved
> and marked where superseded. What changed: (a) the two baseline statements above are corrected — a W04
> revision-1 reconciliation run **exists**, executed on the host 2026-11-29 and published in
> commit `4640518c` (§8), and per-source rights are **verified for the four D1 Infosys sources only**
> (2026-11-21, §2.1) — every other source remains unverified and fails closed (§2); (b) D1
> (statement-source rights evidence) is COMPLETE for those four sources (§2.1); (c) the D2 host
> coverage captures of 2026-11-29 are recorded (§9); (d) the evidence-completeness checker was run
> and its per-condition results are recorded (§10). That snapshot records W05 as **IN PROGRESS —
> NOT ACCEPTED** and contains no acceptance record; the checker reports and never accepts. The
> explicit Principal disposition in §11 now supersedes the status only; it does not alter the
> historical checker result or turn absent reviews, rights, coverage, or governance artifacts into
> completed evidence.

---

## 1. Issuer and sector coverage (O3 boundary)

| Issuer | Key identities | Sector | Admission | Evidence |
|---|---|---|---|---|
| Infosys Limited | CIN `IN:CIN:L85110KA1981PLC013115`; ISIN `INE009A01021` | Technology | **Admitted (O3)** | `REL-1-INFOSYS-2026-11-06/`, `WI2-…`, `WI3-…`, `D2-…`, `D3-…`, `S4-R2-…`, `HEAD-REVALIDATION-INFOSYS-2026-11-12/` |
| Marico Limited | CIN `L15140MH1988PLC049208`; ISIN `INE196A01026`; BSE `531642`; NSE `MARICO` | Consumer | **Admitted (O3)** | `WI7-CONSUMER-MARICO-2026-11-07/`, `WI7-L038-DEBT-COMPLETENESS-…`, `WI7-L038-RESIDUAL-…`, `WI12-L038-PREFERENCE-CAPITAL-…`, `L038-DELTA-2026-11-17/` |
| KEC International Limited | CIN `L45200MH2005PLC152061`; ISIN `INE389H01022`; NSE `KEC` | Industrials | **Admitted (O3)** | `WI8-INDUSTRIALS-KEC-2026-11-07/`, `WI8-L039-CASH-SIDE-…`, `WI9-L036-ASSOCIATES-…`, `L039-DELTA-2026-11-17/` |
| Zensar Technologies | — | Technology | **Investigated — unsuccessful; discovery only** | `WI6-SECOND-ISSUER-NIL-SEARCH-…`, `WI6A-…-2026-11-07/` (consolidated statements not retrieved; no observation, dataset or assessment created) |

O3 admissions are unchanged: **Infosys, Marico, KEC only**. L038/L039 delta material is
`DISCOVERY_ONLY_NOT_ADMITTED` on its own face (see §2). The three admitted issuers span three
sectors (Technology, Consumer, Industrials). This dossier makes **no** coverage claim for the W04
portfolio's holdings: which of the 64 revision-1 holdings touch these issuers is unestablished
until the reconciliation run happens.

> **Update 2026-11-29:** the revision-1 reconciliation has now run (§8). It resolves **1 of 64**
> holdings — `holding:DHAN_PORTFOLIO:0001` (AGI, ISIN `INE415A01038`), which is **not** one of the
> three O3-admitted issuers — and leaves 63 `BOTH_UNIDENTIFIED`. So the run still establishes **no**
> coverage of Infosys/Marico/KEC holdings; the sentence above remains true in substance.

## 2. Source and rights — every source, and what is NOT verified

**Acquisition routes (all manual, D3-compliant):** issuer-hosted public annual-report PDFs
transcribed page by page (`source/*.txt` bounded extracts + page maps + byte hashes in each
bundle); one exchange market-data file (BSE bhavcopy CSV, 2026-11-06); MCA/company-filing
derivatives for the L038 delta (MGT-7 drafts, subsidiary financials); official taxonomy packages
for the L039 delta (reproducible local XML readback). No automated exchange retrieval or scraping;
no bulk filing ingestion.

**Rights posture — the honest position (updated 2026-11-29; see §2.1 for the four verified D1
sources):**

| Source class | Entitlement verified per source? | Retention verified per source? | Effective rights state | Consequence |
|---|---|---|---|---|
| Issuer-hosted Infosys filings — the four D1 sources of §2.1 | **VERIFIED** (4/4, 2026-11-21) | **VERIFIED** (4/4, 2026-11-21) | `ELIGIBLE_LOCAL_PERSONAL_USE` with a recorded per-source basis (D1 decision + 2026-11-21 source-terms assessment) | admissible for local personal analysis under the D1 decision; redistribution remains `NOT_AUTHORISED` |
| Issuer-hosted annual-report PDFs (Marico, KEC) | **NOT VERIFIED** | **NOT VERIFIED** | `UNKNOWN` (fail closed) | no rights-eligible dataset is admitted on this basis until item 1 records a rights record per source |
| Exchange bhavcopy CSV (BSE, 2026-11-06 close) | **NOT VERIFIED** | **NOT VERIFIED** | `UNKNOWN` (fail closed) | same |
| MCA/company-filing derivatives (L038 delta) | **NOT VERIFIED** | **NOT VERIFIED** | `DISCOVERY_ONLY_NOT_ADMITTED` (bundle's own verdict) | discovery only; no admission |
| Taxonomy packages (L039 delta) | **NOT VERIFIED** | **NOT VERIFIED** | `DISCOVERY_ONLY_NOT_ADMITTED` (bundle's own verdict) | discovery only; no admission |

### 2.1 D1 source-rights verdicts — COMPLETE 2026-11-21, four Infosys sources only

`W05-STEP4-D1-EVIDENCE-CHECK` ran on the host on **2026-11-21** with result **OK / PASS**
(`W05-STEP4-D1-EVIDENCE-CHECK` gate: sources present, all D1 fields complete, 0 not verified):

- verifiedCount **4**, notVerifiedCount **0**; `d1FieldsComplete` true ×4; `rightsVerified` true ×4
  (entitlement **and** retention explicit and based for each of the four).
- `bundleChecked` **false** — the optional deep-page retrieval bundle was not supplied; the flag is
  optional and does not invalidate the verdict. **No bundle verdict exists; do not re-run D1.**
- Verified sources (the complete D1 population — **no Marico or KEC source is verified**, and nothing
  beyond these four is claimed): `INFOSYS-AR-FY2026`, `INFOSYS-Q2FY27-STANDALONE-HTML`,
  `INFOSYS-Q2FY27-CONSOLIDATED-XML`, `INFOSYS-Q2FY27-CONSOLIDATED-HTML`.
- Evidence artifacts produced host-side at `C:/iips/w05/d1`: `rights-evidence.json` (input),
  `d1-evidence-report.json` (machine-readable verdicts), `dossier-update-section.md`,
  `output-digests.json`. They are **not committed to this repository** and the Arena sandbox cannot
  read the host drive; the verdict fields above are transcribed from the host run's pasted output.

The delta bundles state the governing rule verbatim: **"public accessibility is not a rights grant
or independent rights verification"** and "Official/public availability does not establish licence,
redistribution rights, provider admission, O3, owner acceptance or execution authorization"
(`L038-DELTA-2026-11-17/baseline-and-provenance.json`, `L039-DELTA-2026-11-17/README.md`). No PDF
has been redistributed. Redistribution remains `NOT_AUTHORISED`. A provider name or operator
assertion is not independent permission. Disclosure obligations never imply copyright/download/
storage/reproduction/redistribution permission. For every source outside §2.1, entitlement and
retention are recorded as NOT VERIFIED (fail closed) and the `RIGHTS_ELIGIBLE` gate fails closed —
which is exactly the mechanism's designed behaviour, not a defect to paper over.

## 3. Filing, period and basis per issuer

**Infosys** — CONSOLIDATED, INDAS, `AS_FILED`, scale CRORE (`REL-1-…/ingest-input/periods.csv`):

| Period | Period end | Filing ref | Filed on | Taken from |
|---|---|---|---|---|
| FY2024 | 2024-03-31 | `INFY-INDAS-CONSOL-FY24` | 2024-04-18 | `consol-fy24-annual-finstatement.pdf` — BS p.1, P&L p.2, CF p.5 |
| FY2023 | 2023-03-31 | `INFY-INDAS-CONSOL-FY23` | 2023-04-13 | `consol-fy23-annual-finstatement.pdf` — BS p.1, P&L p.2, CF p.5 |
| FY2022 | 2022-03-31 | `INFY-INDAS-CONSOL-FY23` (comparative column) | 2023-04-13 | FY2022-23 filing, printed p.1–p.2 |

33 filed line items × 3 periods. Borrowings: FY2024 **nil by disclosure** — Note 2.11 "The Group has
no outstanding borrowings." (`WI3-…/digests.json` declarations, quote digests pinned); FY2023/
FY2022 borrowings `NOT_REPORTED`, deliberately, never assumed nil (`S4-R2-INFOSYS-BORROWINGS-2026-11-17`).
Price: one BSE close, INE009A01021, 2026-11-06, ₹1,180.65 (`WI2-…/digests.json` observation,
extract SHA-256 `35886caa8b64aacff0fce69a75c0a0cc353087f30af2957a517cd460916814aa`).

**Marico** — INDAS, consolidated (`WI7-CONSUMER-MARICO-2026-11-07/README.md`):

| Period end | Filing ref | Auditor opinion | Source bytes (SHA-256) |
|---|---|---|---|
| 2024-03-31 | `MARICO-INDAS-CONSOL-FY24-AR` (current column) | B S R & Co. LLP, PDF p.169 | `Marico_Annual_Report_FY24.pdf` `03cb0db78289cdda4ffcd4b4e9f14f3b444a52a4fd64d6265578180fa9857595` |
| 2023-03-31 | `MARICO-INDAS-CONSOL-FY24-AR-COMPARATIVE` | same | as above |
| 2022-03-31 | `MARICO-INDAS-CONSOL-FY23-AR-COMPARATIVE` | B S R & Co. LLP, PDF p.125 | `Marico_Annual_Report_FY23.pdf` `0f41759d903f2f9e1185d1bd52228a1653592583ca729abe75edf430b9332b0a` |

`Marico_Annual_Report_FY22.pdf` (`cd8855e5…`) was fetched and hashed with **no figure taken**.
Later refresh: FY2025 and FY2026 consolidated annual periods transcribed from the verbatim
annual-report page extracts in `WI12-L038-PREFERENCE-CAPITAL-2026-11-08/runs/02–03`
(`S4-R3-FILING-REFRESH-2026-11-14/README.md`). L038 delta: MGT-7 FY24/FY25 + Subsidiary_Financials
FY26 page transcriptions (draft parent; no final parent receipt; discovery only).

**KEC International** — Ind AS, consolidated (`WI8-INDUSTRIALS-KEC-2026-11-07/`, `L039-DELTA-…`):
audited consolidated periods ingested from the FY2025-26 annual report pages (identity ISIN/
listing p.107; auditor opinion p.111+; Ind AS basis policy p.120; balance sheet + P&L p.117; cash
flows p.118–119; Note 30 borrowings FY25 p.129 / FY26 p.136; FY25 comparatives p.110–112, p.124,
p.137); every figure traced to a printed page in `ingest-input/data-extraction.json`. L039 delta:
official taxonomy packages read locally (member hashes recorded) — discovery only.

## 4. Analytical-method coverage (the roadmap's method dimension; PROVISIONAL_PENDING_W10)

| Sector | Governed matrix methods | Status on real evidence |
|---|---|---|
| Technology | `DCF_FCFF`, … | `DCF_FCFF` exercised end-to-end on Infosys: intrinsic ₹875.34 / ₹1,088.97 / ₹1,399.81; margin of safety −8.42 % vs mid, band `FAIR`, against the single BSE close; enterprise-to-equity bridge required the WI3 nil declarations (`WI3-…`) |
| Consumer | `DCF_FCFF`, `PE_RELATIVE`, `EV_EBITDA` | all three declared exercisable on audited filings alone (Consumer's matrix declares **no** mandatory operating metric — the reason the sector was chosen, `WI7-…/README.md`) |
| Industrials | `DCF_FCFF`, `EV_EBITDA`, `EV_REVENUE`, … | `G2_PARTIAL` at 100 % statement coverage: `DCF_FCFF` + `EV_EBITDA` usable; `EV_REVENUE` withheld for a missing mandatory operating metric; bridge refused (grossDebt ₹5,377.76 crore resolved, netDebt not) — assessment `SUFFICIENT` / `MATERIAL_CONCERNS`, confidence 0.3199 (`WI8-…`) |

Operating metrics: `S4-R6-OPERATING-METRICS-2026-11-18/` (requirement matrix from `SECTOR_METHODS` +
`OPERATING_METRICS`, census of the two served datasets, capability probes on the committed
synthetic fixture; no metric entered, no issuer admitted). **The required-metric set stays
`PROVISIONAL_PENDING_W10`** and method requirements are disclosure only — no new gate.
(2026-11-29: unchanged; the completeness checker records this as SATISFIED-as-provisional, §10.)

## 5. Dataset digests (metadata and references only)

| Dataset artifact | Digest | Where pinned |
|---|---|---|
| Infosys assessment payload v1 / v2 | `610eca02…` / `cc91f239197a1ed8aca52600ca25ec9c62cd78863e224756c21dfff7ba57cfcd` | `REL-1-…/digests.json` (chain) |
| Infosys WI2 payload / price extract | `06be8f6680ec70caeb73bb83788d730127018076bb39f1a17e43c2c425a04a8f` / `35886caa…` | `WI2-…/digests.json` |
| Infosys WI3 payload | `83644bc68e3d68f3f714fb205179eae63c6da2ff9d5cdcf77d0a3d5c573d493d` | `WI3-…/digests.json` |
| Infosys head re-validation (2026-11-12) | dataset `sha256:21cf25222fcdf0ac31d8e285c631b272f8d3d5e8567f2ed9594e4fff81725847`; payload `18f5ccb60533535de5b9c8be034a7d16499a3b60d5899f672d4320317dbdc85d`; input `sha256:db46d36c5b0ef92717d35118b4003e7e43fa55267808d41cf006193d20e9a4ef` | `HEAD-REVALIDATION-…/digests.json` |
| Marico WI7 payload | `3fd27a98313d853704e864df6d1228566053be43f49c4d2c011371615ced2343` | `WI7-CONSUMER-MARICO-…/digests.json` |
| Marico L038 delta manifest | README `40671aeabda8cb5ff031c40619089b49a91a0472183a31de8dc81784dc8fbdf2`; baseline `e2a34592…`; per-file SHA-256 manifest | `L038-DELTA-2026-11-17/digests.json` |
| KEC WI8 payloads | `artifact/assessment-payload-kec-wi8.json`, `…-kec-wi8-l040-corrected.json` pinned per file | `WI8-INDUSTRIALS-KEC-…/digests.json` |
| KEC L039 delta manifest | per-file SHA-256 map (README `1e0241c8…`, determinations, source extracts) | `L039-DELTA-2026-11-17/digests.json` |
| Combined **candidate** dataset (S4-R3, 2026-11-14) | `sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b` (3 issuers, 3 securities, 5 listings, 11 annual + 2 quarterly periods, 0 prices/operating-metric records, `dataAsOf` 2026-09-30) | `S4-R3-FILING-REFRESH-…/runs/candidate-manifest.json` — **candidate manifest only; not installed; no rights record attached** |

Every digests.json pins its bundle's bytes (per-file SHA-256, some with byte counts); source
documents and filing text are not copied into this dossier — the bundles are the record.

## 6. Item-1 provisioning plan — progressive, per issuer, D1/D3 in force

This is what turns §2's "NOT VERIFIED" cells into verified verdicts. Manual only (D3 stands);
progressive (no requirement to cover every holding before non-production use); reuse suitable
datasets across holdings and portfolios.

For each issuer, in order (start with the three O3-admitted issuers):

1. **Manual acquisition** of each needed primary source from the permitted primary location
   (issuer investor-relations host; exchange published files). One source at a time; every failed
   retrieval recorded; no automated exchange retrieval/scraping; no bulk filing ingestion; no
   candidate-dataset installs on the Windows host.
2. **Per-source rights record, entitlement AND retention verified side by side** — from the
   source's own terms or an explicit authorization record, not from the provider's name and not
   from an operator assertion: what permits local personal use (entitlement) and what permits
   keeping the bytes (retention). Unknown or unsupported → `UNKNOWN`/`RESTRICTED`, fail closed.
   Redistribution stays `NOT_AUTHORISED` unless a source explicitly grants it (none has).
3. **Evidence package per issuer**: source bytes hashed (kept per the established bundle
   convention — bounded page extracts, page maps, digests; filing text stays out of new commits
   where the rules require), transcription with per-figure page provenance, period rows
   (filing/period/basis per §3).
4. **Ingestion** via `cli/ingest.ts --authorization-record` with the rights record attached;
   `DatasetManifest.sourceRights` semantics preserved (`SYNTHETIC`, `OPERATOR_ASSERTED` with
   basis, `UNKNOWN` default) and authorization-reference checking unchanged.
5. **Update this dossier's §2 table** per source as each verdict lands (entitlement and retention
   columns), and attach the dataset digests to §5. Coverage display is W17 work in IRR — no
   application integration is a prerequisite for any of this.
   > **Update 2026-11-21:** step 5 executed for the four Infosys D1 sources — §2.1 and the §2 table
   > above now carry their VERIFIED cells (entitlement and retention, 4/4). All other §2 rows remain
   > unverified.
6. **Then** the W04 revision-1 run (`W05-W04-RECONCILIATION-2026-11-18.md` §5) can evaluate these
   datasets against the actual holdings under the roadmap eligible-set designation (the lifecycle
   now models `E`: `EligibleSetDesignation`, exclusions itemised, `|E|` as the ratio denominator).
   > **Update 2026-11-29:** the revision-1 run has now been **executed** on the host and published —
   > see §8. Execution is not manual-review completion: §8 records exactly what exists, including
   > the empty disagreements review record. The run produced no eligible-set designation
   > (`NOT_DESIGNATED`, |E| = 64) and a financial-ratio numerator of **0**, so it yields no
   > financial-ratio coverage figure yet.

## 7. Boundaries held

No production deployment or data operations; no bulk acquisition; IPD untouched and read-only; no
invented financial values (missing is never zero); no invented qualification threshold; no
automatic rights approval; θF remains unset (`NO_DEFENSIBLE_VALUE_ASSERTED`, gates W20, **not** a
W05 condition); O3/PA-01/L-041/L-042 untouched; W07/W10 scope unchanged; Q7 closed and not
reopened; the required-metric set stays `PROVISIONAL_PENDING_W10`; W05 was **IN PROGRESS — NOT
ACCEPTED** at this baseline; see §11 for the current disposition.

> **Update 2026-11-29:** the evidence boundaries above still hold. The 2026-11-29 additions (§8
> reconciliation publication, §9 D2 captures, §10 checker run) are evidence records only — no
> resolver/roster code changed, no live Dhan calls were made from Arena, no dataset was installed,
> and the checker's report did not constitute acceptance. The Principal decision in §11 changes
> disposition only; it does not alter those evidence facts.

---

## 8. W04 revision-1 reconciliation — actual results (executed 2026-11-29; published `4640518c`)

**Execution.** Host run of the W05 reconciliation driver (execution `W05-REV1-20261129`, bundle
`G:/IIPS-Evidence/snapshot-to-live/W05-REV1-20261129/step1-bundle`): result **OK**, `ok` true,
driver exit code **0** (master tracker §16.387). STEP3 local verification re-hashed all four
published outputs — all Ok (publishedRef was blank at run time; publication followed in commit
`4640518c8f521680a3cbfcdd83d03d094449748e`, "Publish STL evidence: W05, W06, W15",
2026-11-29 16:39 +0530, branch `evidence/stl-w02-w12-publication`). Publication was verified
remotely via the GitHub API: 17 W05 files under `docs/evidence/snapshot-to-live/W05/`, every tree
file re-hashed against `publication-index.json` with zero mismatches (tracker §16.388).

**Actual results (rev-1 population, 64 holdings):**

- rows supplied **64**; censusRows / reconciliationRows / uniqueHoldingIds **64**; excluded from E **0**.
- run resolved **1**, run unresolved **63**; contributes to financial-ratio numerator **0**.
- agreement: `BOTH_IDENTIFIED` **1**, `BOTH_UNIDENTIFIED` **63**, `CENSUS_ONLY` 0, `RUN_ONLY` 0.
- resolved row: `holding:DHAN_PORTFOLIO:0001` [QUALIFIED] RESOLVED → `IN:EQISIN:INE415A01038`
  (basis ISIN), agreement BOTH_IDENTIFIED — this is **AGI** (ISIN `INE415A01038`), *not* Infosys
  (`INE009A01021`); AGI is not an O3-admitted issuer.
- eligible set: `NOT_DESIGNATED` — E equals every holding supplied to the run; |E| = 64.
- `disagreements.json` = `{"count":0,"entries":[]}` — **zero disagreements disclosed**.
- Review record: `disagreements-reviewed.json` = `{"reviewed":[]}` — **exists and is published** in
  `4640518c`, as the runbook requires regardless of count; with zero disagreements its `reviewed`
  array is empty. Recorded exactly as it exists: **execution of the run is not the same thing as the
  separate manual-review requirement** — the review record covers zero items because zero
  disagreements were disclosed; it is not a review of the 63 unresolved rows.
- Output digests (SHA-256, published `reconciliation/output-digests.json`): `reconciliation-result.json`
  `eb7883cc0fc77629…`, `reconciliation-summary.txt` `352afa508cf09f68…`, `holding-level.tsv`
  `bfbae3d356065968…`, `disagreements.json` `b7e84cd156195009…` (all re-verified byte-exact in the
  2026-11-29 checker assembly, §10). The published file serializes the digest list as a JSON array of
  `{file, sha256, bytes}`; the driver's own output form and the completeness checker use
  `{algorithm, files:{…}}` — same four entries, no alteration.

**Assembly manifest:** `assembly-manifest.json` — assembledAtUtc 2026-11-29T10:55:03Z, status
`ASSEMBLED`, censusRows/reconciliationRows/uniqueHoldingIds 64, reviewRecord
`reconciliation/disagreements-reviewed.json` present.

## 9. D2 host coverage captures — 2026-11-29 (R-2, both routes)

`W05-STEP4-CAPTURE-HOST-COVERAGE` ran on the host with `-AsOf 2026-11-29`: capture result **OK**,
`ok` true, **6/6 checks**, both routes **HTTP 200**, raw bodies preserved host-side
(`C:/iips/w05/host-coverage/capture-*.body.json`).

**Investment route** `GET /api/investment/coverage/investment?asOf=2026-11-29` → 200;
capturedAt **2026-11-29T17:24:18.990Z**; body SHA-256
`aee73395928d7cf4dd2d93409284ea0116ad5ce87b99215ce2233ff06c0a4c5a` (host-attested; body preserved
host-side, not readable from the Arena sandbox). Body content: `asOf` 2026-11-29,
`dataset.datasetVersion` **NONE**, `datasetClass` NONE, `quality` **unavailable**,
`completenessPct` **0**, `sourceRights` **null**, zero records of every kind (issuers/securities/
listings/periods/prices/operating-metric records/corporate actions), and **13 of 13 sectors
UNMEASURED** (`NO_DATA_FOR_SECTOR`). **This 200-with-NONE response is a successful capture, not
substantive coverage**: it is the designed disclosure when no investment dataset is installed
(distinct from a 503), and it means no issuer, period, price or metric is covered.

**Identity route** `GET /api/investment/coverage?asOf=2026-11-29` → 200; capturedAt
**2026-11-29T17:24:18.990Z**; body SHA-256
`12ef6c1eec8d8511d062680df8adef2e6baf2d9b46a266422593255e8d76ac8e` (re-verified byte-exact against
the preserved body in the checker assembly, and previously pinned at commit `1026c089`). Counts:
roster **OPERATOR_SUPPLIED** (3 issuers / 3 securities / 5 listings); observed **66** items,
assessable **1**, **RESOLVED 1**, **UNMATCHED 65**, **AMBIGUOUS 0**. The single RESOLVED row is
**INFY** `holding:DHAN_PORTFOLIO:0031` (the rev-4 addition, ISIN `INE009A01021`). **AGI**
`holding:DHAN_PORTFOLIO:0001` is **UNMATCHED via `ISIN_NOT_IN_ROSTER`** (`INE415A01038` is not in the
3-security operator-supplied roster) — even though the upstream *stored* identity on that row is
`RESOLVED` / `CANONICAL_P04` (`ISIN:INE415A01038:EQ`). Both distinctions are kept: the upstream
stored identity and the resolver state against the active roster are different facts, and the
reconciliation run's own resolution of `0001` (§8) used the published 2,388-security rev-1 roster,
not this active 3-security roster.

**Populations kept distinct:** the W04 **revision-1** census is **64** holdings; the live route on
2026-11-29 serves **66** items (65 DHAN rev-4 + 1 PERSONAL). The §8 run is evidence about the 64-row
rev-1 census only.

## 10. Evidence-completeness checker — run 2026-11-29

Run 2026-11-29T18:11:22.337Z (exit code **1** — not all conditions satisfied; exit 0 would require all
SATISFIED, exit 2 an unreadable root). Verbatim output:

```
[SATISFIED] revision-1-reconciliation — Revision-1 W05–W04 reconciliation of the actual 64 holdings
    64-row run published, digests verified, 0 disagreement(s) reviewed and itemised
[SATISFIED] source-rights-verdicts — Entitlement and retention verified per actual source
    all 4 declared sources carry explicit entitlement and retention verdicts with bases
[SATISFIED] host-coverage-captures — Both host coverage routes captured (R-2)
    both captures present with verified body digests
[SATISFIED] required-metric-set — Required-metric set (W10)
    W10 has not established the set; PROVISIONAL_PENDING_W10 is preserved in qualification.ts and verified here
[SATISFIED] theta-f — θF standing (gates W20, not a W05 condition)
    θF is honestly unset (NO_DEFENSIBLE_VALUE_ASSERTED, value null) — not a W05 condition
[PENDING] principal-decisions — Principal decisions F1 and F2
    open: F1 repository publication (no record); F2 financial-statement source (no record)
[PENDING] w05-dossier — Actual W05 dossier complete
    dossier present; 8 NOT VERIFIED cell(s) remain to be updated from rights-verdicts.json
[PENDING] w05-acceptance — W05 acceptance decision (Principal)
    no acceptance record — the Principal retains acceptance authority and has not decided
NOT ALL CONDITIONS SATISFIED — W05 remains IN PROGRESS — NOT ACCEPTED.
```

Reading of the results: the five SATISFIED conditions are evidence conditions only — the 64-row rev-1
run published with verified digests and a (empty, because zero-disagreement) review record; rights
verdicts for the four declared D1 sources; both host captures present (identity body digest
re-verified in-sandbox, investment digest host-attested); the required-metric set provisional; θF
honestly unset. The three PENDING conditions are exactly the ones that cannot be satisfied by
evidence assembly: the two Principal decisions, the dossier's remaining unverified cells (8 cells =
the four non-D1 §2 rows), and the Principal's acceptance decision. The checker reports; it never
accepts. Machine-readable package written to `/tmp/w05-review-package-20261129.json` (sandbox) —
`evidenceRoot` `/tmp/w05-evidence-root-20261129`.

**How the run was assembled.** Evidence root assembled read-only in the sandbox
(`/tmp/w05-evidence-root-20261129`, see its `ASSEMBLY-NOTE.md`): `reconciliation/` extracted verbatim
from published commit `4640518c` (all four digests re-verified); `rights/` carries the four D1
source IDs and their 2026-11-21 verdicts transcribed from the host D1 output; `host-coverage/`
carries both 2026-11-29 captures (identity body present and hash-verified; investment metadata with
host-attested digest, body host-side only). `decisions/`, `acceptance/`, `w10/`, `theta-f/` are
intentionally absent — no such records exist. Invocation per runbook §7:
`node node_modules/tsx/dist/cli.mjs src/investment/cli/w05-evidence-completeness.ts <evidence-root> --out <review-package.json> --repo-root <checkout>`.

**Genuine remaining W05 conditions (checker PENDING plus what the checker does not gate):**
Principal decisions **F1** (repository publication) and **F2** (financial-statement source) — no
record exists, Principal-only; the **acceptance decision** itself — Principal-only, no
`acceptance/w05-acceptance.json` exists and none is inferred; the §2 NOT VERIFIED cells for every
non-D1 source (Marico, KEC, bhavcopy, MCA derivatives, taxonomy packages) — fail closed stands until
per-source rights records exist; beyond the checker: the eligible set is `NOT_DESIGNATED` and the
financial-ratio numerator is 0 (§8), so no financial-coverage figure exists yet; the required-metric
set remains `PROVISIONAL_PENDING_W10` (W10's own work item). **At the 2026-11-29 snapshot, W05 was
IN PROGRESS — NOT ACCEPTED.** The current bounded disposition and waivers are recorded in §11; this
historical list is not a claim that any waived evidence activity was completed.

## 11. Principal disposition — W05 COMPLETE — ACCEPTED (bounded personal non-production scope)

**Decision.** On 2026-11-23, the user explicitly stated they are the sole user and hold PO, PA, and
Principal authority; they accept W05 as **COMPLETE — ACCEPTED**, including the STEP2 reconciliation
and STEP3 verification, acknowledge the W05 evidence publication and merged manifest-repair PR #670,
and waive the outstanding manual-review, remaining D1/D2 evidence, and formal governance-paperwork
requirements as disproportionate to the strictly single-user, locally hosted, non-production
personal-use scope. The full human-readable decision record is
`docs/integration/W05-PRINCIPAL-ACCEPTANCE-RECORD-2026-11-23.md`.

This explicit Principal decision changes W05's disposition only. It is **not** evidence that waived
activities occurred, that rights were verified for remaining sources, that D2 established financial
coverage, or that governance records were created. No further W05 evidence collection, Pester, STEP3,
or qualification rerun is required for this bounded closure.

**Accepted results and acknowledgements:**

- **STEP2 reconciliation accepted:** the published 64-row revision-1 result records 1 resolved AGI
  row (not an O3-admitted issuer), 63 `BOTH_UNIDENTIFIED`, zero disagreements, numerator 0, and
  eligible set `NOT_DESIGNATED`. This is not a financial-coverage figure.
- **STEP3 verification accepted:** the Principal reports **17/17 checks passed**. This is an
  operator-reported result, distinct from the publication's 17 W05 files. No new verification run
  was performed to create this acceptance record.
- **Publication acknowledged:** publication commit `4640518c8f521680a3cbfcdd83d03d094449748e`
  indexes 17 W05 files; a read-only independent check found all 17 present with matching indexed
  lengths and SHA-256 hashes.
- **Manifest repair acknowledged:** PR #670 merged as
  `c01877338f4b00690040113a0000358f9bb43e15` (`fix(w05): enforce canonical output manifest`).

**Waivers and limitations remain explicit:** the empty `reviewed` array does not mean the 63
unresolved rows were manually reviewed; that review was waived, not performed. D1 rights verdicts
cover four Infosys sources only; the other source-rights cells remain unverified/fail-closed. D2
captures document HTTP 200 responses, but the investment route reports dataset `NONE`, unavailable
quality, zero records/coverage, and 13 sectors `UNMEASURED`; the identity route's distinct 66-item
population reports 1 resolved and 65 unmatched. These captures are not substantive financial
coverage. The earlier completeness checker's exit 1 and pending F1/F2, dossier, and acceptance
findings remain a historical result; this Principal decision waives the remaining formal paperwork
and does not relabel that run as PASS. No financial-coverage figure, expanded rights, redistribution
authority, live-market qualification, or production readiness is asserted. Other work-item statuses
are unchanged.

**Chronology qualification:** the accepted W05 publication is dated 2026-11-29 and PR #670's merge
is reported as 2026-12-02, later than this 2026-11-23 acceptance record date. Those supplied dates
are preserved without alteration; their chronology was not independently reconciled. This does not
change the disposition decision or imply that the evidence events occurred on a different date.
