# W12 D6 — reconciliation and installation runbook (`2026-12-07`)

**Status: EXECUTED AND VERIFIED (host evidence `d6-20261208-003623`, §9).** D6 was authorised on 2026-12-07; Arena
prepared the host commands; the owner ran them on the Windows host and supplied the evidence, which is committed
verbatim under `evidence/w12-d6-2026-12-07/host-execution-d6-20261208-003623/`. Installation is **D6-complete**;
runtime activation is a separate matter and is not claimed.

**Authorised act (contract `D6`, `W12-IPD-INTEGRATION-CONTRACT-2026-12-06.md` §5):** *"Runtime installation of the
accepted roster under `<IIPS_DATA_DIR>/investment/identity` (via the provisioning CLI, with rollback)."*

| Element | Value |
|---|---|
| Source | Receipted IPD Order-8 handoff at `d3ed592e4fc74a15e77275f5a1703bc90b754aee` (accepted in Order 12) |
| Scope | `PORTFOLIO_SUBSET` — 65 issuers, 65 securities, 65 NSE listings |
| Composition | + the separately accepted ASK Automotive BSE listing `IN:BSE:544022:B:EQUITY` (§2) |
| Strategy | `replace-all` (Order 11, Path A) |
| Target | `C:\iips-data\investment\identity` (data root `C:\iips-data`) |
| Runbook | `tools/windows/w12-d6-install-accepted-roster.ps1` |
| Machine-readable records | `evidence/w12-d6-2026-12-07/` (`00-reconciliation.json`, `01-d6-authorization.json`, `02-local-dry-run.json`) |

---

## 1. What the current target is — and what Arena can and cannot see

The host directory was **not read from Arena**. The current published set is described as 65 issuers / 65 securities /
**66 listings** (65 NSE + ASK BSE), informed by the W04-D5A / W15 successor evidence of 2026-12-07. That description is
operator-reported; the runbook's **step 1** replaces it with measured bytes (hashes, counts, ASK entries) and writes
`01-target-before.json`. No reconciliation claim below depends on trusting the description — it depends on the
**accepted** bytes and the **accepted** listing evidence, both hash-pinned.

## 2. The discrepancy, and the ruling

**The discrepancy.** The accepted source carries **65** listings (NSE only). The target is reported to carry **66**: the
extra one is `IN:BSE:544022:B:EQUITY` — ASK Automotive on BSE, scrip `544022`, group `B`, effective `2023-11-15`.
Under `replace-all`, installing the bare handoff would **silently delete** that listing.

**Why the source is NSE-only — an export boundary, not a verdict on BSE.** IPD's Mapping-2 contract §5 keeps
`BSE_LISTINGS_NOT_EXPORTED` (`bse.exported = 0`) for two structural reasons: the D05 `2026-11-08` deposit carries no BSE
listing date, and groups `A`/`B` were outside IRR's closed series grammar. The IPD export still says so at its current
branch tip (`ab0cf2a`). So the absence of a BSE listing in the handoff is **not** a rejection of the listing.

**Why the BSE listing is accepted state.** The owner accepted it on exchange-issued evidence: IPD
`W12-ASKAUTOLTD-BSE-LISTING-DATE-ACCEPTANCE-2026-12-07.md` v1.1 and `acceptance-record.json` v1.1 (BSE Notice
**20231113-37** as primary; admission-day group `B `; listing date **2023-11-15**), carried in IPD as an additive,
non-mutating runtime correction (`src/identity/d05_w12_listing_date_corrections.ts`). IRR's own registry accepts BSE
series `A`/`B`/`EQ` (W04 D4-c, `contracts/ids.ts`), so the listing loads and resolves in IRR, and IRR records the
correction with pinned entry and source reference.

**Ruling.** The listing **must be preserved**. The installation therefore uses the **accepted 65-holding bytes composed
with the accepted ASK BSE listing**, produced *before publication* by the repository's own one-time correction script
from the *accepted* bytes. Consequences, stated plainly:

- the **accepted source is not modified** — it is read, verified and copied; the composed set is a separate directory;
- the composition is **deterministic and hash-pinned**: one appended entry, byte-copied roster and corporate actions;
- **nothing is excluded** and nothing is "completed" by inference — the appended entry is the accepted one, at its
  accepted effective date, keyed to the CIN-keyed issuer the runtime records carry.

**Alternatives rejected, with reasons** (full list in `00-reconciliation.json` → `decision`): installing the bare
handoff (discards accepted state); using the current target as the install source (its bytes are not the accepted
source — its `rosterLabel` names an internal candidate, so the install would copy an artefact of unknown provenance);
hand-editing published bytes (an ungoverned write; `provision-identity` is the only validating writer, with rollback);
IPD re-export (out of D6's scope, and IPD still emits zero BSE listings).

**One visible effect, declared in advance.** `provision-identity` composes the roster label at publish time, so the
installed roster will carry
`Merged from 1 operator-supplied identity source set(s): w12-order8-identity-handoff-2026-12-06-plus-ask-bse-listing`
instead of today's internal-candidate wording. That is the accepted lineage named in the installed bytes. It is a
consequence of the authorised installation, **not** a separate label-only republish, and the runbook does not perform
one. Item **O4** is therefore closed *by this installation*, not ahead of it.

## 3. Exact command surface (from repository source — no invented flags)

`iips-platform/src/investment/cli/provision-identity.ts` supports exactly:

```
--source <dir> [--source <dir> ...]        (repeatable)
--data-root <dir> | --identity-dir <dir>   (target must resolve to <dataRoot>/investment/identity)
--preflight | --execute | --verify-only    (default: --preflight; writes nothing)
--as-of <YYYY-MM-DD>   --probe   --report <path.json>
```

Exit codes: `0` success, `1` refused or failed-and-rolled-back, `2` bad command line. `--execute` stages all three
files whole, moves the existing set aside, renames the staged files into place, re-reads and verifies the published
bytes, and restores the previous set if anything fails. There is **no** `--replace-all` flag: replace-all *is* its
publish semantics (the target directory ends up holding exactly the source set).

The composition step uses `scripts/prepare-ask-bse-correction.ts --published <dir> --out <dir>`; the post-install
semantic check uses `scripts/verify-w12-d6-install.ts --identity-dir <dir> [--json <path>]` (new in this change).

## 4. Runbook — copy/paste on the Windows host (PowerShell 5.1)

Prerequisites: the IRR checkout at or after commit `6bc955df` (this change) with `npm ci` already run in
`iips-platform`; the IPD checkout containing `d3ed592e…`; Node on `PATH`. The script runs **no** git operation of any
kind — it never fetches, pulls, checks out or resets.

**Step A — preflight only (writes nothing to the governed directory).**

```powershell
cd C:\iips-review-recovered
powershell.exe -NoExit -ExecutionPolicy Bypass -File .\tools\windows\w12-d6-install-accepted-roster.ps1
```

It verifies the IPD bundle against the accepted digests, inspects the target, writes an independent backup with
`SHA256SUMS.txt`, composes the install source, and runs `--preflight`. **Stop here** if anything prints `STOP:`.

**Step B — execute and verify (after reviewing step A's output).**

```powershell
powershell.exe -NoExit -ExecutionPolicy Bypass -File .\tools\windows\w12-d6-install-accepted-roster.ps1 -Execute
```

**Step C — re-verify at any later time (no writes).**

```powershell
powershell.exe -NoExit -ExecutionPolicy Bypass -File .\tools\windows\w12-d6-install-accepted-roster.ps1 -VerifyOnly
```

If a script step is inconvenient, the equivalent raw commands (same order, same flags) are:

```powershell
$IrrPlatform = 'C:\iips-review-recovered\iips-platform'
$IpdBundle   = 'C:\iips-production-market-data\evidence\integration\w12-order8-identity-handoff-2026-12-06\identity'
$Work        = 'C:\iips-data\d6-work'
$Composed    = Join-Path $Work 'w12-order8-identity-handoff-2026-12-06-plus-ask-bse-listing'
$env:TSX_DISABLE_CACHE = '1'
New-Item -ItemType Directory -Force -Path (Join-Path $Work 'accepted') | Out-Null
Copy-Item "$IpdBundle\*.json" (Join-Path $Work 'accepted') -Force
Get-FileHash (Join-Path $Work 'accepted\*.json') -Algorithm SHA256   # roster 2274784b…, map 5bf86195…, CA d6bc14d1…
cd $IrrPlatform
npx tsx scripts/prepare-ask-bse-correction.ts --published (Join-Path $Work 'accepted') --out $Composed
npx tsx src/investment/cli/provision-identity.ts --preflight --source $Composed --data-root C:\iips-data --report C:\iips-data\d6-work\preflight.json
npx tsx src/investment/cli/provision-identity.ts --execute   --probe --source $Composed --data-root C:\iips-data --report C:\iips-data\d6-work\execute.json
npx tsx src/investment/cli/provision-identity.ts --verify-only --data-root C:\iips-data --report C:\iips-data\d6-work\verify-only.json
npx tsx scripts/verify-w12-d6-install.ts --identity-dir C:\iips-data\investment\identity --json C:\iips-data\d6-work\semantic.json
```

Do **not** skip the backup, and do not rename the composed directory: the directory name is the roster label recorded
in the installed bytes, and the expected published digests in §5 depend on it.

## 5. Expected results (Arena-verified in a scratch dry run — `02-local-dry-run.json`)

The same command sequence was executed in the Arena sandbox against a **scratch data root** (Linux `/tmp`); the host
was not touched. Those runs fix the expected values below.

| Stage | File | SHA-256 | Bytes |
|---|---|---|---|
| Accepted source (IPD `d3ed592e`) | `eligible-roster.json` | `2274784bece6045a9b9ad943f09a616b0782c527dbae25afd578768ff21a136b` | 38,407 |
| | `listing-map.json` | `5bf86195bf3a17c230857e0af7e24a7d9db3078abaf07024bff5e3f53fa65cc2` | 35,896 |
| | `corporate-actions.json` | `d6bc14d1b676260bb0f1c2280e62956d3f6a7e07b9b9265a73b49f821185ffcd` | 70 |
| Composed install source | `eligible-roster.json` | `2274784b…` (unchanged) | 38,407 |
| | `listing-map.json` | `67b9c1d43133e579d183266b73696667c5b79ca42a6f99212b4eb8f5b678541f` | 36,567 |
| | `corporate-actions.json` | `d6bc14d1…` (unchanged) | 70 |
| **Published after D6** | `eligible-roster.json` | `e08bdaad2cdfaa47e2c038df9661ec626b4345c3b8d33ce39d5bfa39239c0310` | 37,884 |
| | `listing-map.json` | `7d2eb7323b3c75e3d3ecc4e70cb66cf8ef086c8f61a1af5b47a04bd6d70e92d0` | 36,567 |
| | `corporate-actions.json` | `1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a` | 70 |

The published roster differs from the accepted roster **only** in `rosterLabel` (verified by comparing the parsed
documents with the label excluded). Published content:

- **65 issuers / 65 securities / 66 listings / 0 corporate actions**;
- issuer statuses `ELIGIBLE` only; key basis **64 CIN + 1 equity-ISIN** (`BANKBARODA`, `IN:EQISIN:INE028A01039`);
- ASK Automotive: `IN:NSE:ASKAUTOLTD:EQ:EQUITY` (`seriesVariants: ["B"]`, broker lineage `ISIN:INE491J01022:B`) and
  `IN:BSE:544022:B:EQUITY` (BSE, series `B`, effective `2023-11-15`, issuer `IN:CIN:L34300DL1988PLC030342`);
- every listing's series valid **for its exchange**; all listing ids unique;
- three ASK resolutions `RESOLVED`: BSE by scrip, NSE by symbol with broker series `B` (`seriesVariantUsed: B`), NSE
  plain `EQ`.

Re-running the preflight after a successful install must report `plan.wouldChange false` with all three files
`UNCHANGED` — the installation is idempotent.

## 6. Rollback — and how to verify the rollback

The CLI keeps its own swap copy during publication and restores it automatically if verification fails, but that copy is
removed on success, so the runbook takes an **independent** backup first (`C:\iips-data\d6-work\backup-<stamp>` with
`SHA256SUMS.txt`).

```powershell
powershell.exe -NoExit -ExecutionPolicy Bypass -File .\tools\windows\w12-d6-install-accepted-roster.ps1 `
  -Rollback -BackupDir C:\iips-data\d6-work\backup-20261207-181500
```

Rollback re-verifies the backup against its own `SHA256SUMS.txt`, copies the three files back, asserts the restored
digests equal the recorded pre-install digests, and runs `--verify-only` on the restored set. Expected result: the three
published files are byte-identical to `01-target-before.json`. If the pre-install target did not exist, rollback removes
the three installed files instead.

## 7. Stop conditions (fail-closed — do not improvise past these)

1. Any IPD bundle file does not match the accepted digest.
2. The composed set is not exactly 65 / 65 / 66 with exactly one `IN:BSE:544022:B:EQUITY` entry.
3. The preflight reports any refusal, or any candidate digest differs from §5.
4. The published bytes after `--execute` differ from the §5 published digests, or the CLI reports `rolledBack`.
5. `verify-w12-d6-install.ts` reports `FAIL` (counts, statuses, key basis, ASK listings, per-exchange series, three
   resolutions).
6. Anything about the host state contradicts this record in a way §2 does not already explain — stop and report rather
   than adjust the source.

## 8. What is and is not true after this record

- **True now:** D6 was authorised, reconciled, prepared — **and then executed by the owner on the host** (§9), with the
  evidence committed here.
- **Still true:** every claim in this record about Arena's reach is unchanged — Arena never read or wrote
  `C:\iips-data` or `H:`, and the evidence is **operator-supplied**. Arena verified the evidence against the pinned
  expectations; it did not verify the host filesystem itself.
- **Still open after D6:** sector governance for the 55 undecided rows (identity acceptance is not sector acceptance);
  any `W15` successor re-measurement against the installed set (not requested); W12 valuation (D1–D3) unchanged.

## 9. Execution result — `d6-20261208-003623` (2026-12-08 host local; 2026-12-07 UTC)

Evidence (verbatim): `evidence/w12-d6-2026-12-07/host-execution-d6-20261208-003623/` — `01-target-before.json`,
`03-preflight.json`, `04-execute.json`, `05-verify-only.json`, `06-semantic-verification.json`, plus the operator's own
`SHA256SUMS.operator.txt`. Machine-readable summary: `evidence/w12-d6-2026-12-07/03-d6-completion.json`.

| Stage | Result |
|---|---|
| Target before | 65 issuers / 65 securities / **66 listings** / 0 actions, statuses `ELIGIBLE`; roster `d25d25cc…` (37,842 B, label `…: ask-bse-candidate`), listing-map `7d2eb732…`, corporate-actions `1d5ef030…`; both ASK listings present at `2023-11-15` |
| Preflight | `ok: true`, **0 refusals**, merge 65/65/66/0, candidate digests = the pins, plan `REPLACED` / `UNCHANGED` / `UNCHANGED`, attestation `READ_ONLY` |
| Execute | `published: true`, `replacedExisting: true`, **`rolledBack: false`**; published digests = `e08bdaad…` / `7d2eb732…` / `1d5ef030…`; probe **131 observed / 131 resolved / 0 unresolved** |
| Verify-only | available, **0 issues**, 65/65/66/0, roster label = `Merged from 1 …: w12-order8-identity-handoff-2026-12-06-plus-ask-bse-listing` |
| Semantic verification | **PASS — 17/17** checks (counts, statuses, key basis, both ASK listings, per-exchange series validity, unique ids, three ASK resolutions) |
| Rollback | **not needed**; the backup (`backup-20261208-003623`, derived from the shared runbook stamp) was not supplied as evidence |

**Byte-level outcome — exactly one file changed.** `eligible-roster.json` `d25d25cc…` → `e08bdaad…` (37,842 → 37,884 B)
because the provisioner composed the roster label from the source directory name: the label grew from
`Merged from 1 operator-supplied identity source set(s): ask-bse-candidate` (73 chars) to
`Merged from 1 operator-supplied identity source set(s): w12-order8-identity-handoff-2026-12-06-plus-ask-bse-listing`
(115 chars) — **+42 bytes**, which is exactly the file-size delta. The listing map and corporate-action table were
**already byte-identical** to the accepted composition and were reported `UNCHANGED`. So this installation verified the
full accepted composition and restored its provenance: **no issuer, security, listing or corporate action moved**, and
**O4 is closed** by the installation itself (§2), not by a separate republish.

**Two honest limits.** (1) The `131/131` probe is the CLI's declared-identifier self-consistency probe, not a
live-market resolution. (2) The `rosterVersion` / `listingMapVersion` / `corporateActionTableVersion` values in the
reports are the loader's *content* digests of the parsed documents, not file digests; the file digests are the ones
tabulated above and in §5.
