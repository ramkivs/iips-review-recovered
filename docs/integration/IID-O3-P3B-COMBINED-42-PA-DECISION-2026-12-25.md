# IID O3 — P3B Combined 42-Issuer V5 Admission: Additive Program Authority Decision Record

**Decision identifier:** `O3` (existing identifier preserved; no new identifier is invented)
**Decision:** **O3 — ADMITTED for local personal investment analysis.**
**Instrument:** Additive re-admission / successor-scope decision under §8.4 of `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md`
**Decision owner / operator:** Ramki (sole decision owner — explicitly approved all 5 rulings and authorized binding O3 admission in session on `2026-12-25`)
**Application:** IIPS v3.0
**Operating model:** Local / Single User / Personal Use
**Production:** Explicitly **OUT OF SCOPE**
**Decision date:** 2026-12-25
**Repository:** `ramkivs/iips-review-recovered`
**Branch:** `arena/1ade3677-iips-review-recovered`
**Base `main` commit:** `01a0e0fe753b0a88cdfb4490adb25ac557b0a178` (post-PR #936 merge)
**Supersedes non-binding drafts:** `docs/integration/IID-O3-P3B-COMBINED-22-PA-DECISION-DRAFT-2026-12-25.md` (`sha256:e7e63d1de85d67ead61fb86cba37fe7a0e7f93a158bdfa6dc1ad3b5cd025127f`) and `docs/integration/IID-O3-P3B-COMBINED-42-PA-DECISION-DRAFT-2026-12-25.md` (`sha256:1815bce1b6aebe6e6af4e11a92bd4118ff89ccfb6a39f04d6a47e85955d09eb6`), both preserved unmodified.

> **Nature of this record.** Governance recording of explicit owner authorization (`2026-12-25`) admitting the unified `P3B-COMBINED-42` `IIPS_INVESTMENT_FUNDAMENTALS_V5` candidate at exact content and `42`-bundle input digests. Additive only: none of the prior O3 records are modified. No live/protected store (`IIPS_G3_DATABASE_PATH`) mutation, Windows-host installation, or portfolio-database access is performed by this record.

---

## 1. Prior O3 Records (Unmodified / Byte-Identical)

| Prior record | SHA-256 | Modified by this record |
|---|---|---|
| `docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md` | `25d8ba88248c138ca41f82874dca10db4e8605cba19c690a7a8a3740b7ee55ca` | **NO** |
| `docs/integration/IID-O3-S4-R3-READMISSION-PA-DECISION-2026-11-14.md` | `ab476ecb195b6081296c85f0fe4b34670ee1857b2c6fb8d8bd66d82be2e4daed` | **NO** |
| `docs/integration/IID-O3-P2-THREE-ISSUER-REFRESH-PA-DECISION-2026-12-25.md` | `ae04584ee9636769c5292671615cb5a8851a0514a0fa5ca860e1042e127b6e4f` | **NO** |
| `docs/integration/IID-O3-P3A-COMBINED-16-PA-DECISION-2026-12-25.md` | `7b7e9532dd5d98efcbaf6ab4b06c4457f598b00a83f7aefb4fae6304d79578f6` | **NO** |
| `docs/integration/IID-O3-P3B-COMBINED-22-PA-DECISION-DRAFT-2026-12-25.md` | `e7e63d1de85d67ead61fb86cba37fe7a0e7f93a158bdfa6dc1ad3b5cd025127f` | **NO** |
| `docs/integration/IID-O3-P3B-COMBINED-42-PA-DECISION-DRAFT-2026-12-25.md` | `1815bce1b6aebe6e6af4e11a92bd4118ff89ccfb6a39f04d6a47e85955d09eb6` | **NO** |

## 2. Operative decision

> ## **O3 — ADMITTED for local personal investment analysis.**
>
> The operator admits the exact `42` constituent input bundles listed in §3.2 and the exact unified `IIPS_INVESTMENT_FUNDAMENTALS_V5` candidate dataset identified in §3.1, bound strictly to the digests recorded there, for single-user local personal investment analysis with all restrictions in §5 and acknowledged warnings/rulings in §6 attached.

Admission is per exact identity and digest. It is not inherited by association, issuer name, directory name, a future restatement, hard-gated sectors (`Banking`, `Energy`, `Telecom`), or a different dataset digest.

## 3. Exact admitted identities and digests

### 3.1 Candidate dataset

| Property | Verified value |
|---|---|
| Candidate `datasetVersion` | `sha256:8972d9e8c74b549debe68bab65c05587ee05a74e93c51aaaace09fc75bc5baa0` |
| Candidate `contentDigest` | `sha256:8972d9e8c74b549debe68bab65c05587ee05a74e93c51aaaace09fc75bc5baa0` |
| Schema | `IIPS_INVESTMENT_FUNDAMENTALS_V5` |
| Pre-authorization build manifest SHA-256 | `8751df7982ab96cecf5e95bf2f2d704912e0a17f07dd5cf88edbb15d0d312d89` |
| Recorded population | `42` issuers; `37` securities; `39` listings; `111` `ANNUAL` + `5` `QUARTER` periods (`2022-03-31` → `2026-09-30`); `121` prices; `172` operating metrics; `2` corporate actions; `0` cross-bundle collisions |
| Measured sectors | `10/13` (`Auto`, `Consumer`, `Healthcare`, `Hospitality` `G1_ENABLED`; `Capital Markets`, `Industrials`, `Materials`, `Technology` `G2_PARTIAL`; `Insurance`, `Utilities` `G3_WITHHELD`) |
| Coverage API row state | `37/42` `COVERED`; `5/42` `SECTOR_NOT_MEASURED` (`LICI`, `ICICIGI`, `CESC`, `JSWENERGY`, `TORNTPOWER`) |
| Outstanding (hard-gated) sectors | `3/13` (`Banking`, `Energy`, `Telecom`) |

### Declared Dataset File Digests (`manifest.files`)

| File | SHA-256 |
|---|---|
| `corporateActions.json` | `f118919b04d2d4217df8b02193916850d52020920d6fedae28ae414343142320` |
| `issuers.json` | `1d52da280221b576b819f2c595dc6faf840c74b2513370340a9e22017bf225c2` |
| `issues.json` | `7e2c10eccbfd340bcbfd06fc202f4c215508c23a53d81d23e0146c61abff2896` |
| `listings.json` | `3e29b3a759c3ec099217a86a2e0399a46c1ee5f93ed816b7cc0172a5824e31c1` |
| `operatingMetrics.json` | `13e6290452ed47174d77070c8d9e91f6008ab03619c43e7b81d7197f025854ec` |
| `periods.json` | `4d9c3269e21d52cab4a25b217ad7f2249f1af4bd446fadc7058393c17269d729` |
| `prices.json` | `a8a76bfff77922a5463353984ab68c22eae95ef3d7f136b63606f147a6717a6e` |
| `securities.json` | `cba5daa539da6bc44f7ba33b4533465758fd21e2e9cd709ba434a34125b873e1` |

### 3.2 Constituent input bundles consumed by the candidate (`42/42`)

| Role | Exact input path | Issuer | Verified `inputDigest` |
|---|---|---|---|
| ingest-input infosys | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/infosys` | `` | `sha256:701e2d5c9c6b0794797a670378dacfa38ba9afd0b7d93e4f9f7c7f9a89856f11` |
| ingest-input marico | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/marico` | `` | `sha256:ddb1794701d880689a534b93885a83acf351ea0fbfcb9d6bed27c2df7b5b7253` |
| ingest-input kec | `evidence/real-issuer/P2-THREE-ISSUER-REFRESH-2026-12-25/ingest-input/kec` | `` | `sha256:fed8663adb02513fad9e47a3c824db734069c4b92dda89429efde175ef179f65` |
| ingest-input chalet | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/chalet` | `` | `sha256:522524cfe09a804436336ea691769deed537715cb080445179b36da1246786a0` |
| ingest-input eihotel | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/eihotel` | `` | `sha256:9bfde90559142d2e13db4bd73b936d98903eb9206e64bdbed70ba545b4e94858` |
| ingest-input hyundai | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/hyundai` | `` | `sha256:460fb025d0f75fe761c345ce69a33d2425b67ebb3633c1dc89bd14626c1ce4c3` |
| ingest-input indhotel | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/indhotel` | `` | `sha256:00a21975e4e01fce09c1e62eca481325dd30b94e3abc8cefb708f2fa1d409e03` |
| ingest-input lemontree | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/lemontree` | `` | `sha256:d44431244db81541ce694517af3900a3da007b23e1b280fcda8084fe652051ad` |
| ingest-input maruti | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/maruti` | `` | `sha256:cf14422e045c934e2802201ee5a45146c85839977c77028d1c331581ca5e7d91` |
| ingest-input rohltd | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/rohltd` | `` | `sha256:98bc22392b863ccdafef7dc27caf71d45664ac3cbbb149af21939a9ee3a0eadc` |
| ingest-input sinclair | `evidence/real-issuer/P3A-HOSPITALITY-AUTO-2026-12-25/ingest-input/sinclair` | `` | `sha256:c6913fadedc0ac6b7967a273908ab6a1fecc5a97be0e9bf61e8ce6d305eb975a` |
| ingest-input apollohosp | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/apollohosp` | `` | `sha256:dcc198c02adeea1e429003e38eb41c5c02a80f53da5b59bd78771facc57eec08` |
| ingest-input cipla | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/cipla` | `` | `sha256:cf4b8686579911719bf82bd5b9014cd396fb59c7b412528ebd8c9040457a52a2` |
| ingest-input drreddy | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/drreddy` | `` | `sha256:8980feaccae5762d77d3417ff3452361552cf4497cbd0a41ded8f974d8ab5ca0` |
| ingest-input lalpathlab | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/lalpathlab` | `` | `sha256:405cebcfb074e981c32b0a1a67f88fd312e4ef1fc67b6a1489fc26a6e65e4651` |
| ingest-input maxhealth | `evidence/real-issuer/P3A-HEALTHCARE-2026-12-25/ingest-input/maxhealth` | `` | `sha256:6b46b8718df2fe071690fa1c4f0f5abfb87356f33b5586c6d52f5b858a1efc3b` |
| ingest-input hcltech | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/hcltech` | `` | `sha256:34b80686efb8eff21b0ce95d3367ae1686486029164b0acbc642881ccf863055` |
| ingest-input persistent | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/persistent` | `` | `sha256:9756d7b083950794a0ab22020ba5ec472a3b2e03b083cc172e6beaa94b2774c6` |
| ingest-input techm | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/techm` | `` | `sha256:65128fcdb8ad2fa05c45871c3f56c79f3724c1a85ea4ed3cc776df363fd2562b` |
| ingest-input cummins | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/cummins` | `` | `sha256:55a88bb33fea4603ec90eb5c1d2df6d6148f139f14d22e1c2770f8881c71adf7` |
| ingest-input siemens | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/siemens` | `` | `sha256:8b64e5f2f99a241423cee901d71e4b82820c638377133c320a92e480981727f6` |
| ingest-input tci | `evidence/real-issuer/P3B-TECH-IND-DEPTH-2026-12-25/ingest-input/tci` | `` | `sha256:cb8469dccf42bba4e5327dc8180137d943e08e326e078acdd7430e43250ab221` |
| ingest-input lici | `evidence/real-issuer/P3B-INSURANCE-STAGING-2026-12-25/ingest-input/lici` | `` | `sha256:a8d02612c7d02b8f6087cee17fb1be08db951bba5c81801b21b44cf6b332b312` |
| ingest-input icicigi | `evidence/real-issuer/P3B-INSURANCE-STAGING-2026-12-25/ingest-input/icicigi` | `` | `sha256:95b486ebfa9825fe8010ed9bee7fd1deb9dadbaa91fd628148d47581719ef683` |
| ingest-input cesc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/utilities/cesc` | `` | `sha256:ccdf8351c8795fc8bf40a1b4d2108b2b9e08c17a757ff98e67c2725e4d19a6fb` |
| ingest-input jswenergy | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/utilities/jswenergy` | `` | `sha256:399fe2724586ec1e6f2dde3041075ff3aca725c085f0b9f7ab9516ed7c1969cf` |
| ingest-input torntpower | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/utilities/torntpower` | `` | `sha256:598e9ed32559bc4e835040139d16079a90060a3bb53bf4dcf47bbd547a5b832d` |
| ingest-input nationalum | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/nationalum` | `` | `sha256:0c2ef99fb240518fe21ebd10f445590ae76914b52d710ebe474765276b92fdd4` |
| ingest-input sail | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/sail` | `` | `sha256:64d6436941591d9c98512a3e65e1a27a06add69a74fbc664bc60dc669103f1c9` |
| ingest-input shreecem | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/shreecem` | `` | `sha256:cba04da65de15bfb3d2b91c189828662622d9d0f0204abe27c2bcf8b04f57efd` |
| ingest-input tatasteel | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/tatasteel` | `` | `sha256:47eb0dc7549bbb24a42b0d8a0fec3b5fadcd0f0b66b204ad4981592b916de9d8` |
| ingest-input ultracemco | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/ultracemco` | `` | `sha256:6a95c6db75ae957b7ba547f95cf3e743a40ffec2859f2c65f5fb9fe10e7dc8c0` |
| ingest-input vedl | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/materials/vedl` | `` | `sha256:4b0759b4311a41020973c0938fb45f5f38f3038a6454b92def2dad3f7aedb1ea` |
| ingest-input hdfcamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/hdfcamc` | `` | `sha256:6e00fb8ec5698bd47267f179da81eb6e47c353db88ce2fafcd76c716d37e23db` |
| ingest-input angelone | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/angelone` | `` | `sha256:09cc2af5009b335b71c9c07e2bf2e3bfd84c0529d3445f46c86778e4847ab862` |
| ingest-input motilalofs | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/motilalofs` | `` | `sha256:dcaa9f44544b9eb8c45570600d12971f5e2f88a5b840981ac8292ac0b36eefbc` |
| ingest-input nuvama | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/nuvama` | `` | `sha256:34cc50bad5f5e86a3aa36e6ce471d1eb5a384294ceecdcfbeb30d0db39da25ef` |
| ingest-input axisamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/axisamc` | `` | `sha256:94ba5c471116d3af9b72fefa506b2b1126f8c2bcb271b4ba8d135869567ff1fe` |
| ingest-input barodabnp | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/barodabnp` | `` | `sha256:78a1f127182c8b3cf46e14743504c85e33ee8f13a65c7448d4cecc4e3cec0079` |
| ingest-input kotakamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/kotakamc` | `` | `sha256:e1b0de00efe38fa740408f2d216260748fb39c43d986cba713ab8fb10d8345d9` |
| ingest-input sundaramamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/sundaramamc` | `` | `sha256:20928c329e5e3ef7f0ffd9ef39410f02425239008a1bc60ec6bbb8d02969972a` |
| ingest-input tataamc | `evidence/real-issuer/P3B-UTL-CM-MAT-STAGING-2026-12-25/ingest-input/capital-markets/tataamc` | `` | `sha256:0717ae1655e89e594e176b1a6ebd009094cc0bddef15598730e1455e2d2577ba` |

### 3.3 Evidence directory digest

- `evidence/real-issuer/P3B-COMBINED-42-2026-12-25/digests.json`: `sha256:8972d9e8c74b549debe68bab65c05587ee05a74e93c51aaaace09fc75bc5baa0` (dataset pin); file SHA-256 verified in `runs/`.

## 4. Original versus successor admission scope

| Content | Admission position after this record |
|---|---|
| `REL-1`, `WI7`, `WI8` original bundles | Remain covered by the `2026-11-13` O3 record. |
| `S4-R3-FILING-REFRESH-2026-11-14` (`V1`, `sha256:bdfb2527…`) | Remains covered by the `2026-11-14` O3 record. |
| `P2-THREE-ISSUER-REFRESH-2026-12-25` (`V5`, `sha256:295ae099…`) | Remains covered by the `2026-12-25` P2 O3 record. |
| `P3A-COMBINED-16-2026-12-25` (`V5`, `sha256:56c7b714…`) | Remains covered by the `2026-12-25` P3A O3 record. |
| `P3B-COMBINED-42-2026-12-25` (`V5`, `sha256:8972d9e8…`) | **Admitted as candidate input** at the exact digests in §3. Admission is not live-store installation. |
| Hard-gated sectors (`Banking`, `Energy`, `Telecom`), V6-only deferred metrics, future restatements | **Not admitted by this record.** |

## 5. Preserved restrictions

- **Local personal use only**
- **Single user; local host only.**
- **No commercial or production deployment.**
- **No SaaS, multi-user, hosted or service-bureau use.**
- **No redistribution**
- **No re-licensing or transfer**

The operator declaration is **not independent legal verification** of third-party licensing, publisher terms or source rights. Admission does not bypass identity, ownership, authority, revision or any other mandatory check, and does not change refusal vocabulary, status codes or store-effect guarantees.

## 6. Approved PA rulings & mandatory limitations preserved

### 6.1 Approved rulings (`2026-12-25`, all `5/5` approved)
1. **Accept `7` verbatim non-error warnings** (listed in §6.2).
2. **Confirm `G3_WITHHELD` fail-closed posture for `Insurance` (`2`) & `Utilities` (`3`):** `6` V6-only `IM_EXPENSE_RATIO_PCT` rows remain deferred in `P3B-INSURANCE-STAGING-2026-12-25/v6-deferred-metrics.json`; `UM_SAIDI`, `RAB`, `UM_OM_EFFICIENCY_PCT` remain omitted pending GERC/WBERC orders; `TORNTPOWER` FY24 GERC `14%` only (CERC `15.50%` not substituted).
3. **Confirm corporate-action / demerger guardrails:** `VEDL` FY26 excluded (`2026-05-01` four-way demerger) & `2026-12-24` post-demerger close (`222.00` vs `654.80`) flagged; `ANGELONE` (`INE732I01013` → `INE732I01021`) & `NUVAMA` (`INE531F01015` → `INE531F01023`) pre-split closes excluded from `prices.json` (preserved in `capital-markets-data-staging.json`); `HDFCAMC`/`MOTILALOFS` bonus-issue discontinuity notes preserved.
4. **Carry forward `P3B-COMBINED-22` rulings** (`SIEMENS` FY25 excl./18m FY26, `TM_GROSS_MARGIN_PCT` ex-D&A/labour-code, `TECHM` FY25/FY26 `UPPER_BOUND` omission) and acknowledge `sector.materials` `v3.0.0` registry vs `v1.0.0` runtime drift.
5. **Keep `PA-W11-VER-01` `PENDING_VERIFICATION`** (not closed by this admission) and keep hard-gated sectors (`Banking`, `Energy`, `Telecom`) excluded.

### 6.2 Verbatim acknowledged warnings (`7` total — `0` errors)

```text
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:L28920MH1957PLC010839/IN_ORDER_BOOK  no period for 2024-09-30 (STANDALONE)
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:L28920MH1957PLC010839/IN_ORDER_BOOK  no period for 2026-03-31 (STANDALONE)
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:U65991MH2003PTC142972/CM_AUM  no period for 2024-03-31 (STANDALONE)
WARNING METRIC_PERIOD_NOT_IN_DATASET IN:CIN:U65991MH2009PLC189558/CM_AUM  no period for 2026-03-31 (STANDALONE)
WARNING SIGN_RULE_VIOLATION IN:CIN:L27109DL1973GOI006454#3  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -0.01
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#2  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -6.37
WARNING SIGN_RULE_VIOLATION IN:CIN:L55101MH1986PLC038538#3  "NON_CONTROLLING_INTEREST" declared POSITIVE_MAGNITUDE but is -5.45
```

### 6.3 Source rights and provenance
- `instrument`: `OPERATOR_DECLARATION`
- `independentSourceRightsVerification`: `NOT_CLAIMED`
- `redistribution`: `NOT_AUTHORISED`
- **L-041** and **L-042** remain **OPEN**; `manifest.sourceRights` remains `OPERATOR_ASSERTED`.
- Forbidden tokens (`IMPUTED`, `HC_RECURRING_REVENUE_PCT`, `HC-003/006/008/009/010/011`, `clinicalQuality`) verified `count=0`.

## 7. Execution boundary confirmations

| Boundary | Confirmation |
|---|---|
| Live / protected store (`IIPS_G3_DATABASE_PATH`) | **NOT READ OR WRITTEN** |
| Existing active dataset installation | **NOT MODIFIED** |
| Prior O3 records (2026-11-13, 2026-11-14, 2026-12-25 P2, 2026-12-25 P3A, both DRAFTs) | **NOT MODIFIED** |
| Historical evidence bundles / raw custody branches | **NOT MODIFIED** |
| `PA-W11-VER-01` verification status | **UNCHANGED (`PENDING_VERIFICATION`)** |

---

*End of additive O3 admission record for P3B-COMBINED-42-2026-12-25.*
