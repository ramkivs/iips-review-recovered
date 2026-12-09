# W12 Order-8 / Mapping-2 — identity handoff: what exists, what is verified, what is outstanding

**Date:** 2026-12-07 · **Corrected:** 2026-12-07T17:45Z · **Updated:** 2026-12-07T18:24Z (Order 11 decided; Order 12 acceptance recorded) · **Repository:** IRR `ramkivs/iips-review-recovered` · **Base:** `main@ffe215a` + this branch (PR #713)
**Subject:** the three-file, 65-holding identity handoff dated 2026-12-06, and the workstream label it is referred to by
(`W12 Order-8`, `Mapping-2`).

> **Correction notice (2026-12-07T17:45Z).** This record previously asserted that the W12 Order-8 / Mapping-2
> workstream "has no repository definition" and that the handoff bundle "is not deposited, so its bytes are
> unverified", and pinned that absence in `identityHandoffRequirements.test.ts`. Both claims were wrong. The
> bundle is preserved in the IPD repository and was read-only verified today; the IPD-side Mapping-2 definition
> exists and is linked below. The earlier text is superseded by this version and by tracker §16.401; it is retained
> in git history (`71dc16f`) and in tracker §16.400, which is likewise corrected there. What did **not** change:
> nothing in this record executes, installs or activates anything, and all W12/IID statuses are unchanged.

> **Order 11 / Order 12 update (2026-12-07T18:24Z).** The two owner acts downstream of this handoff are now recorded.
> **Order 11 — DECIDED:** Path A, `PORTFOLIO_SUBSET` (65 holdings) with the `replace-all` installation strategy; the
> runtime governed identity source is the governed `C:\iips-data\investment\identity` set (O2 closed). See
> `W12-ORDER11-DELIVERY-SCOPE-AND-INSTALL-STRATEGY-DECISION-2026-12-07.md`.
> **Order 12 — ACCEPTED:** the owner acceptance act on the governed 65-holding roster (`PROPOSED` → accepted;
> integration-contract D5 closed). See `W12-ORDER12-GOVERNED-ROSTER-ACCEPTANCE-2026-12-07.md`; machine-readable
> records in `evidence/w12-order11-12-2026-12-07/`. **Nothing was installed, published or republished**, no host
> path was touched, and O4 remains open — acceptance is not installation and not activation.

---

## 1. What was searched for, and what the repositories actually contain

| Sought | Found in this repository? | Found in IPD (`ramkivs/iips-production-market-data`)? | Trace |
|---|---|---|---|
| The **handoff bundle** `w12-order8-identity-handoff-2026-12-06` (three files + manifest + report) | **No — and deliberately so** | **Yes** | IPD commit **`d3ed592e4fc74a15e77275f5a1703bc90b754aee`** (2026-12-06T16:50:20Z, parent `d3a4e200c7a4…`), path `evidence/integration/w12-order8-identity-handoff-2026-12-06/`. IPD PR #269 merged it to IPD `main` at **`ade54a3e5fae883103362b3bbcd49df27a8b9610`** on 2026-12-07T17:40:53Z. IRR records **receipt** only (`evidence/w12-order8-identity-handoff-receipt-2026-12-07/`); IRR does not copy or recreate the bundle (repository boundaries) |
| A definition, requirement list or acceptance criteria for **Mapping-2** (`IPD-IRR-IDENTITY-EXPORT-MAPPING-2`) | No — IRR is the consumer | **Yes** | IPD `docs/integration/W12-W04-MAPPING-2-AND-DELIVERY-SCOPE-CONTRACT-2026-12-06.md`; implementation `src/identity/irr_identity_source_export.ts` (`IPD_IRR_IDENTITY_SOURCE_EXPORT_V1`, mapping `IPD-IRR-IDENTITY-EXPORT-MAPPING-2`); CLI `scripts/provision-irr-identity-sources.mjs` (`--mapping-version`); fail-closed refusals incl. `MAPPING_2_REQUIRED` for Mapping-1. The governed overlay (`w12_governed_overlay_65.json`, `3621fead…`) and the three supplements (issuer-key `8546bd8f…`, sector `e01f2974…`, listing-variant `2845f552…`, 1 entry: ASKAUTOLTD `seriesVariants: ["B"]`) are its inputs |
| A definition of **W12 Order-8** as an order | No | **Yes, as IPD order 8** | IPD commit `d3ed592e…` message: "w12(order-8): add listing-variant supplement to Mapping-2 & publish 65-holding handoff"; Order-7 (`d3a4e200c7a4…`, PR #269 branch) reconciled 6 special issuers; Orders 5–6 (`88d0a2afdf…`) added Mapping-2; Orders 1–4 (`c961085618…`) published the W12 governed overlay and ODR. The IPD-side W12 order series is c9610856 → 88d0a2af → d3a4e200 → d3ed592e (each merged via PR #269 on 2026-12-07) |
| A definition of **W12 Order-8** in IRR | **No** — IRR has no order register | n/a | The IRR register item "W12" is the valuation-methodology workstream (`W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md`; tracker §16.330 records the design with D1–D3 UNDECIDED), which has no identity-handoff content. This remains true and unchanged |
| The predecessor order label | **Yes, as provenance** | **Yes** | The manifest's roster label names `w12-order8-identity-handoff-2026-12-06` and binds all supplement digests; IRR's local proposal file matches the manifest's embedded `proposalSha256` (`bb06eead…`) |
| *Order 7* | **Yes, as a cross-reference** | IPD-side primary | `W04-D5A-…-2026-12-07.md` §1 calls the `seriesVariants` restoration (PR #708, `cb6596d`) "W12 Order 7" |

**Finding (corrected).** The bundle exists, is preserved in IPD, and is read-only verifiable; IRR holds a receipt of
it, not its bytes. Mapping-2 is defined and implemented on the IPD side. What IRR genuinely lacks is any local
definition, requirement register entry or acceptance record for the handoff — the correct statement is narrower than
the one it replaces: **nothing in this repository defines acceptance criteria for the handoff**, not "the workstream
has no repository definition anywhere". The requirement set in §2 still binds any three-file handoff, and the handoff
itself is now named exactly (commit, path, digests, scope, status) instead of being unnameable.

## 2. The requirements that do exist and bind a three-file handoff

| # | Requirement | Source of the rule | Checkable from repository bytes? |
|---|---|---|---|
| R1 | The set is exactly three files, `eligible-roster.json`, `listing-map.json`, `corporate-actions.json` | `src/investment/identity/sources.ts` `IDENTITY_FILE_NAMES` | **Yes** (against the stand-in; against the handoff via the pinned digests + IPD bytes) |
| R2 | Each file declares the identity schema version | `sources.ts` `SOURCE_SCHEMA_MISMATCH`; `types.ts` `IDENTITY_SCHEMA` | **Yes** |
| R3 | The roster is operator-supplied and its label never classifies the set as a synthetic fixture | `provision.ts` `COMPOSED_LABEL_UNSAFE`, `SYNTHETIC_FIXTURE`; IID-O1 §8 | **Yes** |
| R4 | One security per ISIN; an ISIN claimed for two securities is refused | `provision.ts` `CONFLICTING_ISIN_CLAIM`, `DUPLICATE_SECURITY_RECORD` | **Yes** |
| R5 | No duplicate issuer, security, listing or corporate-action record | `provision.ts` `DUPLICATE_*_RECORD` | **Yes** |
| R6 | Every listing's exchange+series pair is admitted by the closed W04 D4-c sets (NSE `EQ, BE, BZ, N1, W1, SM, IT, MT`; BSE `A, B`, `EQ` grandfathered only) | `src/investment/contracts/ids.ts` `isListingSeriesForExchange`; `sources.ts` `SERIES_NOT_VALID_FOR_EXCHANGE` | **Yes** |
| R7 | Referential integrity: every listing names an issuer and security the roster carries; every security names a roster issuer | `provision.ts` `MISSING_IDENTITY`, `STALE_REFERENCE` | **Yes** |
| R8 | Installation puts exactly three files at `<dataRoot>/investment/identity`, reports `PUBLISHED`, and the target holds exactly three files | IID Stage-2 evidence (`IID-STAGE2-WINDOWS-HOST-PROVISION-EVIDENCE-2026-11-14.md` checks 34/42) | Host only |
| R9 | Population is the owner's decision; adding issuers is the owner's act, not an automatic refresh | IID-O1 §3.3, §7.3 | Process, not mechanical |
| R10 | A governed set contains no synthetic fixture | IID-O1 §8; `provision.ts` `SYNTHETIC_FIXTURE` | **Yes** |
| R11 | The corporate-action table is the table of record; an empty table means "no action claimed", not "no action checked" | `provision.ts` disclosure; `corporateActions.ts` | **Yes** |

## 3. Verification of the 2026-12-06 handoff against those requirements

### 3.1 Byte-level: VERIFIED read-only at the source commit — not vendored

The bundle is **not** in this repository, by design. Its bytes were read-only verified on 2026-12-07 at IPD ref
`d3ed592e4fc74a15e77275f5a1703bc90b754aee` and re-verified at IPD `main` (`ade54a3e5fae…`, PR #269 merge
2026-12-07T17:40:53Z): every SHA-256 and byte length below reproduces, and matches the manifest's own digest tables.

| Fact | Value | Evidence |
|---|---|---|
| Source commit | `d3ed592e4fc74a15e77275f5a1703bc90b754aee` (parent `d3a4e200c7a4…`) | IPD git |
| Manifest | `IPD_W12_ORDER8_IDENTITY_HANDOFF_MANIFEST_V1`, generated 2026-12-06; sha256 `e5c81b47079c203cbbd31c91d3f9479e4708c82980cb894dc500660d7d317c12`, 4,493 bytes | fetched + recomputed |
| `identity/eligible-roster.json` | sha256 `2274784bece6045a9b9ad943f09a616b0782c527dbae25afd578768ff21a136b`, 38,407 bytes; 65 issuers / 65 securities; `IIPS_INVESTMENT_IDENTITY_V1` | fetched + recomputed; matches manifest `handoffFiles` |
| `identity/listing-map.json` | sha256 `5bf86195bf3a17c230857e0af7e24a7d9db3078abaf07024bff5e3f53fa65cc2`, 35,896 bytes; 65 entries; 1 entry with `seriesVariants` | fetched + recomputed; matches manifest |
| `identity/corporate-actions.json` | sha256 `d6bc14d1b676260bb0f1c2280e62956d3f6a7e07b9b9265a73b49f821185ffcd`, 70 bytes; zero actions | fetched + recomputed; matches manifest |
| Supporting files | `provisioning-report.json` sha256 `e01e963c…` (10,598 bytes; `result: PASS`, 0 refusals, 0 incomplete, identity files produced); `scope-65-isins.txt` sha256 `0f9dd16c…` (845 bytes, 65 ISINs); IPD README sha256 `57f52612…` (2,899 bytes) | fetched + recomputed; matches manifest |
| Delivery scope / status | **`PORTFOLIO_SUBSET`, 65 holdings**; **`STAGED_FOR_IRR_PREFLIGHT_NOT_INSTALLED`** | manifest fields `deliveryScope`, `holdingCount`, `status` |
| Issuer key basis | 64 CIN-keyed + 1 equity-ISIN-keyed (Bank of Baroda `IN:EQISIN:INE028A01039`) | manifest `issuerKeySupplement`; `provisioning-report.json` `issuers`; consistent with `evidence/governed-issuer-key-basis-2026-12-07/` |
| IRR proposal binding | `arena/89059f91-iips-review-recovered` @ `639f4a4f…`, proposal sha256 `bb06eead…`, 0 core identity field diffs — **recomputed locally and matching** | manifest `irrProposalReference`; local file |
| Receipt artefact | `evidence/w12-order8-identity-handoff-receipt-2026-12-07/` (`00-receipt.json`, `README.md`) | committed in this change |

**Boundary.** Receipt ≠ preflight ≠ installation ≠ runtime acceptance. `provision-identity --preflight` has **not**
been run against these bytes; nothing was installed; no runtime acceptance is rendered; no activation happened. The
IPD manifest itself records that loader validation, preflight, `--execute`, installation, `--verify-only`, runtime
probes and activation were not executed. Any of those is a separate, authorised act, and none is authorised by this
record.

### 3.2 What *is* verified, and by what

| Fact | Value | Evidence |
|---|---|---|
| Population as published | **65 issuers / 65 securities / 65 listings**, 0 corporate actions, before the ASK correction; **66 listings** after | operator-reported `--execute` and `--verify-only --probe` transcripts, 2026-12-07; handoff manifest `handoffFiles` |
| Issuer key basis | **64 CIN-keyed, 1 equity-ISIN-keyed** (Bank of Baroda `IN:EQISIN:INE028A01039`) | `evidence/governed-issuer-key-basis-2026-12-07/`; manifest |
| Security population | 65 ISINs, **identical** to the W15 65-holding population | `tests/investment/governedIssuerKeyBasis.test.ts` |
| Self-consistency | 131/131 declared identifiers resolve, 0 unresolved, 0 issuer-key conflicts | probe transcript; `W04-D5A-…-2026-12-07.md` §4c |
| Requirement checklist is executable | R1–R7, R10, R11 run as assertions against a three-file set | `tests/investment/identityHandoffRequirements.test.ts` (8 tests) |
| Handoff bytes and digests | Pinned above and in the receipt | this section; `evidence/w12-order8-identity-handoff-receipt-2026-12-07/` |

**The checklist passing on the stand-in is not evidence about the handoff.** The suite runs against the W15
successor's `identity-sources/`, which is a reconstruction that deliberately uses `reconstructed-*` file names and is
therefore **not installable as a handoff at all** (R1). Its value is that the requirement set is now executable and
regression-tested. The handoff's own bytes are pinned by digest in the receipt; pointing the checklist at them is
exactly what an authorised `--preflight` (§5) would do without writing anything.

### 3.3 What the ASK BSE correction changed about the handoff — and what it did not

The correction appended one listing (`IN:BSE:544022:B:EQUITY`) to the published set. It added no issuer, no security
and no corporate action, and it removed nothing (record §4c, byte comparison evidence). The 65-holding handoff is a
population statement, and the correction did not change the population — it changed one security's listing coverage.
That is the whole of the relationship between the two pieces of work, and it is not a completion claim for either.

## 4. Complete, outstanding, blocked

### Complete

1. **The requirement set now exists and is executable** — eleven requirements R1–R11 with their sources, of which the
   nine mechanical ones are asserted by a committed suite (R1–R7, R10, R11; R8 is host-only, R9 is a process rule).
2. **The handoff is identified exactly** — preserved in IPD at `d3ed592e…`, on IPD `main` since the PR #269 merge
   (`ade54a3e5fae…`, 2026-12-07T17:40:53Z); manifest and three-file digests verified read-only and pinned in the
   receipt evidence; IRR records receipt only and does not vendor the bundle.
3. **Its relationship to the correction is recorded** (§3.3), including what the correction did *not* touch.
4. **Its provenance is recorded**: operator-reported for the published-set figures; read-only verified for the IPD
   bundle bytes and digests.

### Outstanding

| # | Item | Why it is outstanding |
|---|---|---|
| O2 | ~~Decide which set IRR's runtime reads~~ **RESOLVED 2026-12-07 — the governed `C:` set (65)** | Owner decision, recorded in the Order 11 decision and in the Order 12 acceptance record: the runtime governed identity source is `C:\iips-data\investment\identity`; `H:` (2,388) is **not** the runtime source and is not reconciled into it. The subset/population question is answered by decision, not inferred. `FULL_UNIVERSE` remains a defined Mapping-2 mode that was never materialised as an export |
| O3 | ~~Write down the W12 Order-8 / Mapping-2 requirement set~~ **ANSWERED** | The requirement set exists on the IPD side and is linked in §1: the Mapping-2 contract (`W12-W04-MAPPING-2-AND-DELIVERY-SCOPE-CONTRACT-2026-12-06.md`), the `IPD_IRR_IDENTITY_SOURCE_EXPORT_V1` implementation and the provisioning CLI. IRR has no local definition, and this record now states that precisely |
| O4 | **Restore the handoff's provenance in the published set** (`rosterLabel` names `ask-bse-candidate` today) | A label-only republish, impact documented, **not executed** — no host write is authorised by this record |

O1 (deposit the bundle / digests under IRR `evidence/`) is **closed**: the bundle is deposited in IPD, where it
belongs, and IRR holds a receipt (`evidence/w12-order8-identity-handoff-receipt-2026-12-07/`). Depositing a copy
here would duplicate the authority artefact and is not done.

### Blocked, and on what

- ~~**Authorised preflight.**~~ **Completed 2026-12-07 — owner-reported.** The read-only `provision-identity --preflight`
  was executed on the host against the real bundle: the functional CLI preflight passed and the ASK Automotive
  `seriesVariants: ["B"]` resolution passed. Two branch/commit assertions in `scripts/Test-W12Order8IrrPreflight.ps1`
  reflect stale provenance pins; the owner reports these as the only failures and requests no script correction. The
  result is recorded as **operator-reported** — no Arena-observed preflight exists in this repository.
- ~~**Owner decision.**~~ **Made 2026-12-07.** O2 is resolved (§4 table) and the acceptance act is recorded; nothing
  downstream is scoped away any more, except that installation (D6) remains unauthorised.

## 5. Next step

1. ~~Owner decision on O2~~ — **done (2026-12-07):** the governed `C:` 65-holding set is the runtime source.
2. ~~Read-only preflight~~ — **done (2026-12-07, owner-reported):** functional CLI preflight and the ASK
   `seriesVariants: ["B"]` resolution passed.
3. ~~Merge vs replace-all selection~~ — **done (Order 11):** `replace-all`.
4. ~~Owner acceptance act~~ — **done (Order 12):** the 65-holding roster is accepted.
5. **Integration-contract `D6` — runtime installation of the accepted roster**, `replace-all`, with rollback:
   **EXECUTED AND VERIFIED** (host evidence `d6-20261208-003623`; 65 issuers / 65 securities / 66 listings,
   17/17 semantic checks, only the roster label changed). The install source was the accepted bytes composed with the
   separately accepted ASK BSE listing, so nothing accepted was deleted. See
   `W12-D6-RECONCILIATION-AND-INSTALLATION-RUNBOOK-2026-12-07.md` §9 and
   `evidence/w12-d6-2026-12-07/03-d6-completion.json`; no other order name or authorisation requirement is invented here.
6. **O4 stays closed until explicitly authorised.** No republish, no host write.

No W12 valuation status, no W13/W14/W15 status, and no IID stage status is changed by this record. Receipt means
IRR can now name the exact bytes it would consume — no more, no less.
