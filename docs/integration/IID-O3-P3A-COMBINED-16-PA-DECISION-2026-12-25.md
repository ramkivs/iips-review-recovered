# IID O3 — P3A Combined 16-Issuer V5 Admission: Additive Program Authority Decision Record

**Decision identifier:** `O3` (existing identifier preserved; no new identifier is invented)
**Decision:** **O3 — ADMITTED for local personal investment analysis.**
**Instrument:** Additive re-admission / successor-scope decision under §8.4 of `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md`
**Decision owner / operator:** Ramki (sole decision owner — authorized Option A in session on `2026-12-25`)
**Application:** IIPS v3.0
**Operating model:** Local / Single User / Personal Use
**Production:** Explicitly **OUT OF SCOPE**
**Decision date:** 2026-12-25
**Repository:** `ramkivs/iips-review-recovered`
**Branch:** `arena/1ade3677-iips-review-recovered`
**Base `main` commit:** `2a3305e5c6a827b5fb591e8c7b4248e20d42f092` (post-PR #933 merge)
**Supersedes non-binding draft:** `docs/integration/IID-O3-P3A-COMBINED-16-PA-DECISION-DRAFT-2026-12-25.md` (`sha256:4be40794bbfa1d8b6cc71ffc94a2d926823309bf8a2664bb6483ec05f2cd0524`, preserved unmodified)

> **Nature of this record.** Governance recording of explicit owner authorization (Option A, `2026-12-25`) admitting the unified `P3A-COMBINED-16` `IIPS_INVESTMENT_FUNDAMENTALS_V5` candidate at exact content and `16`-bundle input digests. Additive only: none of the prior O3 records are modified. No live/protected store (`IIPS_G3_DATABASE_PATH`) mutation, Windows-host installation, portfolio-database access, or PR merge is performed by this record.

---

## 1. Prior O3 Records (Unmodified / Byte-Identical)

| Prior record | SHA-256 | Modified by this record |
|---|---|---|
| `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md` | `25d8ba88248c138ca41f82874dca10db4e8605cba19c690a7a8a3740b7ee55ca` | **NO** |
| `docs/integration/IID-O3-S4-R3-READMISSION-PA-DECISION-2026-11-14.md` | `ab476ecb195b6081296c85f0fe4b34670ee1857b2c6fb8d8bd66d82be2e4daed` | **NO** |
| `docs/integration/IID-O3-P2-THREE-ISSUER-REFRESH-PA-DECISION-2026-12-25.md` | `ae04584ee9636769c5292671615cb5a8851a0514a0fa5ca860e1042e127b6e4f` | **NO** |
| `docs/integration/IID-O3-P3A-COMBINED-16-PA-DECISION-DRAFT-2026-12-25.md` | `4be40794bbfa1d8b6cc71ffc94a2d926823309bf8a2664bb6483ec05f2cd0524` | **NO** |

## 2. Operative decision

> ## **O3 — ADMITTED for local personal investment analysis.**
>
> The operator admits the exact `16` constituent input bundles listed in §3.2 and the exact unified `IIPS_INVESTMENT_FUNDAMENTALS_V5` candidate dataset identified in §3.1, bound strictly to the digests recorded there, for single-user local personal investment analysis with all restrictions in §5 and acknowledged warnings/limitations in §6 attached.

Admission is per exact identity and digest. It is not inherited by association, issuer name, directory name, a future restatement, Wave 3B bundles, or a different dataset digest.

## 3. Exact admitted identities and digests

### 3.1 Candidate dataset

| Property | Verified value |
|---|---|
| Candidate `datasetVersion` | `sha256:56c7b714f08177bb4bc9f2efe86c692170602dc1a85514bfa294907dafb1bcf9` |
| Candidate `contentDigest` | `sha256:56c7b714f08177bb4bc9f2efe86c692170602dc1a85514bfa294907dafb1bcf9` |
| Schema | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| Pre-authorization build manifest SHA-256 | `1f1570554298b470a363c5a090f2c755f7a924589f1812a2a8264a5dc31ca414` |
| Recorded population | `16` issuers; `16` securities; `18` listings; `39` `ANNUAL` + `5` `QUARTER` periods; `41` prices; `40` operating metrics; `2` corporate actions; `0` cross-bundle collisions |
| Presence / Basis counts | `PRESENT: 1,275`, `MISSING: 437`, `NIL_BY_DISCLOSURE: 12`, **`IMPUTED: 0`**; `AS_FILED: 1,287`, `DERIVED_PRESENT: 207`, `DERIVED_MISSING: 0` |
| Measured sectors | `6/13` (`Auto`, `Consumer`, `Healthcare`, `Hospitality` `G1_ENABLED`; `Industrials`, `Technology` `G2_PARTIAL`) |
| Outstanding sectors | `7/13` (`Banking`, `Capital Markets`, `Energy`, `Insurance`, `Materials`, `Telecom`, `Utilities`) |

### Declared Dataset File Digests (`manifest.files`)

| File | SHA-256 |
|---|---|
| `corporateActions.json` | `f118919b04d2d4217df8b02193916850d52020920d6fedae28ae414343142320` |
| `issuers.json` | `fa2806de7e5b0b9fac87b8b9809e6df65e991ac5ad7f878219580678fe295fcf` |
| `issues.json` | `49ead262b0e284ce2ef08e540702e728ee7170f1bb408435303ab97e122e6633` |
| `listings.json` | `603c582fc40bc277643a35f2486574f002fdcfa3868ba9de8ba09bd28ead0408` |
| `operatingMetrics.json` | `6d42c426e1fbdd3fa1c1bf67a4fafc3d10d539269bb8158efc9e25d4d93bf56f` |
| `periods.json` | `06e949bab7907c9ded2af8d8f159a57e79157bb871e2e0cfda6e74344ed4d305` |
| `prices.json` | `3816cb2ccd57459e7f6ac55d1dee5091c790c9c5942bf98d95bbc35dffe6b13c` |
| `securities.json` | `86379bdd2e00c641eea4ad446e935d9df40602d8e11c4bf66231e9144e8f3122` |

### 3.2 Constituent input bundles consumed by the candidate (`16/16`)

| Role | Exact input path | Issuer | Verified `inputDigest` |
|---|---|---|---|
| P2 Infosys refresh | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/infosys` | `IN:CIN:L85110KA1981PLC013115` | `sha256:701e2d5c9c6b0794797a670378dacfa38ba9afd0b7d93e4f9f7c7f9a89856f11` |
| P2 Marico refresh | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/marico` | `IN:CIN:L15140MH1988PLC049208` | `sha256:ddb1794701d880689a534b93885a83acf351ea0fbfcb9d6bed27c2df7b5b7253` |
| P2 KEC refresh | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/kec` | `IN:CIN:L45200MH2005PLC152061` | `sha256:fed8663adb02513fad9e47a3c824db734069c4b92dda89429efde175ef179f65` |
| PR-3A-2 Chalet Hotels | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/chalet` | `IN:CIN:L55101MH1986PLC038538` | `sha256:522524cfe09a804436336ea691769deed537715cb080445179b36da1246786a0` |
| PR-3A-2 EIH Limited | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/eihotel` | `IN:CIN:L55101WB1949PLC017981` | `sha256:9bfde90559142d2e13db4bd73b936d98903eb9206e64bdbed70ba545b4e94858` |
| PR-3A-2 Hyundai Motor India | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/hyundai` | `IN:CIN:L29309TN1996PLC035377` | `sha256:460fb025d0f75fe761c345ce69a33d2425b67ebb3633c1dc89bd14626c1ce4c3` |
| PR-3A-2 Indian Hotels | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/indhotel` | `IN:CIN:L74999MH1902PLC000183` | `sha256:00a21975e4e01fce09c1e62eca481325dd30b94e3abc8cefb708f2fa1d409e03` |
| PR-3A-2 Lemon Tree Hotels | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/lemontree` | `IN:CIN:L74899HR1992PLC140546` | `sha256:d44431244db81541ce694517af3900a3da007b23e1b280fcda8084fe652051ad` |
| PR-3A-2 Maruti Suzuki | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/maruti` | `IN:CIN:L34103DL1981PLC011375` | `sha256:cf14422e045c934e2802201ee5a45146c85839977c77028d1c331581ca5e7d91` |
| PR-3A-2 Royal Orchid Hotels | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/rohltd` | `IN:CIN:L55101KA1986PLC007392` | `sha256:98bc22392b863ccdafef7dc27caf71d45664ac3cbbb149af21939a9ee3a0eadc` |
| PR-3A-2 Sinclairs Hotels | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/sinclair` | `IN:CIN:L55101WB1971PLC028152` | `sha256:c6913fadedc0ac6b7967a273908ab6a1fecc5a97be0e9bf61e8ce6d305eb975a` |
| PR-3A-3 Apollo Hospitals | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/apollohosp` | `IN:CIN:L85110TN1979PLC008035` | `sha256:dcc198c02adeea1e429003e38eb41c5c02a80f53da5b59bd78771facc57eec08` |
| PR-3A-3 Cipla | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/cipla` | `IN:CIN:L24239MH1935PLC002380` | `sha256:cf4b8686579911719bf82bd5b9014cd396fb59c7b412528ebd8c9040457a52a2` |
| PR-3A-3 Dr Reddys Labs | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/drreddy` | `IN:CIN:L85195TG1984PLC004507` | `sha256:8980feaccae5762d77d3417ff3452361552cf4497cbd0a41ded8f974d8ab5ca0` |
| PR-3A-3 Dr Lal PathLabs | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/lalpathlab` | `IN:CIN:L74899DL1995PLC065388` | `sha256:405cebcfb074e981c32b0a1a67f88fd312e4ef1fc67b6a1489fc26a6e65e4651` |
| PR-3A-3 Max Healthcare | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/maxhealth` | `IN:CIN:L72200MH2001PLC322854` | `sha256:6b46b8718df2fe071690fa1c4f0f5abfb87356f33b5586c6d52f5b858a1efc3b` |

## 4. Original versus successor admission scope

| Content | Admission position after this record |
|---|---|
| `REL-1`, `WI7`, `WI8` original bundles | Remain covered by the `2026-11-13` O3 record. |
| `S4-R3-FILING-REFRESH-2026-11-14` (`V1`, `sha256:bdfb2527…`) | Remains covered by the `2026-11-14` O3 record. |
| `P2-THREE-ISSUER-REFRESH-2026-12-25` (`V5`, `sha256:295ae099…`) | Remains covered by the `2026-12-25` P2 O3 record. |
| `P3A-COMBINED-16-2026-12-25` (`V5`, `sha256:56c7b714…`) | **Admitted as candidate input** at the exact digests in §3. Admission is not live-store installation. |
| Wave 3B bundles (`Insurance`, `UTL/CM/MAT`, `TECH/IND` depth `6`), `Telecom`, `Energy`, quarterly/annual `Banking`, future restatements | **Not admitted by this record.** |

## 5. Preserved restrictions

- Local personal use only
- Single user; local host only.
- No commercial or production deployment.
- No SaaS, multi-user, hosted or service-bureau use.
- No redistribution
- No re-licensing or transfer

The operator declaration is **not independent legal verification** of third-party licensing, publisher terms or source rights. Admission does not bypass identity, ownership, authority, revision or any other mandatory check, and does not change refusal vocabulary, status codes or store-effect guarantees.

## 6. Mandatory limitations & acknowledged warnings preserved

### 6.1 Source rights and provenance
- `instrument`: `OPERATOR_DECLARATION`
- `independentSourceRightsVerification`: `NOT_CLAIMED`
- `redistribution`: `NOT_AUTHORISED`
- **L-041** (source rights / classifier divergence) and **L-042** (valuation basis-label limitation) remain **OPEN**.
- `manifest.sourceRights` remains `OPERATOR_ASSERTED`.
- `identitySourcesAvailable: false` (`IDENTITY_SOURCE_MISSING` disclosed by `verify-installed-dataset.ts`).

### 6.2 Verbatim acknowledged warnings (`2` genuine as-filed negative-NCI entries)

```text
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#2  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -6.37
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#3  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -5.45
```

These are the **sole** `2` non-passing checks in `verify-installed-dataset.ts` (`19/21 PASS`); they reflect genuine negative non-controlling interest as filed in Chalet Hotels' consolidated balance sheets, not ingestion defects.

### 6.3 Fail-closed issuer gaps (un-imputed)
- `MAXHEALTH FY25` unpopulated (`max_healthcare_institute_fy202425_ar` download failed).
- `APOLLOHOSP FY25` unpopulated (`apollo_hospitals_enterprise_fy202425_ar.html` HTML landing page); `FY26` unprinted Schedule III fields left blank and `HC_ARPOB` omitted (only ARPP disclosed).
- `LALPATHLAB FY26` unpopulated (`BRSR` report + 3-page non-financial filing).
- `DRREDDY` Ind AS vs `FY25` Form 20-F IFRS reconciliation gaps left `NOT_REPORTED`; byte-identical `extra1`/`extra2` deduplicated (`sha256:eea9e760…`).
- `demandQualityMix`, `debtEbitda`, and `MARUTI` `FY25–FY26` `AU_MARKET_SHARE` remain `NOT_REPORTED`; `HYUNDAI` uses listed CIN `L29309TN1996PLC035377`.
- `Industrials` (`EV_REVENUE`) and `Technology` (`EV_EBITDA`, `EV_REVENUE`) withheld items remain un-imputed.
- Forbidden/V6 tokens (`HC_RECURRING_REVENUE_PCT`, `HC-003`, `HC-006`, `HC-008`, `HC-009`, `HC-010`, `HC-011`, `clinicalQuality`, `IMPUTED`) verified `count=0`.
- Quarterly Banking remains `WITHHELD` / `BLOCKED_PENDING_AUDITED_FY24_FY26_ANNUAL_REPORTS`.

## 7. Execution boundary confirmations

| Boundary | Confirmation |
|---|---|
| Live / protected store (`IIPS_G3_DATABASE_PATH`) | **NOT READ OR WRITTEN** |
| Existing active dataset installation | **NOT MODIFIED** |
| Prior O3 records (2026-11-13, 2026-11-14, 2026-12-25 P2, 2026-12-25 DRAFT) | **NOT MODIFIED** |
| Historical evidence bundles / raw custody branches | **NOT MODIFIED** |
| Promotion PR merge into `main` | **NOT PERFORMED (awaiting explicit merge instruction)** |

---

*End of additive O3 admission record for P3A-COMBINED-16-2026-12-25.*
