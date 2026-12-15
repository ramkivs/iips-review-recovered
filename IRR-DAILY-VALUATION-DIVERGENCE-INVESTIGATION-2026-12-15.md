# IRR daily-valuation divergence — offline source investigation

**Date:** 2026-12-15
**Scope:** Investigation only. No valuation was repeated, no quote or provider history was requested, no configuration was changed, no service was restarted, no stored value was modified, no code change, merge, or deployment was performed.
**Revisions reviewed:** IRR `b8c10463df8d2da10e2b119dca574b23dbd80018` (PR #826 merge on main); IPD dependency pin `ceb2f72d992a02dd9e7553a485640b32f944fa55` (verified in `frontend/package.json` and `.ci/verify-ipd-pins.mjs` at the IRR revision; IPD source read at that exact ref).
**Caveat:** These findings describe the reviewed revisions. They are not proof of the bytes the owner's running session loaded. `RISK_TIME` remains a separate optional plan, not a dependency of this investigation.

## 1. Owner-reported observation facts (as provided; safe aggregates only)

| Reported fact | Value |
| --- | --- |
| Positions in the affected portfolio row set | 65 |
| Valued / unvalued | 63 valued, 2 unvalued |
| Local IPD boundary during the observation | 65 attempts / 63 served / 0 rate-limited / 2 otherwise unavailable |
| Total label | partial |
| Observation timestamps | differ per row — not a simultaneous snapshot |

What these do **not** establish: provider contact counts, instrument identities, the bytes any registry actually loaded, or the cause of the price difference.

## 2. Source findings (each verified at the pinned revisions)

**Finding 1 — engine inputs come from the stored row; symbol is presentation-only.**
`frontend/server/investment/portfolioValuationTransport.ts` (~L275–300 at `b8c1046`): the route builds `PositionValuationInput` from the stored holding — `rowId`, `companyId`, `securityId`, `quantity`, `storedCurrentPrice`, `storedMarketValue`, `storedWeightPercentage`, `active` — with segment `governedSegment ?? storedRowSegmentFor(storedRowExchange) ?? undefined`. A missing segment is never defaulted (the engine classifies it `IDENTITY_UNRESOLVED`). `symbol`, `isin`, `sourceBroker`, `lineageDigest` flow only into the view skeleton, not into the engine inputs. The comment states the route does not resolve identities; it uses what it was given.
*Not proven:* that the stored tuple (company/security/segment) corresponds to the actual broker instrument at import time.

**Finding 2 — valuation requires canonical identity + quote + GOOD freshness; arithmetic is fixed.**
`frontend/server/investment/positionValuation.ts` at `b8c1046`:
- `validateCanonicalDhanIdentity` (L358) — failure → `IDENTITY_UNRESOLVED`, never valued.
- Freshness gate (L302): `eligible = status.eligibleForUse === true && verdict === 'GOOD'` — anything else → `NOT_VALUED_STALE` / `NOT_VALUED_UNKNOWN` / `NOT_VALUED_UNAVAILABLE` / `NOT_VALUED_STATUS_UNREADABLE`, never promoted.
- Only a qualified observation is valued: `observedMarketValue = round2(quantity × ltp)` (L411), `storedDivergence = round2(|observed − stored|)` (L412), `round2 = Math.round(v×100)/100` (L210). Stored facts are kept separate; divergence is reported, never reconciled away.
*Not proven:* that `GOOD` + exact identity lookup demonstrates real-world issuer identity or corporate-action correctness. Freshness describes age/eligibility under the rule, not the source or a live exchange feed (per the 2026-12-11 observation-source correction overlay).

**Finding 3 — IPD mapping is explicit, fail-closed, and internally consistent.**
IPD at pin `ceb2f72`:
- `src/providers/dhan/dhan_market_data_source.ts` `fetchSnapshot`: the full `(exchangeSegment, isin, series)` path builds a canonical D114 identity and calls `resolveExactIdentity`; segment+isin → `resolveSecurity`; segment only → `resolveListing`; otherwise `resolve(companyId)` where a multi-listing company fails closed (`AMBIGUOUS_MAPPING`). `UNRESOLVED` → `UNRESOLVED_INSTRUMENT`. The request then asks for the **mapped** provider instrument (`mapping.exchangeSegment`, `mapping.dhanSecurityId`).
- `src/providers/dhan/dhan_dto.ts` `selectDhanQuote` (L194–222): selects the returned segment block and the requested security ID; an absent block or absent ID yields `INSTRUMENT_NOT_IN_RESPONSE` — absence is explicit and never defaulted.
- `src/providers/dhan/dhan_instrument_map.ts`: an explicit same-ISIN canonical-series alias path exists (`registerCanonicalSeriesAlias`, ~L134–143, L261–284) with guards — a real registered mapping always wins, an alias cannot be double-registered, and the series comes only from the canonical P04 security ID, never inferred. Inspected as an actual, guarded path — not assumed to be a mismatch or a bypass.
*Not proven:* that the mapping is correct for the reported row, that the alias path was involved at all, or that an internally consistent mapping cannot be attached to the wrong stored row.

**Finding 4 — the response carries more than the daily panel shows; the daily path has no corporate-action layer.**
- Response projection: row identity, observed per-unit `ltp`, observation timestamp, `storedDivergence` are all present on valued rows.
- Daily panel at `b8c1046` (`PortfolioValuationPanel.tsx`): renders symbol (L225), quantity, stored value (L237), observed value (L202), observation time (L205), totals/weights; current-row `ltp` is not rendered (the only `ltp` render is the stale prior observation, L210) and `storedDivergence` is not rendered at all. The panel displays no ISIN/venue proof of the original broker issuer behind the symbol.
- The daily path (`portfolioValuationTransport.ts`, `positionValuation.ts`, panel) contains zero corporate-action references. The corporate-action model with `adjustmentFactor` (never a silent adjustment, never an invented factor) lives in the identity/fundamentals domain (`iips-platform/src/investment/identity/corporateActions.ts`) used by the company-assessment (W-33) side — a different path. Do not assume W-33's corporate-action controls apply to this daily-valuation path.

**Finding 5 — historical qualification candidate exists; it is historical and non-authoritative.**
A local historical qualification manifest reportedly contains a candidate for the displayed symbol key, with an issuer/listing and provider mapping. The symbol key was deliberately withheld from this handoff, so **no lookup against it was performed** and no match/mismatch is asserted. The owner-local identity data domain (`${IIPS_DATA_DIR}/investment/identity/` — eligible roster / listing map / corporate actions, per `iips-platform/src/investment/identity/sources.ts` L10–12, L1080–1082) is **NOT AVAILABLE** in this sandbox. A manifest on disk does not prove what the running session used, and a historical candidate does not prove what mapping the current session actually applied.

## 3. Artifact availability

| Artifact | Status |
| --- | --- |
| Owner-local retained capture / saved result / observation time / revision evidence | **NOT AVAILABLE** (owner-local; never to be recreated by a market-data request) |
| Original broker import evidence for the reported row | **NOT AVAILABLE** in this sandbox |
| Owner-local identity/qualification data domain | **NOT AVAILABLE** in this sandbox |
| Per-unit quote from an already-retained response (for arithmetic reconciliation) | **NOT AVAILABLE** here (no valuation repeat authorized) |
| Independent dated exchange / provider-master records for cross-check | **NOT AVAILABLE** — network egress limited to GitHub/npm/PyPI; no market-data or exchange host is reachable, and none was contacted |
| Source at IRR `b8c1046` / IPD `ceb2f72` | Reviewed (see §2) |

Absent artifacts were recorded as NOT AVAILABLE; none was created.

## 4. Classification

**`INCONCLUSIVE`** (exactly one of the five working classifications).

Rationale: the source review verified all five reported findings at the pinned revisions, and the reviewed code is internally consistent and fail-closed at each gate (identity → freshness → arithmetic; exact-identity mapping → mapped request → explicit absence). Source review alone cannot determine which cause explains the reported difference: it cannot see the owner-local stored-versus-observed pair, the import-time provenance of the stored tuple, any corporate action between the stored revision and the observation time, the provider session's actually-loaded mapping, or the arithmetic over the actual retained numbers. Multiple causes (identity/mapping association, units/corporate action, arithmetic/projection, genuine market movement) remain possible, and absence of a defect in source is not evidence that the difference is explained. Absence of evidence is not proof of correctness.

No defect was established at the reviewed revisions, so the conditional fix follow-up is **not triggered**: no narrow IRR/IPD fix, no test additions, no PR, no merge, no deployment. If a later owner-local comparison (steps 1–5 of the handoff: preserved result/capture/revision evidence; row provenance field-by-field; mapping trace without price requests; calculation reconciliation from already-retained data; corporate-action/timing review) establishes an actual defect, the follow-up scope in the handoff applies — a narrow fix at the responsible boundary, fail-closed safeguards preserved, fictional instruments in tests, and any new discrepancy warning or withholding policy routed to the owner as a product decision.

## 5. Explicit non-actions

No valuation repeat; no quote, provider-history, or raw-capture request; no trading; no holdings modification; no configuration change; no restart; no install; no cache clearing; no stored-value manipulation; no relaxation of freshness/identity rules; no automatic retries enabled; no code changes; no commit, merge, or deployment; no vendor or exchange contact. `RISK_TIME` untouched.

## 6. Later clarification (recorded 2026-12-15)

The stored figure referenced in §1 was **test data**, and the intended resolution was subsequently confirmed. This addendum records that clarification for completeness only: the investigation above is **not reopened**, its `INCONCLUSIVE` classification and its findings stand as written, and no valuation, quote, provider-history, or capture request was made in connection with this clarification. The matter remains **parked**.
