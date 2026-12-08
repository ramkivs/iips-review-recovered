# W12 DEP7-OD-2 — IRR consumption addendum (2026-12-08)

This directory is a **consumption addendum**, not a re-examination of the DEP-7 reconciliation and not an
IRR decision. It records, for IRR's books, the owner act rendered 2026-12-08 and merged IPD-side as
**PR #285** (merge commit **`f4aec76b94f16f068e0a28450b7c1a7541a25b6f`**, 2026-12-08T17:33:05Z; base `a244328` → merged to `main`; CI `typecheck · build · test` and `executed test count` both SUCCESS):
**Treatment A — the existing 65-holding population is retained; `ARKADE` is not admitted as the 66th holding.**

## The decision (verbatim, from the owner, rendered 2026-12-08)

> Treatment A — Retain the existing 65-holding population. ARKADE is not to be added as the 66th holding.

Recorded IPD-side in `docs/integration/W12-DEP7-OD2-OWNER-DISPOSITION-2026-12-08.md` (sha256
`090562e7f9a4e8cb78091e1943a45c9c8595ff3e40d4f0637aeab7228e805a7f`, 13,517 B; IPD `main` @ `f4aec76b…`),
with the Strand A dependency row closed (`TREATMENT A (retain 65)`) and a dated §8 addendum on the IPD
completion tracker (`8b44e829…`). IPD pins the record in `tests/w12_dep7_od2_owner_disposition.test.ts`.

## What changed for IRR — and what did not

**Changed (by consumption, not decision):** `DEP7-OD-2` is now **RENDERED (Treatment A)** in the IPD ledger;
the prior statement (2026-12-08 receipt and tracker §16.410–16.412) that OD-2 was
`DECISION_REQUIRED_NOT_RENDERED` is superseded for OD-2 only.

**Explicitly preserved, exactly:** the governed **65-holding population** (IPD overlay `3621fead…`,
65 records, byte-identical at `f4aec76b…`); the **2,390**-security authorized universe (deposit `b555fd28…`,
manifest `7c5b6022…`); `ARKADE`'s universe identity (`EQ_ARKADE_IN`, CIN `L84073MH1994PLC633213`, NSE EQ
`ARKADE`, BSE `544261`); the 68-row reconciliation arithmetic (matched 64 / export-only 4 / population-only
`INFY` 1; net 3 / gross 5; not a three-row drop); the row classification
`OUTSIDE_ACCEPTED_POPULATION__IN_SCOPE_NOT_IN_IRR_W15_ROSTER`; B-06 **OPEN**; eligibility **`NOT_ASSERTED`**;
exactly-once broker-byte claims (contract `D7`) **remain open** pending `DEP7-OD-3`.

**Unproven, and recorded as unproven:** the historical reason for the 2026-11-06 → 2026-11-26 difference
(30 shares at avg 115.71 in the Dhan demat statement vs absence from the revision-4 capture) — a sale versus
a capture omission. Neither artifact asserts it; neither is rewritten. The retention is accepted **for roster
purposes only**. No sale, closure, transfer, corporate action or account change is asserted by IPD, by IRR,
or by this addendum.

**Not decided by this addendum (and not to be inferred):** `DEP7-OD-3` (INFY account representation) remains
`DECISION_REQUIRED_NOT_RENDERED` and is untouched.

**Original receipt preserved:** `evidence/w12-dep7-export-reconciliation-receipt-2026-12-08/00-receipt.json`
(pinned in the focused suite: sha256 `4ba1492f…`) and its README (`bdd0dc77…`) are **unmodified**; their
digests are pinned by the new focused test so any later drift fails loudly. Every 2026-12-08 record stays
byte-identical; this addendum is append-only. **Any future admission of ARKADE** would require a separate,
dated owner roster-revision decision, a rebuilt overlay/population with its own acceptance act, re-run
reconciliation, and downstream re-pinning — nothing in this record schedules, presumes or accelerates that.

## Digest references (all re-verified at IPD `main` @ `f4aec76b…`)

| Artifact | SHA-256 |
|---|---|
| IPD disposition record of record | `090562e7f9a4e8cb78091e1943a45c9c8595ff3e40d4f0637aeab7228e805a7f` |
| IPD completion tracker (OD-2 → CLOSED 2026-12-08, dated §8) | `8b44e82990c3ccdd2b2663793f9f64d87192c9ad5c811a88882143dc70e845c2` |
| IPD OD-2 pinning test | `cefa866470b5be4a90dd95ba0c0ebc2fd5184972a01e33cb78520a7a592da975` |
| Reconciliation record (preserved verbatim, §8) | `e47e9b69e29e77ef826ab0087c72fff0da47ce422a753160308e2fb3810cf46a` |
| OD-1 disposition record (unedited) | `5fd6f36bd0c7bcf3412ff1ca88e9a26e440616b9f3c1b9f2deda0af08ce756a8` |
| OD-1 pinning test (one assertion widened, not weakened, by PR #285) | `e8b8cdaef4c49d014ce7589ea0dc33aeb8bf768c52659101e5ecd5919ba13942` |

Unchanged artifacts re-verified at IPD `main` @ `f4aec76b…` (see `00-addendum.json` →
`artifactsUnchangedAtConsumedMain`): deposit, manifest, overlay-65, reconciliation JSON, B-06 records, §9-A
outcomes, ODR Group 1 — all byte-identical to their previously pinned values.

## How to re-verify

Re-fetch the named artifacts at IPD `main` (ref `f4aec76b…` or later), re-hash, compare. Never trust a local
copy — none exists here. Fail-closed: if any digest above does not match, the consumption statement is stale
by construction.
