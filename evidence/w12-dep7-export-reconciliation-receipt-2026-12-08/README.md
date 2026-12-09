# W12 DEP-7 — the 68-row export vs the 65-holding population: IRR receipt (2026-12-08)

This directory is a **receipt**, not the reconciliation and not the owner decisions. It records that IRR has
identified and independently re-verified the exact IPD bytes behind the 68-row broker export vs the accepted
65-holding W12 population, including the three owner decisions recorded by IPD as still open. IRR did not copy any
IPD evidence into this repository and did not recreate it; the reconciliation lives in IPD, and this receipt is the
only artefact that lives here.

## What was reconciled (IPD `main` @ `97c8194b…`)

| | |
|---|---|
| Source repository | `ramkivs/iips-production-market-data` (IPD) |
| Source commit | **`97c8194b61a4afd27f54fcdc8ada198ca0891e83`** — `Merge pull request #280 from ramkivs/arena/b450c6bc-iips-production-market-data` (2026-12-08T12:45:45Z); also the DEP-8 pin |
| How it reached IPD `main` | IPD PR #280 (base `d436edcd…`, head `9aae1be7…`) merged 2026-12-08T12:45:46Z. The five files the merge added are the reconciliation record, its evidence directory (README, row-level JSON, offline verifier) and its pinning test. Additive-only. |
| Subject | Broker export of 2026-11-06 (68 rows, Dhan demat statement, `evidence/operator_drop/wave2-2026-11-06/source.csv`) vs the accepted 65-holding W12 population (governed overlay `W12-OVERLAY-2026-12-06-V1`) |

## The answer: it was never a three-row drop

| | |
|---|---|
| Export rows | **68** = 64 matched + 3 outside the authorized universe scope + 1 in-scope but absent from the IRR W15 roster |
| Accepted population | **65** = 64 matched + 1 population-only holding (`INFY`, no export row by ISIN or by name) |
| Gross difference | **5** (4 export-only + 1 population-only) |
| Net difference | **3** (4 − 1) — the number that made it look like a three-row drop. It is not one. |
| Matched | 64/64 on exact ISIN; zero duplicates; zero mapping discrepancies |
| Duplicates / unresolved | 0 / 0 |

The four export rows outside the population:

| Row | ISIN | Why outside |
|---|---|---|
| Arkade Developers | `INE0QRL01017` | In scope (NSE EQ, `ARKADE`), present in the D05 master (`EQ_ARKADE_IN`), but absent from IRR's W15 65-holding roster; no artifact explains the exclusion → `DEP7-OD-2` |
| National Stock Exchange of India | `INE721I01024` | No NSE listing (BE/no-NSE; the NSE's own shares) → `DEP7-OD-1` |
| Radhika Jeweltech | `INE583V01021` | NSE series `BE` (BSE group T); outside the authorized `NSE CM EQ` universe → `DEP7-OD-1` |
| Univastu | `INE562X01013` | NSE series `BE`, no BSE active-equity presence; outside the authorized universe → `DEP7-OD-1` |

The one population-only holding: **INFY** (`INE009A01021`, `Infosys Limited`, preserved REL-1 identity
`L85110KA1981PLC013115`) — recorded in the overlay, absent from this export. No position, quantity or account is
inferred → `DEP7-OD-3`.

## Owner decisions — recorded by IPD, **not** rendered here

| ID | Question | Recorded position (IPD) | This receipt |
|---|---|---|---|
| `DEP7-OD-1` | Universe scope: admit the three BE/no-NSE securities? | All three fail closed `UNMAPPED_IDENTIFIER` under `AD-W1-AUTH-2026-01`; requires a governance decision, not a technical fix | Not rendered; not assumed; universe unchanged |
| `DEP7-OD-2` | Is ARKADE correctly absent from the W15 roster, or an omission? | No repository artifact explains the exclusion; routed to owner | Not rendered; population not altered; ARKADE not added |
| `DEP7-OD-3` | Confirm INFY's account representation | Export reconciled by owner against the 2026-11-06 demat statement; no INFY row by ISIN or name | Not rendered; no account/position inferred |

All three remain `DECISION_REQUIRED_NOT_RENDERED`. Exactly-once claims against broker bytes (the contract's `D7`
line) remain blocked until the owner renders them.

## How it was verified (2026-12-08, read-only)

Every IPD artifact was fetched at ref `main` via the GitHub contents API; SHA-256 and byte length were recomputed
locally and compared against the digests published in the record, its evidence README and the IPD PR #280 body, and
against the git blob SHAs from the same API responses — **11/11 byte-match**. The reconciliation was then
re-derived independently in this repository's workspace: `source.csv` yields exactly the 68 reconciliation ISINs
(set equality); the 64 matched ISINs are a subset of the 65 overlay records; overlay minus matched is exactly
`{INE009A01021}` (INFY); the four outside-population ISINs are absent from the overlay; summary counts and
arithmetic (64/4/65, gross 5, net 3) match the reconciliation JSON; `ownerDecisionsRequired` is exactly
`[DEP7-OD-1, DEP7-OD-2, DEP7-OD-3]`. Zero IPD writes; zero host writes; no IPD file vendored here. See
`00-receipt.json` → `sourceDocuments`, `irrVerification.independentChecks`.

## What this receipt does NOT mean

- **Receipt ≠ owner decision.** No decision was rendered, assumed or implied; the population remains exactly 65.
- **Receipt ≠ population change.** No holding was added, removed, reclassified or re-scoped. ARKADE is **not** added;
  the three BE/no-NSE securities are **not** admitted; INFY stays in the 65 with its REL-1 identity.
- **Receipt ≠ preflight/installation/activation.** Nothing was provisioned, installed or runtime-accepted; the W15
  identity path is untouched; W20 remains blocked.
- **Receipt ≠ a vendored copy.** The boundary between the repositories is preserved; re-verify by re-fetching IPD at
  a recorded ref and re-hashing, never by trusting a local copy — none exists here.

Remaining work (decision-dependent only): the owner renders `DEP7-OD-1`, `DEP7-OD-2`, `DEP7-OD-3`. Until then the 65
is unchanged and the `D7` line of the integration contract stays open.
