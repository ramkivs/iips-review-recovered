# W12 DEP7-OD-1 — IRR consumption addendum (2026-12-08)

This directory is a **consumption addendum**, not a re-examination of the DEP-7 reconciliation and not an
IRR decision. It records, for IRR's books, the owner act rendered 2026-12-08 and merged IPD-side as
**PR #283** (merge commit **`fcf425aa540d4a2c53ace04b65e3a3b346f8e28a`**, 2026-12-08T16:41:36Z; base `feb2ae2a…`, head `3e4259eaa…`; CI `typecheck · build · test` and `executed test count` both SUCCESS):
**the owner ratified the 2026-11-08 §9-C PA disposition; the existing authorized universe is retained; the
three securities remain explicitly excluded and fail closed.**

## The decision (verbatim, from the owner, rendered 2026-12-08)

> Ratify the prior PA disposition of 2026-11-08 under §9-C. Retain the existing authorized universe and
> explicitly exclude all three securities:
>
> - `INE721I01024` — National Stock Exchange of India
> - `INE583V01021` — Radhika Jeweltech
> - `INE562X01013` — Univastu
>
> This is a ratification of the existing refusal of universe expansion, not a new universe authorization.

Recorded IPD-side in `docs/integration/W12-DEP7-OD1-OWNER-DISPOSITION-2026-12-08.md` (sha256
`5fd6f36bd0c7bcf3412ff1ca88e9a26e440616b9f3c1b9f2deda0af08ce756a8`, 11,468 B; IPD `main` @ `fcf425aa…`),
with an append-only addendum on the universe-scope execution record and the Strand A dependency row closed.

## What changed for IRR — and what did not

**Changed (by consumption, not decision):** `DEP7-OD-1` is now **RENDERED** (ratified-retain) in the IPD
ledger; the prior statement (in the 2026-12-08 receipt and tracker §16.411/§16.410) that OD-1 was
`DECISION_REQUIRED_NOT_RENDERED` is superseded for OD-1 only.

**Explicitly preserved:** the 2,390-security authorized universe (deposit `b555fd28…`, manifest `7c5b6022…`);
the 65-holding population (overlay `3621fead…`); the 68-row reconciliation arithmetic (matched 64 / export-only
4 / population-only 1; net 3, gross 5; not a three-row drop); fail-closed `UNMAPPED_IDENTIFIER` for the three
exclusions; B-06 **OPEN**; eligibility **`NOT_ASSERTED`**; exactly-once broker-byte claims (contract `D7`)
**remain open** — for the three excluded rows they are impossible under the retained act, which is the ratified
state, not a defect; universe expansion remains possible only via a separate new PA authorization act plus the
complete validation and acceptance process.

**Not decided by this addendum (and not to be inferred):** `DEP7-OD-2` (ARKADE roster composition) and
`DEP7-OD-3` (INFY account representation) remain `DECISION_REQUIRED_NOT_RENDERED`.

**Original receipt preserved:** `evidence/w12-dep7-export-reconciliation-receipt-2026-12-08/00-receipt.json`
(pinned in the focused suite: sha256 `4ba1492f…`) and its README are **unmodified**; their digests are pinned
by the new focused test so any later drift fails loudly.

## Digest references

| Artifact | SHA-256 |
|---|---|
| IPD disposition record of record | `5fd6f36bd0c7bcf3412ff1ca88e9a26e440616b9f3c1b9f2deda0af08ce756a8` |
| Universe-scope execution record (with append-only addendum) | `7177f9b0e397afe72940c2de916a9e6bf14dd438978a74e6380a9f7ec0d42cb5` |
| IPD completion tracker (OD-1 → CLOSED 2026-12-08; dated §7) | `dc438331a35f47e1347dd9f22af4c713ffca353f6e546b96bf24552bd673305a` |
| IPD OD-1 pinning test | `9d120f80a33e1af88aefc7e0701a977d6ac4e5b22b229225527f16f36af40789` |

Unchanged artifacts re-verified at IPD `main` @ `fcf425aa…` (see `00-addendum.json` →
`artifactsUnchangedAtConsumedMain`): deposit, manifest, overlay-65, reconciliation JSON, B-06 records, §9-A
outcomes, ODR Group 1 — all byte-identical to their previously pinned values.

## How to re-verify

Re-fetch the named artifacts at IPD `main` (ref `fcf425aa…` or later), re-hash, compare. Never trust a local
copy — none exists here. Fail-closed: if any digest above does not match, the consumption statement is stale
by construction.
