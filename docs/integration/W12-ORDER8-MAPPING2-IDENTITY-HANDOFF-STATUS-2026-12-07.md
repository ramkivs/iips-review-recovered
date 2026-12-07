# W12 Order-8 / Mapping-2 — identity handoff: what exists, what is verified, what is outstanding

**Date:** 2026-12-07 · **Repository:** IRR `ramkivs/iips-review-recovered` · **Base:** `main@ffe215a` + this branch
**Subject:** the three-file, 65-holding identity handoff dated 2026-12-06, and the workstream label it is referred to by
(`W12 Order-8`, `Mapping-2`).

This record is an investigation result. It does not create a requirement set that does not exist, and it does not
treat the W15 successor package or the ASK BSE correction as evidence about the handoff.

---

## 1. What was searched for, and what the repository actually contains

| Sought | Found in this repository? | Trace |
|---|---|---|
| A definition, requirement list or acceptance criteria for **W12 Order-8** | **No** | `git grep -i "order 8\|order-8\|order eight\|order8"` returns the W15/D5-A record's one-line reference to *Order 7* and the roster label below. There is no order register, no order document, no acceptance list |
| A **Mapping-2** artifact or requirement | **No** | `git grep -i "mapping-2\|mapping 2"` returns nothing. The only mapping artifact is W10's issuer→engine matrix (`W10-ISSUER-TO-ENGINE-MAPPING-2026-11-12.md`, generated from `src/investment/qualification/mapping.ts`; 115 required = 53 mapped/derived + 44 unmapped + 18 conflict), and the D5-A record states explicitly that no separate `MAPPING-3` framework is introduced |
| The **handoff bundle** `w12-order8-identity-handoff-2026-12-06` (three files) | **No** | no directory of that name under `evidence/`; no `eligible-roster.json`, `listing-map.json` or `corporate-actions.json` is committed at any path |
| A **W12** workstream definition | **Yes, and it is a different workstream** | In this register, W12 is the *valuation methodology* item (`W12-VALUATION-METHODOLOGY-TECHNICAL-DESIGN-2026-11-23.md`; tracker §16.392: "W12 (D1–D3 UNDECIDED)"). It has no identity-handoff content |
| The predecessor order label | **Yes, as provenance only** | The governed roster's own label named `Merged from 1 operator-supplied identity source set(s): w12-order8-identity-handoff-2026-12-06` — an operator-reported fact from the 2026-12-07 execute run, not a committed artifact |
| *Order 7* | **Yes, as a cross-reference** | `W04-D5A-…-2026-12-07.md` §1 calls the `seriesVariants` restoration (PR #708, `cb6596d`) "W12 Order 7" |

**Finding.** `W12 Order-8` and `Mapping-2` have **no repository definition**: no requirement record, no acceptance
criteria, no order register, and no deposited handoff. The identity workstream in this repository is IID (Stages 1–6),
and the three-file governed set it provisions is the subject described below.

Consequently the handoff **cannot be verified against "the original W12 Order-8 / Mapping-2 requirements"** — those
requirements are not written down anywhere reachable from this repository. What can be done, and is done here, is to
verify it against the requirements that *do* exist and bind any three-file identity set.

## 2. The requirements that do exist and bind a three-file handoff

| # | Requirement | Source of the rule | Checkable from repository bytes? |
|---|---|---|---|
| R1 | The set is exactly three files, `eligible-roster.json`, `listing-map.json`, `corporate-actions.json` | `src/investment/identity/sources.ts` `IDENTITY_FILE_NAMES` | **Yes** |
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

### 3.1 Byte-level: NOT VERIFIABLE, and not claimed

The bundle is not in this repository, so R1–R7, R10 and R11 **cannot be checked against the handoff's own bytes**.
No test in this repository reads it, and none of the figures below substitutes for reading it.

Two further facts make a repository-side reconstruction of the bundle impossible rather than merely inconvenient:

- the probe that observed the published set returns **identifiers only** — one `issuerId` per ISIN, one `issuerId` per
  listing — not issuer names, CINs, sector classification, security status or corporate actions;
- the set's own label, and therefore its composed provenance, is not recoverable from the repository either.

### 3.2 What *is* verified, and by what

| Fact | Value | Evidence |
|---|---|---|
| Population as published | **65 issuers / 65 securities / 65 listings**, 0 corporate actions, before the ASK correction; **66 listings** after | operator-reported `--execute` and `--verify-only --probe` transcripts, 2026-12-07 |
| Issuer key basis | **64 CIN-keyed, 1 equity-ISIN-keyed** (Bank of Baroda `IN:EQISIN:INE028A01039`) | `evidence/governed-issuer-key-basis-2026-12-07/` |
| Security population | 65 ISINs, **identical** to the W15 65-holding population | `tests/investment/governedIssuerKeyBasis.test.ts` |
| Self-consistency | 131/131 declared identifiers resolve, 0 unresolved, 0 issuer-key conflicts | probe transcript; `W04-D5A-…-2026-12-07.md` §4c |
| Requirement checklist is executable | R1–R7, R10, R11 run as assertions against a three-file set | `tests/investment/identityHandoffRequirements.test.ts` (7 tests) |

**The checklist passing on the stand-in is not evidence about the handoff.** The suite runs against the W15
successor's `identity-sources/`, which is a reconstruction that deliberately uses `reconstructed-*` file names and is
therefore **not installable as a handoff at all** (R1). Its value is that the requirement set is now executable and
regression-tested, ready to be pointed at the real bundle.

### 3.3 What the ASK BSE correction changed about the handoff — and what it did not

The correction appended one listing (`IN:BSE:544022:B:EQUITY`) to the published set. It added no issuer, no security
and no corporate action, and it removed nothing (record §4c, byte comparison evidence). The 65-holding handoff is a
population statement, and the correction did not change the population — it changed one security's listing coverage.
That is the whole of the relationship between the two pieces of work, and it is not a completion claim for either.

## 4. Complete, outstanding, blocked

### Complete

1. **The requirement set now exists and is executable** — eleven requirements R1–R11 with their sources, of which the
   nine mechanical ones are asserted by a committed suite (R1–R7, R10, R11; R8 is host-only, R9 is a process rule).
2. **The handoff's population is pinned** to repository bytes as far as it can be: 65 holdings, 65 ISINs, 64 CIN + 1
   equity-ISIN issuer, one listing per security before the correction.
3. **Its relationship to the correction is recorded** (§3.3), including what the correction did *not* touch.
4. **Its provenance is recorded as operator-reported**, never as repository-verified.

### Outstanding

| # | Item | Why it is outstanding |
|---|---|---|
| O1 | **Deposit the 2026-12-06 bundle** (or at minimum its three SHA-256 digests and file sizes) under `evidence/w12-order8-identity-handoff-2026-12-06/` | It is the only way R1–R7, R10 and R11 can be checked against the handoff rather than a stand-in. `identityHandoffRequirements.test.ts` asserts the bundle's absence on purpose, so depositing it forces this record to be updated |
| O2 | **Decide which set IRR's runtime reads** — the governed `C:` set (65) or the runtime `H:` roster (2,388) | If `H:` is operative, the 65-holding handoff is a *subset* of the runtime population and the relationship between the two is undefined in this repository (record §7) |
| O3 | **Write down the W12 Order-8 / Mapping-2 requirement set** if one exists outside this repository (IPD-side or in instruction only), and link it here | Nothing in this repository defines it; a workstream whose requirements live nowhere reachable cannot be accepted or refused |
| O4 | **Restore the handoff's provenance in the published set** (`rosterLabel` names `ask-bse-candidate` today) | A label-only republish, impact documented, **not executed** — no host write is authorised by this record |

### Blocked, and on what

- **Host access.** O1 and O4 need the host; neither can be performed from this repository, and nothing here was run
  against `C:\iips-data` or `H:\IIPS`.
- **Owner decision.** O2 is a population/scope decision, not an engineering one; every downstream claim is scoped
  until it is made.
- **IPD not reachable from this workspace.** Read-only consultation of IPD was requested for O3; the IPD repository is
  not present here, so no IPD document was read for this record.

## 5. Next step

1. **Deposit the bundle** (O1). Then re-run the checklist against it — `provision-identity --preflight --source
   <evidence/w12-order8-identity-handoff-2026-12-06> --data-root <scratch>` validates R1–R7, R10 and R11 on the real
   bytes without writing anything, and the canary assertion in the suite must be removed in the same change.
2. **Answer O2** before any further identity claim, because it decides what "installed and verified" means.
3. **Produce O3**, or record explicitly that the workstream has no requirement record and is therefore unaccepted by
   default rather than by judgement.

No W12 valuation status, no W13/W14/W15 status, and no IID stage status is changed by this record.
