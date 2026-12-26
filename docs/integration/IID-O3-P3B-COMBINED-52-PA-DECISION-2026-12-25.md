# IID O3 — P3B Combined 52-Issuer V5 Admission (`13/13` Sectors): Additive Program Authority Decision Record

**Decision identifier:** `O3` (existing identifier preserved; no new identifier is invented)
**Decision:** **O3 — ADMITTED for local personal investment analysis.**
**Instrument:** Additive re-admission / successor-scope decision under §8.4 of `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md`
**Decision owner / operator:** Ramki (sole decision owner — explicitly confirmed and authorized binding O3 admission in session on `2026-12-26`)
**Application:** IIPS v3.0
**Operating model:** Local / Single User / Personal Use
**Production:** Explicitly **OUT OF SCOPE**
**Decision date:** 2026-12-25
**Repository:** `ramkivs/iips-review-recovered`
**Branch:** `arena/1ade3677-iips-review-recovered`
**Base `main` commit:** `4d074de88ff7f5da472e52919f85f06f54243ee7` (post-PR #941 merge)
**Supersedes non-binding draft:** `docs/integration/IID-O3-P3B-COMBINED-52-PA-DECISION-DRAFT-2026-12-25.md` (`sha256:b0869a9059b31dd590a7897f6e396a7d2938eebf11952bc496824b9eef1026c5`), preserved unmodified.

> **Nature of this record.** Governance recording of explicit owner authorization admitting the unified `P3B-COMBINED-52` `IIPS_INVESTMENT_FUNDAMENTALS_V5` candidate at exact content and `52`-bundle input digests (**`13/13` measured sectors — `outstanding: none`**). Additive only: none of the prior O3 records are modified. No live/protected store (`IIPS_G3_DATABASE_PATH`) mutation, Windows-host installation, or portfolio-database access is performed by this record.

---

## 1. Prior O3 Records (Unmodified / Byte-Identical)

| Prior record | SHA-256 | Modified by this record |
|---|---|---|
| `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md` | `25d8ba88248c138ca41f82874dca10db4e8605cba19c690a7a8a3740b7ee55ca` | **NO** |
| `docs/integration/IID-O3-S4-R3-READMISSION-PA-DECISION-2026-11-14.md` | `ab476ecb195b6081296c85f0fe4b34670ee1857b2c6fb8d8bd66d82be2e4daed` | **NO** |
| `docs/integration/IID-O3-P2-THREE-ISSUER-REFRESH-PA-DECISION-2026-12-25.md` | `ae04584ee9636769c5292671615cb5a8851a0514a0fa5ca860e1042e127b6e4f` | **NO** |
| `docs/integration/IID-O3-P3A-COMBINED-16-PA-DECISION-2026-12-25.md` | `7b7e9532dd5d98efcbaf6ab4b06c4457f598b00a83f7aefb4fae6304d79578f6` | **NO** |
| `docs/integration/IID-O3-P3B-COMBINED-42-PA-DECISION-2026-12-25.md` | `47fde334facee75dea2b651da915decb043ca6553422caa2245ee6c3298e4bdc` | **NO** |
| `docs/integration/IID-O3-P3B-COMBINED-48-PA-DECISION-2026-12-25.md` | `b6b984c2c5c5cba03a03ae853d3b00b94a41359dbf050ab1493c9a1d1fa15a11` | **NO** |
| `docs/integration/IID-O3-P3B-COMBINED-52-PA-DECISION-DRAFT-2026-12-25.md` | `b0869a9059b31dd590a7897f6e396a7d2938eebf11952bc496824b9eef1026c5` | **NO** |

## 2. Operative decision

> ## **O3 — ADMITTED for local personal investment analysis.**
>
> The operator admits the exact `52` constituent input bundles listed in §3.2 and the exact unified `IIPS_INVESTMENT_FUNDAMENTALS_V5` candidate dataset identified in §3.1, bound strictly to the digests recorded there, for single-user local personal investment analysis with all restrictions in §5 and acknowledged warnings/rulings in §6 attached.

Admission is per exact identity and digest. It is not inherited by association, issuer name, directory name, a future restatement, or a different dataset digest.

## 3. Exact admitted identities and digests

### 3.1 Candidate dataset

| Property | Verified value |
|---|---|
| Candidate `datasetVersion` | `sha256:6e2e845246173355e769a07adc17422edb672e56ad64445276cd6b185133843e` |
| Candidate `contentDigest` | `sha256:6e2e845246173355e769a07adc17422edb672e56ad64445276cd6b185133843e` |
| Schema | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| Pre-authorization build manifest SHA-256 | `42e8bf082c062c91f3a8ef9e98b6799bf79415c59cc67cfef7a4e18c441dd6d0` |
| Banking standalone `datasetVersion` | `sha256:6dc06e921483648522567aa11313f76a24b144966003d26ca6bb0f3183ea7c83` (`0` errors, `0` warnings) |
| Recorded population | `52` issuers; `47` securities; `49` listings; `145` `ANNUAL` + `5` `QUARTER` periods (`2022-03-31` → `2026-09-30`); `174` prices; `264` operating metrics; `2` corporate actions; `0` cross-bundle collisions |
| Measured sectors | **`13/13`** (`Auto`, `Banking`, `Consumer`, `Healthcare`, `Hospitality`, `Telecom` `G1_ENABLED`; `Capital Markets`, `Energy`, `Industrials`, `Materials`, `Technology` `G2_PARTIAL`; `Insurance`, `Utilities` `G3_WITHHELD`) |
| Coverage API row state | `47/52` `COVERED`; `5/52` `SECTOR_NOT_MEASURED` (`LICI`, `ICICIGI`, `CESC`, `JSWENERGY`, `TORNTPOWER`) |
| Outstanding sectors | **`0/13` (`none`)** |
| Usable methods | `26/38` across `13` sectors |

### Declared Dataset File Digests (`manifest.files`)

| File | SHA-256 |
|---|---|
| `corporateActions.json` | `f118919b04d2d4217df8b02193916850d52020920d6fedae28ae414343142320` |
| `issuers.json` | `60f758cd1d83076c37738c29aa5090464bd6cbeab85c39dc5eb9d677cd74cb75` |
| `issues.json` | `d5df1377cf2aa9d4dfa40a75c22ba915e7e415fdcec0e1ae4ec44791c30f4d8a` |
| `listings.json` | `5f37d6dee21b0d578802d33ed21e6c6bcbc37e4525fa0506fc23de225d5b4297` |
| `operatingMetrics.json` | `c55e801bbe8184eabddcf28cdab3e5374730671ad207b2df196abd02b23b38e9` |
| `periods.json` | `63c3170ecbae5fda22ca7317762634b884017dd109e821c40f8a48c7594ddb22` |
| `prices.json` | `4a580c423b12444efcf7114627d86f9b43f6f1e7a619688357f8926926972a6a` |
| `securities.json` | `8c84eba0390e8dd2a2bf098732f9606fb1573f469e85c9236404cd3e0ed44936` |

### 3.2 Constituent input bundles consumed by the candidate (`52/52`)

| Role | Exact input path | Verified `inputDigest` |
|---|---|---|
| ingest-input infosys | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/infosys` | `sha256:701e2d5c9c6b0794797a670378dacfa38ba9afd0b7d93e4f9f7c7f9a89856f11` |
| ingest-input marico | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/marico` | `sha256:ddb1794701d880689a534b93885a83acf351ea0fbfcb9d6bed27c2df7b5b7253` |
| ingest-input kec | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/kec` | `sha256:fed8663adb02513fad9e47a3c824db734069c4b92dda89429efde175ef179f65` |
| ingest-input chalet | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/chalet` | `sha256:522524cfe09a804436336ea691769deed537715cb080445179b36da1246786a0` |
| ingest-input eihotel | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/eihotel` | `sha256:9bfde90559142d2e13db4bd73b936d98903eb9206e64bdbed70ba545b4e94858` |
| ingest-input hyundai | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/hyundai` | `sha256:460fb025d0f75fe761c345ce69a33d2425b67ebb3633c1dc89bd14626c1ce4c3` |
| ingest-input indhotel | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/indhotel` | `sha256:00a21975e4e01fce09c1e62eca481325dd30b94e3abc8cefb708f2fa1d409e03` |
| ingest-input lemontree | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/lemontree` | `sha256:d44431244db81541ce694517af3900a3da007b23e1b280fcda8084fe652051ad` |
| ingest-input maruti | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/maruti` | `sha256:cf14422e045c934e2802201ee5a45146c85839977c77028d1c331581ca5e7d91` |
| ingest-input rohltd | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/rohltd` | `sha256:98bc22392b863ccdafef7dc27caf71d45664ac3cbbb149af21939a9ee3a0eadc` |
| ingest-input sinclair | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/sinclair` | `sha256:c6913fadedc0ac6b7967a273908ab6a1fecc5a97be0e9bf61e8ce6d305eb975a` |
| ingest-input apollohosp | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/apollohosp` | `sha256:dcc198c02adeea1e429003e38eb41c5c02a80f53da5b59bd78771facc57eec08` |
| ingest-input cipla | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/cipla` | `sha256:cf4b8686579911719bf82bd5b9014cd396fb59c7b412528ebd8c9040457a52a2` |
| ingest-input drreddy | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/drreddy` | `sha256:8980feaccae5762d77d3417ff3452361552cf4497cbd0a41ded8f974d8ab5ca0` |
| ingest-input lalpathlab | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/lalpathlab` | `sha256:405cebcfb074e981c32b0a1a67f88fd312e4ef1fc67b6a1489fc26a6e65e4651` |
| ingest-input maxhealth | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/maxhealth` | `sha256:6b46b8718df2fe071690fa1c4f0f5abfb87356f33b5586c6d52f5b858a1efc3b` |
| ingest-input hcltech | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/hcltech` | `sha256:34b80686efb8eff21b0ce95d3367ae1686486029164b0acbc642881ccf863055` |
| ingest-input persistent | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/persistent` | `sha256:9756d7b083950794a0ab22020ba5ec472a3b2e03b083cc172e6beaa94b2774c6` |
| ingest-input techm | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/techm` | `sha256:65128fcdb8ad2fa05c45871c3f56c79f3724c1a85ea4ed3cc776df363fd2562b` |
| ingest-input cummins | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/cummins` | `sha256:55a88bb33fea4603ec90eb5c1d2df6d6148f139f14d22e1c2770f8881c71adf7` |
| ingest-input siemens | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/siemens` | `sha256:8b64e5f2f99a241423cee901d71e4b82820c638377133c320a92e480981727f6` |
| ingest-input tci | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/tci` | `sha256:cb8469dccf42bba4e5327dc8180137d943e08e326e078acdd7430e43250ab221` |
| ingest-input lici | `evidence/real-issuer/P3B-INSURANCE-STAGING-2026-12-25/ingest-input/lici` | `sha256:a8d02612c7d02b8f6087cee17fb1be08db951bba5c81801b21b44cf6b332b312` |
| ingest-input icicigi | `evidence/real-issuer/P3B-INSURANCE-STAGING-2026-12-25/ingest-input/icicigi` | `sha256:95b486ebfa9825fe8010ed9bee7fd1deb9dadbaa91fd628148d47581719ef683` |
| ingest-input cesc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/utilities/cesc` | `sha256:ccdf8351c8795fc8bf40a1b4d2108b2b9e08c17a757ff98e67c2725e4d19a6fb` |
| ingest-input jswenergy | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/utilities/jswenergy` | `sha256:399fe2724586ec1e6f2dde3041075ff3aca725c085f0b9f7ab9516ed7c1969cf` |
| ingest-input torntpower | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/utilities/torntpower` | `sha256:598e9ed32559bc4e835040139d16079a90060a3bb53bf4dcf47bbd547a5b832d` |
| ingest-input nationalum | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/nationalum` | `sha256:0c2ef99fb240518fe21ebd10f445590ae76914b52d710ebe474765276b92fdd4` |
| ingest-input sail | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/sail` | `sha256:64d6436941591d9c98512a3e65e1a27a06add69a74fbc664bc60dc669103f1c9` |
| ingest-input shreecem | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/shreecem` | `sha256:cba04da65de15bfb3d2b91c189828662622d9d0f0204abe27c2bcf8b04f57efd` |
| ingest-input tatasteel | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/tatasteel` | `sha256:47eb0dc7549bbb24a42b0d8a0fec3b5fadcd0f0b66b204ad4981592b916de9d8` |
| ingest-input ultracemco | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/ultracemco` | `sha256:6a95c6db75ae957b7ba547f95cf3e743a40ffec2859f2c65f5fb9fe10e7dc8c0` |
| ingest-input vedl | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/vedl` | `sha256:4b0759b4311a41020973c0938fb45f5f38f3038a6454b92def2dad3f7aedb1ea` |
| ingest-input hdfcamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/hdfcamc` | `sha256:6e00fb8ec5698bd47267f179da81eb6e47c353db88ce2fafcd76c716d37e23db` |
| ingest-input angelone | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/angelone` | `sha256:09cc2af5009b335b71c9c07e2bf2e3bfd84c0529d3445f46c86778e4847ab862` |
| ingest-input motilalofs | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/motilalofs` | `sha256:dcaa9f44544b9eb8c45570600d12971f5e2f88a5b840981ac8292ac0b36eefbc` |
| ingest-input nuvama | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/nuvama` | `sha256:34cc50bad5f5e86a3aa36e6ce471d1eb5a384294ceecdcfbeb30d0db39da25ef` |
| ingest-input axisamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/axisamc` | `sha256:94ba5c471116d3af9b72fefa506b2b1126f8c2bcb271b4ba8d135869567ff1fe` |
| ingest-input barodabnp | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/barodabnp` | `sha256:78a1f127182c8b3cf46e14743504c85e33ee8f13a65c7448d4cecc4e3cec0079` |
| ingest-input kotakamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/kotakamc` | `sha256:e1b0de00efe38fa740408f2d216260748fb39c43d986cba713ab8fb10d8345d9` |
| ingest-input sundaramamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/sundaramamc` | `sha256:20928c329e5e3ef7f0ffd9ef39410f02425239008a1bc60ec6bbb8d02969972a` |
| ingest-input tataamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/tataamc` | `sha256:0717ae1655e89e594e176b1a6ebd009094cc0bddef15598730e1455e2d2577ba` |
| ingest-input bhartiartl | `evidence/real-issuer/P3B-TELECOM-STAGING-2026-12-25/ingest-input/bhartiartl` | `sha256:8bd22833067702456847c185c20d526c19137fa1d7dd74844f2eebcae4f199e7` |
| ingest-input idea | `evidence/real-issuer/P3B-TELECOM-STAGING-2026-12-25/ingest-input/idea` | `sha256:a1a0d80c5e03fdf2d5bf76fa57a1d1a2eaf096c57518e8764a3e25fdf4588c56` |
| ingest-input tatacomm | `evidence/real-issuer/P3B-TELECOM-STAGING-2026-12-25/ingest-input/tatacomm` | `sha256:b3d771e751ae4fc31f4729142a6ee492b5cb377009800dd036d0724c14caf70e` |
| ingest-input ongc | `evidence/real-issuer/P3B-ENERGY-STAGING-2026-12-25/ingest-input/ongc` | `sha256:4b8597cf5afe48669f5db09516d4c813e5797f3ab5a476c3e8a08107979a17d1` |
| ingest-input oil | `evidence/real-issuer/P3B-ENERGY-STAGING-2026-12-25/ingest-input/oil` | `sha256:b4f7833fc6787f56d789599545c86769e1b2279704f13c2c5594dedf3b290c80` |
| ingest-input ioc | `evidence/real-issuer/P3B-ENERGY-STAGING-2026-12-25/ingest-input/ioc` | `sha256:df50a6efd93b38540bb02568c6b0ce1318115902c58c8f72118a53a7e6cee798` |
| ingest-input hdfcbank | `evidence/real-issuer/P3B-BANKING-STAGING-2026-12-25/ingest-input/hdfcbank` | `sha256:47f2efbf9dcb9838f1a88a02a756b2110ec580df56cbb1dca8b688f43934e4b2` |
| ingest-input icicibank | `evidence/real-issuer/P3B-BANKING-STAGING-2026-12-25/ingest-input/icicibank` | `sha256:862c3359057f97a3d8d924b287aa75751cad271a91d42001bd6e63ef92fa47db` |
| ingest-input sbin | `evidence/real-issuer/P3B-BANKING-STAGING-2026-12-25/ingest-input/sbin` | `sha256:b4bbc714ebbd9f16fd4d6d7ae39b738ab3f22c4f04d643c02986e8d53f7f1c6d` |
| ingest-input aubank | `evidence/real-issuer/P3B-BANKING-STAGING-2026-12-25/ingest-input/aubank` | `sha256:83e3ad3cc88c902b870d361e155542cf77e138cc859bdf76e85a5758c228e2e1` |

### 3.3 Verification summary

- `ingest.ts --dataset-schema IIPS_INVESTMENT_FUNDAMENTALS_V5`:
  - Banking standalone (`4` banks): `sha256:6dc06e921483648522567aa11313f76a24b144966003d26ca6bb0f3183ea7c83` — `Banking: G1_ENABLED`, `usable 3` / `withheld 0`, `stmt 100%`, `metric 100%`, **`0` errors, `0` warnings**.
  - Combined `52` issuers: `sha256:6e2e845246173355e769a07adc17422edb672e56ad64445276cd6b185133843e` — **`13/13` sectors measured (`outstanding: none`)**, **`0` errors, `16` pre-existing warnings (`0` added by `Banking`)**.
- `verify-installed-dataset.ts`: **`22/26 PASS`** (`4` expected non-error flags: `16` pre-existing warnings, `Insurance`/`Utilities` `G3_WITHHELD`, and `47/52` `COVERED`).

## 4. What this decision does NOT do

- Does **not** install into or modify any live/protected database (`IIPS_G3_DATABASE_PATH`) or existing Windows-host dataset.
- Does **not** modify any prior O3 decision record or sealed historical evidence bundle (`W11-EV-BANKING-INTAKE/` remains untouched).
- Does **not** alter `PA-W11-VER-01` (`PENDING_VERIFICATION`).
- Does **not** constitute independent legal verification of third-party source rights or authorize redistribution.

## 5. Mandatory restrictions

- **Local single-user personal investment analysis only.**
- **No commercial or production deployment.**
- **No SaaS, multi-user, hosted or service-bureau use.**
- **No redistribution.**
- **No re-licensing or transfer.**

The operator declaration is **not independent legal verification** of third-party licensing, publisher terms or source rights.

## 6. Approved rulings & mandatory limitations preserved

### 6.1 Banking (`G1_ENABLED`, `usable 3` / `withheld 0`, `stmt 100%`, `metric 100%`)
1. `4` standalone BR Act / RBI `IGAAP` issuers (`HDFCBANK`, `ICICIBANK`, `SBIN`, `AUBANK`) × `FY24–FY26` (`12` audited PDFs verified on `origin/evidence/banking-ar-intake-raw@df7e2bc5f76cb6b696af4f7d92cbb7a16b55d252`).
2. `HDFCBANK` `1:1` bonus issue (`2025-08-28`, `7,677,039,761` shares): `FY26` EPS (`48.62 / 48.40`) & shares (`15,393,368,328`) post-bonus; `FY25–FY24` kept as-filed pre-bonus to align with FY-end NSE Bhavcopy closes.
3. `SBIN` statutory corporation key `IN:EQISIN:INE062A01020` (no MCA CIN); FY26 QIP `305,997,552` shares.
4. `AUBANK` Fincare SFB amalgamation effective `2024-04-01` (`FY24` pre-amalgamation, `FY25–FY26` post-amalgamation).
5. `BM_CET1`, `BM_CAR`, `BM_NIM`, `BM_GNPA`, `BM_NNPA` from RBI `Schedule 18` / MD&A (`OPERATOR_ENTERED`); `BM_CASA` from audited `Schedule 3` `(Demand + Savings) / Total Deposits`.
6. All prior rulings from `P3B-COMBINED-48` (§6.1 of PR #941) carry forward unchanged (`Telecom`, `Energy`, `P3B-COMBINED-42` guardrails, V6-deferred `IM_EXPENSE_RATIO_PCT` & `LEASE_PRINCIPAL_PAID`).

### 6.2 Verbatim acknowledged warnings (`16` total — `0` errors)

```text
WARNING  METRIC_PERIOD_NOT_IN_DATASET     IN:CIN:L28920MH1957PLC010839/IN_ORDER_BOOK  no period for 2024-09-30 (STANDALONE)
WARNING  METRIC_PERIOD_NOT_IN_DATASET     IN:CIN:L28920MH1957PLC010839/IN_ORDER_BOOK  no period for 2026-03-31 (STANDALONE)
WARNING  METRIC_PERIOD_NOT_IN_DATASET     IN:CIN:U65991MH2003PTC142972/CM_AUM  no period for 2024-03-31 (STANDALONE)
WARNING  METRIC_PERIOD_NOT_IN_DATASET     IN:CIN:U65991MH2009PLC189558/CM_AUM  no period for 2026-03-31 (STANDALONE)
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L27109DL1973GOI006454#3  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -0.01
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L32100GJ1996PLC030976#2  "EQUITY_ATTRIBUTABLE_TO_OWNERS" declared POSITIVE_MAGNITUDE but is -74359.1
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L32100GJ1996PLC030976#2  "TOTAL_EQUITY" declared POSITIVE_MAGNITUDE but is -74359.1
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L32100GJ1996PLC030976#3  "EQUITY_ATTRIBUTABLE_TO_OWNERS" declared POSITIVE_MAGNITUDE but is -104166.8
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L32100GJ1996PLC030976#3  "TOTAL_EQUITY" declared POSITIVE_MAGNITUDE but is -104166.8
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L32100GJ1996PLC030976#4  "EQUITY_ATTRIBUTABLE_TO_OWNERS" declared POSITIVE_MAGNITUDE but is -70320
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L32100GJ1996PLC030976#4  "TOTAL_EQUITY" declared POSITIVE_MAGNITUDE but is -70320
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L32100GJ1996PLC030976#5  "EQUITY_ATTRIBUTABLE_TO_OWNERS" declared POSITIVE_MAGNITUDE but is -35758
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L32100GJ1996PLC030976#5  "TAX_EXPENSE" declared POSITIVE_MAGNITUDE but is -4
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L32100GJ1996PLC030976#5  "TOTAL_EQUITY" declared POSITIVE_MAGNITUDE but is -35758
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L55101MH1986PLC038538#2  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -6.37
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L55101MH1986PLC038538#3  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -5.45
```

### 6.3 Source rights and provenance
- `instrument`: `OPERATOR_DECLARATION`
- `independentSourceRightsVerification`: `NOT_CLAIMED`
- `redistribution`: `NOT_AUTHORISED`
- **L-041** and **L-042** remain **OPEN**; `manifest.sourceRights` remains `OPERATOR_ASSERTED`.

## 7. Execution boundary confirmations

| Boundary | Confirmation |
|---|---|
| Live / protected store (`IIPS_G3_DATABASE_PATH`) | **NOT READ OR WRITTEN** |
| Existing active dataset installation | **NOT MODIFIED** |
| Prior O3 records (`2026-11-13`, `2026-11-14`, `2026-12-25` P2, P3A, P3B-42, P3B-48, all DRAFTs) | **NOT MODIFIED** |
| Historical evidence bundles / raw custody branches | **NOT MODIFIED** |
| `PA-W11-VER-01` verification status | **UNCHANGED (`PENDING_VERIFICATION`)** |

---

*End of additive O3 admission record for P3B-COMBINED-52-2026-12-25.*
