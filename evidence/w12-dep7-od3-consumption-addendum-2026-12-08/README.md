# W12 DEP7-OD-3 — IRR consumption addendum (2026-12-08)

This directory is a **consumption addendum**, not a re-examination of the DEP-7 reconciliation and not an
IRR decision. It records, for IRR's books, the owner act rendered 2026-12-08 and merged IPD-side as
**PR #286** (merge commit **`a5c5649471f032b8e217dc31630231bcbec6433d`**, 2026-12-08T18:50:28Z; base
`207f84a9` → merged to `main`; CI `typecheck · build · test` and `executed test count` both SUCCESS):
**Alternative B — INFY (`INE009A01021`, `EQ_INFY_IN`) is held in another account, outside the Dhan demat
account represented by the 2026-11-06 export; INFY is retained in the accepted 65-holding population with
this account representation recorded.**

## The decision (verbatim, from the owner, rendered 2026-12-08)

> Alternative B — INFY (`INE009A01021`, `EQ_INFY_IN`) is held in another account, outside the Dhan demat account represented by the 2026-11-06 export. Retain INFY in the accepted 65-holding population with this account representation recorded.

Recorded IPD-side in `docs/integration/W12-DEP7-OD3-OWNER-DISPOSITION-2026-12-08.md` (sha256
`70784b18b8b7b44cde7dcfb48003ceb3007e0a3d92a645be7eda004578e00ad3`, 20,774 B; IPD `main` @ `a5c5649…`),
with the Strand A dependency row closed (`CLOSED 2026-12-08 — ALTERNATIVE B`) and a dated §9 addendum on the
IPD completion tracker (`f8a90031…`). IPD pins the record in `tests/w12_dep7_od3_owner_disposition.test.ts`.

## What changed for IRR — and what did not

**Changed (by consumption, not decision):** `DEP7-OD-3` is now **RENDERED (Alternative B)** in the IPD ledger;
the prior statement (2026-12-08 receipt and tracker §16.410–16.413) that OD-3 was
`DECISION_REQUIRED_NOT_RENDERED` is superseded for OD-3 only. With OD-1, OD-2 and OD-3 all consumed, **no
DEP7 owner decision remains open.** Contract `D7` does **not** thereby close.

**Owner attestation — not independently verified broker evidence.** The disposition records the owner's
attestation of the account representation. It is **inadmissible as a substitute for a dated account
artifact** wherever one is required. No such artifact exists in either repository today and none is
produced, admitted or pinned by this addendum. **The other account remains unidentified by design** — no
account number, custodian, broker, demat, holder, jurisdiction, account type, status or instrument detail
is recorded in any artifact, and none may be inferred from them.

**Explicitly preserved, exactly:** the governed **65-holding population** (IPD overlay `3621fead…`,
65 records, byte-identical at `a5c5649…`); the **2,390**-security authorized universe (deposit `b555fd28…`,
manifest `7c5b6022…`); `INFY`'s own identity facts (ISIN `INE009A01021`, `EQ_INFY_IN`, CIN
`L85110KA1981PLC013115` REL-1 accepted; D05 prior CIN `L86033MH2008PLC368891` flag retained; NSE `EQ`
`INFY`, BSE `500209`); the 68-row reconciliation arithmetic (matched 64 / export-only 4 / population-only
`INFY` 1; net 3 / gross 5; not a three-row drop); the row classification
`ACCEPTED_HOLDING_WITHOUT_EXPORT_ROW` (population-only entry); B-06 **OPEN**; eligibility **`NOT_ASSERTED`**;
contract `D7` **OPEN** pending dated account evidence and its exactly-once broker-byte gate.

**The two observations stand separately, unreconciled.** The 2026-11-06 broker export (no `INFY` row;
`2dc1d1fb…`) and the stored application state (revision 4: a `DHAN`-labelled `INFY` row — quantity 10,
average buy 1053.86, price 1096.40, market value 10,964.00, weight 2.2868%; published sanitized capture
detail `021fd139…`, revisions `58323f79…`, W13 report `a849c2b7…`) are both preserved as dated, separate
observations. **They are not reconciled into a narrative.** The `DHAN` source label on the stored row is
recorded as a label on a stored record — **not proof of account location in either direction**.

**Unproven, and recorded as unproven:** which account holds `INFY`, since when, and by what history. No
purchase, sale, transfer, pledge, gift, closure or account change is asserted by IPD, by IRR, or by this
addendum; no acquisition date or price history is asserted. The attestation records the representation
only.

**Not decided by this addendum (and not to be inferred):** nothing else. In particular, `D7` stays open
until (1) a dated account artifact evidences the other account's `INFY` position, (2) the DEP-7
reconciliation is re-run against it, and only then (3) the exactly-once broker-byte gate may be considered.
Nothing here schedules, presumes or accelerates those steps, and no new universe or roster authorization
is implied.

**Original receipt preserved:** `evidence/w12-dep7-export-reconciliation-receipt-2026-12-08/00-receipt.json`
(pinned in the focused suites: sha256 `4ba1492f…`) and its README (`bdd0dc77…`) are **unmodified**; their
digests are pinned by the new focused test so any later drift fails loudly. Every 2026-12-08 record stays
byte-identical; this addendum is append-only.

## Digest references (all re-verified at IPD `main` @ `a5c5649…`)

| Artifact | SHA-256 |
|---|---|
| IPD disposition record of record | `70784b18b8b7b44cde7dcfb48003ceb3007e0a3d92a645be7eda004578e00ad3` |
| IPD completion tracker (OD-3 → CLOSED 2026-12-08, dated §9) | `f8a90031ad29b36b396aacfd885ce903cabdf3eab0dce24938b345909f537474` |
| IPD OD-3 pinning test | `7745921b6df464f760633c894ebcd3e834b818bdd35163387828cbc98cadaba1` |
| Reconciliation record (preserved verbatim, §8) | `e47e9b69e29e77ef826ab0087c72fff0da47ce422a753160308e2fb3810cf46a` |
| OD-1 disposition record (unedited) | `5fd6f36bd0c7bcf3412ff1ca88e9a26e440616b9f3c1b9f2deda0af08ce756a8` |
| OD-1 pinning test (one assertion widened, not weakened, by PR #286) | `2395cded76bc5a01c68ece900d581204be7f4362a0cec5373a9c8ccb1a190ccf` |
| OD-2 disposition record (unedited) | `090562e7f9a4e8cb78091e1943a45c9c8595ff3e40d4f0637aeab7228e805a7f` |
| OD-2 pinning test (one assertion widened, not weakened, by PR #286) | `a6fa015f5493e42b3a76c767d6e28dd28df9cf1a64e613df8e3657987db0aed6` |

Unchanged artifacts re-verified at IPD `main` @ `a5c5649…` (see `00-addendum.json` →
`artifactsUnchangedAtConsumedMain`): deposit, manifest, overlay-65, reconciliation JSON, B-06 records, §9-A
outcomes, ODR Group 1 — all byte-identical to their previously pinned values.

## How to re-verify

Re-fetch the named artifacts at IPD `main` (ref `a5c5649…` or later), re-hash, compare. Never trust a local
copy — none exists here. Fail-closed: if any digest above does not match, the consumption statement is stale
by construction.
