# W12 D6 — reconciliation, authorization and local dry run (`2026-12-07`)

Machine-readable records for the D6 preparation. The narrative record is
`docs/integration/W12-D6-RECONCILIATION-AND-INSTALLATION-RUNBOOK-2026-12-07.md`; the host runbook is
`tools/windows/w12-d6-install-accepted-roster.ps1`.

| File | Schema | What it records |
|---|---|---|
| `00-reconciliation.json` | `IRR_W12_D6_RECONCILIATION_V1` | The accepted 65-listing source vs the reported 66-listing target; the governing evidence on both sides; the ruling (**PRESERVE_VIA_GOVERNED_COMPOSITION**), the rejected alternatives, the composed pins, and the stop conditions |
| `01-d6-authorization.json` | `IRR_W12_D6_AUTHORIZATION_V1` | The owner's D6 authorization (scope, strategy, source, target), the execution model (owner on the Windows host; Arena must not touch `C:`/`H:`), and what is explicitly **not** claimed |
| `02-local-dry-run.json` | `IRR_W12_D6_LOCAL_DRY_RUN_V1` | Arena-observed dry run of the exact command sequence against a **scratch** data root: commands, exit codes, candidate and published digests, the composed label, counts and the three ASK resolutions |
| `03-d6-completion.json` | `IRR_W12_D6_COMPLETION_V1` | **`EXECUTED_AND_VERIFIED`** — the host execution result: before/after digests, plan actions, publication flags, probe totals, 17/17 semantic checks, the byte-level outcome (only the roster label changed), rollback not needed, and what Arena did and did not verify |
| `host-execution-d6-20261208-003623/` | operator-supplied, verbatim | The five host reports plus the operator's own `SHA256SUMS.operator.txt` (see that directory's README) |

## The ruling in one line

The ASK Automotive BSE listing `IN:BSE:544022:B:EQUITY` **must be preserved**. The accepted source excludes BSE by
IPD's *export* contract (`BSE_LISTINGS_NOT_EXPORTED`), not because the listing is invalid; the listing itself is
separately accepted evidence (IPD `W12-ASKAUTOLTD-BSE-LISTING-DATE-ACCEPTANCE-2026-12-07` v1.1, BSE Notice
20231113-37, effective `2023-11-15`) and IRR accepts BSE series `A`/`B`/`EQ`. D6 therefore installs the accepted bytes
**composed** with that listing, produced before publication by the repository's own correction script from the accepted
bytes — the accepted source is not modified, and a bare replace-all that would silently delete the listing is refused.

## What these records do not mean

- **`01-d6-authorization.json` is a point-in-time record.** It carries `status: AUTHORISED_PREPARED_NOT_EXECUTED` because
  that was its state when written; the execution that followed is recorded in `03-d6-completion.json`
  (`EXECUTED_AND_VERIFIED`), not by rewriting the authorization.
- **The evidence is operator-supplied.** Arena did not read or write `C:\iips-data` or `H:`; it verified the supplied
  files against the pinned expectations, and says so.
- **Installation is not activation.** No live-market or runtime probe was run, and none of the `131/131` self-consistency
  probe's resolutions is claimed as a market fact.
- **Not a republish.** The roster label will change as an inherent effect of the authorised installation (the
  provisioner composes it from the source directory name); no standalone label-only republish is performed, here or in
  the runbook.
- **Not a scope change.** No issuer, security, exchange or corporate action is added beyond the accepted ASK BSE
  listing; the 65-holding population is exactly the accepted one.

## Provenance

- Accepted bytes: IPD `d3ed592e4fc74a15e77275f5a1703bc90b754aee`, read-only (`git cat-file -p`) from a bare clone; the
  three digests were recomputed and matched against the receipt pins before use.
- Composed set: `iips-platform/scripts/prepare-ask-bse-correction.ts` run twice, byte-identical output (deterministic).
- Dry run: scratch data root `/tmp/d6/dataRoot` in the Arena sandbox, Linux; the same CLI the runbook invokes.
- Verification: `iips-platform/tests/investment/w12D6Installation.test.ts` asserts the pins, the ruling, the runbook's
  flag surface (only flags the CLI defines), the non-execution claims and this bundle's digests.
