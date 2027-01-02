# IID Decision O3 — P7 Production Rebuild 55 with INFY + Marico Successors (2027-01-02)

**Decision identifier:** `O3`
**Decision date:** 2027-01-02
**Pack:** `P7-PROD-REBUILD-55-2027-01-02`
**Instrument:** `OPERATOR_DECLARATION`
**Redistribution:** `NOT_AUTHORISED`

## 1. Operative Text

> Personal-use operator declaration admitting the Phase 7 successor bundles `infosys` and `marico` (V5 variant) together with the 53 unchanged bundles previously admitted under `P3B-COMBINED-55-CA-ALL-2026-12-27`

## 2. Prior Record Pinned

- `docs/integration/IID-O3-P3B-COMBINED-55-CA-ALL-PA-DECISION-2026-12-27.md` (`sha256:67be12bade6a973a1770c87281b91448808d0003faab81391dc9d54f6f8deaa2`)

## 3. Admitted Changes

Two substituted constituent bundles (the other 53 bundles are byte-identical to the admission under `P3B-COMBINED-55-CA-ALL-2026-12-27`):

- `infosys` (`IN:CIN:L85110KA1981PLC013115`, `INE009A01021`): `sha256:0113fb95614d067dbf50e03130fca738ec1136c00ea0d5f912d603b5d209b5f4`
  - Phase 7 successor (evidence `evidence/real-issuer/P7-INFY-SUCCESSOR-2027-01-02/`): transcribed FY25/FY26 annual line items, bound-NIL current maturities and preference capital, Q2 FY27 quarter with comparative, bonus-adjusted BhavCopy prices. Candidate verify PASS 26/26; historical diagnostic judging shows the annual chain complete.
- `marico` (`IN:CIN:L15140MH1988PLC049208`, `INE196A01026`): `sha256:a04ed969f4062d408cee728915d7ce4cedf157fd03b30aecab1783f8df63a6f7`
  - Phase 7 successor, V5 variant (evidence `evidence/real-issuer/P7-MARICO-SUCCESSOR-2027-01-02/`): closing shares FY24-FY26, bound-NIL current maturities, Q1/Q2 FY27 P&L completion, `staples` selector, BhavCopy-aligned prices. The V6-only `CM_PRICE_CONTRIBUTION_PCT` operating metric is excluded because the production dataset schema is V5.

Note: CSV history rows with a blank `filed_at` are admitted with a `FILING_DATE_UNKNOWN` warning, matching the as-built production dataset; point-in-time consumers still fail closed on unknown filing dates.

## 4. Candidate Dataset

- Schema: `IIPS_INVESTMENT_FUNDAMENTALS_V5`
- Dataset version: `sha256:caa84089ded8577afaef3a17abfc7897b16141297071fb311b2881fc2abcdfc5`
- Coverage: `55` issuers, `175` annual periods, `6` quarterly periods, `13/13` sectors measured. Pre-delta build: the Banking V3 Q2 FY27 delta is bound separately under `IID-O3-P7-BANKING-V3-Q2-REBOUND-DECISION-2027-01-02`.

## 5. Restrictions

- Local personal use only
- Single user; local host only.
- No commercial or production deployment.
- No SaaS, multi-user, hosted or service-bureau use.
- No redistribution
- No re-licensing or transfer
