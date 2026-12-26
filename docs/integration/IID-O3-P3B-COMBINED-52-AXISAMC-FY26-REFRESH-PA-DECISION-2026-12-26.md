# IID O3 — P3B Combined 52-Issuer V5 Axis AMC FY26 Refresh (`0` Period Warnings, `Capital Markets` `80%` Metrics): Additive Program Authority Decision Record

**Decision identifier:** `O3` (existing identifier preserved; no new identifier is invented)
**Decision:** **O3 — ADMITTED for local personal investment analysis.**
**Instrument:** Additive re-admission / successor-scope decision under §8.4 of `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md`
**Decision owner / operator:** Ramki (sole owner/user — single-user local personal non-production use; uploaded `AXISAMC_FY26_AR.pdf` & `FinalArtifacts_manifest.csv` on `2026-12-26`)
**Application:** IIPS v3.0
**Operating model:** Local / Single User / Personal Use
**Production:** Explicitly **OUT OF SCOPE**
**Decision date:** 2026-12-26
**Repository:** `ramkivs/iips-review-recovered`
**Branch:** `arena/1ade3677-iips-review-recovered`
**Base `main` commit:** `233113af759354e6bc82d48b91fd4c95e84891b0` (post-PR #947 merge)

> **Nature of this record.** Additive O3 record admitting `P3B-COMBINED-52-AXISAMC-FY26-REFRESH-2026-12-26` (`IIPS_INVESTMENT_FUNDAMENTALS_V5`), staging Axis AMC FY26 audited `STANDALONE` financials + `CM_COST_TO_INCOME` & `CM_RECURRING_REVENUE_PCT` (`METRIC_PERIOD_NOT_IN_DATASET`: `1 → 0`; total warnings `15 → 14`). All 9 prior O3 records remain byte-identical.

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
| `docs/integration/IID-O3-P3B-COMBINED-52-PA-DECISION-2026-12-25.md` | `0f4e387769e93b3f297d68db21f8f7fadceee0938f3ce678476ee1db68eb9929` | **NO** |
| `docs/integration/IID-O3-P3B-COMBINED-52-SUPP-REFRESH-PA-DECISION-2026-12-26.md` | `310abba2782bb96f97932d958a8a6519a5c071792043f4cb5d22943e5c59526f` | **NO** |
| `docs/integration/IID-O3-P3B-COMBINED-52-SIEMENS-SA-REFRESH-PA-DECISION-2026-12-26.md` | `e884d25dabe8eb307ce8b3355c8684ae21e3f7ccfcc3e544da2d3443fa9bbded` | **NO** |

## 2. Operative decision

> ## **O3 — ADMITTED for local personal investment analysis.**
>
> The owner admits the exact `52` constituent input bundles listed in §3.2 and the exact unified `IIPS_INVESTMENT_FUNDAMENTALS_V5` candidate dataset identified in §3.1, bound strictly to the digests recorded there, for single-user local personal investment analysis with all restrictions in §4 and acknowledged warnings in §5 attached.

## 3. Exact admitted identities and digests

### 3.1 Candidate dataset

| Property | Verified value |
|---|---|
| Candidate `datasetVersion` | `sha256:d205cd8157513900e7d1577cbdf47ceaf855e640c0c9ad681069e732c562509e` |
| Candidate `contentDigest` | `sha256:d205cd8157513900e7d1577cbdf47ceaf855e640c0c9ad681069e732c562509e` |
| Schema | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| Build manifest SHA-256 (`evidence/real-issuer/P3B-COMBINED-52-AXISAMC-FY26-REFRESH-2026-12-26/runs/candidate-manifest.json`) | `5eb49e7b064e506ad3d973bfb5c939e47b90a609242f63f759c35132608462f1` |
| Recorded population | `52` issuers; `47` securities; `49` listings; `153` `ANNUAL` + `5` `QUARTER` periods; `174` prices; `282` operating metrics; `2` corporate actions |
| Measured sectors | **`13/13`** (`10` `G1_ENABLED` / `3` `G2_PARTIAL` / `0` `G3_WITHHELD`) |
| Usable methods | **`35/38`** (`92.1%`) |

### Declared Dataset File Digests (`manifest.files`)

| File | SHA-256 |
|---|---|
| `corporateActions.json` | `f118919b04d2d4217df8b02193916850d52020920d6fedae28ae414343142320` |
| `issuers.json` | `60f758cd1d83076c37738c29aa5090464bd6cbeab85c39dc5eb9d677cd74cb75` |
| `issues.json` | `f377918c3a3a0e9ea4c4d2398f6f8fea8ef2b0126a1ceedc3b8a48a5202df06d` |
| `listings.json` | `5f37d6dee21b0d578802d33ed21e6c6bcbc37e4525fa0506fc23de225d5b4297` |
| `operatingMetrics.json` | `40cfd6f7e6bcbb87e797c523a6dbcfe572afbb71225bcead3eb59fdb470f500a` |
| `periods.json` | `dc1271afd547fdd16e45339b443009e414b8085c46ba3644a2d155e3f9e2f468` |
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
| ingest-input apollohosp | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/apollohosp` | `sha256:d5c368af7ef311371a9afcb1c2d6d9b367442535f3040310a8e798d973fb0b6a` |
| ingest-input cipla | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/cipla` | `sha256:cf4b8686579911719bf82bd5b9014cd396fb59c7b412528ebd8c9040457a52a2` |
| ingest-input drreddy | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/drreddy` | `sha256:8980feaccae5762d77d3417ff3452361552cf4497cbd0a41ded8f974d8ab5ca0` |
| ingest-input lalpathlab | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/lalpathlab` | `sha256:405cebcfb074e981c32b0a1a67f88fd312e4ef1fc67b6a1489fc26a6e65e4651` |
| ingest-input maxhealth | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/maxhealth` | `sha256:256b66d95e95106aa158fca1c480cf8b4ee3e245d103cd146c40596fed491e58` |
| ingest-input hcltech | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/hcltech` | `sha256:c83be212e93251627de3756336f33f7e91158c3122876fc22286954f263f2b77` |
| ingest-input persistent | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/persistent` | `sha256:d11e48707d3ab4095333694c41f451c7d34f27e61487efa9b4ebee7fc749c9b8` |
| ingest-input techm | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/techm` | `sha256:38f8e5e5ee520cc2258f4fcf3df8c5b9a466a0ab2b418cb5ee7f908bdb03fbd2` |
| ingest-input cummins | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/cummins` | `sha256:a5711885d604a7a33e7bf769cd7a4042824a4aade45489b289bfcabb4344e175` |
| ingest-input siemens | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/siemens` | `sha256:6bbf8ad018e56aaf76b2915d67d031e57240dd245562c87b8560a67472f62858` |
| ingest-input tci | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/tci` | `sha256:ee189c50e39f169f34426ad8c6dd0c413ca2658defc33e058a6bdd2fa4d04456` |
| ingest-input lici | `evidence/real-issuer/P3B-INSURANCE-STAGING-2026-12-25/ingest-input/lici` | `sha256:3f306bedf58869bff4f8c8898ef5177a58a6657c33cfd918f2bc2e7f841acd38` |
| ingest-input icicigi | `evidence/real-issuer/P3B-INSURANCE-STAGING-2026-12-25/ingest-input/icicigi` | `sha256:0c2b7b288ce8068db685e9f4c7c530fa12c2c2610fa5d3a7a9a13db63acc7013` |
| ingest-input cesc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/utilities/cesc` | `sha256:03b1ba381abd70d0b780a40c3231949a4bd2e6718eefda87613434b341e03bf1` |
| ingest-input jswenergy | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/utilities/jswenergy` | `sha256:f9ce4ec24124a851ff8c5cb749151e26f5819dc025d4ceac177d28c7398cbe52` |
| ingest-input torntpower | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/utilities/torntpower` | `sha256:ef0f7fc31d86d5d664e72f9399151d5dd983fa1a603c1dbdff1c8b218d252f1b` |
| ingest-input nationalum | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/nationalum` | `sha256:f7a7a1655a241c11066532ce5d387f5433073a5b1e0c1d571d447fd9fd7395fa` |
| ingest-input sail | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/sail` | `sha256:46eadae6c4ebe32e314313bed32cd78ccbcc47e6f149452df0ac33662cda7f7f` |
| ingest-input shreecem | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/shreecem` | `sha256:5db61c417ff0817e6db5248adc47e25d344618c17381a6276b0cf54798427f6a` |
| ingest-input tatasteel | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/tatasteel` | `sha256:5541f372bea037a5efaadab2bf8895d204cc5192cb04ea045d1d193879aa6cc1` |
| ingest-input ultracemco | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/ultracemco` | `sha256:22794586263091fd9caa6677cc11fa9878a4b3039805971ceadd987573d534bb` |
| ingest-input vedl | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/vedl` | `sha256:209c7d4e5ee0f2bb575c85fde24beab30f4aa2d2ae566fd043307c42281d9d93` |
| ingest-input hdfcamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/hdfcamc` | `sha256:a0eada8e038b5ba0fb2140a5b2e851a787120c8cb8cadffb11425db4bc38e00b` |
| ingest-input angelone | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/angelone` | `sha256:42c81f70f72ea8cb6ed87a5cb4e0929afdcf819fc2ca42c81da768a53a2fa2bb` |
| ingest-input motilalofs | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/motilalofs` | `sha256:0f0aa90626633e59b41972735b026c91764f1b8ad4ab967c2f59407e816ac379` |
| ingest-input nuvama | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/nuvama` | `sha256:2e8ed88690725c358ec3c722e2d339f385666fb8bc3812a42b4b7ad584bc23f0` |
| ingest-input axisamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/axisamc` | `sha256:4898d7edbbfd14032d59cc0a0fa03ce70d2a99629bfe2d031a05b6f960e0d870` |
| ingest-input barodabnp | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/barodabnp` | `sha256:24411f39175faaf6eb1560cb47047572eb2b88abd10df292ecbcab6bed64757e` |
| ingest-input kotakamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/kotakamc` | `sha256:19426555885fdebd12b59dde1e8fcb6f362906e709c8711d4ffae39ad5b5c40e` |
| ingest-input sundaramamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/sundaramamc` | `sha256:0197505eb73977c9b2a500923fa5b39b43411edf985783c650d3228f28b99123` |
| ingest-input tataamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/tataamc` | `sha256:0717ae1655e89e594e176b1a6ebd009094cc0bddef15598730e1455e2d2577ba` |
| ingest-input bhartiartl | `evidence/real-issuer/P3B-TELECOM-STAGING-2026-12-25/ingest-input/bhartiartl` | `sha256:8bd22833067702456847c185c20d526c19137fa1d7dd74844f2eebcae4f199e7` |
| ingest-input idea | `evidence/real-issuer/P3B-TELECOM-STAGING-2026-12-25/ingest-input/idea` | `sha256:a1a0d80c5e03fdf2d5bf76fa57a1d1a2eaf096c57518e8764a3e25fdf4588c56` |
| ingest-input tatacomm | `evidence/real-issuer/P3B-TELECOM-STAGING-2026-12-25/ingest-input/tatacomm` | `sha256:8f82a32690296cfa1f0e5f3cf9531e663fd106a0b03a2d325b65ede9251600ec` |
| ingest-input ongc | `evidence/real-issuer/P3B-ENERGY-STAGING-2026-12-25/ingest-input/ongc` | `sha256:4b8597cf5afe48669f5db09516d4c813e5797f3ab5a476c3e8a08107979a17d1` |
| ingest-input oil | `evidence/real-issuer/P3B-ENERGY-STAGING-2026-12-25/ingest-input/oil` | `sha256:8017f9dacb20e556fabcb97d6bf1554991e53990571458bff15335e545ee0312` |
| ingest-input ioc | `evidence/real-issuer/P3B-ENERGY-STAGING-2026-12-25/ingest-input/ioc` | `sha256:df50a6efd93b38540bb02568c6b0ce1318115902c58c8f72118a53a7e6cee798` |
| ingest-input hdfcbank | `evidence/real-issuer/P3B-BANKING-STAGING-2026-12-25/ingest-input/hdfcbank` | `sha256:47f2efbf9dcb9838f1a88a02a756b2110ec580df56cbb1dca8b688f43934e4b2` |
| ingest-input icicibank | `evidence/real-issuer/P3B-BANKING-STAGING-2026-12-25/ingest-input/icicibank` | `sha256:862c3359057f97a3d8d924b287aa75751cad271a91d42001bd6e63ef92fa47db` |
| ingest-input sbin | `evidence/real-issuer/P3B-BANKING-STAGING-2026-12-25/ingest-input/sbin` | `sha256:666d29e34021d0bc7e7dd4928c18045c95ce6c628a1d880a80b99fd7787d7f87` |
| ingest-input aubank | `evidence/real-issuer/P3B-BANKING-STAGING-2026-12-25/ingest-input/aubank` | `sha256:83e3ad3cc88c902b870d361e155542cf77e138cc859bdf76e85a5758c228e2e1` |

## 4. Mandatory restrictions

- **Local single-user personal investment analysis only.**
- **No commercial or production deployment.**
- **No SaaS, multi-user, hosted or service-bureau use.**
- **No redistribution.**
- **No re-licensing or transfer.**

## 5. Verbatim acknowledged warnings (`14` total — `0` errors, `0` period warnings)

```text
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
WARNING  SIGN_RULE_VIOLATION              IN:CIN:L74999MH1994PLC077041#4  "TAX_EXPENSE" declared POSITIVE_MAGNITUDE but is -776.59
WARNING  SIGN_RULE_VIOLATION              IN:CIN:U65991MH2003PTC142972#2  "TAX_EXPENSE" declared POSITIVE_MAGNITUDE but is -302.93
```

### Source rights and provenance
- `instrument`: `OPERATOR_DECLARATION`
- `independentSourceRightsVerification`: `NOT_CLAIMED`
- `redistribution`: `NOT_AUTHORISED`
- `manifest.sourceRights` remains `OPERATOR_ASSERTED`.

---

*End of additive O3 admission record for P3B-COMBINED-52-AXISAMC-FY26-REFRESH-2026-12-26.*
