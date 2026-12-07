# W12 Order 11 — delivery-scope and installation-strategy decision (`2026-12-07`)

**Status: DECIDED — owner decision recorded; nothing is installed, published or republished by this record.**
**Decision:** **Path A — `PORTFOLIO_SUBSET` (65 holdings) with the `replace-all` installation strategy.**
**Decision authority:** Owner / Sole Principal (single-user personal IIPS), direct session instruction on 2026-12-07.
**Recorded by:** Arena agent session, IRR branch `arena/13e35632-iips-review-recovered`.

## 1. What Order 11 is

The order series is defined by the IPD-side source of truth, not by this repository:

- `docs/integration/W12-W04-MAPPING-2-AND-DELIVERY-SCOPE-CONTRACT-2026-12-06.md` §4 (IPD, `d3ed592e…`, merged to IPD `main` at `ade54a3e…`): *"Exact merge vs replace-all selection remains in **Order 11** after Order 9 comparison and Order 10 IRR preflight."*
- The same document's delivery-scope table defines the two candidate scopes: `FULL_UNIVERSE` (2,388 issuers; 64 `IN:CIN:` + 2,324 `IN:EQISIN:`) and `PORTFOLIO_SUBSET` (65 issuers; 64 `IN:CIN:` + 1 `IN:EQISIN:` `BANKBARODA`).

Order 11 therefore selects **between two scopes and between two installation strategies**. It does not itself install, publish or flip any acceptance status.

## 2. The decision

| Element | Decision |
|---|---|
| Delivery scope | **`PORTFOLIO_SUBSET` — 65 active holdings** (`IPD-IRR-IDENTITY-EXPORT-MAPPING-2`) |
| Installation strategy (for whenever installation is authorised) | **`replace-all`** — the governed identity root is replaced wholesale by the accepted 65-holding set; no incremental merge of the handoff into the existing set |
| Runtime governed identity root (O2) | `C:\iips-data\investment\identity` — the governed `C:` 65-holding set is the set IRR's runtime reads; `H:` is **not** the runtime source |
| Rejected alternative | `FULL_UNIVERSE` (2,388) — not adopted for this decision; it remains a defined Mapping-2 mode that has never been materialised as an export |

## 3. Why `replace-all` (evidence basis, not preference)

1. **Merge is mechanically refused, not merely discouraged.** IRR `mergeIdentitySourceSets` (`identity/provision.ts`) refuses even *identical* duplicate records across multiple `--source` directories (`DUPLICATE_ISSUER_RECORD` / `DUPLICATE_SECURITY_RECORD` / `DUPLICATE_LISTING_RECORD`) — recorded verbatim in the Mapping-2 contract §4 under *"Merge / Installation Interaction with IRR `provision-identity`"*.
2. **The handoff overlaps the existing real-issuer bundles.** `PORTFOLIO_SUBSET` contains `INFY` (`INE009A01021`), which is already carried by the `REL-1` real-issuer bundle (`IN:CIN:L85110KA1981PLC013115`, `Infosys Limited`, `Technology`). A merge of the 65-set alongside that bundle is a duplicate-record refusal by construction.
3. **The contract recommends the subset as the primary handoff.** Contract §4: *"`PORTFOLIO_SUBSET` (65 holdings) is the recommended primary W12 portfolio handoff for Order 8 … while reproducing `REL-1` `INFY` field-for-field."*
4. **`replace-all` keeps the governed set single-authored.** The accepted bytes then come from exactly one artefact (the IPD Order-8 handoff, pinned digest-for-digest in `evidence/w12-order8-identity-handoff-receipt-2026-12-07/`), instead of a runtime set composed from several sources whose relationship is not defined in this repository.

## 4. What this decision does **not** do

- **No installation.** `provision-identity --execute` was **not** run; nothing was written to `C:\iips-data\investment\identity` or any other data root by this record. Installation is a separate, host-side act requiring its own explicit authorisation.
- **No publication.** No roster, label, manifest or evidence file was published or republished. **O4** (the published set's `rosterLabel` naming `ask-bse-candidate` instead of the handoff lineage) remains open and unauthorised.
- **No `H:` change.** The `H:` runtime roster (2,388) was not modified, verified or re-keyed.
- **No status flip.** Acceptance of the roster is a distinct act (see `W12-ORDER12-GOVERNED-ROSTER-ACCEPTANCE-2026-12-07.md`); Order 11 selects scope and strategy only.
- **No scope widening.** No issuer, sector, exchange or corporate action is added; W12 valuation (D1–D3) remains UNDECIDED.
- **No new order names or authorisation requirements are created by this record.** It records the owner's selection among alternatives that the IPD contract already defined.

## 5. Consequences that follow from the decision

1. The handoff of record is the IPD `PORTFOLIO_SUBSET` bundle at `d3ed592e4fc74a15e77275f5a1703bc90b754aee` (IPD `main` since `ade54a3e5fae883103362b3bbcd49df27a8b9610`): `identity/eligible-roster.json` `2274784b…` (38,407 B, 65 issuers / 65 securities), `identity/listing-map.json` `5bf86195…` (35,896 B, 65 entries, one `seriesVariants`), `identity/corporate-actions.json` `d6bc14d1…` (70 B, zero actions).
2. The relationship between the 65-holding governed set and any larger runtime roster is now **resolved by decision**: `C:` is the runtime governed source; a larger `H:` roster is not the runtime source and is not to be reconciled into it.
3. A future installation, if authorised, is a **wholesale replacement** of the governed identity root with the accepted 65-set — and must carry rollback, as the integration contract's D6 already requires.

**Machine-readable record:** `evidence/w12-order11-12-2026-12-07/00-order11-decision.json`.
