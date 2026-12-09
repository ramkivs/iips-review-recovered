# W12 D6 — host execution evidence (`d6-20261208-003623`)

Operator-supplied evidence from the authorised D6 installation on the Windows host. Files are committed **verbatim**
as supplied; `SHA256SUMS.operator.txt` is the operator's own index (CRLF line endings preserved), and `SHA256SUMS.txt`
is the repository-normalised index of what is committed here.

| File | Schema / content | What it proves |
|---|---|---|
| `01-target-before.json` | runbook inspection | The pre-install target: 65 issuers / 65 securities / **66 listings** / 0 actions, statuses `ELIGIBLE`, roster `d25d25cc…` (37,842 B, label `…: ask-bse-candidate`), listing-map `7d2eb732…`, corporate-actions `1d5ef030…`, and both ASK listings (`NSE …EQ:EQUITY`, `BSE 544022:B`) at `2023-11-15` |
| `03-preflight.json` | `provision-identity --preflight` report | `ok: true`, 0 refusals, merge 65/65/66/0, candidate digests = the pinned `e08bdaad…` / `7d2eb732…` / `1d5ef030…`, plan `eligible-roster.json REPLACED`, the other two `UNCHANGED`, attestation `READ_ONLY` |
| `04-execute.json` | `--execute --probe` report | `published: true`, `replacedExisting: true`, `rolledBack: false`; published digests equal the candidate pins; probe `131` observed / `131` resolved / `0` unresolved |
| `05-verify-only.json` | `--verify-only` report | re-read from disk: available, 0 issues, 65/65/66/0, roster label `…: w12-order8-identity-handoff-2026-12-06-plus-ask-bse-listing` |
| `06-semantic-verification.json` | `verify-w12-d6-install.ts` | `PASS`, **17/17** checks: counts, statuses, key basis, both ASK listings, per-exchange series validity, unique listing ids, three ASK resolutions |

**Byte-level outcome.** Exactly one file changed: `eligible-roster.json` (`d25d25cc…` → `e08bdaad…`, 37,842 → 37,884 B)
because the provisioner composed the roster label from the accepted-lineage source directory name (73 → 115 characters,
+42 B). The listing map and corporate-action table were **already byte-identical** to the accepted composition and were
verified `UNCHANGED`. No issuer, security, listing or corporate action moved.

**What this evidence is not.** It is operator-supplied. Arena did not read `C:\iips-data` and does not claim to have
verified the host filesystem — only that these files are internally consistent with each other and with the pinned
expectations (asserted in `iips-platform/tests/investment/w12D6Installation.test.ts`). The `131/131` probe is the CLI's
declared-identifier self-consistency probe, not a live-market resolution. No rollback was needed, so no rollback
evidence exists; the pre-install backup directory (`backup-20261208-003623`) was not supplied.
