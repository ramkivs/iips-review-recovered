# W12 `DEP-7` — IRR-side receipt of the IPD 68-row export reconciliation (2026-12-08)

| Field | Value |
|---|---|
| **Document ID** | `W12-DEP7-IRR-RECEIPT-2026-12-08` |
| **Date** | `2026-12-08` |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) |
| **Base commit** | IRR `main` at `52c2783e…` (merge of PR #719, DEP-8 pin + DEP-6 disposition) |
| **Authority** | W12 outstanding-work execution under existing owner authorisation (single-user, local personal use, non-production, `IIPS_LOCAL_PERSONAL_USE=1`). No separate approval cycle. |
| **Subject** | IRR records **RECEIPT** of the IPD-side DEP-7 reconciliation of the 68-row Dhan broker export against the accepted 65-holding W12 population, and of the three owner decisions recorded by IPD as open. |
| **Status** | **IMPLEMENTED AND VERIFIED** (locally, focused suites). Merge to `main` via this PR; project CI is the gate of record. |
| **Evidence** | `evidence/w12-dep7-export-reconciliation-receipt-2026-12-08/` (`00-receipt.json`, `README.md`) |
| **Test** | `iips-platform/tests/dep7-export-reconciliation-receipt.test.ts` |

> This is a receipt, not an owner decision and not a population change. The three owner decisions remain
> `DECISION_REQUIRED_NOT_RENDERED`. No holding was added, removed or reclassified. No universe was widened. No
> identity was changed. No preflight, installation, probe or acceptance act occurred.

---

## 1. Verified remote state before acting (2026-12-08)

| Reference | Value | How verified |
|---|---|---|
| IPD `main` | **`97c8194b61a4afd27f54fcdc8ada198ca0891e83`** — merge of PR #280 (`docs(dep-7): reconcile the 68-row broker export against the 65-holding population`), merged `2026-12-08T12:45:46Z` (parent commits `d436edcd…`, `9aae1be7…`) | GitHub compare/contents API, read-only; local re-hash of every artifact at ref `main` (§2) |
| IPD PR #280 | `MERGED`, additive-only (5 files: the record, its evidence README, the row-level reconciliation JSON, the offline verifier, the pinning test) | `gh pr view 280 --repo ramkivs/iips-production-market-data` |
| IRR `main` at branch base | `52c2783e6558c41755123d0d3549db9c2a7774ec` (merge of PR #719, DEP-8 pin + DEP-6 owner disposition, 2026-12-08T15:47:12Z) | `git fetch origin main`; `git rev-parse origin/main` |

## 2. What the merged IPD record establishes

**The 68 rows and the 65 holdings are different populations. There was no three-row drop.**

| Set | Composition | Count |
|---|---|---:|
| 68-row export | 64 matched + 3 outside the authorized universe scope + 1 in-scope but absent from the IRR W15 roster | **68** |
| 65-holding population | 64 matched + 1 population-only holding (`INFY`) | **65** |
| Symmetric difference | 4 export-only + 1 population-only | **5** |
| Net count difference | 4 − 1 | **3** |

**The four export rows outside the population:**

| Row | ISIN | Why outside |
|---|---|---|
| Arkade Developers | `INE0QRL01017` (NSE EQ, `ARKADE`) | In scope; in the D05 master (`EQ_ARKADE_IN`); absent from the IRR W15 roster; no artifact explains the exclusion → `DEP7-OD-2` |
| National Stock Exchange of India | `INE721I01024` | No NSE listing; fails closed `UNMAPPED_IDENTIFIER` under `AD-W1-AUTH-2026-01` → `DEP7-OD-1` |
| Radhika Jeweltech | `INE583V01021` | NSE series `BE` (BSE group T); outside the authorized NSE CM EQ universe → `DEP7-OD-1` |
| Univastu | `INE562X01013` | NSE series `BE`; no BSE active-equity presence → `DEP7-OD-1` |

**The one population-only holding:** `INFY` `INE009A01021` — `Infosys Limited`, preserved REL-1 identity
(`L85110KA1981PLC013115`). No export row carries it by ISIN or by name. No position, quantity or account is
inferred → `DEP7-OD-3`.

**Cross-checks the receipt re-performed independently:** `source.csv` yields exactly the 68 reconciliation ISINs;
the 64 matched ISINs are a subset of the 65 overlay records; overlay minus matched is exactly `{INE009A01021}`;
the four outside-population ISINs are absent from the overlay; summary counts and arithmetic (64/4/65; gross 5;
net 3) match the reconciliation JSON; `ownerDecisionsRequired` is exactly `[DEP7-OD-1, DEP7-OD-2, DEP7-OD-3]`.

## 3. Digest table (recomputed at IPD `main`)

| Artifact | SHA-256 | Bytes |
|---|---|---:|
| `docs/integration/W12-DEP7-68ROW-EXPORT-RECONCILIATION-2026-12-08.md` | `e47e9b69e29e77ef826ab0087c72fff0da47ce422a753160308e2fb3810cf46a` | 16,204 |
| `evidence/integration/w12-dep7-export-68-reconciliation-2026-12-08/README.md` | `3ad6b195ae9f7b24b525b44d9dbc54b3f6777061f2622f641b46b56e8a8499f2` | 3,694 |
| `…/export-68-to-population-65-reconciliation.json` (`IPD_W12_DEP7_EXPORT_RECONCILIATION_V1`) | `4207578f5188a9e7a8c394d99e6526da89a9495a41b5610e57ac831223588fb8` | 56,778 |
| `…/verify-w12-dep7-export-reconciliation.mjs` (31 checks) | `37af0938a2ab2f83f36f4086894751cc846f2976aa3cbf365856c2219517e89e` | 8,665 |
| `tests/w12_dep7_export_reconciliation.test.ts` (DEP7-01…12) | `b4253a3e3a925be8b88621b82fb55e96c1c7d7135170b05386b5fceb00b5304c` | 9,594 |
| `evidence/operator_drop/wave2-2026-11-06/source.csv` (the export) | `2dc1d1fba6e183cfa657652d0dab98daac570df6e3ef3adbbc8f2a397fcabd0d` | 5,463 |
| `evidence/integration/ws-a-dhan-68-row/dhan-web-ui-summary-68-reconstructed.csv` | `c44e3cdb06e2d49f88c46d61867444f8a301cdf71a068b0e3aa1d748e6d52f31` | 4,573 |
| `evidence/integration/ws-a-dhan-68-row/rows.json` | `bfd0496e080fdd2c01f1033cf9adf2e33a218c589b9154bb5ae9ff5532a8c4d0` | 60,952 |
| `evidence/integration/ws-a-dhan-68-row/identity-outcomes-authenticated-2026-11-08.json` | `4712ebb2ef217c9ad80afd7f529648a1fb3eb386720677d71f6fca4fbb52fe13` | 201,506 |
| `evidence/integration/w12-governed-overlay-2026-12-06/w12_governed_overlay_65.json` (the population) | `3621fead221e395899efd3dbe6c61caad4a3354441f77883ec1f80d660685346` | 251,448 |
| `evidence/operator_drop/d05_security_master_authenticated_universe_2026-11-08.json` (2,390 records) | `b555fd28589a03ea5cbb11c92f880468bcc4b63f449b853a18542aca5817d4c4` | 1,964,407 |

Registered but not re-verified: DEP-4 listing container `6332b050…` (multi-hundred-MB class artifact; custody
unchanged). All other digests were recomputed locally from bytes fetched read-only at ref `main`; every recomputed
value equals the digest published by IPD in the record, the README and PR #280. Git blob SHAs were also compared
against the API responses.

## 4. What IRR accepts / consumes / does not claim

**Accepts (as documentary fact):** the provenance of the 68-vs-65 delta; the 64 exact-ISIN matches; the
classification of the four surplus rows; the arithmetic (gross 5, net 3).

**Consumes (as input to the owner queue, not as authority):** `DEP7-OD-1` (universe scope), `DEP7-OD-2` (ARKADE
roster composition), `DEP7-OD-3` (INFY account representation) — the standing open items for W12. Exactly-once
claims against broker bytes (contract `D7`) remain blocked until the owner renders them.

**Does not claim:** that any owner decision was rendered, assumed or implied; that the population changed; that any
curated or physical action occurred; that anything was installed, provisioned, probed or runtime-accepted; that
W12 D1–D3, `DEP-3`, `DEP-4`, `DEP-9`, `DEP-6`, `DEP-8` or `DEP-2` moved. The 55 `UNDECIDED_NULL` rows and the
valuation decisions are untouched. The export is not vendored into IRR.

## 5. Fail-closed semantics

The receipt and its test are fail-closed: if IPD `main` moves such that any digest above, or the reconciliation's
row counts, arithmetic, or the `[DEP7-OD-1..3]` set no longer match, the test fails and the receipt's verification
statement is stale by construction. Re-verification = re-fetch at a recorded ref, re-hash, compare — never trust a
local copy (none exists here).

## 6. Tests and validation

Focused suite: `iips-platform/tests/dep7-export-reconciliation-receipt.test.ts` — pins the digest table, the
repository-boundary (no vendored IPD bytes), the reconciliation arithmetic, the population boundary (matched ⊆
population; overlay minus matched = {INFY}), the four outside-population rows and the three owner decisions as
`DECISION_REQUIRED_NOT_RENDERED`, plus fail-closed mutations (wrong digest, wrong arithmetic, dropped decision).
Run the platform suite as well; the receipt does not touch runtime code.

## 7. Remaining work after this record

1. Owner renders `DEP7-OD-1` (universe scope: the three BE/no-NSE securities).
2. Owner renders `DEP7-OD-2` (ARKADE roster composition).
3. Owner renders `DEP7-OD-3` (INFY account representation).
4. Only then may exactly-once claims against broker bytes be considered; population remains exactly 65 until answered.

This document adds no decision. It closes the "IRR receipt pending" gap in the tracker.

---

## Addendum — 2026-12-08 (after IPD PR #283; append-only): `DEP7-OD-1` consumed — RATIFIED (retain the existing authorized universe)

Dated statements in this receipt (§1–§7, status **IMPLEMENTED AND VERIFIED** for the 2026-12-08 pass) were accurate **when written** and are preserved verbatim. This addendum, append-only, supersedes only `DEP7-OD-1`'s status:

- **Owner decision rendered 2026-12-08** and merged IPD-side as IPD **PR #283** (merge `fcf425aa540d4a2c53ace04b65e3a3b346f8e28a`, 2026-12-08T16:41:36Z; base `feb2ae2a…`, head `3e4259eaa…`; checks `typecheck · build · test` and `executed test count` SUCCESS): *"Ratify the prior PA disposition of 2026-11-08 under §9-C. Retain the existing authorized universe and explicitly exclude all three securities: `INE721I01024` — National Stock Exchange of India; `INE583V01021` — Radhika Jeweltech; `INE562X01013` — Univastu. This is a ratification of the existing refusal of universe expansion, not a new universe authorization."*
- Recorded IPD-side in `docs/integration/W12-DEP7-OD1-OWNER-DISPOSITION-2026-12-08.md` (sha256 `5fd6f36b…`, 11,468 B); IPD Strand A tracker `DEP7-OD-1` → **CLOSED 2026-12-08 — RATIFIED (retain)** (with dated addendum §7); universe-scope execution record carries the append-only addendum; IPD focused validation `tests/w12_dep7_od1_owner_disposition.test.ts` (DEP7-OD1-01…11) green.
- **IRR consumes; IRR decides nothing.** `evidence/w12-dep7-od1-consumption-addendum-2026-12-08/` (this pass) pins the IPD disposition record, the addendum, the IPD tracker and the IPD test, plus the at-consumption-time unchanged artifacts (deposit `b555fd28…`, manifest `7c5b6022…`, overlay `3621fead…`, reconciliation `4207578f…`, B-06 records `e249cd82…`/`9370900e…`, §9-A outcomes `e99989b9…`, ODR Group 1 `aced990c…`). Zero IPD writes; the 2026-12-08 receipt files (`00-receipt.json` `4ba1492f…`, `README.md` `bdd0dc77…`) are preserved byte-identical.
- Universe stays **2,390**; population stays **65**; arithmetic unchanged (net 3 / gross 5); the three exclusions keep failing closed `UNMAPPED_IDENTIFIER`; B-06 remains **OPEN**; eligibility remains **`NOT_ASSERTED`**; exactly-once broker-byte claims (contract `D7`) for the three excluded rows remain impossible under the retained act — the ratified state, not a defect.
- **Universe expansion remains possible** only via a separate new PA authorization act plus the complete validation and acceptance process; this ratification grants none.
- **`DEP7-OD-2`** and **`DEP7-OD-3`** remain `DECISION_REQUIRED_NOT_RENDERED` and are untouched by this addendum. No other element of this receipt is amended — remaining work (§7 in the base document) is now: owner renders `DEP7-OD-2`, `DEP7-OD-3`; only then may exactly-once claims against broker bytes be considered.

---

## Addendum — 2026-12-08 (after IPD PR #285; append-only): `DEP7-OD-2` consumed — TREATMENT A (retain the existing 65-holding population)

Dated statements in this receipt (§1–§7 and the OD-1 addendum) were accurate **when written** and are preserved verbatim. This addendum, append-only, supersedes only `DEP7-OD-2`'s status:

- **Owner decision rendered 2026-12-08** and merged IPD-side as IPD **PR #285** (merge `f4aec76b94f16f068e0a28450b7c1a7541a25b6f`, 2026-12-08T17:33:05Z; base `a244328` → `main`; checks `typecheck · build · test` and `executed test count` SUCCESS): *"Treatment A — Retain the existing 65-holding population. ARKADE is not to be added as the 66th holding."*
- Recorded IPD-side in `docs/integration/W12-DEP7-OD2-OWNER-DISPOSITION-2026-12-08.md` (sha256 `090562e7…`, 13,517 B): the absence of `ARKADE DEVELOPERS` (`INE0QRL01017`, `EQ_ARKADE_IN`) from the 65-holding population is **accepted for roster purposes only**; **no 66th holding is created**; no roster revision is built; the two observations (2026-11-06 export vs 2026-11-26 revision-4 capture) are preserved as dated evidence of their own dates and **not reconciled into a narrative**; **the historical reason remains UNPROVEN** (no sale, closure, transfer, corporate action or account change is asserted). IPD Strand A tracker `DEP7-OD-2` → **CLOSED 2026-12-08 — TREATMENT A (retain 65)** with dated §8 addendum; pinned by `tests/w12_dep7_od2_owner_disposition.test.ts`; one incidental assertion in the OD-1 suite (`DEP7-OD1-09`) was widened, not weakened.
- **IRR consumes; IRR decides nothing.** `evidence/w12-dep7-od2-consumption-addendum-2026-12-08/` (this pass) pins the IPD disposition record, the IPD tracker, the OD-2 test and the preserved reconciliation record (`e47e9b69…`), plus the at-consumption-time unchanged artifacts (deposit `b555fd28…`, manifest `7c5b6022…`, overlay `3621fead…`, reconciliation `4207578f…`, B-06 records, §9-A outcomes `e99989b9…`, ODR Group 1 `aced990c…`). Zero IPD writes; the 2026-12-08 receipt files (`00-receipt.json` `4ba1492f…`, `README.md` `bdd0dc77…`) are preserved byte-identical.
- Overlay stays `3621fead…` (65 records); universe stays **2,390**; population stays **65**; arithmetic unchanged (matched 64 / export-only 4 / population-only 1; net 3 / gross 5); `ARKADE` keeps its universe identity and its reconciliation classification `OUTSIDE_ACCEPTED_POPULATION__IN_SCOPE_NOT_IN_IRR_W15_ROSTER`; B-06 remains **OPEN**; eligibility remains **`NOT_ASSERTED`**; exactly-once broker-byte claims (contract `D7`) for the ARKADE row remain impossible under Treatment A — the ratified state, not a defect — and remain open overall.
- **Any future admission of ARKADE** would require a separate, dated owner roster-revision decision, a rebuilt overlay/population with its own acceptance act, re-run reconciliation and downstream re-pinning; this record schedules none of it and implies no authorization of any kind (in particular no new universe authorization).
- **`DEP7-OD-3`** remains `DECISION_REQUIRED_NOT_RENDERED` and is untouched by this addendum. No other element of this receipt is amended — remaining work is now: owner renders `DEP7-OD-3`; until then contract `D7` stays open.

---

## Addendum — 2026-12-08 (after IPD PR #286; append-only): `DEP7-OD-3` consumed — ALTERNATIVE B (INFY held in another account; retained in the 65-holding population)

Dated statements in this receipt (§1–§7 and the OD-1/OD-2 addenda) were accurate **when written** and are preserved verbatim. This addendum, append-only, supersedes only `DEP7-OD-3`'s status:

- **Owner decision rendered 2026-12-08** and merged IPD-side as IPD **PR #286** (merge `a5c5649471f032b8e217dc31630231bcbec6433d`, 2026-12-08T18:50:28Z; base `207f84a9` → `main`; head `arena/b450c6bc-iips-production-market-data`, head commit `dcc1384`; checks `typecheck · build · test` and `executed test count` SUCCESS): *"Alternative B — INFY (`INE009A01021`, `EQ_INFY_IN`) is held in another account, outside the Dhan demat account represented by the 2026-11-06 export. Retain INFY in the accepted 65-holding population with this account representation recorded."*
- Recorded IPD-side in `docs/integration/W12-DEP7-OD3-OWNER-DISPOSITION-2026-12-08.md` (sha256 `70784b18…`, 20,774 B): the owner **attests** the account representation and **retains `INFY` in the accepted 65-holding population** with it recorded. This is an **owner attestation, not independently verified broker evidence**; the other account remains **unidentified by design** — no account number, custodian, broker, holder, jurisdiction, account type or instrument detail is recorded anywhere, and none may be inferred. The 2026-11-06 export's absence of `INFY` and the revision-4/5 stored portfolio evidence (a `DHAN`-labelled row) are preserved as **separate observations**, not reconciled into a narrative; the `DHAN` label is a stored label, **not proof of account location in either direction**; no purchase, sale, transfer, pledge, gift, closure or account change is asserted, and no acquisition date or price history is asserted. IPD Strand A tracker `DEP7-OD-3` → **CLOSED 2026-12-08 — ALTERNATIVE B** with dated §9 addendum; pinned by `tests/w12_dep7_od3_owner_disposition.test.ts`; two incidental assertions in the OD-1 and OD-2 suites were widened, not weakened.
- **IRR consumes; IRR decides nothing.** `evidence/w12-dep7-od3-consumption-addendum-2026-12-08/` (this pass) pins the IPD disposition record, the IPD tracker, the OD-3 test and the preserved reconciliation record (`e47e9b69…`), plus the at-consumption-time unchanged artifacts (deposit `b555fd28…`, manifest `7c5b6022…`, overlay `3621fead…`, reconciliation `4207578f…`, B-06 records, §9-A outcomes `e99989b9…`, ODR Group 1 `aced990c…`). Zero IPD writes; the 2026-12-08 receipt files (`00-receipt.json` `4ba1492f…`, `README.md` `bdd0dc77…`) are preserved byte-identical.
- Overlay stays `3621fead…` (65 records); universe stays **2,390**; population stays **65**; arithmetic unchanged (matched 64 / export-only 4 / population-only 1; net 3 / gross 5); `INFY` keeps its universe identity, its REL-1 accepted identity `L85110KA1981PLC013115` (D05 prior CIN `L86033MH2008PLC368891` flag retained) and its reconciliation classification `ACCEPTED_HOLDING_WITHOUT_EXPORT_ROW`; B-06 remains **OPEN**; eligibility remains **`NOT_ASSERTED`**.
- **Contract `D7` remains OPEN.** This attestation closes the decision, not the evidence gate: raising `D7` requires (1) a **dated account artifact** evidencing the other account's `INFY` position (owner-supplied, registered under the same evidence rules the 68-row export followed), (2) a **re-run of the DEP-7 reconciliation** recording the account representation against that artifact, and only then (3) consideration of the **exactly-once broker-byte gate**. This addendum schedules none of those steps and grants no authorization of any kind.
- With this addendum **all three DEP7 owner decisions are consumed**; the 2026-11-06 export's absence of `INFY` and the revision-4/5 stored evidence remain separate observations; no element of this receipt other than `DEP7-OD-3`'s status is amended — remaining work is now: owner supplies the dated account artifact (if and when one exists), then the `D7` gate may be considered.
