# W12 Order 12 — owner acceptance of the governed 65-holding identity roster (`2026-12-07`)

**Status: ACCEPTED — owner acceptance act recorded. The 65-holding governed roster is ACCEPTED for runtime use; installation remains unauthorised and unperformed.**
**Scope of acceptance:** `PORTFOLIO_SUBSET` — **65 issuers / 65 securities** (64 `IN:CIN:` + 1 `IN:EQISIN:` `BANKBARODA`), delivered under `IPD-IRR-IDENTITY-EXPORT-MAPPING-2`.
**Delivery and installation basis:** Path A — `PORTFOLIO_SUBSET` with `replace-all` (Order 11, `W12-ORDER11-DELIVERY-SCOPE-AND-INSTALL-STRATEGY-DECISION-2026-12-07.md`).
**Decision authority:** Owner / Sole Principal (single-user personal IIPS), direct session instruction on 2026-12-07.

## 1. What Order 12 is — definition, from the records, not from this session

Two independent repository statements define Order 12, and both agree:

| Source | Statement |
|---|---|
| IPD `docs/integration/W12-ORDER7-SPECIAL-ISSUER-AND-LISTING-RECONCILIATION-2026-12-06.md` §4.5 (commit `d3ed592e…`, IPD `main`) | *"Status `PROPOSED` vs `ELIGIBLE`: IRR `sources.ts` accepts only `ELIGIBLE \| EXCLUDED` (rejects `PROPOSED`). W04 exports `ELIGIBLE` / `ASSESSABLE` for staging only until **owner acceptance (Order 12)**."* |
| IRR `docs/integration/W12-IPD-INTEGRATION-CONTRACT-2026-12-06.md` §5, item **D5** (branch `arena/89059f91-iips-review-recovered` @ `639f4a4f`) | *"**Owner acceptance act** (status flips `PROPOSED` → `ELIGIBLE`/`ASSESSABLE`) — blocks: any runtime use; W04/W06-style re-measurement; W20 effect."* |

The sequencing is fixed by the same contract: **Order 9** comparison → **Order 10** IRR preflight → **Order 11** merge/replace-all selection → **D5 / Order 12** owner acceptance → **D6** runtime installation. Order 12 is therefore the **acceptance act**: it converts the 65-holding roster from `PROPOSED` to accepted. It is **not** an installation and does **not** authorise one.

## 2. Prerequisites — all satisfied, and how each is evidenced

| # | Prerequisite | Result | Evidence (and its provenance class) |
|---|---|---|---|
| P1 | **Order 9** — IPD export vs IRR proposal comparison | **PASS — `0` core identity field diffs across all 65** | Re-verified independently in this session against the exact bytes (method and result in `evidence/w12-order11-12-2026-12-07/02-order9-parity-check.json`): IPD roster `d3ed592e…`/`2274784b…` vs IRR proposal `639f4a4f`/`bb06eead…`, fields `issuerId, legalName, cin, equityIsin, issuerKeyBasis, sector, subSegment, foreignIssuer`. Issuer-ID sets identical (65 = 65); security-ID sets identical (65 = 65). **Read-only, Arena-observed.** |
| P2 | **Order 10** — read-only `provision-identity --preflight` of the real bundle | **PASS** — functional CLI preflight succeeded and the ASK Automotive `seriesVariants: ["B"]` resolution passed | **Owner-reported** (host act, 2026-12-07). Two branch/commit assertions in the Windows wrapper `scripts/Test-W12Order8IrrPreflight.ps1` reflect stale provenance pins; the owner reports these as the only failures and **no script correction is requested**. Not re-run here; this record does not claim an Arena-observed preflight. |
| P3 | **Order 11** — delivery-scope and installation-strategy decision | **DECIDED** — Path A (`PORTFOLIO_SUBSET`, `replace-all`) | `W12-ORDER11-DELIVERY-SCOPE-AND-INSTALL-STRATEGY-DECISION-2026-12-07.md`; `evidence/w12-order11-12-2026-12-07/00-order11-decision.json` |
| P4 | **Handoff identity pinned** | **PASS** | IPD `d3ed592e4fc74a15e77275f5a1703bc90b754aee` (IPD `main` since `ade54a3e…`, PR #269): roster `2274784b…` 38,407 B, listing-map `5bf86195…` 35,896 B, corporate-actions `d6bc14d1…` 70 B, manifest `e5c81b47…` 4,493 B, provisioning report `e01e963c…` 10,598 B, scope list `0f9dd16c…` 845 B/65. Pinned in `evidence/w12-order8-identity-handoff-receipt-2026-12-07/00-receipt.json`. |

## 3. The acceptance act

**The owner accepts the governed 65-holding identity roster as IRR's accepted eligible roster.**

| Element | Accepted value |
|---|---|
| Population | **65 issuers** / **65 securities**; 64 CIN-keyed (63 `L`-prefix + 1 pre-listing `U`-prefix `JPL`) + 1 equity-ISIN-keyed (`BANKBARODA`, `IN:EQISIN:INE028A01039`) |
| Identity bytes of record | IPD `identity/eligible-roster.json` `2274784bece6045a9b9ad943f09a616b0782c527dbae25afd578768ff21a136b` (38,407 B) at `d3ed592e…` |
| Listings of record (NSE) | `identity/listing-map.json` `5bf86195bf3a17c230857e0af7e24a7d9db3078abaf07024bff5e3f53fa65cc2` (35,896 B) — **65 NSE `EQ` listings**, one carrying `seriesVariants: ["B"]` (`ASKAUTOLTD`, broker lineage `ISIN:INE491J01022:B`, ODR `D5`, `BROKER_SERIES_B_VS_GOVERNED_EQ`) |
| Corporate actions of record | `identity/corporate-actions.json` `d6bc14d1b676260bb0f1c2280e62956d3f6a7e07b9b9265a73b49f821185ffcd` (70 B) — **explicitly empty** |
| Status transition | `PROPOSED` → **accepted** (the governing status values in the accepted bytes are `ELIGIBLE`; IRR's loader accepts `ELIGIBLE \| EXCLUDED` and rejects `PROPOSED`) |
| Delivery scope | `PORTFOLIO_SUBSET` (Mapping-2); `FULL_UNIVERSE` not adopted |
| Installation strategy (latent, for a later authorised install) | `replace-all` |

The IRR-side proposal (`docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json`, `bb06eead…`, `approvalState: PROPOSED_PENDING_OWNER_REVIEW`, branch `arena/89059f91-…` @ `639f4a4f`) is **not rewritten by this record**. It stands as the historical proposal; acceptance is recorded here and the accepted bytes of record are the IPD handoff above. Rewriting a proposal artefact to look like an acceptance record would fabricate an audit trail.

## 4. What changes

1. **The roster is accepted.** The 65-holding governed set is no longer `PROPOSED`; further references to it are references to an accepted roster, not a proposal.
2. **`D5` is closed.** The integration contract's D5 (owner acceptance act) is satisfied. Any *future* runtime work on this roster builds on an accepted set rather than a pending one.
3. **`O2` is closed.** The runtime governed identity source is `C:\iips-data\investment\identity` (governed `C:` 65-holding set). `H:` (2,388) is not the runtime source. The subset/population question in `W12-ORDER8-MAPPING2-IDENTITY-HANDOFF-STATUS-2026-12-07.md` is answered by decision, not inferred.
4. **The acceptance is bounded and identity-only** — it does not carry sector, coverage or valuation claims (§6).

## 5. What this record explicitly does **not** do

- **No installation.** `provision-identity --execute` was **not** run and is **not authorised** by Order 12. Nothing was written to `C:\iips-data\investment\identity`, to any scratch data root, or to `H:`. D6 remains open and requires its own explicit authorisation, with rollback.
- **No publication or republish.** No roster, label, manifest or evidence file was published to the host; **O4** (the published set's `rosterLabel` provenance) remains open and unauthorised — no label-only republish was performed.
- **No host access.** No fetch, write or probe against `C:\iips-data` or `H:` was made by this record.
- **No regeneration.** The IPD bundle was not regenerated, recomputed or re-derived; its digests are consumed as published.
- **No scope widening.** No issuer added or removed; the ASK Automotive BSE listing (the 66th listing in the published runtime set) is a separately recorded correction (`W04-D5A-ASK-BSE-VENUE-SELECTION-AND-W15-SUCCESSOR-2026-12-07.md`) and is neither relabelled nor re-scoped here.
- **No status changes elsewhere.** W12 valuation (D1–D3) remains UNDECIDED; W13, W14, W15, W18, W19 and every IID stage are unchanged.

## 6. Limitations carried forward by the acceptance

1. **Sector classification is not accepted.** Sector governance is a separate matter: of the 65, only 5 are owner-approved mappings, 1 is `REL-1 INFY` `Technology`, 4 are explicit `UNCLASSIFIED` (ODR `D3`), and **55 remain `null`/undecided**. Accepting identity membership does not make those rows usable for sector-dependent engine work, and `lint-roster-sectors.ts` / `sectorValidation.ts` still reject them.
2. **The published-set figures remain operator-reported.** 65 issuers / 65→66 listings at the runtime root are owner-reported; this record's Arena-observed content is limited to the IPD bundle bytes and the Order 9 parity comparison.
3. **The Order 10 preflight result is owner-reported** and carries the stale-wrapper-pin caveat in §2/P2. No Arena-observed preflight exists in this repository.
4. **Corporate actions are empty by design** — an explicit empty table, not a missing file; no action is claimed.
5. **Acceptance is not activation.** Nothing reads this roster at runtime as a result of this record; installation (D6) and any runtime probe remain separate, unauthorised steps.

## 7. Next step

The next step in the recorded sequence is **D6 — runtime installation of the accepted roster** under `<IIPS_DATA_DIR>/investment/identity` via the provisioning CLI, `replace-all`, with rollback.

> **Update (2026-12-07/08): D6 was authorised, prepared, and then EXECUTED AND VERIFIED on the host** — the installed
> set is 65 issuers / 65 securities / 66 listings, the only file change being the roster label, which now names the
> accepted lineage (`evidence/w12-d6-2026-12-07/03-d6-completion.json`). The earlier preparation note follows. See
> `W12-D6-RECONCILIATION-AND-INSTALLATION-RUNBOOK-2026-12-07.md` and `evidence/w12-d6-2026-12-07/`. The installation
> source is these accepted bytes **composed** with the separately accepted ASK Automotive BSE listing
> (`IN:BSE:544022:B:EQUITY`), because a bare replace-all would delete an accepted listing; the accepted source itself is
> unchanged. No other order name, step or authorisation requirement is invented by this record.

**Machine-readable record:** `evidence/w12-order11-12-2026-12-07/01-order12-acceptance-record.json`.
