# Issuer-2 E-06 intake plan — IES-014 Industrials `v3.0.0` (Phase 2V follow-up to C6)

**Status:** PROPOSED — nothing downloaded, scored, extracted or frozen by this plan.
**Date:** 2026-12-23. **Branch:** `arena/25134a6d-iips-review-recovered` (C6 commit `22fb8b3`).
**Controlling spec:** audit §1.3/§1.4 (Phase 1) and §9.4/§9.5 (Rev 2 execution spec) in
`docs/integration/W11-INDUSTRIALS-ORDER9-WAVE4-AUDIT-AND-PHASE-WAVE-PLAN-2026-12-23.md`;
floor as enrolled at Gate Revision 16 (`scripts/lib/w11deGate.ts`, rule `industrials-subsegment-coverage`).

> **Sequencing caveat.** PR #900 (telecom E-06 line) advanced `main` to Gate Rev 17 /
> Manifest Rev 21 after this branch point, so the Rev 16/20 numbering in PR #902 collides
> and waits on a sequencing decision. This plan is written against the Rev 16 floor text on
> this branch; if the Industrials line renumbers at merge, only the revision references move —
> the floor, candidate set and intake mechanics below are unchanged.

## 1. The floor this intake must satisfy

`sector.industrials` is enrolled but **NOT ENTERED (E-06 only)**. Its floor (Gate Rev 16):

- **12 observations**, **2 fiscal years**, **11 scored band families**
  (IM-001/002/003/004/005/006/008/009/010/011/012; IM-007 `bookToBill` is validated but
  scored into no pillar and is not a band family);
- **≥2 subsegments including `transportation`** (closed enum: `capital-goods`,
  `aero-defense`, `transportation`, `eandc`, `electrical-equipment`, `diversified`);
- **≥1 genuine NOT_APPLICABLE** — the only NA path the engine allows is `backlog`
  (IM-006) on `transportation`;
- `aftermarketShare` (IM-008) and `projectRiskExposure` (IM-012) are **ALWAYS-required**
  on every observation — no NA escape;
- the corpus stays **`NOT_ASSEMBLED`** until custody hashes verify (§9.4). Intake (this
  plan) ≠ extraction ≠ freeze: two-read extraction and the fail-closed checker are later steps.

KEC International (`eandc`, issuer-1) already has 3 governed periods (FY24–FY26) under
`GOV-WAIVER-02` (v3.0.0 tuple, `aftermarketShare` proven `NOT_DISCLOSED`), but its
hardening carry-overs (fresh R-6 anchor, KEC-3 caveat, KEC-4 outside-L036, H1-FY27 drift)
make its inclusion in the frozen corpus **conditional** (§6, D-INT-3). The primary plan
below therefore reaches 12 observations **without** KEC; KEC re-cut is an optional extension.

## 2. Primary candidate issuers (12 observations)

Different subsegment from KEC `eandc` first (audit §1.3), preferring `capital-goods` /
`electrical-equipment` for backlog-applicable proof, plus a `transportation` issuer for the
backlog-NA renormalisation — the only NA path `v2`/`v3` allows.

| # | Issuer | Subsegment (to evidence at intake) | FY window | periodEnds | Obs |
|---|---|---|---|---|---|
| 1 | **Cummins India Ltd** (NSE: CUMMINSIND; ISIN INE049A01027) | `capital-goods` | FY23–FY26 | 2023-03-31 … 2026-03-31 | 4 |
| 2 | **Siemens Ltd** (NSE: SIEMENS) | `electrical-equipment` | FY23–FY26 (Sep year-end) | 2023-09-30 … 2026-09-30 | 4 |
| 3 | **Transport Corporation of India Ltd** (NSE: TCI) | `transportation` | FY23–FY26 | 2023-03-31 … 2026-03-31 | 4 |

Total: **12 observations, 4 fiscal years, 3 subsegments**, backlog-NA exercised 4× (TCI).

WI-8 rejected all of Cummins/Siemens/Thermax/ABB/Bharat Forge in Nov 2026 — but solely on
**byte-access from the agent environment** (403s, unreachable hosts, no exposed links).
Under the W05 operator-download model those rejections do not disqualify: the operator
downloads primary bytes manually (W05 D1/D3), and this plan only fixes *which* filings.

### Reserves (swap-in if a primary fails first read)

| Issuer | Subsegment | Why held in reserve |
|---|---|---|
| Thermax Ltd | `capital-goods` | Same profile as Cummins; WI-8 found only one reachable AR then — operator download cures. |
| KEI Industries Ltd | `electrical-equipment` | Cables/electricals; strong disclosure habit; different seasonal/order pattern. |
| ABB India Ltd | `electrical-equipment` | Sep year-end like Siemens; WI-8 host-unreachable — operator download cures. |
| Jupiter Wagons Ltd / Titagarh Rail Systems | `transportation` (OEM) | Real order books (backlog scored) — fallback only if D-INT-1 blocks a services issuer; NA path then needs another basis (see §5). |
| Delhivery Ltd | `transportation` (services) | Same services profile as TCI; same D-INT-1 pinch. |

Archetype + `revenueMixPct` must be **evidenced from the filing** per issuer at intake
(audit §1.3) — subsegment/archetype tags in this plan are proposals, not assertions.

## 3. Band-threshold coverage expectations

KEC is single-sided where it matters (audit §1.4): IM-001 `ebitdaMargin 7.02%` (only the
`<8` band), IM-012 `projectRiskExposure 51.59%` (only `≥50`), IM-004 `evEbitda ~11.26×`
(boundary-adjacent to 12). The issuer-2 set must straddle ≥1 threshold per scored field
against KEC, or the entry record carries explicit single-sided limitations (`LIM-V09-SINGLE-SIDED`
precedent). Bands below are the ratified `v3.0.0` tables (identical to `v2.0.0`).
**Expectations are hypotheses to verify at first read — not extraction results.**

| Field | Bands (score) | KEC position | New-corpus expectation |
|---|---|---|---|
| IM-001 `ebitdaMargin` | <8 (40) · 8–15 (60) · 15–25 (75) · ≥25 (90) | 7.02% — `<8` only | Cummins mid-teens ⇒ 8–15 or 15–25 ✓ straddle; Siemens ~10–11% ⇒ 8–15 ✓; TCI ~13% ⇒ 8–15 ✓ |
| IM-002 `revenueGrowth` | <2 (40) · 2–5 (60) · 5–10 (75) · ≥10 (90) | growth years vary | 12 obs across FY23–26 should populate ≥3 bands; verify per-year prints |
| IM-003 `debtEbitda` | <1.5 (90) · 1.5–2.5 (75) · 2.5–3.5 (55) · ≥3.5 (30) | low leverage | All three primaries are low-leverage ⇒ top band likely dominant — **single-sided LIM risk**, carry if confirmed |
| IM-004 `evEbitda` | <8 (90) · 8–12 (75) · 12–16 (60) · ≥16 (40) | ~11.26× (edge of 12) | Market-priced at intake (fresh R-6); Cummins/TCI multiples plausibly ≥16 ✓ straddle likely — recompute, never assume |
| IM-005 `roce` | <8 (40) · 8–15 (60) · 15–25 (75) · ≥25 (90) | mid | Cummins ROCE likely ≥25 single-band — **LIM risk**; TCI/Siemens mid-teens expected ✓ |
| IM-006 `backlog` (×rev) | <1 (40) · 1–2 (60) · 2–3 (75) · ≥3 (90); NA on transportation | ~2–3 band (EPC book) | Cummins/Siemens order books ~1× revenue ⇒ 1–2 band ✓ straddles 2 vs KEC; TCI = genuine NA ✓ |
| IM-008 `aftermarketShare` | <15 (40) · 15–30 (60) · 30–50 (75) · ≥50 (90) | `NOT_DISCLOSED` → waived | Cummins: brokerage-estimated ~30% of revenue (not filing-grade) — RESOLVED only if the AR prints the % (§5) |
| IM-009 `fcfYield` | <3 (40) · 3–6 (60) · 6–10 (75) · ≥10 (90) | mid | Cummins strong FCF vs TCI capex cycle (vessels/rakes) ⇒ plausible straddle of 3 and 6 |
| IM-010 `orderGrowth` | <0 (40) · 0–5 (60) · 5–10 (75) · ≥10 (90) | varies | Siemens order intake +20% FY25 (broker summary of filing) ⇒ ≥10 band ✓; Cummins/TCI years vary |
| IM-011 `operatingMargin` | <10 (40) · 10–18 (60) · 18–28 (75) · ≥28 (90) | EPC-thin | TCI EBIT margin ~9–10% ⇒ `<10` band likely ✓; Cummins mid-teens ⇒ 10–18 |
| IM-012 `projectRiskExposure` | <15 (90) · 15–30 (75) · 30–50 (60) · ≥50 (40) | 51.59% — `≥50` only | TCI asset-light services ⇒ `<15` expected ✓ strong straddle; Cummins/Siemens product-heavy ⇒ low bands expected |

IM-007 `bookToBill` (<0.9 / 0.9–1.0 / 1.0–1.1 / ≥1.1) is unscored but still intake-evidenced:
order intake and revenue prints must cohere on both backlog-applicable issuers (audit §1.4).

## 4. Filing-grade requirements (per observation)

Operator-downloaded **primary bytes only** (issuer IR / BSE-NSE filing PDF), audited
**consolidated** statements. Per annual report, the extraction later needs printed locators for:

- P&L + balance sheet denominators: revenue (current + prior year → IM-002), EBITDA,
  operating profit, borrowings with the **decomposition note** (demand loans / other ST /
  current maturities — KEC Note-30 pattern → IM-003), capital employed (→ IM-005);
- cash-flow statement (→ IM-009 numerator);
- order book + order intake prints (→ IM-006, IM-010 with prior-period comparative per
  SD-4, IM-007 coherence);
- segment note + MD&A (→ subsegment/archetype evidence, `revenueMixPct`, IM-008 below);
- project-risk basis prints (contract assets / execution exposure — the locator behind
  KEC's 51.59% → IM-012; record the printed basis per issuer, never an analyst estimate);
- shares outstanding (→ market cap with the R-6 close → IM-004/IM-009 denominators).

**INR basis:** figures are extracted in ₹ crore as printed and converted under the governed
build rule (the §16.547 probe caveat) — no silent unit defaults at intake.

**R-6 BhavCopy (fresh anchor).** For IM-004/IM-009 the price input is an NSE BhavCopy
close **within 7 days of the observation periodEnd** (selectPrice rule, audit §1.2).
The archived KEC anchor (₹511.30 @ 2026-03-30) is probe-only and superseded for live use.
Intake therefore requires, per issuer, NSE daily BhavCopy CSVs (operator-downloaded primary
files, hash-verified per §16.557 pattern) covering windows around each periodEnd —
2023/2024/2025/2026-03-31 for Cummins & TCI; 2023/2024/2025/2026-09-30 for Siemens —
with the anchor trading-day rule recorded in the worksheet at freeze.

## 5. `aftermarketShare` (IM-008) — disclosure expectations & `GOV-WAIVER-03` triggers

IM-008 is ALWAYS-required (D3 status quo, audit §5). Per issuer:

- **Cummins India — expect RESOLVED, verify.** The Distribution Business Unit includes
  aftermarket services, and brokers estimate aftermarket at ~30% of revenue — but that is
  **not filing-grade**. RESOLVED only if an AR/MD&A prints an aftermarket (spares & service)
  revenue share with a locator. If the print is qualitative only → whole-document
  `NOT_DISCLOSED` proof (KEC §16.548/§16.549 pattern) → **GOV-WAIVER-03 trigger**.
- **Siemens Ltd — expect NOT_DISCLOSED; GOV-WAIVER-03 likely.** Services sit nested inside
  the DI/SI/Mobility segments; no clean aftermarket % is expected in print. DERIVED is
  allowed only if the filing itself prints additive components (tagged `DERIVED` with
  formula + page refs, Auto AU-005 precedent) — never an external estimate.
- **TCI — decision point D-INT-1.** A freight/supply-chain services model has no natural
  "aftermarket". Options, PA to rule before download: (a) `GOV-WAIVER-03` tuple for TCI
  (own issuerId/periodEnds, own act — §9.4 point 5); (b) a PA-ruled taxonomy analog
  (e.g. value-added services share) written next to the data; (c) swap TCI for a reserve
  transportation OEM (Jupiter/Titagarh) — but then the backlog-NA path has no genuine case
  in the corpus and the floor's NA element fails. **No proxy % is invented at intake**
  (guardrail §8.1: missing stays missing — fail closed or waived-by-tuple).

`GOV-WAIVER-03`, if needed, mirrors the `-01`/`-02` tuple shape exactly
(`engineId: sector.industrials`, `engineVersion: 3.0.0`, `field: aftermarketShare`,
own `issuerId: IN:CIN:…`, own `periodEnds`, `proxyUsed: false`) under its **own PA act**
with a fresh `rulingRef` — KEC's tuples never match another issuer or later periods.

## 6. Decision points before download

| ID | Decision | Default in this plan |
|---|---|---|
| D-INT-1 | TCI IM-008 treatment (waiver vs PA analog ruling vs issuer swap) | PA ruling required pre-download; plan assumes waiver route (a) is available |
| D-INT-2 | Siemens Sep year-end: periodEnds 2023-09-30…2026-09-30 accepted as observations | Yes — periodEnd is the filing's own audited date; growth/orderGrowth use its printed comparatives |
| D-INT-3 | Include hardened KEC re-cut (+3 obs, FY24–26, under GOV-WAIVER-02) → 15 obs | Optional extension, only after fresh R-6 anchor + KEC carry-over disposition; primary 12 stands alone |
| D-INT-4 | Any primary fails first-read disclosure (esp. IM-008/IM-012) | Swap per reserve table (§2); re-verify floor arithmetic before ordering downloads |

## 7. Intake mechanics

1. Operator downloads the 12 annual reports + BhavCopy window files into
   `G:\W05_Filings\INDUSTRIALS\raw` (manual download per W05 D1/D3; no agent-fetched bytes).
2. Operator manifest CSV (`File, Status, Bytes, SizeMB, SHA256, Source`) — `Source` is the
   primary-source URL/filing reference per file; empty Source fails verification.
3. Dry-run then push on a fresh evidence branch:
   `scripts\push-industrials-intake.ps1 -WhatIf` → `scripts\push-industrials-intake.ps1`
   (branch `evidence/industrials-intake-raw`, bundle
   `evidence/real-issuer/W11-EV-INDUSTRIALS-INTAKE/raw/`). The script verifies every
   manifest row (status/bytes/SHA-256/source) **before** copying, lists every
   missing/mismatched file explicitly, and never substitutes defaults or estimates.
4. Scaffold: `industrials-intake-worksheet.json` (this folder) lists the expected file set;
   hashes/bytes are recorded there only from the verified manifest at intake.
5. Next steps after custody verifies: fail-closed intake checker → two-read extraction →
   corpus freeze → E-06 entry under PA-W11-VER-01 (gate reissue is a separate, sequenced act).

## 8. Expected file set (scaffold)

Annual reports (operator-named at download; worksheet names are the convention):

`IND-CUMMINS-FY23.pdf … FY26.pdf` (4) · `IND-SIEMENS-FY23.pdf … FY26.pdf` (4) ·
`IND-TCI-FY23.pdf … FY26.pdf` (4) — plus per-issuer NSE BhavCopy window CSVs covering the
periodEnds in §4. Exact bytes/hashes come from the operator manifest, never from this plan.
