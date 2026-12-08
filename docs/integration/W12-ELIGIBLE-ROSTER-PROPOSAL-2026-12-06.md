# W12 — Complete Portfolio Eligible Roster: verification and proposed changes (2026-12-06)

**Type: PROPOSAL FOR OWNER REVIEW.** Not accepted, not qualified, not for production use. Statuses in the proposed artifact are `PROPOSED`; acceptance requires an owner act. **No unrelated data, valuation logic, coverage threshold or W20 gate behaviour was changed. Existing rosters (REL-1/WI7/WI8) are preserved unchanged. No external network lookup was performed (deliberate: the holdings are local-only portfolio data and must not be exposed to third-party services; verification used governed internal artifacts only).**
**Amended 2026-12-06 (owner-approved corrections, second pass under controlling record `W12-ODR-GROUP1-2026-12-06`):** GRAUWEIL CIN recorded as owner-supplied (`L74999MH1957PLC010975`, replacing the earlier UNAVAILABLE handling); five ODR-approved sector mappings applied (SIYSIL/MATRIMONY/MUFTI/VMM → Consumer; LANDMARK → Auto); four holdings explicitly `UNCLASSIFIED` (ECOSMOBLTY/GATEWAY/GPPL/IGIL); all remain in the 65-holding denominator. Approval state unchanged (`PROPOSED_PENDING_OWNER_REVIEW`). See §5, §10 and §12.

**Amended 2026-12-06 (owner-approved corrections, first pass):** four corrections applied — INFY CIN retained from accepted REL-1 roster with IPD master flagged; RATEGAIN CIN populated (`L72900DL2012PLC244966`, owner-supplied company filing) with IPD master flagged; GEEKAYWIRE recorded NSE-only (BSE `UNLISTED-BSE`, no BSE listing created); ASKAUTOLTD governed NSE series set to `EQ` with broker-reported `:B` preserved in lineage and discrepancy flagged. Approval state unchanged (`PROPOSED_PENDING_OWNER_REVIEW`). See §10 for the correction log, evidence and validation results.

**Scope:** the 65 active positions of `DHAN_PORTFOLIO` (capture rev 4, `5c53e6ba…3e5b`, captured 2026-11-26T04:43:41Z), as published in the sanitized W13 evidence (`evidence/stl-w02-w12-publication` @ `cb3ea28576afbd0fe9e95d26fdeda0cadce80bcf`, execution `STL-08-W13-20261201T164928Z`). No quantities, prices, weights or values are carried into the roster.

## 1. Owner decisions applied

- All 65 active holdings are included in the proposed roster.
- Absence from the existing roster (which held only Infosys, Marico, KEC — Marico/KEC not held) was treated as **not evidence of ineligibility or unidentification**.
- Only verified instrument identity was used: broker-supplied ISIN + series + symbol (from the captured revision, via the sanitized publication), cross-checked exactly against the governed IPD instrument master (D05 authenticated universe). **No mapping was guessed.**

## 2. Verification method and sources (provenance)

| Source | What it is | Provenance |
|---|---|---|
| `…/W13/STL-08-W13-20261201T164928Z/output/w13-valuation-report.json` (evidence branch `cb3ea285…`) | 65 holdings: broker symbol (`rowId`), ISIN (`securityId`), series (`:EQ` × 64, `:B` × 1) | Actual capture facts, revision 4; publication sanitized (not raw capture) |
| IPD `ramkivs/iips-production-market-data` main `9f69e7b9b100e139a9b73fdcaf0531fedb540fcb`, file `src/identity/d05_authenticated_universe_data.ts` | Governed D05 authenticated universe: 2,390 active NSE CM equities (ISIN, CIN, NSE/BSE symbols, scrip codes, listings, status) | Blob `b8f0ec8da046b66768f265f649476a819de67b65`; sha256 `f886e6c9a3…e247eabba`; embedded universe checksum `b555fd28…`; batch `BATCH-D05-REPLACEMENT-AUTHENTICATED-UNIVERSE-2026-11-08-001` |
| Existing eligible rosters | REL-1 (Infosys), WI7 (Marico), WI8 (KEC) under `evidence/real-issuer/…/identity/eligible-roster.json` | Unchanged; INFY retained as-is |

Checks executed (all local, deterministic; script retained in session): exact ISIN match of every holding to the D05 universe (**65/65**); zero duplicate ISINs, companyIds and issuerIds across the proposal (re-verified 2026-12-06 after the ODR Group 1 amendments: 65 CIN-keyed; see §12); broker symbol equals master NSE symbol exactly for **65/65**; NSE listing `ACTIVE` **65/65**; BSE listing `ACTIVE` **64/65**; every entity `listingStatus ACTIVE`; no quantity/price data copied.

## 3. Headline result

- **Final roster: 65 issuers / 65 securities — each of the 65 active holdings represented exactly once (exactly-once check: PASS).**
- **Retained unchanged:** 1 — Infosys (`30:INFY`, REL-1; accepted roster CIN `L85110KA1981PLC013115`; same ISIN `INE009A01021`).
- **Added:** 64 — every other holding, each matched by exact ISIN to the governed D05 authenticated universe, with governed master attributes (companyId, companyName, CIN, NSE/BSE listings).
- **Exceptions after 2026-12-06 corrections + IRR-side validation:** **3 open IPD master actions** (INFY CIN correction; RATEGAIN CIN population; GRAUWEIL CIN replacement of the master marker — owner-supplied CIN recorded, master still pending (§5.5/§12)), 2 closed (GEEKAYWIRE NSE-only; ASKAUTOLTD governed series EQ with preserved broker lineage `:B`). See §5 and §10.

## 4. Coverage over the D05 authenticated universe

| Match result | Count |
|---|---|
| Matched in D05 authenticated universe (Tier 2 Active NSE CM equities) | **65 / 65** |
| Matched only in D05 broader (P04/P12) universe | 0 |
| Unmatched anywhere | **0** |
| NSE listing ACTIVE | 65 |
| BSE listing ACTIVE | 64 (GEEKAYWIRE is NSE-only: master `bseSymbol`/`bseScripCode` = `UNLISTED-BSE`) |
| New listings (effective 2026-10-28) | 1 — `JPL` (EQ_JPL_IN, Jio Platforms Limited; listed six weeks before capture — noted, not doubted) |

Listing identity is therefore fully evidenced for all 65 on NSE and for 64/65 on BSE. This is identity/listing verification only — it grants no quote eligibility, no valuation use, no coverage credit, and no W20 effect.

## 5. Genuine exceptions — final dispositions (2026-12-06)

1. **`30:INFY` — CIN divergence (RESOLVED for roster; open IPD flag).** Accepted REL-1 (evidence-linked to W05): CIN `L85110KA1981PLC013115`. D05 authenticated universe (`EQ_INFY_IN`): `L86033MH2008PLC368891`. ISIN, NSE/BSE symbols and BSE scrip `500209` agree. **2026-12-06 owner decision: retain the accepted REL-1 CIN; the accepted roster record was NOT overwritten. IPD master CIN flagged for correction** (`ipdCorrectionFlag`, state `OPEN_IPD_ACTION`). Full lineage in the artifact.
2. **`50:RATEGAIN` — CIN missing in master (RESOLVED for roster; open IPD flag).** **2026-12-06 owner decision: CIN populated as `L72900DL2012PLC244966`** (owner-confirmed, per ODR D6c), evidenced by the owner-supplied authoritative company filing (Rategain Travel Technologies Limited, ISIN `INE0CLI01024`; NSE/BSE scrip `RATEGAIN`), recorded with `artifactCommitted: false` — the filing document is owner-local and not committed. No filing reference number is reproduced (none supplied). **IPD master `EQ_RATEGAIN_IN` flagged for population** (`OPEN_IPD_ACTION`).
3. **`19:GEEKAYWIRE` — BSE listing absent (CLOSED).** **2026-12-06 owner decision: NSE-only listing recorded as correct scope.** Master shows `bseSymbol`/`bseScripCode` = `UNLISTED-BSE`; listings contain NSE only. **No BSE listing exists or is created by this roster** (`listingScope: NSE_ONLY`, `bseListing: ABSENT_DO_NOT_CREATE`).
4. **`5:ASKAUTOLTD` — broker series `:B` vs governed EQ (CLOSED WITH FLAG).** **2026-12-06 owner decision: governed NSE series set to `EQ`** (master `EQ_ASKAUTOLTD_IN`; ISIN `INE491J01022`). Broker-reported `:B` is preserved verbatim in `symbolSeriesLineage` (captured revision 4, sanitized publication) and the discrepancy `BROKER_SERIES_B_VS_GOVERNED_EQ` is **flagged** — to be re-verified against the capture at the next re-run before any status flip.
5. **`24:GRAUWEIL` — master carries a non-CIN marker (RESOLVED for roster; open IPD flag).** IRR structural validation (`CIN_PATTERN`, `iips-platform/src/investment/contracts/ids.ts`) found the D05 master token `EXEMPT-STRUCT-GRAUWEIL` for `EQ_GRAUWEIL_IN` — an exemption marker, not a valid CIN. **Owner decision (2026-12-06, controlling record `W12-ODR-GROUP1-2026-12-06`, ratified): CIN recorded as owner-supplied `L74999MH1957PLC010975`; issuer keyed `IN:CIN:L74999MH1957PLC010975`; the owner-supplied value passes the IRR structural CIN pattern. IPD master flagged `OPEN_IPD_ACTION` to replace the marker with the owner-supplied value.** (An earlier amendment recorded UNAVAILABLE and re-keyed to `IN:EQISIN:`; the owner-supplied decision supersedes that interim handling.)
6. **Sector handling per controlling record `W12-ODR-GROUP1-2026-12-06` (ratified).** **Five ODR-approved mappings applied:** SIYSIL→`Consumer`, MATRIMONY→`Consumer`, MUFTI→`Consumer`, VMM→`Consumer`, LANDMARK→`Auto` (only existing `SECTOR_NAMES` values; `SECTOR_NAMES`/`SECTOR_METHODS` unchanged). **Four explicitly UNCLASSIFIED and kept visible in the denominator:** ECOSMOBLTY, GATEWAY, GPPL, IGIL (`sector = UNCLASSIFIED`, the identity-loader's explicit label for unavailable sectors). **The remaining 56: `sector` stays `null`/UNVERIFIED** — assign only under the governed classification process before any engine use. The **NSE L1–L4 hierarchy is preserved separately** as flagged UNVERIFIED master evidence (`verification.masterRecordedSector`/`masterRecordedIndustry`) and is never collapsed into the IRR sector. D05 master sector fields misalign for many rows (41/65 labelled `Capital Goods`, including BANKBARODA, EMAMILTD, MATRIMONY, PANAMAPET, GPPL, WAAREERTL, JPL; `RATEGAIN` industry recorded as `Power Generation`); no master value is adopted for any of the five mappings — the mapping basis is the ODR, not the master.

INFY is the only overlap with the existing roster and is proposed RETAIN with no field change. Marico/KEC are not held and unchanged.

## 6. Proposed changes (for owner review)

Artifact: `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json` (schemaVersion `IIPS_INVESTMENT_IDENTITY_V1`; `proposal: true`; `approvalState: PROPOSED_PENDING_OWNER_REVIEW`).

- **RETAIN (1):** INFY — unchanged from accepted REL-1 roster (`ELIGIBLE`/`ASSESSABLE` retained in REL-1; the proposal marks the portfolio-roster entry `PROPOSED` for uniform review).
- **ADD (64):** all other holdings, each new issuer+security flagged `ADD`, status `PROPOSED`.
- **Exactly-once:** PASS (§2, re-verified after the 2026-12-06 corrections). **Owner corrections: applied and validated (§10).** Remaining before acceptance: three open IPD master actions (INFY CIN correction; RATEGAIN CIN population; GRAUWEIL CIN replacement of the master marker) and, for the 56 entries outside the ODR Group 1 decisions, governed sector assignment (§5.6).

| # | Broker row / symbol | ISIN | D05 companyId | Company name | CIN (governed master unless noted) | NSE symbol | BSE scrip | Action | Flags |
|---|---|---|---|---|---|---|---|---|---|
|  0 | `AGI         ` | INE415A01038  | EQ_AGI_IN          | AGI Greenpac Limited | L85548MH1981PLC810536 | AGI          | 500187       | ADD    | — |
|  1 | `AJAXENGG    ` | INE274Y01021  | EQ_AJAXENGG_IN     | Ajax Engineering Limited | L98623MH1997PLC639090 | AJAXENGG     | 544356       | ADD    | — |
|  2 | `ARIHANTCAP  ` | INE420B01036  | EQ_ARIHANTCAP_IN   | Arihant Capital Markets Limited | L97525MH1980PLC136821 | ARIHANTCAP   | 511605       | ADD    | — |
|  3 | `ARROWGREEN  ` | INE570D01018  | EQ_ARROWGREEN_IN   | Arrow Greentech Limited | L72699MH1980PLC443530 | ARROWGREEN   | 516064       | ADD    | — |
|  4 | `ASHOKA      ` | INE442H01029  | EQ_ASHOKA_IN       | Ashoka Buildcon Limited | L78548MH2007PLC199531 | ASHOKA       | 533271       | ADD    | — |
|  5 | `ASKAUTOLTD  ` | INE491J01022  | EQ_ASKAUTOLTD_IN   | ASK Automotive Limited | L96396MH1989PLC942269 | ASKAUTOLTD*  | 544022       | ADD    | BROKER_SERIES_B, SERIES_EQ_SET_BY_OWNER_DECISION, SERIES_DISCREPANCY_FLAGGED |
|  6 | `BANKBARODA  ` | INE028A01039  | EQ_BANKBARODA_IN   | Bank of Baroda | L98097MH2016PLC861113 | BANKBARODA   | 532134       | ADD    | — |
|  7 | `BHARATCOAL  ` | INE05XR01022  | EQ_BHARATCOAL_IN   | Bharat Coking Coal Limited | L82073MH1985PLC488573 | BHARATCOAL   | 544678       | ADD    | — |
|  8 | `BLUEJET     ` | INE0KBH01020  | EQ_BLUEJET_IN      | Blue Jet Healthcare Limited | L91168MH1999PLC996166 | BLUEJET      | 544009       | ADD    | — |
|  9 | `CRAMC       ` | INE218I01013  | EQ_CRAMC_IN        | Canara Robeco Asset Management Company Lim | L95094MH2012PLC700196 | CRAMC        | 544580       | ADD    | — |
| 10 | `DAMCAPITAL  ` | INE284H01025  | EQ_DAMCAPITAL_IN   | Dam Capital Advisors Limited | L71154MH2003PLC376852 | DAMCAPITAL   | 544316       | ADD    | — |
| 11 | `ECOSMOBLTY  ` | INE06HJ01020  | EQ_ECOSMOBLTY_IN   | Ecos (India) Mobility & Hospitality Limite | L97424MH1990PLC519030 | ECOSMOBLTY   | 544239       | ADD | UNCLASSIFIED |
| 12 | `ELECON      ` | INE205B01031  | EQ_ELECON_IN       | Elecon Engineering Company Limited | L89608MH2018PLC871770 | ELECON       | 505700       | ADD    | — |
| 13 | `EMAMILTD    ` | INE548C01032  | EQ_EMAMILTD_IN     | Emami Limited | L73544MH1982PLC334221 | EMAMILTD     | 531162       | ADD    | — |
| 14 | `EMSLIMITED  ` | INE0OV601013  | EQ_EMSLIMITED_IN   | EMS Limited | L84643MH2005PLC183768 | EMSLIMITED   | 543983       | ADD    | — |
| 15 | `ENGINERSIN  ` | INE510A01028  | EQ_ENGINERSIN_IN   | Engineers India Limited | L74526MH2014PLC400570 | ENGINERSIN   | 532178       | ADD    | — |
| 16 | `EPACKPEB    ` | INE0MLS01022  | EQ_EPACKPEB_IN     | EPack Prefab Technologies Limited | L87045MH2016PLC388811 | EPACKPEB     | 544540       | ADD    | — |
| 17 | `FCL         ` | INE045J01034  | EQ_FCL_IN          | Fineotex Chemical Limited | L96503MH1982PLC582618 | FCL          | 533333       | ADD    | — |
| 18 | `GATEWAY     ` | INE079J01017  | EQ_GATEWAY_IN      | Gateway Distriparks Limited | L97750MH1991PLC910279 | GATEWAY      | 543489       | ADD | UNCLASSIFIED |
| 19 | `GEEKAYWIRE  ` | INE669X01032  | EQ_GEEKAYWIRE_IN   | Geekay Wires Limited | L98056MH2000PLC871235 | GEEKAYWIRE   | — (NSE-only) | ADD    | BSE_LISTING_ABSENT, NSE_ONLY_LISTING_RECORDED |
| 20 | `GENUSPOWER  ` | INE955D01029  | EQ_GENUSPOWER_IN   | Genus Power Infrastructures Limited | L77604MH2001PLC640929 | GENUSPOWER   | 530343       | ADD    | — |
| 21 | `GHCL        ` | INE539A01019  | EQ_GHCL_IN         | GHCL Limited | L78264MH1989PLC367327 | GHCL         | 500171       | ADD    | — |
| 22 | `GMRP&UI     ` | INE0CU601026  | EQ_GMRPUI_IN       | GMR Power and Urban Infra Limited | L88150MH2005PLC442450 | GMRP&UI      | 543490       | ADD    | — |
| 23 | `GPPL        ` | INE517F01014  | EQ_GPPL_IN         | Gujarat Pipavav Port Limited | L75891MH2015PLC372163 | GPPL         | 533248       | ADD | UNCLASSIFIED |
| 24 | `GRAUWEIL    ` | INE266D01021  | EQ_GRAUWEIL_IN     | Grauer & Weil India Limited | L74999MH1957PLC010975 (owner-supplied) | GRAUWEIL     | 505710       | ADD    | CIN_OWNER_SUPPLIED_2026-12-06, IPD_MASTER_CIN_MISSING_FLAGGED |
| 25 | `HSCL        ` | INE019C01026  | EQ_HSCL_IN         | Himadri Speciality Chemical Limited | L90490MH1986PLC796526 | HSCL         | 500184       | ADD    | — |
| 26 | `IDFCFIRSTB  ` | INE092T01019  | EQ_IDFCFIRSTB_IN   | IDFC First Bank Limited | L98022MH2004PLC603752 | IDFCFIRSTB   | 539437       | ADD    | — |
| 27 | `IGIL        ` | INE0Q9301021  | EQ_IGIL_IN         | International Gemological Institute Limite | L90652MH2017PLC411627 | IGIL         | 544311       | ADD | UNCLASSIFIED |
| 28 | `IIFLCAPS    ` | INE489L01022  | EQ_IIFLCAPS_IN     | IIFL Capital Services Limited | L86137MH2005PLC291839 | IIFLCAPS     | 542773       | ADD    | — |
| 29 | `INDRAMEDCO  ` | INE681B01017  | EQ_INDRAMEDCO_IN   | Indraprastha Medical Corporation Limited | L98854MH1997PLC881957 | INDRAMEDCO   | 532150       | ADD    | — |
| 30 | `INFY        ` | INE009A01021  | EQ_INFY_IN         | Infosys Limited | L85110KA1981PLC013115 | INFY         | 500209       | RETAIN | CIN_DIVERGENCE_REL1_VS_MASTER, IPD_MASTER_CIN_FLAGGED_FOR_CORRECTION |
| 31 | `INTLCONV    ` | INE575C01027  | EQ_INTLCONV_IN     | International Conveyors Limited | L82485MH1990PLC281978 | INTLCONV     | 509709       | ADD    | — |
| 32 | `JAIBALAJI   ` | INE091G01026  | EQ_JAIBALAJI_IN    | Jai Balaji Industries Limited | L90045MH2007PLC320024 | JAIBALAJI    | 532976       | ADD    | — |
| 33 | `JAMNAAUTO   ` | INE039C01032  | EQ_JAMNAAUTO_IN    | Jamna Auto Industries Limited | L72977MH1980PLC889961 | JAMNAAUTO    | 520051       | ADD    | — |
| 34 | `JKIL        ` | INE576I01022  | EQ_JKIL_IN         | J.Kumar Infraprojects Limited | L94788MH2012PLC990938 | JKIL         | 532940       | ADD    | — |
| 35 | `JPL         ` | INE0BJO01010  | EQ_JPL_IN          | Jio Platforms Limited | L94113MH2015PLC700192 | JPL          | 545004       | ADD    | NEW_LISTING_2026_10 |
| 36 | `KMSUGAR     ` | INE157H01023  | EQ_KMSUGAR_IN      | K.M.Sugar Mills Limited | L92740MH2008PLC586969 | KMSUGAR      | 532673       | ADD    | — |
| 37 | `KPEL        ` | INE127T01021  | EQ_KPEL_IN         | K.P. Energy Limited | L96561MH1985PLC675235 | KPEL         | 539686       | ADD    | — |
| 38 | `KROSS       ` | INE0O6601022  | EQ_KROSS_IN        | Kross Limited | L95403MH2007PLC513391 | KROSS        | 544253       | ADD    | — |
| 39 | `LANDMARK    ` | INE559R01029  | EQ_LANDMARK_IN     | Landmark Cars Limited | L97054MH1986PLC822903 | LANDMARK     | 543714       | ADD | SECTOR_ODR_AUTO |
| 40 | `MATRIMONY   ` | INE866R01028  | EQ_MATRIMONY_IN    | Matrimony.Com Limited | L80831MH1980PLC449239 | MATRIMONY    | 540704       | ADD | SECTOR_ODR_CONSUMER |
| 41 | `MONARCH     ` | INE903D01011  | EQ_MONARCH_IN      | Monarch Networth Capital Limited | L85336MH1999PLC230179 | MONARCH      | 511551       | ADD    | — |
| 42 | `MUFTI       ` | INE220Q01020  | EQ_MUFTI_IN        | Credo Brands Marketing Limited | L71858MH1986PLC642564 | MUFTI        | 544058       | ADD | SECTOR_ODR_CONSUMER |
| 43 | `OSWALPUMPS  ` | INE0BYP01024  | EQ_OSWALPUMPS_IN   | Oswal Pumps Limited | L99136MH1994PLC943727 | OSWALPUMPS   | 544418       | ADD    | — |
| 44 | `PANAMAPET   ` | INE305C01029  | EQ_PANAMAPET_IN    | Panama Petrochem Limited | L91854MH2016PLC778741 | PANAMAPET    | 524820       | ADD    | — |
| 45 | `PARADEEP    ` | INE088F01024  | EQ_PARADEEP_IN     | Paradeep Phosphates Limited | L97889MH1998PLC945175 | PARADEEP     | 543530       | ADD    | — |
| 46 | `PDMJEPAPER  ` | INE865T01018  | EQ_PDMJEPAPER_IN   | Pudumjee Paper Products Limited | L95044MH2019PLC950264 | PDMJEPAPER   | 539785       | ADD    | — |
| 47 | `PRECWIRE    ` | INE372C01037  | EQ_PRECWIRE_IN     | Precision Wires India Limited | L90425MH2007PLC447087 | PRECWIRE     | 523539       | ADD    | — |
| 48 | `PREMIERPOL  ` | INE309M01020  | EQ_PREMIERPOL_IN   | Premier Polyfilm Limited | L96035MH1991PLC767361 | PREMIERPOL   | 514354       | ADD    | — |
| 49 | `RAJOOENG    ` | INE535F01024  | EQ_RAJOOENG_IN     | Rajoo Engineers Limited | L97151MH2005PLC669963 | RAJOOENG     | 522257       | ADD    | — |
| 50 | `RATEGAIN    ` | INE0CLI01024  | EQ_RATEGAIN_IN     | Rategain Travel Technologies Limited | L72900DL2012PLC244966 | RATEGAIN     | 543417       | ADD    | CIN_OWNER_CONFIRMED_2026-12-06, IPD_MASTER_CIN_MISSING_FLAGGED |
| 51 | `SALASAR     ` | INE170V01027  | EQ_SALASAR_IN      | Salasar Techno Engineering Limited | L74072MH2009PLC488664 | SALASAR      | 540642       | ADD    | — |
| 52 | `SHAKTIPUMP  ` | INE908D01010  | EQ_SHAKTIPUMP_IN   | Shakti Pumps (India) Limited | L81749MH2016PLC602089 | SHAKTIPUMP   | 531431       | ADD    | — |
| 53 | `SHARDAMOTR  ` | INE597I01028  | EQ_SHARDAMOTR_IN   | Sharda Motor Industries Limited | L73268MH1990PLC888179 | SHARDAMOTR   | 535602       | ADD    | — |
| 54 | `SIGMA       ` | INE0A0S01028  | EQ_SIGMA_IN        | Sigma Solve Limited | L96271MH1992PLC788028 | SIGMA        | 543917       | ADD    | — |
| 55 | `SIYSIL      ` | INE076B01028  | EQ_SIYSIL_IN       | Siyaram Silk Mills Limited | L92718MH1989PLC398605 | SIYSIL       | 503811       | ADD | SECTOR_ODR_CONSUMER |
| 56 | `STEELCAS    ` | INE124E01038  | EQ_STEELCAS_IN     | Steelcast Limited | L93400MH2000PLC322000 | STEELCAS     | 513517       | ADD    | — |
| 57 | `SUZLON      ` | INE040H01021  | EQ_SUZLON_IN       | Suzlon Energy Limited | L81574MH1996PLC745480 | SUZLON       | 532667       | ADD    | — |
| 58 | `THYROCARE   ` | INE594H01019  | EQ_THYROCARE_IN    | Thyrocare Technologies Limited | L84677MH1998PLC778334 | THYROCARE    | 539871       | ADD    | — |
| 59 | `TITAGARH    ` | INE615H01020  | EQ_TITAGARH_IN     | TITAGARH RAIL SYSTEMS LIMITED | L73172MH2019PLC435046 | TITAGARH     | 532966       | ADD    | — |
| 60 | `VISHNU      ` | INE270I01022  | EQ_VISHNU_IN       | Vishnu Chemicals Limited | L74035MH1989PLC497226 | VISHNU       | 516072       | ADD    | — |
| 61 | `VMM         ` | INE01EA01019  | EQ_VMM_IN          | Vishal Mega Mart Limited | L73577MH1987PLC821684 | VMM          | 544307       | ADD | SECTOR_ODR_CONSUMER |
| 62 | `VSSL        ` | INE050M01012  | EQ_VSSL_IN         | Vardhman Special Steels Limited | L92452MH2013PLC209234 | VSSL         | 534392       | ADD    | — |
| 63 | `WAAREERTL   ` | INE299N01021  | EQ_WAAREERTL_IN    | Waaree Renewable Technologies Limited | L95969MH2018PLC524804 | WAAREERTL    | 534618       | ADD    | — |
| 64 | `WEBELSOLAR  ` | INE855C01023  | EQ_WEBELSOLAR_IN   | Websol Energy System Limited | L74481MH2001PLC934111 | WEBELSOLAR   | 517498       | ADD    | — |

*Table legend — `acts`: RETAIN (INFY) / ADD (64). `ASKAUTOLTD*`: governed NSE series set to `EQ` per 2026-12-06 owner correction (broker lineage `:B` preserved, discrepancy flagged). Flags (2026-12-06): `CIN_DIVERGENCE_REL1_VS_MASTER`, `IPD_MASTER_CIN_FLAGGED_FOR_CORRECTION`, `CIN_OWNER_SUPPLIED_2026-12-06`, `CIN_OWNER_CONFIRMED_2026-12-06`, `IPD_MASTER_CIN_MISSING_FLAGGED`, `BSE_LISTING_ABSENT`, `NSE_ONLY_LISTING_RECORDED`, `BROKER_SERIES_B`, `SERIES_EQ_SET_BY_OWNER_DECISION`, `SERIES_DISCREPANCY_FLAGGED`, `NEW_LISTING_2026_10`, `SECTOR_ODR_CONSUMER`, `SECTOR_ODR_AUTO`, `UNCLASSIFIED`. Sector policy per controlling record `W12-ODR-GROUP1-2026-12-06`: five approved mappings (§5 item 6), four explicit `UNCLASSIFIED`, the remaining 56 `null`/UNVERIFIED; NSE L1–L4 hierarchy preserved separately; see §5 item 6 and §12.*

## 7. What this does NOT do

- Does not modify any production file, the W13 valuation path, the W20 monetary gate, any coverage threshold, any decision record, or any existing roster.
- Does not qualify any quote, price, freshness, engine or dataset; grants no coverage credit; the 65/65 identity result here is **not** a coverage or eligibility acceptance.
- Does not commit, push or publish anything (the artifact is for review; whether/how it lands in `evidence/` or governance records is the owner's call).
- Does not assert CIN or sector truth beyond the named governed sources; conflicts are reported, not resolved by inference.

## 8. Recommended next steps (for the owner; none executed here)

1. Review the proposed JSON; explicitly accept/amend/reject the 64 additions and the RETAIN entry (status flips to `ELIGIBLE`/`ASSESSABLE` only via that owner act).
2. Direct IPD to (a) correct the INFY master CIN (`L86033MH2008PLC368891` → `L85110KA1981PLC013115`, confirm against REL-1), (b) populate the RATEGAIN master CIN (`L72900DL2012PLC244966`, confirm against the owner-supplied authoritative company filing) and (c) replace the GRAUWEIL master marker `EXEMPT-STRUCT-GRAUWEIL` with the owner-supplied CIN (`L74999MH1957PLC010975`). All three are flagged `OPEN_IPD_ACTION` in the artifact.
3. Sector assignment: five names are already owner-approved (§5 item 6; ODR Group 1). The remaining 56 must be assigned under the governed classification process (W07/engine mapping) — never from this file's UNVERIFIED master context values.
4. On acceptance, land the roster under the governed evidence path (e.g. `evidence/real-issuer/…` successor or the W12 publication set) via a normal PR; then re-run the identity qualification measurement (W04/W06-style) against the accepted roster and revisit W12 coverage — that step, not this proposal, is what moves W12/W06/W13 numbers.
5. Keep W14 blocked until steps 1–4 land and a W12 decision record exists.

## 9. Verification log

```
gh api repos/ramkivs/iips-production-market-data/branches/main            # head 9f69e7b9…
gh api repos/…/contents/src/identity/d05_authenticated_universe_data.ts   # blob b8f0ec8d…, sha256 f886e6c9…
python3 parse of d05_authenticated_universe_data.ts (2,390 entities)      # exact ISIN join, 65/65
python3 join against published W13 report (rev 4) positions (65 rows)     # exactly-once asserts
python3 post-correction re-validation (2026-12-06)                          # schema/parse OK; 65/65 unique ISIN/companyId/issuerId; INFY CIN=REL-1; RATEGAIN CIN=L72900DL2012PLC244966; GEEKAYWIRE 1×NSE listing, none BSE; ASKAUTOLTD NSE series EQ; all statuses PROPOSED; approvalState PROPOSED_PENDING_OWNER_REVIEW
grep REL-1 roster: evidence/real-issuer/REL-1-INFOSYS-2026-11-06/identity/eligible-roster.json
```

(No application, test suite, host runner, gate or network reference source was executed or consulted; the only network reads were authenticated GitHub API calls for IPD bytes and the already-downloaded evidence publication.)

---

## 10. Owner-approved corrections applied 2026-12-06 — changed records, evidence and validation

**Approval state: unchanged (`PROPOSED_PENDING_OWNER_REVIEW`). No other file, record, roster, valuation logic, threshold or gate was modified. Accepted rosters (REL-1/WI7/WI8) untouched. Not committed, merged or published.**

| ID | Record | Change applied (2026-12-06) | Evidence / lineage | State |
|---|---|---|---|---|
| C1 | `30:INFY` — `IN:CIN:L85110KA1981PLC013115` / `INE009A01021` | Accepted REL-1 CIN **retained**; `IPD_MASTER_CIN_FLAGGED_FOR_CORRECTION` added; `ipdCorrectionFlag` set; accepted roster record NOT overwritten; master value **not** adopted | REL-1 `eligible-roster.json` (accepted; W05 filing evidence); IPD D05 `EQ_INFY_IN` CIN `L86033MH2008PLC368891` (flagged, OPEN) | Roster RESOLVED / IPD action OPEN |
| C2 | `50:RATEGAIN` — `IN:CIN:L72900DL2012PLC244966` / `INE0CLI01024` | CIN populated as `L72900DL2012PLC244966`; issuer re-keyed `IN:ISIN:…` → `IN:CIN:L72900DL2012PLC244966`; evidence recorded (owner-supplied authoritative company filing; artifact **owner-local, not committed**; no filing number reproduced); `IPD_MASTER_CIN_MISSING_FLAGGED` set; `ipdCorrectionFlag` OPEN | Owner-supplied authoritative company filing (recorded in `verification.cinEvidence`); broker ISIN match (`dhan-holdings-withisin.csv` row `RATEGAIN,INE0CLI01024,NSE`); IPD D05 `EQ_RATEGAIN_IN` lacks CIN | Roster RESOLVED / IPD action OPEN |
| C3 | `19:GEEKAYWIRE` — `IN:CIN:L98056MH2000PLC871235` / `INE669X01032` | `listingScope: NSE_ONLY`; `bseListing: ABSENT_DO_NOT_CREATE`; BSE listing entry **not** created; NSE listing kept ACTIVE | IPD D05 `EQ_GEEKAYWIRE_IN` (`bseSymbol`/`bseScripCode` = `UNLISTED-BSE`; NSE ACTIVE); broker symbol `GEEKAYWIRE` == master NSE symbol | CLOSED |
| C4 | `5:ASKAUTOLTD` — `IN:CIN:L96396MH1989PLC942269` / `INE491J01022` | Governed NSE series set to **`EQ`** on issuer+security listings; `symbolSeriesLineage` added preserving broker-reported `:B` verbatim (`ISIN:INE491J01022:B`, sanitized W13 evidence rev 4; canonical `ISIN:<isin>:<series>` grammar, as consumed by the D114 projection and the IPD order-7 audit); discrepancy `BROKER_SERIES_B_VS_GOVERNED_EQ` **flagged** (`FLAGGED_DISCREPANCY_PRESERVED_IN_LINEAGE`) | Broker lineage (sanitized W13 `STL-08-W13-20261201T164928Z`; capture owner-local); IPD D05 `EQ_ASKAUTOLTD_IN` (EQ equity) | CLOSED WITH FLAG |

**Validation performed on the amended artifact (all PASS):**

- Schema/parse: valid JSON; 65 issuers / 65 securities; `proposal: true`; `approvalState: PROPOSED_PENDING_OWNER_REVIEW`; all 130 statuses `PROPOSED`.
- Exactly-once: unique ISINs (65), unique D05 companyIds (65), unique issuerIds (65: 64 CIN-keyed incl. INFY, RATEGAIN and GRAUWEIL after the ODR Group 1 amendment; see §12); INFY present once; Marico/KEC absent (not held).
- ISIN matching: 65/65 exact-ISIN matches retained against the D05 authenticated universe (unchanged by corrections); broker symbol == master NSE symbol for 65/65; all 65 pass the IRR Luhn/pattern check (`contracts/ids.ts`); CIN-keyed CINs pass the IRR structural pattern (`[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}`) — 65/65 after the ODR Group 1 amendment (incl. owner-supplied GRAUWEIL `L74999MH1957PLC010975`).
- Listing details: NSE ACTIVE 65/65 with `series: EQ` present on ASKAUTOLTD; BSE ACTIVE 64/65 with GEEKAYWIRE explicitly NSE-only and **no** BSE entry for it.
- Duplicate count: 0 across ISIN/companyId/issuerId.

**Remaining issues (not blocking the proposal; blocking acceptance):**

1. IPD master actions (OPEN): correct INFY master CIN (confirm vs REL-1); populate RATEGAIN master CIN (confirm vs owner-supplied filing); replace the GRAUWEIL master marker with the owner-supplied CIN `L74999MH1957PLC010975` (confirm vs the controlling owner-decision record).
2. ASKAUTOLTD series discrepancy flagged for re-verification against the capture at the next re-run.
2a. GRAUWEIL: master CIN marker `EXEMPT-STRUCT-GRAUWEIL` is rejected structurally; CIN recorded as owner-supplied `L74999MH1957PLC010975`; keying `IN:CIN:L74999MH1957PLC010975`; IPD master replacement flagged (`OPEN_IPD_ACTION`).
3. Sector assignment: five ODR-approved mappings recorded (Consumer ×4, Auto ×1); four explicitly `UNCLASSIFIED`; the remaining 56 remain `null`/UNVERIFIED pending governed classification.
4. Two-ACTION note: the committed broker export `evidence/broker-import/operator-supplied/dhan-holdings-withisin.csv` lists **68 NSE rows** vs the captured revision-4 population of **65** (3-row difference unexplained by available records; likely an earlier import snapshot). Not modified; flagged for the owner to reconcile the artifact of record.
5. Roster remains PROPOSED; acceptance flips statuses only via owner act; nothing here qualifies any holding, price or quote.

---

## 11. Validation and IRR test results (2026-12-06)

**Artifact validation (Python joins over the proposal JSON, the published W13 report and the D05 master; deterministic, re-runnable):**

| Check | Result |
|---|---|
| JSON parse / schema walk (proposal true, `PROPOSED_PENDING_OWNER_REVIEW`, all 130 statuses `PROPOSED`) | PASS |
| 65 issuers / 65 securities; unique ISINs, D05 companyIds, issuerIds (all 65 CIN-keyed after the ODR Group 1 amendment) | PASS, 0 duplicates |
| ISIN ↔ master exact match; broker symbol == master NSE symbol | 65/65 |
| IRR ISIN pattern + Luhn (`contracts/ids.ts`) | 65/65 pass |
| IRR structural CIN pattern `[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}` | 65/65 CIN-keyed pass after the ODR Group 1 amendment (incl. owner-supplied GRAUWEIL `L74999MH1957PLC010975`) |
| NSE listing ACTIVE 65/65 (ASKAUTOLTD series `EQ`); BSE ACTIVE 64/65 (GEEKAYWIRE NSE-only) | PASS |
| Exactly-once (row disjointness, INFY single occurrence, Marico/KEC absent) | PASS |

**Relevant IRR platform tests (run 2026-12-06, `iips-platform`, `npx tsx --test`):**

`identity-sources`, `identity-resolver`, `identity-coverage`, `identity-endpoint`, `identity-runtime`, `identityProvision`, `rosterSectorLint`, `w05CensusD114Projection`, `dataset-identity` → **182 tests, 0 failures** (first pass; after the ODR Group 1 amendment the same nine suites plus the new `w12EligibleRosterProposal` suite report **196 tests / 0 failures**, and `npm test` runs 678 tests / 648 pass / 30 pre-existing environment failures — see §12).

**Sector/industry consumption verified across both IRR paths:**

- *Ingestion path* (`ingestion/sectorValidation.ts`): `null` sector is rejected (`reason: NULL`) — unclassified issuers cannot enter datasets or the 13-sector measurement; `lint-roster-sectors.ts` applies the same vocabulary at repository time to any committed `roster.json`/`eligible-roster.json`.
- *Identity-read path* (`identity/sources.ts`): a missing sector reads as the explicit label `UNCLASSIFIED` (never invented); this artifact's `sector: null` is unusable by string-equality sector matching, which is correct.
- Our proposal is not named as a gate-eligible file, is not wired to any runtime path, and would fail both guards until sectors are governed — which is the intended outcome of the unverified classification state.

The full platform suite **was** re-run after the ODR Group 1 amendment (§12); frontend vitest suites (`phase1D114IdentityProjection`, `w05CensusD114Projection` front-end side) remain **not re-run** — the frontend tree has no installed `node_modules` in this checkout; the prior pinned results stand (e.g. 18/18 W13 vectors, 17/17 W20 gate per tracker §§16.328/§16.345). At that first pass no platform, frontend, IPD, or data file was edited. The ODR Group 1 pass (§12) added one platform test file and amended the artifacts and documents only.

**What this means for IRR consumption:** the artifact is *not* loadable as `eligible-roster.json` as-is — IRR's loader requires `status` ∈ `ELIGIBLE|EXCLUDED` (`identity/sources.ts`) and statuses are deliberately `PROPOSED`. Acceptance flips statuses and requires the owner act; nothing in IRR consumes this file at runtime yet. Missing/unverified classifications (56 sectors `null`, all subSegments, forced UNVERIFIED master values) are preserved as unavailable; the five ODR-approved mappings and four explicit `UNCLASSIFIED` remain exactly as the controlling record specified and never silently excluded; nothing is invented. The INFY and RATEGAIN CIN dependencies on IPD's in-flight corrections are recorded in the artifact (`ipdCorrectionsFlagged`, open) and in §5/§10 — IRR does not modify or override IPD master data.


---

## 12. ODR Group 1 pass — GRAUWEIL owner-supplied CIN and approved sector mappings (2026-12-06)

**Controlling record:** `W12-ODR-GROUP1-2026-12-06` (RATIFIED — CONTROLLING RECORD), decisions D1–D7 as ratified by the owner. Scope note: the ODR file itself is **not present in this repository checkout and not on GitHub at the time of writing**; the operative decisions are recorded here and in the artifact as communicated by the owner on 2026-12-06. No ODR decision was reopened or re-reviewed.

| ID | Record | Change applied (2026-12-06, second pass) | Evidence / lineage | State |
|---|---|---|---|---|
| C5 | `24:GRAUWEIL` — `IN:CIN:L74999MH1957PLC010975` / `INE266D01021` | Owner-supplied CIN recorded; issuer keyed `IN:CIN:L74999MH1957PLC010975` (supersedes the interim `IN:EQISIN:` keying from the earlier unavailable handling); the owner-supplied value passes the IRR structural CIN pattern; `masterRecordedCin` preserved (`EXEMPT-STRUCT-GRAUWEIL`); `ipdCorrectionFlag` re-pointed to *replace* the marker | Controlling record (owner communication 2026-12-06); IPD D05 `EQ_GRAUWEIL_IN` (flag OPEN) | Roster RESOLVED / IPD action OPEN |
| S1 | SIYSIL / MATRIMONY / MUFTI / VMM | IRR sector = **`Consumer`** (`SECTOR_ODR_CONSUMER`) | ODR Group 1 §3/§4 | CLOSED (approved) |
| S2 | LANDMARK | IRR sector = **`Auto`** (`SECTOR_ODR_AUTO`) | ODR Group 1 §3/§4 | CLOSED (approved) |
| S3 | ECOSMOBLTY / GATEWAY / GPPL / IGIL | IRR sector = explicit **`UNCLASSIFIED`** (identity-loader label); remain visible in the 65-holding denominator | ODR Group 1 §3/§4 | CLOSED (explicitly unassigned) |
| S4 | Other 56 holdings | `sector` unchanged: `null` / UNVERIFIED; assign only under the governed classification process | Standing policy; ODR Group 1 does not extend to these | OPEN (governed process required) |

**Separation rule preserved:** the NSE L1–L4 hierarchy is **not** collapsed into the IRR sector. Master strings remain in `verification.masterRecordedSector`/`masterRecordedIndustry` flagged `UNVERIFIED`; the mapping basis for the five is the ODR, not the master. `SECTOR_NAMES`, `SECTOR_METHODS` and all valuation methodology are unchanged; no threshold, coverage or gate behaviour was touched; the denominator remains all 65 active holdings.

**Validation re-run (2026-12-06, after the amendments):**

- Artifact invariants re-checked with the repository's own validators: 65/65 ISINs Luhn-valid; 65/65 CIN-keyed CINs structurally valid; unique ISINs/companyIds/issuerIds; exactly-once PASS; all 130 statuses `PROPOSED`; `approvalState` unchanged.
- New committed test `iips-platform/tests/investment/w12EligibleRosterProposal.test.ts` (14/14 pass) pins the proposal invariants.
- Identity-related IRR suites: 196 tests / 0 failures — command: `npx tsx --test tests/investment/{identity-sources,identity-resolver,identity-coverage,identity-endpoint,identity-runtime,identityProvision,rosterSectorLint,w05CensusD114Projection,dataset-identity,w12EligibleRosterProposal}.test.ts`.
- `npm run lint:rosters`: PASS (19 committed roster files checked; 2 fixtures excluded, reported; read-only; this proposal is not named `roster.json`/`eligible-roster.json` and is not gated by it).
- `npm test` (full platform suite): 678 tests, 648 pass, **30 fail — all in `tests/regression/np12-n4-screen-producer.test.ts` ("A13 Git control" protected-path guard); they fail identically on the pristine base commit in this re-cloned environment (verified via `git stash`) and are unrelated to W12**. No production logic was changed in this pass.
- Frontend suites not run (`frontend/node_modules` absent in this checkout).

See `docs/integration/W12-IPD-INTEGRATION-CONTRACT-2026-12-06.md` for the exact IPD dependency contract (what IRR expects from the forthcoming IPD governed export/overlay, and what remains pending on it).

---

## 13. Addendum (2026-12-06, third pass — IPD governed overlay reconciliation, Orders 3 & 4)

The IPD governed overlay was published at IPD `ramkivs/iips-production-market-data` branch `arena/27be6d6d-iips-production-market-data`, commit **`c9610856182cdff50a1d0d0b945947d33f7bfadb`** (recovery commit; parent `9f69e7b9b100e139a9b73fdcaf0531fedb540fcb`; 18 files). IRR consumed it **read-only** and reconciled the proposed artifact against it in full. The artifact at `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json` is the amended, reconciled version; the tables above (§2, §6) are preserved for history and are superseded by this addendum where they differ.

**Overlay as pinned:**

- Path: `evidence/integration/w12-governed-overlay-2026-12-06/w12_governed_overlay_65.json`; sha256 **`3621fead221e395899efd3dbe6c61caad4a3354441f77883ec1f80d660685346`** (verified byte-exact on 2026-12-06); schema `IPD_W12_GOVERNED_OVERLAY_V1`; version `W12-OVERLAY-2026-12-06-V1`; 65 records.
- Controlling ODR (referenced, not reproduced): `docs/integration/W12-ODR-GROUP1-2026-12-06.md` at the same commit; sha256 **`aced990cbbd0526c006a7eccaf7be5843e6e66c48a1c42fca3a1363391fab11f`** (verified byte-exact 2026-12-06); `RATIFIED — CONTROLLING RECORD` (D1–D7). IRR-side read-only pointer: `docs/integration/W12-ODR-GROUP1-IPD-REFERENCE-2026-12-06.md`.

**62 of 65 rows corrected** to the overlay's verified identities (each carries `D05_CIN_CORRECTED_BY_IPD_GOVERNED_OVERLAY_2026-12-06` and an `overlayCin` pin with prior D05 value, overlay status and verification date). The three unchanged rows are the owner-ratified set: **INFY** (REL-1 `L85110KA1981PLC013115`; REL-1 sector `Technology` preserved verbatim — the overlay records INFY's IRR sector mapping as `NOT_DECIDED_IN_GROUP1_ODR`/null and that does **not** supersede REL-1), **RATEGAIN** (`L72900DL2012PLC244966`, ODR D6c), **GRAUWEIL** (`L74999MH1957PLC010975`, ODR D6b; `masterRecordedCin: EXEMPT-STRUCT-GRAUWEIL` preserved as lineage).

Special records:

- **BANKBARODA** — recorded `cin: null`, issuer key **`IN:EQISIN:INE028A01039`** (overlay status `EXEMPT_STATUTORY_BODY_NO_MCA_CIN`; statutory body, no MCA CIN exists; D05 synthetic CIN `L98097MH2016PLC861113` cleared by the overlay). The prior "CIN-keyed 65" phrasing above is superseded: 64 CIN-keyed + 1 EQUITY_ISIN-keyed (BANKBARODA) = 65 unique issuerIds.
- **JPL** — recorded **`U72900GJ2019PLC110816`** (pre-listing U-prefix; `preListingUPrefixPendingMcaUpdate: true`; do **not** infer or fabricate an L-prefix until MCA publishes the update).
- **GRAUWEIL** — `masterRecordedCin` retained; `overlayCin.d05PriorValueSuperseded = false`.

Sector census after the reconciliation: **10 non-null** (INFY `Technology` + 5 ODR mappings + 4 explicit `UNCLASSIFIED`), **exactly 55 null** (the earlier "remaining 56 `null`" phrasing counted INFY, whose REL-1 sector is preserved, as undecided; the artifact counts only actual nulls = 55). All 65 remain visible in the denominator. Five ODR-approved mappings and four `UNCLASSIFIED` are unchanged and unreopened.

Statuses remain **`PROPOSED`**; `approvalState` remains **`PROPOSED_PENDING_OWNER_REVIEW`**. Nothing was installed, provisioned or enabled; the W20 gate stays blocked; the IPD D05 master remains owned by IPD (the three open IPD correction flags remain open — the overlay is an overlay, not a master edit). Verified counts (`counts` block): `cinCorrectedByIpdGovernedOverlay2026_12_06: 62`, `statutoryNoMcaCin: 1`, `preListingUPrefixPendingMcaUpdate: 1`, `nullSectorUnverified: 55`.

Validation after the reconciliation: `iips-platform` identity/roster suites **206/206 pass**; `lint:rosters` **PASS** (19 rosters, 0 failed); `npm test` unchanged at **648 pass / 30 fail** (all 30 pre-existing `np12-n4-screen-producer` A13 guard cases, unrelated to W12); `tsc --noEmit` clean; overlay-conformance invariant check **PASS (0 differences vs the overlay across all 65 holdings)**. Exact curves and results are recorded in the W12 ODR-GROUP1 completion addendum and the 2026-12-06 completion report for this pass.

*2026-12-06, third pass. This addendum supersedes §2/§6 table rows where they differ; it does not rewrite them.*

---

## 14. Addendum (2026-12-06, fourth pass — W12 Order 7: listing resolution + supplement re-issue audit)

**ASKAUTOLTD — broker `:B` resolved against governed NSE `EQ` via an explicit, tested treatment.** The broker-reported `:B` observation was previously refused by the ISIN path (`AMBIGUOUS_LISTING`/`MULTIPLE_SECURITIES_SHARE_LISTING`, `series B` not in the governed vocabulary) while the symbol path silently admitted it. The treatment is now explicit and uniform: a listing may declare **broker-observation series variants** (`seriesVariants` on `ListingMapEntry`, validated by the identity loader, never inferred); only a listing that declares `B` matches a `:B` observation, exact series always wins, the usage is recorded as `seriesVariantUsed` on the resolution and the identity binding, and the symbol/exchange narrowing still applies. Implemented in `iips-platform/src/investment/identity/{types,sources,resolver}.ts` with contract docs; tested in `iips-platform/tests/investment/listingSeriesVariant.test.ts` (13 tests: loader validation, ISIN path, symbol path, tie-break, binding audit trail, fail-closed cases) plus the ASKAUTOLTD pins in `w12EligibleRosterProposal.test.ts`. The proposal JSON records `seriesVariants: ["B"]` on both ASKAUTOLTD NSE `EQ` listing copies, the admission provenance (`ODR D5`) and the residual discrepancy (`BROKER_SERIES_B_VS_GOVERNED_EQ` — still re-verify against the capture before any ASSESSABLE claim). Broker lineage remains verbatim.

**IPD supplement re-issue (`88d0a2afdf7e34b3126a94796cbe486570c3b8a8`, same day, "w12(orders-5-6)").** Both issuer-key supplements were re-issued with the ambiguous top-level `sha256` field replaced by `sourceOverlaySha256` + `controllingOdrSha256` (entries byte-identical; new file digests `8546bd8f…` / `c0c6607a…`), a new `IPD_IRR_SECTOR_MAPPING_SUPPLEMENT_V1` (`e01f2974…`) pins the IRR-sector census section-for-section, and the manifest was re-issued (`e6107b59…`). Overlay JSON (`3621fead…`) and controlling ODR (`aced990c…`) are **byte-identical** at that commit. IRR references updated accordingly; the earlier `67660058…`/`122d9a13…`/`95451d45…` digests are retained in dated records marked superseded.

**Orders 3–4 re-audit at `88d0a2af…`: all pass** (65/65 overlay conformance, 64/64 supplement row match, BANKBARODA statutory exclusion, JPL U-prefix, ODR-supplement set, sector-census equality, statuses/`approvalState` unchanged, exactly-once, 62-corrections census). INFY REL-1 `L85110KA1981PLC013115` + sector `Technology` preserved; BANKBARODA `cin: null`/`IN:EQISIN:INE028A01039`; statuses `PROPOSED`. See `W12-ORDER7-LISTING-RESOLUTION-2026-12-06.md` for the full audit table and implementation notes; tracker §16.403.

## 15. Addendum (2026-12-06, fifth pass — W12 Order 7 consumption refresh: IPD `d3a4e200…`)

**IPD head re-pinned.** IPD published Order 7 ("w12(order-7): reconcile 6 special issuers & enforce fail-closed supplement/treatment invariants"; parent `88d0a2af…`; `arena/27be6d6d-iips-production-market-data`; 2026-12-06T15:58:03Z; not merged to `main`). All six pinned artifacts were re-downloaded and sha256-verified at `d3a4e200c7a42bd3b3aa6aa1fb133aff05788291` — **byte-identical** (overlay `3621fead…`; ODR `aced990c…`; issuer-key supplement `8546bd8f…`; odr3 supplement `c0c6607a…`; sector supplement `e01f2974…`; manifest `e6107b59…`). The proposal JSON's `ipdGovernedOverlay` block now identifies `commit`/`controllingOdr.commit`/`ipdHead`/`ipdOrder7Commit` = `d3a4e200…` and carries the Order-7 report pointer; `supplementsPublishedCommit` remains `88d0a2af…` (the re-issue commit). Nothing else about the pins changed. No IPD file was written.

**Cross-repository audit re-run vs IRR `941f728…` (then-current HEAD, all pass):** 65/65 overlay identity conformance; supplement 64/64 CIN row match; sector supplement census section-for-section (Technology 1 / Consumer 4 / Auto 1 / UNCLASSIFIED 4 / null 55); statuses all `PROPOSED`; `approvalState` unchanged; exactly-once; 62-correction census; ASKAUTOLTD `seriesVariants: ["B"]` on both NSE `EQ` listing copies.

**Two IPD-flagged items corrected at IRR (both wording-only; no identity values changed):**
1. `brokerReportedSecurityId` now **`ISIN:INE491J01022:B`** (canonical 3-segment grammar, matching the ODR, overlay, W15 intake and D114 projection); the `BROKER_SERIES_B_VS_GOVERNED_EQ` flag is retained.
2. GRAUWEIL/RATEGAIN provenance labels aligned to the ODR: GRAUWEIL → **`CIN_OWNER_SUPPLIED_2026-12-06`** (ODR `D6b`); RATEGAIN → **`CIN_OWNER_CONFIRMED_2026-12-06`** (ODR `D6c`) — JSON flags, proposal tables/legend, tests and companion docs.

**W15 intake check executed (not asserted).** The committed candidate observation (holdingIndex 5: series `B`, securityId `ISIN:INE491J01022:B`, `NON_AUTHORITATIVE`) resolves through `resolveIdentity` against a staging-shaped source set (one NSE `EQ` listing declaring `seriesVariants: ["B"]`, asOf 2026-12-06) to **RESOLVED / ISIN / `IN:NSE:ASKAUTOLTD:EQ:EQUITY`**, `seriesVariantUsed: "B"`; the control run without the declaration reproduces the committed outcome `AMBIGUOUS_LISTING` / `MULTIPLE_SECURITIES_SHARE_LISTING`. The committed W15 evidence files were not mutated.

**Conditions before any 65/65 runtime claim (none satisfied):** (i) W04 Mapping-2 export carrying the declared variant (three-file handoff — not generated, not authorized); (ii) `provision-identity --preflight` not run; (iii) owner acceptance act pending; (iv) installed bundle must load the declaration — frontend never run; (v) re-verification against the capture (binding digest changes); (vi) W20 gate blocked.

Statuses remain **`PROPOSED`**; `approvalState` remains **`PROPOSED_PENDING_OWNER_REVIEW`**; the acceptance act remains the only authority for flips. **Exact remaining Order 8 prerequisites (in order; none authorized here):** (1) owner acceptance act; (2) three-file `IIPS_INVESTMENT_IDENTITY_V1` handoff from IPD Mapping-2 (`FULL_UNIVERSE` vs `PORTFOLIO_SUBSET` decision recorded) carrying the ASKAUTOLTD `seriesVariants: ["B"]` declaration; (3) `provision-identity --preflight` (no writes) + refusal-list review; (4) explicit `--execute` authorization, install, `--verify-only --probe`; (5) post-install re-verification of the W15 ASKAUTOLTD row; (6) IPD-owned D05 master corrections (INFY CIN, RATEGAIN CIN, GRAUWEIL marker) still open; (7) symbol-path permissive-fallback owner decision; (8) sector ratification for the 55 null rows; (9) frontend verification.

*2026-12-06, fifth pass. This addendum supersedes §14 provenance notes where they differ; earlier sections are retained and now dated.*

## Addendum — 2026-12-07 (IRR `main` @ `dfb3e915…`; merge reconciliation): Order 8 delivered IPD-side; IRR records receipt only

Dated statements in this document that IPD is "not merged to `main`", that the three-file identity handoff
"has not been generated" / "Orders 8–13 remain", and the requirement-list items phrased as "not authorized"
were accurate **when written (2026-12-06)** and are superseded here — nothing above is rewritten.

**Current state, read-only verified 2026-12-07:**

- IPD **PR #269 merged 2026-12-07T17:40:53Z** as IPD `main` **`ade54a3e5fae883103362b3bbcd49df27a8b9610`**, carrying the W12 Order 1–8 commits including Order 7 (`d3a4e200c7a4…`) and Order 8 (**`d3ed592e4fc74a15e77275f5a1703bc90b754aee`**, 2026-12-06T16:50:20Z: listing-variant supplement + 65-holding handoff publication).
- The three-file `IIPS_INVESTMENT_IDENTITY_V1` handoff **is generated and preserved in IPD** at `evidence/integration/w12-order8-identity-handoff-2026-12-06/`: scope **`PORTFOLIO_SUBSET`**, **65** holdings, status **`STAGED_FOR_IRR_PREFLIGHT_NOT_INSTALLED`**, mapping `IPD-IRR-IDENTITY-EXPORT-MAPPING-2`; manifest `IPD_W12_ORDER8_IDENTITY_HANDOFF_MANIFEST_V1` sha256 `e5c81b47079c203cbbd31c91d3f9479e4708c82980cb894dc500660d7d317c12`; three-file digests `2274784b…` (eligible-roster, 38,407 B, 65/65), `5bf86195…` (listing-map, 35,896 B, 65 entries, 1 `seriesVariants`), `d6bc14d1…` (corporate-actions, 70 B, 0 actions). The ASKAUTOLTD NSE `EQ` listing carries the declared `seriesVariants: ["B"]` in the handoff.
- IRR records **RECEIPT only** — `evidence/w12-order8-identity-handoff-receipt-2026-12-07/` (merged to IRR `main` via PR #713, `dfb3e915…`). The bundle was **not** copied into IRR; no digest was recomputed here from IPD bytes beyond the read-only verification recorded in the receipt.
- **Receipt ≠ preflight ≠ installation ≠ runtime acceptance.** `provision-identity --preflight` has **not** been run; no `--execute`, install, `--verify-only --probe` or runtime acceptance has been performed or authorized; W20 remains blocked; the published-set figures (65 / 66 listings) remain operator-reported. Order-8 delivery does **not** constitute the owner acceptance act: all 130 proposal records remain `PROPOSED` with `approvalState: PROPOSED_PENDING_OWNER_REVIEW`; the owner acceptance act remains the only authority for any status flip.
- Where the "exact remaining Order 8 prerequisites" lists above number the steps, step (2)-style items (handoff from IPD Mapping-2 carrying the ASKAUTOLTD `seriesVariants: ["B"]` declaration, `PORTFOLIO_SUBSET` decision recorded) are **delivered IPD-side**; prerequisite (1) (owner acceptance act) remains pending and gates everything after it; prerequisites (3)+ (`--preflight`, `--execute`, install, verify, re-verification, D05 master corrections, symbol-path permissive-fallback decision, 55 null-sector ratification, frontend verification) remain **unauthorized and unexecuted**.
- Tracker references written as §§16.390/16.391/16.392 in the 2026-12-06 records are renumbered **§16.402/§16.403/§16.404** in the 2026-12-07 merge reconciliation; references to main's own §16.400/§16.401 (Order-8 receipt correction) are unchanged.

Order-7 remains distinct from Order-8 acceptance and ASK Automotive runtime claims; nothing in this addendum authorizes, executes or implies any of them.
