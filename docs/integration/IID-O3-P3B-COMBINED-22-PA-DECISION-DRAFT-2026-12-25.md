# IID O3 — P3B Combined 22-Issuer V5 Candidate: DRAFT PA Decision Packet

> **STATUS: DRAFT — NOT ADMITTED — NON-BINDING.**
> Prepared for owner review only. Confers **NO** admission, authorization, or installation authority.
> **NOT** registered in `authorizationRecords.ts`, modifies **NO** prior O3 decision record, and touches **NO** live or protected store (`IIPS_G3_DATABASE_PATH`).

**Decision identifier (reserved):** `O3` (existing identifier preserved; no new identifier is invented)
**Decision status:** **DRAFT / PENDING OWNER SIGNATURE — NOT ADMITTED**
**Proposed instrument:** Additive successor-scope re-admission under §8.4 of `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md`
**Decision owner / operator:** Ramki (sole decision owner — signature pending)
**Application:** IIPS v3.0 (Local / Single User / Personal Use; Production **OUT OF SCOPE**)
**Draft date:** 2026-12-25
**Repository / Branch:** `ramkivs/iips-review-recovered` / `arena/1ade3677-iips-review-recovered`
**Base `main` commit:** `fe7641dc54cfbb1bbe71552cfe01c3dab3316875` (post-PR #934 merge)

---

## 1. Prior O3 Records (Unmodified / Byte-Identical)

| Record | SHA-256 | Modified |
|---|---|---|
| `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md` | `sha256:25d8ba88248c138ca41f82874dca10db4e8605cba19c690a7a8a3740b7ee55ca` | **NO** |
| `docs/integration/IID-O3-S4-R3-READMISSION-PA-DECISION-2026-11-14.md` | `sha256:ab476ecb195b6081296c85f0fe4b34670ee1857b2c6fb8d8bd66d82be2e4daed` | **NO** |
| `docs/integration/IID-O3-P2-THREE-ISSUER-REFRESH-PA-DECISION-2026-12-25.md` | `sha256:ae04584ee9636769c5292671615cb5a8851a0514a0fa5ca860e1042e127b6e4f` | **NO** |
| `docs/integration/IID-O3-P3A-COMBINED-16-PA-DECISION-2026-12-25.md` | `sha256:7b7e9532dd5d98efcbaf6ab4b06c4457f598b00a83f7aefb4fae6304d79578f6` | **NO** |

## 2. Candidate Identity & Exact Digests (For Owner Review)

| Field | Value |
|---|---|
| `datasetSchema` | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| `datasetVersion` / `contentDigest` | **`sha256:662f4f1fd1571ee7b8bf4fedcb2048ee6351db515efab8918345ae2470be3c93`** |
| Pre-authorization build manifest SHA-256 | `sha256:1ee910c655c66ecbdf58f8d5be99179e4242ff6f40a12ca69335ce855424ead9` |
| Staged build path (isolated) | `/tmp/p3b-combined-22-v5` |
| Evidence bundle | `evidence/real-issuer/P3B-COMBINED-22-2026-12-25/{README.md,digests.json,runs/}` |
| Component sets merged | `P3A-COMBINED-16` (`16` issuers, admitted PR #934) + `P3B-TECH-IND-DEPTH` (`6` issuers, PR #932) |
| Cross-bundle collisions | **`0`** (`22` issuers, `22` securities, `24` listings) |
| Coverage | **`56`** annual / **`5`** quarterly periods (`2022-03-31` → `2026-09-30`), `2` corporate actions, `58` operating metrics, `65` prices |
| Measured sectors | **`6/13`** (**`Technology`: `2→3` usable methods, `EV_EBITDA` unlocked**; `Industrials`: `1→4` issuers) |
| Outstanding sectors | `7/13` (`Banking, Capital Markets, Energy, Insurance, Materials, Telecom, Utilities`) |
| Forbidden / `IMPUTED` tokens | **`0`** |

### Declared Dataset File Digests (`manifest.files`)

| File | SHA-256 |
|---|---|
| `corporateActions.json` | `f118919b04d2d4217df8b02193916850d52020920d6fedae28ae414343142320` |
| `issuers.json` | `6fb294bd9816e146a0e807cf01185e273a73d28e7385871c197a0e334ef9eba8` |
| `issues.json` | `31568e2cc966df6ea461ba762cd3b3e68eb55bf8caf6351644a17a3a3bf5379e` |
| `listings.json` | `f2da31b6878b6e018d639600e6ba200bcdfe5e1f7a0410e2064feae392570955` |
| `operatingMetrics.json` | `8682de3d8f815713ed37d1ade40da983c95d17304f0ffbc39c9af072598c9bf7` |
| `periods.json` | `f25786bd054a615e30f17ba79b3356b0f9b3034cc80cb85c95e2bbdcd97b3785` |
| `prices.json` | `b42001304b290f32a921e25d13ec93ac656c146e0a3f63356653fb823d80ab3d` |
| `securities.json` | `868bd69c29aaf1baab7bea6368b06fef4e5fffcf87a499e83a3f06d4907673c7` |

### Constituent Input Bundles (`22/22`)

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
| PR-3B HCL Technologies | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/hcltech` | `IN:CIN:L74140DL1991PLC046369` | `sha256:34b80686efb8eff21b0ce95d3367ae1686486029164b0acbc642881ccf863055` |
| PR-3B Persistent Systems | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/persistent` | `IN:CIN:L72300PN1990PLC056696` | `sha256:9756d7b083950794a0ab22020ba5ec472a3b2e03b083cc172e6beaa94b2774c6` |
| PR-3B Tech Mahindra | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/techm` | `IN:CIN:L64200MH1986PLC041370` | `sha256:65128fcdb8ad2fa05c45871c3f56c79f3724c1a85ea4ed3cc776df363fd2562b` |
| PR-3B Cummins India | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/cummins` | `IN:CIN:L29112PN1962PLC012276` | `sha256:55a88bb33fea4603ec90eb5c1d2df6d6148f139f14d22e1c2770f8881c71adf7` |
| PR-3B Siemens India | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/siemens` | `IN:CIN:L28920MH1957PLC010839` | `sha256:8b64e5f2f99a241423cee901d71e4b82820c638377133c320a92e480981727f6` |
| PR-3B TCI | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/tci` | `IN:CIN:L70109TG1995PLC019116` | `sha256:cb8469dccf42bba4e5327dc8180137d943e08e326e078acdd7430e43250ab221` |

## 3. New Owner Rulings Required Before Promotion (Beyond P3A-16)

1. **`SIEMENS` (`IN:CIN:L28920MH1957PLC010839`):**
   - Confirm fail-closed exclusion of wrong-entity **`IND-SIEMENS-FY25.pdf`** (Siemens AG EUR parent report, NOT Siemens Limited India).
   - Confirm acceptance of the **`18`-month `FY26` transition period** (`2024-10-01` → `2026-03-31`, continuing operations).
   - Confirm acceptance of the `2` `METRIC_PERIOD_NOT_IN_DATASET` warnings for honestly-scoped **`STANDALONE`** `IN_ORDER_BOOK` rows (`2024-09-30`, `2026-03-31`).
2. **`TM_GROSS_MARGIN_PCT` (`costOfSales` PA 046 nuance):**
   - Confirm acceptability of the `9` `costOfSales` lines in `technology-extraction.json`, all of which **exclude depreciation**; labour-code charge treatment differs across `HCLTECH` FY26 (excludes `INR 956 Cr`), `TECHM` FY26 (excludes `INR 2,724 Mn`), and `PERSISTENT` FY26 (includes it). `TECHM` `costOfSales` cites the `3` skipped HTML press releases (`TechM_Q4_FY{24,25,26}_Press_Release.html`).
3. **`TECHM` FY25/FY26 `topTenCustomersPct`:** Confirm keeping `UPPER_BOUND` estimates omitted from `TM_TOP10_CUSTOMER_PCT` rows.
4. **Already-resolved identity:** `CUMMINSIND` uses Bhavcopy-verified **`INE298A01020`** (superseding worksheet typo `INE049A01027`). All `6/6` MCA CINs verified directly from FY24–FY26 annual report PDF streams.
5. **Previously acknowledged P3A-16 items:** `2` verbatim `CHALET` negative-NCI warnings (`-6.37`, `-5.45`), Healthcare/Auto/Hospitality fail-closed gaps, `L-041`/`L-042` open, `OPERATOR_ASSERTED` source rights, and Wave 3B/Telecom/Energy/Banking excluded.

## 4. Verbatim Warnings (`4` Total)

```text
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:L28920MH1957PLC010839/IN_ORDER_BOOK  no period for 2024-09-30 (STANDALONE)
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:L28920MH1957PLC010839/IN_ORDER_BOOK  no period for 2026-03-31 (STANDALONE)
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#2  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -6.37
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#3  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -5.45
```

## 5. Required Actions Before Admission (NOT Performed by This Draft)

- [ ] Owner rules on §3 items (`SIEMENS` FY25/18m/standalone order book, `TM_GROSS_MARGIN_PCT` ex-D&A/labour-code nuance, `TECHM` `UPPER_BOUND` omission).
- [ ] Owner authorizes signing and finalizing the O3 record (`docs/integration/IID-O3-P3B-COMBINED-22-PA-DECISION-2026-12-25.md`).
- [ ] Separate admission PR registers the signed record SHA-256 in `authorizationRecords.ts` and runs `ingest.ts --authorization-record`.
- [ ] No live-store install until explicitly authorized.

*Draft prepared `2026-12-25` — NOT SIGNED — NOT ADMITTED — NON-BINDING.*
