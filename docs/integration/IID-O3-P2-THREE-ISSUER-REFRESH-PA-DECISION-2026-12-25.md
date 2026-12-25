# IID O3 — P2 Three-Issuer Refresh Admission: Additive Program Authority Decision Record

**Decision identifier:** `O3` (existing identifier preserved; no new identifier is invented)
**Decision:** **O3 — ADMITTED for local personal investment analysis.**
**Instrument:** Additive re-admission / successor-scope decision under the original O3 re-issue obligation
**Decision owner / operator:** Ramki (sole decision owner)
**Application:** IIPS v3.0
**Operating model:** Local / Single User / Personal Use
**Production:** Explicitly **OUT OF SCOPE**
**Decision date:** 2026-12-25
**Repository:** `ramkivs/iips-review-recovered`
**Branch:** `arena/1ade3677-iips-review-recovered`
**Original O3 record:** `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md` (`sha256:25d8ba88248c138ca41f82874dca10db4e8605cba19c690a7a8a3740b7ee55ca`)
**Prior O3 re-admission record:** `docs/integration/IID-O3-S4-R3-READMISSION-PA-DECISION-2026-11-14.md` (`sha256:ab476ecb195b6081296c85f0fe4b34670ee1857b2c6fb8d8bd66d82be2e4daed`)

> **Nature of this record.** Governance recording of an explicit operator authorization admitting the Phase 2 V5 three-issuer refresh candidate at exact content and input digests. Additive only: neither the 2026-11-13 nor the 2026-11-14 O3 record is modified. No live/protected store mutation, Windows-host installation, portfolio-database access, or PR merge is performed by this record.

---

## 1. Authority and additive effect

Under the original O3 re-issue obligation (§8.4 of `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md`), admission does not extend automatically to a restated, re-transcribed, schema-upgraded, or re-digested bundle. This record is the fresh operator declaration admitting the exact Phase 2 `IIPS_INVESTMENT_FUNDAMENTALS_V5` successor candidate verified on PR #927 (`d4da34e`).

Both prior O3 records remain byte-identical:

| Prior record | SHA-256 | Modified by this record |
|---|---|---|
| `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md` | `25d8ba88248c138ca41f82874dca10db4e8605cba19c690a7a8a3740b7ee55ca` | **NO** |
| `docs/integration/IID-O3-S4-R3-READMISSION-PA-DECISION-2026-11-14.md` | `ab476ecb195b6081296c85f0fe4b34670ee1857b2c6fb8d8bd66d82be2e4daed` | **NO** |

## 2. Operative decision

> ## **O3 — ADMITTED for local personal investment analysis.**
>
> The operator admits the exact Phase 2 refreshed Infosys, Marico, and KEC input bundles and the exact `IIPS_INVESTMENT_FUNDAMENTALS_V5` candidate dataset identified in §3, bound strictly to the digests recorded there, for single-user local personal investment analysis with all restrictions in §5 and limitations in §6 attached.

Admission is per exact identity and digest. It is not inherited by association, issuer name, directory name, a future restatement, or a different dataset digest.

## 3. Exact admitted identities and digests

### 3.1 Candidate dataset

| Property | Verified value |
|---|---|
| Candidate `datasetVersion` | `sha256:295ae099d9a541c84f392c2c24dfd7fe0215850795ad6e8521b452e8d0a72cf6` |
| Candidate `contentDigest` | `sha256:295ae099d9a541c84f392c2c24dfd7fe0215850795ad6e8521b452e8d0a72cf6` |
| Schema | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| Manifest evidence | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/runs/candidate-manifest.json` |
| Manifest SHA-256 | `7aaa65f56c0a1bd5039f963554e57bed503c75bc95f1c0f7df6f1ce38fbdb883` |
| Recorded population | 3 issuers; 3 securities; 5 listings; 13 `ANNUAL` + 5 `QUARTER`; 28 prices; 4 operating metrics; 2 corporate actions; 0 issues |
| Statement completeness (V5) | `55.3%` (`410 / 741` `PRESENT` cells, `0 IMPUTED`, `57` permitted V5 line items) |

Supersession context (quoted as history only — NOT admitted by this record):
- Prior P2 candidate `sha256:a832d5b728aba936a3b0d770739c2da97fef06f90c8099ba9234f665c7ac4d05` (pre-FY25 D&A PDF verification; superseded on this PR before merge).
- Prior unauthorized P2 candidate `sha256:d322cdb0a97ecd212fbc316d576aa498b15081126fb0704241c7fc2e4da30af6` (23 prices; superseded by the 2026-12-21 / 2026-12-24 Bhavcopy refresh).
- Prior active S4-R3 candidate `sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b` (V1; remains governed by the 2026-11-14 O3 record).

### 3.2 Constituent input bundles consumed by the candidate

| Role | Exact input path | Issuer | Verified `inputDigest` |
|---|---|---|---|
| P2 Infosys refresh | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/infosys` | `IN:CIN:L85110KA1981PLC013115` | `sha256:701e2d5c9c6b0794797a670378dacfa38ba9afd0b7d93e4f9f7c7f9a89856f11` |
| P2 Marico refresh | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/marico` | `IN:CIN:L15140MH1988PLC049208` | `sha256:ddb1794701d880689a534b93885a83acf351ea0fbfcb9d6bed27c2df7b5b7253` |
| P2 KEC refresh | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/kec` | `IN:CIN:L45200MH2005PLC152061` | `sha256:fed8663adb02513fad9e47a3c824db734069c4b92dda89429efde175ef179f65` |

Exact consumed-file hashes:

| Input | File | SHA-256 |
|---|---|---|
| P2 Infosys refresh | `corporate-actions.json` | `9364d39df722bbd68996b87dae6b7deef3e2a57903cbe2bd9a6b7b3ec13e79d6` |
| P2 Infosys refresh | `operating-metrics.csv` | `56cacd652a3676c77debab52979e8f0c8c5cd13700179414e66f8061953f08de` |
| P2 Infosys refresh | `periods.csv` | `37d874be3aa7cc3e1d7e9f436c35e406855d3625b164b6859f6469b850dcea5e` |
| P2 Infosys refresh | `prices.json` | `3307c47700fe0435ac0b45c80614aa30a6c478cb1a6c1cc28eb68c881d614829` |
| P2 Infosys refresh | `roster.json` | `81f8d35b6af6b574b3df36a3b8182aa876cf0d96859d9596377419d8c488599c` |
| P2 Marico refresh | `periods.csv` | `59464d497418c2a989e7ed9e64446b103bf9fe5a3d214800871e0dda1cb014e6` |
| P2 Marico refresh | `prices.json` | `010d8371fe29f4dfd2fcd96047c564d19d69cdf3408d60307f07d9f81ff269da` |
| P2 Marico refresh | `roster.json` | `259c2f093b611af8e1541a78ea5e151cc2ab41cf93ef32bbfaa54fcb18c2cadb` |
| P2 KEC refresh | `periods.csv` | `ff6e62fde3ec80143a759d2200cdd0f8fae64fc7113b9cb1da691b2baa37e46b` |
| P2 KEC refresh | `prices.json` | `7ca876caff1bfed1d4b247c2678ce6e5e2b86f77894c467200d9ccd1a11320c5` |
| P2 KEC refresh | `roster.json` | `d36b27705ef67fccacb3a3a71812556144a52d447a46cef87e3961b39335c0c6` |

### 3.3 Custody and ledger references

No raw PDF, CSV, or ZIP binary is merged into `main`. All referenced custody branches are independently re-hashed from `origin` objects:

| Artifact | Path | SHA-256 | Custody Branch / Ref |
|---|---|---|---|
| P2 bundle ledger | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/digests.json` | `f9867046047cf6401693dd7111d0a84ecbda7042094d550ba9aff99cbeb863e7` | `arena/1ade3677-iips-review-recovered` |
| Infosys FY24–FY26 PDF verification | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/runs/infosys-fy24-fy26-pdf-verification.json` | `e468c7ecc596dd78c4bcb3cfcc124fd14c2e3105f172ccc36107c59eacddabb0` | `evidence/technology-intake-raw@d4a6f5d386fbc58193c33be4f696265964860771` |
| Bhavcopy 2026-12-21 & 2026-12-24 addendum | `evidence/real-issuer/P2-BHAVCOPY-2026-12-25/raw-push-addendum.json` | `26d328e276a1cf0931a621a99129c300c287692364db9a182620fb5e97e06249` | `evidence/prices-bhavcopy-2026-12-25-raw@d7ad255c73ee8d8ee4cc00a756cc40e912834507` |
| LICI raw-push addendum | `evidence/real-issuer/W11-EV-INSURANCE-INTAKE/raw-push-addendum.json` | `eba29b7f93f5b5a66f7b3df79946a5ba843469b0d106fb482e8dd31c0503634b` | `evidence/insurance-life-intake-raw@9b577559285125db523c09e03fd8ffccaf02b934` |
| HDFC AMC raw-push addendum | `evidence/real-issuer/W11-EV-CAPITAL-MARKETS-INTAKE/raw-push-addendum.json` | `6b9cb7c0ed1a0de4c89364b4a0ef84cb83e9a1f5c2b048d9618fe5715b78b46e` | `evidence/capital-markets-amc-raw@c30f7475e3e129a16f67f4b09af9875a75417ed5` |

## 4. Original versus successor admission scope

| Content | Admission position after this record |
|---|---|
| `REL-1`, `WI7`, `WI8` original bundles | Remain covered by the 2026-11-13 O3 record. |
| `S4-R3-FILING-REFRESH-2026-11-14` (`V1`, `sha256:bdfb2527…`) | Remains covered by the 2026-11-14 O3 record. |
| `P2-THREE-ISSUER-REFRESH-2026-12-25` (`V5`, `sha256:295ae099…`) | **Admitted as candidate input** at the exact digest in §3.1. Admission is not live installation. |
| Prior P2 candidates (`sha256:a832d5b7…`, `sha256:d322cdb0…`), future restatements, Phase 3 sectors | **Not admitted by this record.** |

## 5. Preserved restrictions

- **Local personal use only**, for the operator’s own investment analysis.
- **Single user; local host only.**
- **No commercial or production deployment.**
- **No SaaS, multi-user, hosted or service-bureau use.**
- **No redistribution** of the bundles, datasets or derived artefacts is authorised.
- **No re-licensing or transfer** of the operator’s declaration to another person, deployment or organisation.
- The operator declaration is **not independent legal verification** of third-party licensing, publisher terms or source rights.
- Admission does not bypass identity, ownership, authority, revision or any other mandatory check, and does not change refusal vocabulary, status codes or store-effect guarantees.

## 6. Mandatory limitations preserved

### 6.1 Source rights and provenance
- `instrument`: `OPERATOR_DECLARATION`
- `independentSourceRightsVerification`: `NOT_CLAIMED`
- `redistribution`: `NOT_AUTHORISED`
- **L-041** (source rights / classifier divergence) and **L-042** (valuation basis-label limitation) remain **OPEN**.
- `manifest.sourceRights` remains `OPERATOR_ASSERTED`.

### 6.2 Freshness and completeness as of 2026-12-25
- **Price freshness:** all 3 issuers carry official NSE CM UDiFF Bhavcopy `EQ` closes for `2026-12-24` (1 day before `2026-12-25`, within the 7-day price window).
- **Statement freshness:** all 3 issuers remain `STALE` (`VALUATION_BASIS_BEYOND_PNL_WINDOW`) — annual basis `2026-03-31` is 269 days old; latest reported `Q2 FY27` (`2026-09-30`) is 86 days old; 0 sequence gaps.
- **Withheld method inputs (fail-closed, un-imputed):**
  - `Industrials` (`EV_REVENUE`): `IN_BOOK_TO_BILL` absent.
  - `Technology` (`EV_EBITDA`): Infosys `FY25–FY26` `CURRENT_MATURITIES_OF_LONG_TERM_DEBT` and `PREFERENCE_CAPITAL` remain fail-closed (`NOT_REPORTED`). Consolidated `FY25` D&A (`4,812`) is verified from `TECH-INFY-FY25.pdf`.
  - `Technology` (`EV_REVENUE`): `TM_NRR` and `TM_RECURRING_REVENUE_PCT` absent (`NOT_APPLICABLE` for `it-services` per PA-W11-D3 B1).

## 7. Execution boundary confirmations

| Boundary | Confirmation |
|---|---|
| Live / protected store (`IIPS_G3_DATABASE_PATH`) | **NOT READ OR WRITTEN** |
| Existing active dataset installation | **NOT MODIFIED** |
| Prior O3 records (2026-11-13, 2026-11-14) | **NOT MODIFIED** |
| Historical evidence bundles / raw custody branches | **NOT MODIFIED** |
| PR #927 merge into `main` | **NOT PERFORMED** |
| Phase 3 sector expansion | **NOT STARTED** |

---

*End of additive O3 admission record for P2-THREE-ISSUER-REFRESH-2026-12-25.*
