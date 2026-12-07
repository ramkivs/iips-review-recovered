# W12 Order 11 decision + Order 12 acceptance — evidence (`2026-12-07`)

Machine-readable records for the two owner acts of 2026-12-07. The narrative records are
`docs/integration/W12-ORDER11-DELIVERY-SCOPE-AND-INSTALL-STRATEGY-DECISION-2026-12-07.md` and
`docs/integration/W12-ORDER12-GOVERNED-ROSTER-ACCEPTANCE-2026-12-07.md`.

| File | Schema | What it records |
|---|---|---|
| `00-order11-decision.json` | `IRR_W12_ORDER11_DECISION_V1` | **Path A** — `PORTFOLIO_SUBSET` (65 holdings) with the `replace-all` installation strategy; the runtime governed identity root is the governed `C:` 65-holding set; `FULL_UNIVERSE` (2,388) rejected for this decision |
| `01-order12-acceptance-record.json` | `IRR_W12_ORDER12_ROSTER_ACCEPTANCE_V1` | The owner acceptance act on the governed 65-holding roster (`PROPOSED` → accepted), its prerequisites P1–P4, the accepted artefact's pinned digests, the effects, the explicit non-effects, and the limitations |
| `02-order9-parity-check.json` | `IRR_W12_ORDER9_PARITY_CHECK_V1` | Independent read-only re-verification of the Order 9 comparison: **0** core identity field diffs across 65 issuers; issuer and security ID sets identical; the single intentional difference is the `status` field (`ELIGIBLE` in the IPD bytes vs `PROPOSED` in the IRR proposal), which is exactly what Order 12 resolves |

## Provenance

- The IPD-side bytes were read at `d3ed592e4fc74a15e77275f5a1703bc90b754aee` (IPD `main` since
  `ade54a3e5fae883103362b3bbcd49df27a8b9610`, PR #269) from a bare clone of
  `ramkivs/iips-production-market-data`, via `git cat-file -p`; SHA-256 and byte lengths were recomputed and
  compared against the receipt pins in `evidence/w12-order8-identity-handoff-receipt-2026-12-07/00-receipt.json`
  before any comparison was made.
- The IRR-side proposal was read at branch `arena/89059f91-iips-review-recovered` @ `639f4a4f…`
  (`docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json`, `bb06eead…`).
- The Order 9 parity result is **Arena-observed, read-only**. The Order 10 preflight result is **owner-reported**
  and is labelled as such in `01-order12-acceptance-record.json` (`prerequisites[].provenance`).

## What these records do not mean

- **Not an installation.** No `provision-identity --execute` was run; nothing was written to
  `C:\iips-data\investment\identity`, any scratch data root, or `H:`. D6 remains open and unauthorised.
- **Not a publication.** No roster, label, manifest or evidence file was published or republished; **O4**
  (the published set's `rosterLabel` provenance) remains open.
- **Not a vendored copy.** The IPD bundle is not copied into IRR; only its digests and counts appear here.
- **Not a scope change.** No issuer added or removed; the ASK Automotive BSE listing is a separately recorded
  correction and is not relabelled by the acceptance.
- **Not an activation.** Acceptance is not runtime use; nothing reads the roster differently as a result.

## Verification

`iips-platform/tests/investment/w12Order11Order12.test.ts` asserts the invariants of all three files: the pinned
digests and counts, the `PATH_A` decision, `REPLACE_ALL`, the `PROPOSED` → accepted transition, the
non-execution flags, the presence of the `Digest-SHA256` manifest below, and the absence of any vendored bundle
in this repository.
