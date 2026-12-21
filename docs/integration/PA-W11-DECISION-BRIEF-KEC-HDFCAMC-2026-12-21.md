# PA-W11 Decision Brief — KEC International (Industrials v2.0.0) & HDFC AMC (Capital Markets v3.0.0)

**Status: PROPOSED — pending PA act. Nothing in this brief is ratified.**
Prepared 2026-12-21. Evidence bases: WI8 bundle + `delta-v2.json` (KEC); `W11-EV-CAPITAL-MARKETS-INTAKE/hdfcamc-extraction.json` (HDFC AMC). Tracker §§16.545–16.555.

Each item states the gate/field, the recommended ruling, why, and the fallback if the recommendation is not adopted. Until a PA act is recorded, every item below remains **fail-closed** exactly as the evidence records state.

---

## 1. KEC aftermarket share — `IN_AFTERMARKET_SHARE_PCT`

- **Recommended:** grant a **bounded waiver/exception** (dated, scope-limited, in the RD-02 precedent form), or keep fail-closed if no waiver is granted.
- **Why:** verified `NOT_DISCLOSED` across the full 21-page locator set (FY24–FY26 ARs grepped in-repo; §16.549). The figure does not exist in public filings; fabricating or proxying it is prohibited. v2.0.0 allows no NOT_APPLICABLE path for this field (PA-B4-NA-GUARD covers `backlog` only).
- **Fallback:** KEC remains `NOT_QUALIFIED` on this field; no scoring under v2.0.0.
- **If waived, the waiver should state:** the field's treatment in the quality pillar (exclusion + renormalisation vs neutral), the issuer/period scope, and expiry/review.

## 2. KEC "current investments" — W07 cash-side component

- **Recommended:** allow a **schema exception / cash-line mapping** for issuers presenting no separate current-investments row.
- **Why:** KEC's consolidated balance sheet presents no current-investments line at all (bundle-verified); its liquid balances sit in "bank balances other than cash and cash equivalents" / other financial assets. The W07 cash side (Option B, 2026-11-08) requires PRESENT for cash + current investments; a declared nil counts as zero on the debt side but blocks on the cash side — so `evEbitda` is `DERIVATION_BLOCKED` in the evidenced state even with prices present (probe §16.551). Ind AS / EPC balance sheets do not always break out this line.
- **Guardrail:** zero-fill remains prohibited unless explicitly mapped (bound nil with correct BS class, or an enumerated substitute component). Sub-options for the PA: (a) accept bound-nil on the cash side for no-line filers; (b) admit "bank balances other than cash equivalents" into the cash-side component set for such issuers.
- **Fallback:** `evEbitda` unresolvable for no-line issuers as a class.

## 3. KEC order-intake basis — `PA-PH-A-11`

- **Recommended:** **accept as-is with a written caveat**, after one optional investor-presentation check.
- **Why:** AR corpus exhausted — 12 `cancel` hits corpus-wide, all guarantee/nomination boilerplate (§16.550); intake figures are presented with no gross/net definition. Roll-forward coherence (~3%/yr gaps) supports the printed intake series arithmetically but cannot prove the basis.
- **Fallback:** `orderGrowth` remains provisional arithmetic on asserted intake; qualification evidence incomplete on this field.

## 4. KEC Saudi JV — EV bridge / `L-036`

- **Recommended:** **confirm Ind AS 111 joint-operation treatment** — Al-Sharif JV (51.10%) and project JVs sit outside `L-036`; `L-036` stays at 0.0 cr.
- **Why:** Note 50(a)/49(a): legal-form JVs "not jointly controlled" → proportionately consolidated; their debt/cash share already sits in consolidated lines. No equity-accounted carrying values appear anywhere in the four ARs (§16.550 scan, incl. the Swallow Associates LLP shareholder-register clarification).
- **Fallback:** none needed operationally — confirmation only; EV arithmetic is unaffected either way (their share is already in consolidated debt/cash).

## 5. HDFC AMC net inflows — `CM_NET_FLOWS` (CM-008)

- **Recommended:** **reject AMFI substitution; keep fail-closed** — or run a parallel issuer track (e.g. NAM India) for flow coverage.
- **Why:** full-PDF sweep (316pp, wide keyword net; `hdfcamc_fy26_flows_and_fy24_audit.json`): issuer-level net inflows appear nowhere — only industry flows (₹7.4L cr FY26, pp.58–59), SIP prose, and accounting-policy inflow/outflow boilerplate. AMFI sales/redemption-derived flows are a different evidence class than filing disclosure.
- **Fallback:** CM-008 unexercised by this corpus; freeze (when proposed) must either carry the gap explicitly or await a flow-disclosing issuer.

## 6. HDFC AMC cost-to-income — `CM_COST_TO_INCOME_PCT` (CM-004)

- **Recommended:** **lock the calibration-owner formula**: cost-to-income = 100 × (employee benefits + other expenses + fees & commission) ÷ revenue from operations (excl. finance costs and D&A), with ESOP/PSU and CSR included as reported inside those lines.
- **Why:** no verbatim formula exists in the FY26 AR (0 hits full-PDF; MD&A ratios table carries no C/I line). Locked-formula values: FY24 24.10%, FY25 20.13%, FY26 19.94%. Sensitivities retained in the extraction record: incl-D&A 26.12%/21.80%/21.70% (closer to the issuer's 77.98% operating-margin-implied load); ex-ESOP/PSU charge 19.48%/18.26% (FY25/FY26; charges ₹22.49 cr / ₹69.22 cr verified).
- **Fallback:** CM-004 read remains definition-sensitive (±~2pts across variants) until locked.

---

## Requested PA actions

1. Rule on items 1–4 (KEC) and 5–6 (HDFC AMC) above; record instrument numbers and any bounds/expiries.
2. On ruling, the affected evidence records (`delta-v2.json`, `hdfcamc-extraction.json`) will be re-pointed at the instruments and the fail-closed postures lifted field-by-field — nothing moves before that.
3. Corpus freeze for HDFC AMC remains a separate subsequent act under PA-W11-VER-01 Gate Rev 7.

---

## Rulings recorded 2026-12-21 (operator-transmitted PA selections)

| Item | Selection | Effect |
|---|---|---|
| KEC-1 (aftermarket) | **WAIVER_GRANTED** | Bounded waiver at qualification layer; raw evidence unchanged. Implementation (waiver mechanism in profile/scorer + tests) is follow-on engineering — KEC does not qualify until implemented. |
| KEC-2 (cash-side) | **A_BOUND_NIL** | Bound nil (correct BS class) counts as zero on W07 cash side for no-line issuers; zero-fill otherwise prohibited. Requires capitalStructure Option B amendment. |
| KEC-3 (intake basis) | **ACCEPT_WITH_CAVEAT** | Asserted intake accepted for `IN_ORDER_GROWTH_YOY_PCT` with written caveat. Effective on record. |
| KEC-4 (Al-Sharif JV) | **CONFIRMED_OUTSIDE_L036** | Ind AS 111 joint-operation treatment confirmed; L-036 stays 0.0. Effective on record. |
| AMC-1 (net inflows) | **FAIL_CLOSED_NO_AMFI_PROXY** | AMFI substitution rejected; no NAM India parallel track; CM-008 unresolved for this corpus. Effective on record. |
| AMC-2 (cost-to-income) | **EX_DA_PRIMARY** | Formula locked ex-D&A, ESOP/CSR as reported. Canonical: FY24 24.10% / FY25 20.13% / FY26 19.94%. Effective on record. |
| AMC-3 (HDFC AMC freeze) | **DEFER_UNTIL_AMC_1_2** | Freeze not approved now; requires fresh subsequent PA act with the CM-008 gap carried explicitly. Corpus remains NOT_ASSEMBLED. |

Evidence records re-pointed (`delta-v2.json` status `RULED_PENDING_IMPLEMENTATION_KEC1_KEC2`; `hdfcamc-extraction.json` rulings block). Instrument numbering to be assigned by the PA secretariat if required.
