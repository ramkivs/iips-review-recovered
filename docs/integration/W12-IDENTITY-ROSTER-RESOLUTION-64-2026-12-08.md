# W12 — Identity-Roster Resolution for the 64 unmatched rows (`2026-12-08`)

**Type:** owner-commissioned resolution record / admissibility trace. **No production logic is changed. No identity source is edited, regenerated, installed or republished. No acceptance of any kind is claimed. No coverage measurement is taken. The historical STL-04/STL-08 evidence is preserved byte-for-byte.**
**Task:** recommended step (b) of `W12-ACTUAL-DATA-COVERAGE-ASSESSMENT-2026-12-06.md` — *"commission identity-roster resolution for the 64 unmatched rows as the top-priority unblock."*
**Authority:** owner commission of 2026-12-08. IRR records the admissibility trace and renders **no new decision**; it writes nothing to IPD; it performs no runtime re-run.
**Tracker:** §16.416. **Machine-readable record:** `evidence/w12-identity-roster-resolution-2026-12-08/identity-roster-resolution-64.json` (`e2bfd3547004eee55ca73858ba783e3a41715a1f3576107f728d58588167059e`).

## 1. What happened to the 64 rows, established from the published evidence (not inferred)

STL-08 `STL-08-W13-20261201T164928Z` (rev **4**, capture `5c53e6ba…3e5b`, captured 2026-11-26T04:43:41Z, evaluated 2026-12-01T16:49:34Z; published `cb3ea285…`, report sha256 `a849c2b7…`) recorded 65 positions: **1 `VALUED`** (`30:INFY`, `ISIN:INE009A01021:EQ`, ₹1,183.60, ₹11,836.00) and **64 `IDENTITY_UNRESOLVED`**.

The capture-bound W06 route response `STL-04-W06-20261201T095308Z/output/identities-route-response.json` (sha256 `5549ef57…`) shows exactly why all 64 rows failed, and it is a single, uniform cause:

- `identitySources` at that run: **3 issuers / 3 securities / 5 listings**, label `Merged from 3 operator-supplied identity source set(s): REL-1-INFOSYS-2026-11-06, WI7-CONSUMER-MARICO-2026-11-07, WI8-INDUSTRIALS-KEC-2026-11-07`; roster version `sha256:e910728a…`; rosterDataClass `OPERATOR_SUPPLIED`.
- `counts`: `observed` **66**, `RESOLVED` **1**, `UNMATCHED` **65**. Every one of the 65 unresolved rows failed with `ISIN_NOT_IN_ROSTER` — *"ISIN … is valid but not in the eligible roster."* The 66th observed identity is `holding:PERSONAL-fa8ad7bc-efec-5562-cfbd-de362b782fa2:0001` (`NO_IDENTIFIER_PROVIDED`), a personal row outside the portfolio.
- Names are never read by the resolver; identity binds on ISIN / exchange / series / symbol / CIN fields only.

**The 64 rows were therefore not rejected for inconsistency — they were absent from the 3-issuer runtime roster in effect at the time.** Since then the estate changed, in order:

1. **Order 12 (2026-12-07, IRR #715 `6bc955df`)** — owner **accepted** the 65-holding governed roster for runtime use (`docs/integration/W12-ORDER12-GOVERNED-ROSTER-ACCEPTANCE-2026-12-07.md`; accepted bytes of record: IPD `d3ed592e…`, roster `2274784b…`, listing-map `5bf86195…`, corporate-actions `d6bc14d1…` (empty), manifest `e5c81b47…`).
2. **D6 (2026-12-07/08, host act, operator-supplied)** — the accepted roster **composed with the separately accepted ASK Automotive BSE listing** (`IN:BSE:544022:B:EQUITY`) was **installed** at `C:\iips-data\investment\identity` (`evidence/w12-d6-2026-12-07/03-d6-completion.json`; 65 issuers / 65 securities / **66** listings; semantic **17/17**; only `eligible-roster.json`'s label changed).
3. **DEP-5 (2026-12-08, IPD)** — `ASKAUTOLTD` `AMBIGUOUS_LISTING` closed by the accepted `D5` treatment (`seriesVariants: ["B"]`; BSE group `B` admission-day listing date `2023-11-15`, Notice `20231113-37`; acceptance v1.1).

## 2. The admissibility chain, verified row by row

For every one of the 65 rows (64 unresolved + the already-valued INFY row), the following was verified mechanically from the pinned bytes:

1. **Deposit uniqueness** — each portfolio ISIN occurs **exactly once** in the authenticated 2,390-record deposit (`b555fd28…`).
2. **Stored capture identity** — the W13/STL-08 stored `securityId` (`ISIN:<isin>:<series>`) is carried into the trace unchanged; series is `EQ` for 64 rows, `B` for `5:ASKAUTOLTD`. Broker symbols equal the deposit `nseSymbol` and the accepted listing-map symbol for **all 65 rows** (including `GMRP&UI`, whose punctuation-carrying symbol is consistent across deposit, listing-map and broker capture).
3. **Overlay verification** — the overlay (`3621fead…`) carries, for each row, a governed verification of the issuer CIN keyed against primary BSE/NSE statutory filings (or the governed exception, below). The deposit's D05 CIN values are synthetic, were rejected by the overlay (`d05CinConflictsDetected=65`), and are **never used** as identity evidence here (they are recorded in the machine-readable record as `cinSuperseded`, explicitly non-authoritative; RATEGAIN's deposit row carries no CIN at all).
4. **Roster match** — the overlay `verifiedCin` equals the accepted roster issuer CIN for all **64 CIN-keyed** issuers (63 `L`-prefix + 1 pre-listing `U`-prefix `JPL`); `BANKBARODA` is `EQUITY_ISIN`-keyed (`EXEMPT_STATUTORY_BODY_NO_MCA_CIN`), consistent on both sides. `issuerKeyBasis` split: CIN 64 / EQUITY_ISIN 1. Security IDs `IN:ISIN:<isin>` match the stored ISINs for all 65.
5. **Listing match** — the accepted listing-map (`5bf86195…`) carries, for each governed security, an NSE `EQ` listing whose `series` **equals** the stored D114 series for the 64 `EQ` rows. `ASKAUTOLTD` (stored series `B`) does not series-match the NSE `EQ` listing and is resolved only through the accepted `D5`/BSE-listing treatment (§5).
6. **Acceptance + installation** — Order 12 acceptance (2026-12-07) and D6 installation (2026-12-07/08) converted the accepted bytes into the runtime identity source; the loader probe resolved 131/131 declared identifiers and `--verify-only` reported 0 issues at 65/65/66.

**Nothing was inferred from names. No identifier was manufactured. No row was discarded.** Where the chain breaks, it is recorded as such (§6, limitations) rather than bridged.

## 3. Disposition of the 64 unmatched rows

| Disposition | Count | Meaning |
|---|---|---|
| `RESOLVABLE_ADMISSIBLE_EVIDENCE` | **63** | Complete admissible identity chain against the accepted bytes of record (ISIN → overlay verified CIN / EQUITY_ISIN basis → accepted roster issuer + security → accepted NSE `EQ` listing, series match `EQ`). |
| `RESOLVABLE_VIA_ACCEPTED_SERIES_VARIANT_TREATMENT` | **1** | `5:ASKAUTOLTD` — broker D114 series `B`; binds through the accepted `D5` treatment (NSE `EQ` + `seriesVariants: ["B"]`; BSE `B` listing `IN:BSE:544022:B:EQUITY`, effective `2023-11-15`, in the D6-composed installed set). |
| `AMBIGUOUS` | **0** | No row shows competing, unranked candidates in the data of record. |
| `CONFLICTING` | **0** | No row carries mutually inconsistent admitted evidence; recorded conflicts (deposit synthetic CINs; broker `B` vs governed `EQ`; `GMRP&UI` punctuation) were each resolved by a recorded, accepted treatment. |
| `UNRESOLVABLE` | **0** | No row lacks an admissible identity basis against the accepted + installed runtime set. |

`30:INFY` was already `VALUED` by STL-08 and is outside the 64 (disposition `NOT_APPLICABLE_ALREADY_VALUED_STL08`).

**Explicit residual conditions, not conflicts:**

- **`5:ASKAUTOLTD`** — resolution depends on the *composed installed set* (66 listings incl. `IN:BSE:544022:B:EQUITY`), not on the Order-12 handoff bytes of record alone (which carry only the NSE `EQ` listing). Against the handoff bytes alone, strict series equality (`listing.series === d114.series`) does not bind the broker's series `B`; the binding is admitted solely via the accepted `D5` variant declaration and the separately accepted BSE listing. Both are pinned above and in the machine-readable record.
- **`6:BANKBARODA`** — issuer has no MCA CIN (`EXEMPT_STATUTORY_BODY_NO_MCA_CIN`; primary evidence = BSE Bond Placement Memorandum 2022-08-17); issuer keyed on equity ISIN under the accepted EQUITY_ISIN basis.
- **`35:JPL`** — pre-listing `U`-prefix CIN `U72900GJ2019PLC110816` (`VERIFIED_PRIMARY_FILING_PRE_LISTING_U_PREFIX`); MCA master not yet updated for the `L` transition — recorded, not a conflict.
- **`50:RATEGAIN`** — CIN `L72900DL2012PLC244966` owner-confirmed (ODR `D6c`) and corroborated by NSE BRSR FY2025-26 (2026-08-24); the deposit carries no CIN for this ISIN.
- **`24:GRAUWEIL`** — CIN `L74999MH1957PLC010975` owner-supplied (ODR `D6b`); prior D05 marker `EXEMPT-STRUCT-GRAUWEIL` superseded; BSE FY2025-26 audited results (2026-05-26).
- **`19:GEEKAYWIRE`** — verified via NSE Reg 30 disclosure (2025-09-15), ODR `D6a` accounting reference.
- **60 rows** (`VERIFIED_PRIMARY_FILING_AWAITING_LOCAL_CUSTODY`) — CINs verified against primary BSE/NSE statutory filings (50 BSE-corporate + 13 NSE-corporate + 1 BSE Bond Placement Memorandum across the 64 unresolved rows); the filing PDFs themselves are **not locally custodied** (`primaryFilingPdfSha256` is null everywhere; `DEP-4` PARTIAL, **0/65**). Identity admissibility for roster purposes does not depend on local custody; custody remains an open dependency and is not papered over.
- **Overlay PEER consistency** — every overlay `verifiedCin` equals the accepted roster's `IN:CIN:<…>` issuer ID for the 64 CIN-keyed issuers (verified mechanically; 0 mismatches).

## 4. 64-row inventory (with the already-valued INFY row for completeness)

`PFC` = verified against a primary exchange filing, awaiting local custody · `UPREFIX` = pre-listing `U`-prefix CIN · `STAT` = statutory exemption (EQUITY_ISIN basis) · `REL1` = REL-1 accepted · `OWN-C`/`OWN-S` = owner-confirmed / owner-supplied CIN. Column order: row ⇄ stored D114 ⇄ CIN/basis ⇄ accepted listing ⇄ disposition.

| row | ISIN | stored D114 | basis | CIN / key | accepted listing | disposition |
|---|---|---|---|---|---|---|
| 0:AGI | INE415A01038 | `ISIN:INE415A01038:EQ` | PFC | `L51433WB1960PLC024539` | `IN:NSE:AGI:EQ:EQUITY` | RESOLVABLE |
| 1:AJAXENGG | INE274Y01021 | `ISIN:INE274Y01021:EQ` | PFC | `L28245KA1992PLC013306` | `IN:NSE:AJAXENGG:EQ:EQUITY` | RESOLVABLE |
| 2:ARIHANTCAP | INE420B01036 | `ISIN:INE420B01036:EQ` | PFC | `L66120MP1992PLC007182` | `IN:NSE:ARIHANTCAP:EQ:EQUITY` | RESOLVABLE |
| 3:ARROWGREEN | INE570D01018 | `ISIN:INE570D01018:EQ` | PFC | `L21010MH1992PLC069281` | `IN:NSE:ARROWGREEN:EQ:EQUITY` | RESOLVABLE |
| 4:ASHOKA | INE442H01029 | `ISIN:INE442H01029:EQ` | PFC | `L45200MH1993PLC071970` | `IN:NSE:ASHOKA:EQ:EQUITY` | RESOLVABLE |
| 5:ASKAUTOLTD | INE491J01022 | `ISIN:INE491J01022:B` | PFC | `L34300DL1988PLC030342` | `IN:NSE:ASKAUTOLTD:EQ:EQUITY` | RESOLVABLE (D5 series B) |
| 6:BANKBARODA | INE028A01039 | `ISIN:INE028A01039:EQ` | STAT | `(none — EQUITY_ISIN)` | `IN:NSE:BANKBARODA:EQ:EQUITY` | RESOLVABLE |
| 7:BHARATCOAL | INE05XR01022 | `ISIN:INE05XR01022:EQ` | PFC | `L10101JH1972GOI000918` | `IN:NSE:BHARATCOAL:EQ:EQUITY` | RESOLVABLE |
| 8:BLUEJET | INE0KBH01020 | `ISIN:INE0KBH01020:EQ` | PFC | `L99999MH1968PLC014154` | `IN:NSE:BLUEJET:EQ:EQUITY` | RESOLVABLE |
| 9:CRAMC | INE218I01013 | `ISIN:INE218I01013:EQ` | PFC | `L65990MH1993PLC071003` | `IN:NSE:CRAMC:EQ:EQUITY` | RESOLVABLE |
| 10:DAMCAPITAL | INE284H01025 | `ISIN:INE284H01025:EQ` | PFC | `L99999MH1993PLC071865` | `IN:NSE:DAMCAPITAL:EQ:EQUITY` | RESOLVABLE |
| 11:ECOSMOBLTY | INE06HJ01020 | `ISIN:INE06HJ01020:EQ` | PFC | `L74999DL1996PLC076375` | `IN:NSE:ECOSMOBLTY:EQ:EQUITY` | RESOLVABLE |
| 12:ELECON | INE205B01031 | `ISIN:INE205B01031:EQ` | PFC | `L29100GJ1960PLC001082` | `IN:NSE:ELECON:EQ:EQUITY` | RESOLVABLE |
| 13:EMAMILTD | INE548C01032 | `ISIN:INE548C01032:EQ` | PFC | `L63993WB1983PLC036030` | `IN:NSE:EMAMILTD:EQ:EQUITY` | RESOLVABLE |
| 14:EMSLIMITED | INE0OV601013 | `ISIN:INE0OV601013:EQ` | PFC | `L45205DL2010PLC211609` | `IN:NSE:EMSLIMITED:EQ:EQUITY` | RESOLVABLE |
| 15:ENGINERSIN | INE510A01028 | `ISIN:INE510A01028:EQ` | PFC | `L74899DL1965GOI004352` | `IN:NSE:ENGINERSIN:EQ:EQUITY` | RESOLVABLE |
| 16:EPACKPEB | INE0MLS01022 | `ISIN:INE0MLS01022:EQ` | PFC | `L74999UP1999PLC116066` | `IN:NSE:EPACKPEB:EQ:EQUITY` | RESOLVABLE |
| 17:FCL | INE045J01034 | `ISIN:INE045J01034:EQ` | PFC | `L24100MH2004PLC144295` | `IN:NSE:FCL:EQ:EQUITY` | RESOLVABLE |
| 18:GATEWAY | INE079J01017 | `ISIN:INE079J01017:EQ` | PFC | `L60231MH2005PLC344764` | `IN:NSE:GATEWAY:EQ:EQUITY` | RESOLVABLE |
| 19:GEEKAYWIRE | INE669X01032 | `ISIN:INE669X01032:EQ` | PFC | `L63000TG1989PLC010271` | `IN:NSE:GEEKAYWIRE:EQ:EQUITY` | RESOLVABLE |
| 20:GENUSPOWER | INE955D01029 | `ISIN:INE955D01029:EQ` | PFC | `L51909UP1992PLC051997` | `IN:NSE:GENUSPOWER:EQ:EQUITY` | RESOLVABLE |
| 21:GHCL | INE539A01019 | `ISIN:INE539A01019:EQ` | PFC | `L24100GJ1983PLC006513` | `IN:NSE:GHCL:EQ:EQUITY` | RESOLVABLE |
| 22:GMRP&UI | INE0CU601026 | `ISIN:INE0CU601026:EQ` | PFC | `L45400HR2019PLC125712` | `IN:NSE:GMRP&UI:EQ:EQUITY` | RESOLVABLE |
| 23:GPPL | INE517F01014 | `ISIN:INE517F01014:EQ` | PFC | `L63010GJ1992PLC018106` | `IN:NSE:GPPL:EQ:EQUITY` | RESOLVABLE |
| 24:GRAUWEIL | INE266D01021 | `ISIN:INE266D01021:EQ` | OWN-S | `L74999MH1957PLC010975` | `IN:NSE:GRAUWEIL:EQ:EQUITY` | RESOLVABLE |
| 25:HSCL | INE019C01026 | `ISIN:INE019C01026:EQ` | PFC | `L27106WB1987PLC042756` | `IN:NSE:HSCL:EQ:EQUITY` | RESOLVABLE |
| 26:IDFCFIRSTB | INE092T01019 | `ISIN:INE092T01019:EQ` | PFC | `L65110TN2014PLC097792` | `IN:NSE:IDFCFIRSTB:EQ:EQUITY` | RESOLVABLE |
| 27:IGIL | INE0Q9301021 | `ISIN:INE0Q9301021:EQ` | PFC | `L46591MH1999PLC118476` | `IN:NSE:IGIL:EQ:EQUITY` | RESOLVABLE |
| 28:IIFLCAPS | INE489L01022 | `ISIN:INE489L01022:EQ` | PFC | `L99999MH1996PLC132983` | `IN:NSE:IIFLCAPS:EQ:EQUITY` | RESOLVABLE |
| 29:INDRAMEDCO | INE681B01017 | `ISIN:INE681B01017:EQ` | PFC | `L24232DL1988PLC030958` | `IN:NSE:INDRAMEDCO:EQ:EQUITY` | RESOLVABLE |
| 30:INFY | INE009A01021 | `ISIN:INE009A01021:EQ` | REL1 | `L85110KA1981PLC013115` | `IN:NSE:INFY:EQ:EQUITY` | VALUED (STL-08) |
| 31:INTLCONV | INE575C01027 | `ISIN:INE575C01027:EQ` | PFC | `L21300WB1973PLC028854` | `IN:NSE:INTLCONV:EQ:EQUITY` | RESOLVABLE |
| 32:JAIBALAJI | INE091G01026 | `ISIN:INE091G01026:EQ` | PFC | `L27102WB1999PLC089755` | `IN:NSE:JAIBALAJI:EQ:EQUITY` | RESOLVABLE |
| 33:JAMNAAUTO | INE039C01032 | `ISIN:INE039C01032:EQ` | PFC | `L35911HR1965PLC004485` | `IN:NSE:JAMNAAUTO:EQ:EQUITY` | RESOLVABLE |
| 34:JKIL | INE576I01022 | `ISIN:INE576I01022:EQ` | PFC | `L74210MH1999PLC122886` | `IN:NSE:JKIL:EQ:EQUITY` | RESOLVABLE |
| 35:JPL | INE0BJO01010 | `ISIN:INE0BJO01010:EQ` | UPREFIX | `U72900GJ2019PLC110816` | `IN:NSE:JPL:EQ:EQUITY` | RESOLVABLE |
| 36:KMSUGAR | INE157H01023 | `ISIN:INE157H01023:EQ` | PFC | `L15421UP1971PLC003492` | `IN:NSE:KMSUGAR:EQ:EQUITY` | RESOLVABLE |
| 37:KPEL | INE127T01021 | `ISIN:INE127T01021:EQ` | PFC | `L40100GJ2010PLC059169` | `IN:NSE:KPEL:EQ:EQUITY` | RESOLVABLE |
| 38:KROSS | INE0O6601022 | `ISIN:INE0O6601022:EQ` | PFC | `L29100JH1991PLC004465` | `IN:NSE:KROSS:EQ:EQUITY` | RESOLVABLE |
| 39:LANDMARK | INE559R01029 | `ISIN:INE559R01029:EQ` | PFC | `L50100GJ2006PLC058553` | `IN:NSE:LANDMARK:EQ:EQUITY` | RESOLVABLE |
| 40:MATRIMONY | INE866R01028 | `ISIN:INE866R01028:EQ` | PFC | `L63090TN2001PLC047432` | `IN:NSE:MATRIMONY:EQ:EQUITY` | RESOLVABLE |
| 41:MONARCH | INE903D01011 | `ISIN:INE903D01011:EQ` | PFC | `L64990GJ1993PLC120014` | `IN:NSE:MONARCH:EQ:EQUITY` | RESOLVABLE |
| 42:MUFTI | INE220Q01020 | `ISIN:INE220Q01020:EQ` | PFC | `L18101MH1999PLC119669` | `IN:NSE:MUFTI:EQ:EQUITY` | RESOLVABLE |
| 43:OSWALPUMPS | INE0BYP01024 | `ISIN:INE0BYP01024:EQ` | PFC | `L74999HR2003PLC124254` | `IN:NSE:OSWALPUMPS:EQ:EQUITY` | RESOLVABLE |
| 44:PANAMAPET | INE305C01029 | `ISIN:INE305C01029:EQ` | PFC | `L23209GJ1982PLC005062` | `IN:NSE:PANAMAPET:EQ:EQUITY` | RESOLVABLE |
| 45:PARADEEP | INE088F01024 | `ISIN:INE088F01024:EQ` | PFC | `L20122OR1981PLC001020` | `IN:NSE:PARADEEP:EQ:EQUITY` | RESOLVABLE |
| 46:PDMJEPAPER | INE865T01018 | `ISIN:INE865T01018:EQ` | PFC | `L21098PN2015PLC153717` | `IN:NSE:PDMJEPAPER:EQ:EQUITY` | RESOLVABLE |
| 47:PRECWIRE | INE372C01037 | `ISIN:INE372C01037:EQ` | PFC | `L27320MH1989PLC054356` | `IN:NSE:PRECWIRE:EQ:EQUITY` | RESOLVABLE |
| 48:PREMIERPOL | INE309M01020 | `ISIN:INE309M01020:EQ` | PFC | `L52109DL1992PLC049590` | `IN:NSE:PREMIERPOL:EQ:EQUITY` | RESOLVABLE |
| 49:RAJOOENG | INE535F01024 | `ISIN:INE535F01024:EQ` | PFC | `L27100GJ1986PLC009212` | `IN:NSE:RAJOOENG:EQ:EQUITY` | RESOLVABLE |
| 50:RATEGAIN | INE0CLI01024 | `ISIN:INE0CLI01024:EQ` | OWN-C | `L72900DL2012PLC244966` | `IN:NSE:RATEGAIN:EQ:EQUITY` | RESOLVABLE |
| 51:SALASAR | INE170V01027 | `ISIN:INE170V01027:EQ` | PFC | `L23201UP2001PLC209751` | `IN:NSE:SALASAR:EQ:EQUITY` | RESOLVABLE |
| 52:SHAKTIPUMP | INE908D01010 | `ISIN:INE908D01010:EQ` | PFC | `L29120MP1995PLC009327` | `IN:NSE:SHAKTIPUMP:EQ:EQUITY` | RESOLVABLE |
| 53:SHARDAMOTR | INE597I01028 | `ISIN:INE597I01028:EQ` | PFC | `L74899DL1986PLC023202` | `IN:NSE:SHARDAMOTR:EQ:EQUITY` | RESOLVABLE |
| 54:SIGMA | INE0A0S01028 | `ISIN:INE0A0S01028:EQ` | PFC | `L72200GJ2010PLC060478` | `IN:NSE:SIGMA:EQ:EQUITY` | RESOLVABLE |
| 55:SIYSIL | INE076B01028 | `ISIN:INE076B01028:EQ` | PFC | `L17116MH1978PLC020451` | `IN:NSE:SIYSIL:EQ:EQUITY` | RESOLVABLE |
| 56:STEELCAS | INE124E01038 | `ISIN:INE124E01038:EQ` | PFC | `L27310GJ1972PLC002033` | `IN:NSE:STEELCAS:EQ:EQUITY` | RESOLVABLE |
| 57:SUZLON | INE040H01021 | `ISIN:INE040H01021:EQ` | PFC | `L40100GJ1995PLC025447` | `IN:NSE:SUZLON:EQ:EQUITY` | RESOLVABLE |
| 58:THYROCARE | INE594H01019 | `ISIN:INE594H01019:EQ` | PFC | `L86905MH2000PLC123882` | `IN:NSE:THYROCARE:EQ:EQUITY` | RESOLVABLE |
| 59:TITAGARH | INE615H01020 | `ISIN:INE615H01020:EQ` | PFC | `L27320WB1997PLC084819` | `IN:NSE:TITAGARH:EQ:EQUITY` | RESOLVABLE |
| 60:VISHNU | INE270I01022 | `ISIN:INE270I01022:EQ` | PFC | `L85200TG1993PLC046359` | `IN:NSE:VISHNU:EQ:EQUITY` | RESOLVABLE |
| 61:VMM | INE01EA01019 | `ISIN:INE01EA01019:EQ` | PFC | `L51909HR2018PLC073282` | `IN:NSE:VMM:EQ:EQUITY` | RESOLVABLE |
| 62:VSSL | INE050M01012 | `ISIN:INE050M01012:EQ` | PFC | `L27100PB2010PLC033930` | `IN:NSE:VSSL:EQ:EQUITY` | RESOLVABLE |
| 63:WAAREERTL | INE299N01021 | `ISIN:INE299N01021:EQ` | PFC | `L93000MH1999PLC120470` | `IN:NSE:WAAREERTL:EQ:EQUITY` | RESOLVABLE |
| 64:WEBELSOLAR | INE855C01023 | `ISIN:INE855C01023:EQ` | PFC | `L29307WB1990PLC048350` | `IN:NSE:WEBELSOLAR:EQ:EQUITY` | RESOLVABLE |

Canonical per-row detail (including `companyId`, deposit state, overlay filing dates, W06 failure reason, and the notes quoted above) is in the machine-readable record `evidence/w12-identity-roster-resolution-2026-12-08/identity-roster-resolution-64.json`.

## 5. What this resolution establishes — and what it does not

**Establishes:**

- Recommended step (b) of the 2026-12-06 assessment is executed and recorded. Every one of the 64 `IDENTITY_UNRESOLVED` rows has, in the accepted + installed runtime identity set, an admissible, hash-pinned, row-specific identity basis. No row lacks one; none is ambiguous or conflicting in the data of record.
- The identity leg of a fresh W06 capture → W13 valuation pass is **no longer structurally blocked**: the runtime set now contains all 65 observed portfolio ISINs (plus the accepted ASK BSE listing).

**Does not establish (explicitly):**

- **No re-run and no new measurement.** The historical STL-08 result stands unchanged: 1 `VALUED` / 64 `IDENTITY_UNRESOLVED`; `observedCoverageOfStored` 2.47 (labelled reference); `observedTotalIsPartial: true`. Nothing in this record substitutes for a fresh capture + STL-04 + STL-08 under owner authorization.
- **No qualified observations for the 64 rows.** None was requested and none exists; the rows remain real positions with broker facts, not market observations.
- **No threshold, no denominator change, no θM, no Section K parameter** — all remain as decided or unset by PR #724; `D3` switch UNSET; W20 remains `BLOCKED/THETA_M_UNESTABLISHED`.
- **No acceptance** — W12, W13, W14, W15, W20: not claimed. Population **65**, universe **2,390**, overlay `3621fead…`, deposit `b555fd28…`, B-06 **OPEN**, eligibility **`NOT_ASSERTED`**, `D7` **OPEN**, sector classification **NOT accepted** (55 null / 4 UNCLASSIFIED / 5 owner-approved / 1 REL-1) — every one of these statements stands.
- **No host access.** D6's 65/65/66 and 17/17 verdicts are operator-supplied evidence; `C:\iips-data\investment\identity` was not re-observed. Arena attributes this record to the committed files it pins and nothing else.
- **No inference from names**, ever: every row binds on ISIN + series (+ governed CIN or the EQUITY_ISIN basis); symbols/names corroborated only.

## 6. Limitations carried in the open

1. `DEP-3` (licensed MCA V3 bulk master) remains **OPEN**; the overlay's verified CINs rest on primary exchange filings as recorded at 2026-12-06, not on a full MCA re-verification.
2. `DEP-4` is **PARTIAL** (0/65 filing PDFs custodied; `primaryFilingPdfSha256` null throughout).
3. The installed runtime set differs from the Order-12 handoff bytes in exactly one respect of substance: the composed ASK BSE listing (plus the roster label restore). Any validation performed against the handoff bytes alone must account for that one listing.
4. STL-08 binds **revision 4**; the stored census was re-baselined at **revision 5** (§16.386–16.387). No cross-revision recalculation is claimed or implied.
5. `Interim BSE group history unverified` (`INTERIM_BSE_GROUP_HISTORY_UNVERIFIED`) and `BSE_NOTICE_DYNAMIC_HTML_FORMAT` — carried from the ASK acceptance v1.1; not advanced by this record.
6. The 60 awaiting-custody rows carry CIN provenance of class `VERIFIED_PRIMARY_FILING_AWAITING_LOCAL_CUSTODY`; if any of those primary filings were later found not to support its CIN, the row would drop back to unresolved — the admissibility recorded here is conditional on the pinned overlay bytes, which is why they are hashed.
7. **`PERSONAL-fa8ad7bc-…:0001`** — the 66th STL-04 observation (`NO_IDENTIFIER_PROVIDED`) is recorded here, is not one of the 64, is not a portfolio holding, and remains unresolved by design; no identifier is manufactured for it.
8. GMRP&UI's `GMRP&UI` symbol is carried verbatim; no normalization was applied anywhere.

## 7. Next steps (for the owner; none executed here)

1. Authorize a **new revision capture** (W09 rev ≥ 5/6) and a full re-run: **STL-04 (W06)** then **STL-08 (W13)**, with the installed identity set; expect the 64 `ISIN_NOT_IN_ROSTER` failure class to clear; verify the ASK row binds via the accepted variant treatment.
2. After the re-run, commission the **coverage re-measurement** (recommended step (c)); only then can threshold proposals be tabled (they still demand ≥ more evidence and owner approval; θM remains blocked in the absence of qualified pricing for all 65 rows).
3. `DEP-4` custody and `DEP-3` (MCA master) remain the gating evidence dependencies for raising the 60 awaiting-custody rows from verified-filing to fully-custodied status.
4. W14 remains blocked until (1)–(2) complete **and** a sealed W12 publication exists.

## 8. Verification log

```
python3 cross-check: 65/65 ISIN unique in deposit (b555fd28…); overlay↔roster CIN 64/64 match; EQUITY_ISIN basis 1/1; symbol consistency 65/65; D114 series EQ 64 / B 1
git show FETCH_HEAD:…/STL-04-W06-20261201T095308Z/output/identities-route-response.json  # reasons: 64× ISIN_NOT_IN_ROSTER + PERSONAL NO_IDENTIFIER_PROVIDED
python3 aggregate W13 report  # 65 rows; 1 VALUED; 64 IDENTITY_UNRESOLVED; stored total 479,438.10; coverage 2.47
sha256sum identity-roster-resolution-64.json  # e2bfd354…
```

**No build, test, gate, host runner or application was executed or modified in producing this record beyond the focused suite pinning it (`w12IdentityRosterResolution64.test.ts`). No file outside this repository and its tracker addendum was changed. No acceptance is claimed for W12, W13, W15, W20, or any IID stage.**
