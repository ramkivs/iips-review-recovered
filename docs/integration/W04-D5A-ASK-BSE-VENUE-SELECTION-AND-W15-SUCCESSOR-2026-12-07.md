# W04 D5-A / D4-c — ASK Automotive venue selection and the W15 successor 65-holding identity package

**Date:** 2026-12-07 · **Branch base:** `main@9fbfcb6` · **Scope:** ASK BSE identity, venue selection in
the investment identity resolver, W15 successor package. D4-c (PR #707) and W12 Order 7 (PR #708) are
**not** reopened: their contracts and tests are unchanged.

## 1. The decision this implements

The owner confirmed that **ASK Automotive is a BSE holding**: ISIN `INE491J01022`, issuer
`IN:EQISIN:INE491J01022`, BSE scrip code `544022`, BSE group `B`, listing `IN:BSE:544022:B:EQUITY`,
**BSE listing effective `2023-11-15`** (owner-supplied; no repository record dates the listing). The
runtime identity records key ASK's issuer by **CIN** — `IN:CIN:L34300DL1988PLC030342` (CIN
`L34300DL1988PLC030342`) — not by equity ISIN; see §4b. The genuine NSE listing is retained
independently. This supersedes the reading that ASK's broker series `B` was an NSE observation needing a
declared variant.

The name `D5-A` appears nowhere else in the repository (runbook §6aa line 1047 only, in the sentence
listing it as a deferred decision). It is therefore recorded here as what it is: **the decision to emit
ASK's BSE listing**, taken by the owner on 2026-12-07. No separate MAPPING-3 framework is introduced;
the mapping change is the resolver change in §3.

## 2. Source provenance — what is evidence and what is not

This is the correction made on review of the first version of this record, which cited a "W06/P7
dual-listing record". **No Dhan P7 capture exists in this repository.** The `544022` value survives in
exactly one place before this work, and it is not a source record:

| Record | What it is | What it establishes |
|---|---|---|
| `evidence/broker-import/operator-supplied/dhan-holdings-withisin.csv` | **The only ASK source record in the repository.** Row: `ASKAUTOLTD, INE491J01022, NSE, 7, …` | The broker holds ASK on **NSE**. Its `Exchange` column is the venue of the broker's own holding line; the file has no BSE column at all, so it can neither witness nor deny a BSE listing. This is why the frozen 2026-11-27 package never established one. Preserved unchanged. |
| `frontend/server/market-data/w06CoverageHandoff.test.ts:145` (`makeAskAutoAmbiguousItem`) | **A synthetic fixture, not evidence.** The suite's own header: *"Strictly offline: uses synthetic/stubbed fetch handlers and temporary directories only."* | Nothing about ASK's identity. `IN:BSE:544022:EQ:EQUITY` there is a hand-written test constant, not a Dhan capture, and it records the BSE series as `EQ`. It is **not** the source of this package's scrip code, and it was wrongly cited as such in the first version. |
| Owner confirmation, 2026-12-07 | Decision | ISIN `INE491J01022`, issuer `IN:EQISIN:INE491J01022`, BSE scrip `544022`, group `B`, effective `2023-11-15`. **The BSE row rests on this alone.** |
| Dhan P7 | **Absent** | `git grep` finds no `P7` record, no capture directory, and no `544022` outside the synthetic fixture and this work's own artifacts. |

The `B` versus `EQ` conflict therefore stands as an **unresolved evidence conflict**: nothing in the
repository adjudicates it, the owner's `B` is what is emitted, and the synthetic `EQ` form is recorded
here and in the package rather than resolved away.

## 3. The resolver change (`iips-platform/src/investment/identity/resolver.ts`)

Rule, in the ISIN path:

1. **Venue first.** An observed `exchange` narrows the candidate set to that venue *before* series is
   consulted. Narrowing only removes candidates; if it leaves nothing the full active set is restored, so
   every pre-existing diagnostic keeps its behaviour.
2. **Series second.** Exact series match, then listing-declared variants — unchanged, and now evaluated
   only over the venue-narrowed set.
3. **Cross-venue refusal.** If an *observed* series exists on more than one venue, the series identified
   nothing: the venue symbol breaks the tie, and without one the resolution fails closed with
   `AMBIGUOUS_LISTING` and the text `supply exchange or the venue symbol to disambiguate`. An observation
   that declares no series carries no series/venue conflict and keeps the documented EQ preference
   (the ISIN-only declared-identifier probe depends on it).

Why this shape: the broker symbol for ASK is the NSE ticker (`ASKAUTOLTD`), while the BSE listing carries
the numeric scrip code in its `symbol` slot. A symbol-first rule would therefore have excluded the BSE
listing and forced the very NSE reading this change removes. Series is exchange-typed since D4-c — `B` is
a BSE group and never an NSE series — so an exact `B` match can only select the BSE listing.

## 4. Tests

| Suite | Result |
|---|---|
| `tests/investment/listingVenueSelection.test.ts` (new, 13 tests) | 13/13 — BSE evidence → BSE listing; NSE evidence → NSE listing via the declared variant; `B` without an exchange → BSE; conflicting venue evidence fails closed; dual same-series listing fails closed and names the remedy; symbol and exchange each disambiguate; single-venue behaviour unchanged |
| `tests/investment/w15SuccessorPackage.test.ts` (new, 3 tests) | 3/3 — frozen package digests unchanged; 65/65 with ASK on BSE; only ASK changed |
| `npm run test:iid` | **1811 tests, 1810 passed, 0 failed, 1 skipped** (the `pwsh`-dependent Windows-parity case) |
| `tsc --noEmit` | clean |

The D4-c contract suite (`listingSeriesExchangeContract.test.ts`, 65 tests) and the W12 variant suite
(`listingSeriesVariant.test.ts`, 19 tests) run inside `test:iid` and are unchanged.

## 4a. One-time identity correction (review of the first publication)

`iips-platform/scripts/prepare-ask-bse-correction.ts` prepares the exact minimal identity-data change:
a candidate directory that differs from a published identity set by **one appended listing entry**.

| | |
|---|---|
| Appended | `IN:BSE:544022:B:EQUITY` — `securityId IN:ISIN:INE491J01022`, `issuerId IN:CIN:L34300DL1988PLC030342`, `symbol 544022`, `series B`, `instrumentType EQUITY`, `effectiveFrom 2023-11-15` |
| Untouched | `eligible-roster.json` (every issuer and security it carries, at whatever scale) and `corporate-actions.json` — copied byte-for-byte, hashes asserted equal; the published run in §4c confirms it on a 65-issuer set |
| Listing map | every pre-existing entry keeps its order and content; one entry is appended |
| Refusals | non-canonical published bytes; a roster without ASK's issuer or security (that would be a provisioning act, not this correction); an already-present BSE listing (one-time, not repeatable); a candidate that fails the identity loader |
| Verified in Arena on a host-shaped fixture | 2,388 issuers / 2,388 securities / 2,388 listings → 2,388 / 2,388 / 2,389, roster and action hashes unchanged, corrected set loads, refusal cases refuse (`askBseCorrection.test.ts`, 7/7). The fixture scale is a test parameter, **not** the governed set's size — see §4c |

**Before/after hashes of the governed set cannot be established from Arena** — the identity directory is a
host artifact. The operator's run produces them: `prepare-ask-bse-correction.ts --published
<runtimeIdentityDir> --out <candidate>` prints per-file SHA-256 before and after, and `provision-identity.ts
--preflight` re-reports them and writes nothing. That run was made on 2026-12-07 and is recorded in §4c.

## 4b. Issuer key basis — corrected against the runtime identity records

The first version of the correction script expected `IN:EQISIN:INE491J01022` and would have **refused on
the real roster**, where ASK's issuer is CIN-keyed. The supplied runtime records are:

| Record | Value |
|---|---|
| Issuer | `IN:CIN:L34300DL1988PLC030342` — CIN `L34300DL1988PLC030342`, key basis `CIN` |
| Security | `IN:ISIN:INE491J01022` (ISIN `INE491J01022`), bound to that issuer |
| Existing listing | `IN:NSE:ASKAUTOLTD:EQ:EQUITY` |
| Added listing | `IN:BSE:544022:B:EQUITY` — same issuer, same security, series `B`, effective `2023-11-15` |

The script now refuses, rather than silently mis-binding:

- a roster that does not carry `IN:CIN:L34300DL1988PLC030342`;
- an issuer whose `cin` member is not `L34300DL1988PLC030342` (the key basis would not match the record);
- a security `IN:ISIN:INE491J01022` bound to any issuer other than that CIN issuer;
- an equity-ISIN-keyed ASK issuer (`IN:EQISIN:INE491J01022`), which is the shape this correction
  previously — wrongly — assumed.

**One caveat on the publish step.** `prepare-ask-bse-correction.ts` writes the roster and corporate-action
files byte-identically, and the correction suite asserts their SHA-256 are unchanged. The provisioner's
`--execute` then re-merges and rewrites all three files with a merged `rosterLabel`, so the *published*
bytes of all three change even though no issuer, security, corporate action or unrelated listing record
changes. `--preflight` prints both digest sets for exactly this reason.

## 4c. Publication to the governed set (2026-12-07, operator-reported)

The owner ran the publish step against `C:\iips-data\investment\identity`. This section records what the run
reported. It is **operator-reported, not Arena-verified**: that directory is a host artifact and does not
exist in this repository.

| | |
|---|---|
| Command | `provision-identity.ts --source C:\tmp\ask-bse-candidate --data-root C:\iips-data --execute --as-of 2026-11-27 --report C:\tmp\ask-bse-execution.json` |
| Result | `RESULT PASS` — published, then re-loaded through the identity loader; `rolledBack false`, `replacedExisting true` |
| Counts | 65 issuers / 65 securities / **65 → 66 listings** / 0 corporate actions |
| `eligible-roster.json` | source `42b44b17…` 37,863 B — identical to the pre-existing published roster, so the preparation step changed nothing in it → published `d25d25cc…` 37,842 B |
| `listing-map.json` | existing `81ac4c41…` 35,896 B → published `7d2eb732…` 36,567 B |
| `corporate-actions.json` | `1d5ef030…` 70 B, **unchanged** |
| Versions after publishing | roster `08cc2e02…`, listing map `d67757c9…`, corporate actions `0b1d3cbf…` |

**What the counts establish.** The listing count rose by exactly one while the issuer and security counts did
not move, and the corporate-action table was not rewritten. That is the shape the correction was built for:
ASK's BSE listing appended to a set whose NSE listing stays. It does not, by itself, prove the appended
record is `IN:BSE:544022:B:EQUITY` — that needs the record-level comparison at the end of this section.

**Three facts this run exposes that were not known before it.**

1. **The governed set at this path holds 65 issuers, not 2,388.** Its own supplied label names the handoff it
   was published from (`w12-order8-identity-handoff-2026-12-06`). The 2,388-issuer revision-4/5 roster of §5
   lives under a different data root (`H:\IIPS\runtime\…`) and **was not touched by this run**. Whether IRR
   reads this set or that one is an owner decision; until it is answered, "ASK's BSE listing is published" is
   true of `C:\iips-data\investment\identity` only.
2. **The published provenance label now names the scratch source directory.** The provisioner composes
   `rosterLabel` from the source *set names* (`src/investment/identity/provision.ts`: `Merged from N
   operator-supplied identity source set(s): <names>`), so publishing from `C:\tmp\ask-bse-candidate`
   produced `Merged from 1 operator-supplied identity source set(s): ask-bse-candidate`. The handoff name
   survives only in the run's disclosure line. Publishing the same records from a directory named for the
   lineage would restore a meaningful label without changing a single record.
3. **No rollback copy is retained.** `publishIdentitySources` moves the previous set to
   `<target>.iips-previous`, renames the staged files in, verifies, then deletes that directory on success
   (`provision.ts:1058`, `provision.ts:1119`). The pre-publish bytes therefore exist only in
   `C:\tmp\ask-bse-candidate` and in the report file.

### Byte-level reconciliation of the published set

Both open byte facts are resolved, by reproducing the publish sequence in Arena with the same code and
comparing the results. Transcript: `evidence/w15-ask-bse-byte-comparison-2026-12-07/`.

| Question | Answer |
|---|---|
| Roster was 21 B shorter than its source | **Entirely the composed label.** `rosterLabel` goes 94 chars → 73 chars:
`…: w12-order8-identity-handoff-2026-12-06` → `…: ask-bse-candidate`; 94 − 73 = **21**. The reproduction shows the
same mechanism (a 94 → 65 char label gives exactly −29) and everything in the roster except `rosterLabel` is
deep-equal: 65 issuers, 65 securities, unchanged. |
| Listing map: same length, different digest | **Key canonicalisation of the one appended entry.** `serializeIdentityFile`
(`provision.ts`) writes canonical bytes — keys sorted, two-space indent, trailing newline — while the preparation
script writes the appended entry in its own key order. Byte length is order-independent, so the digest moves and the
size does not. The reproduction shows 66 entries, deep-equal, same order, same listing IDs; the only changed lines are
that entry's own keys. |

Note the correction to an earlier figure in this record: the label difference was stated as 19 B. It is **21** —
`2026-12-06` is ten characters, not eight — and with that the roster delta is fully accounted for.

**What this establishes:** no identity record was added, removed, renamed or re-keyed by the publication. The one
record-level change is the appended `IN:BSE:544022:B:EQUITY`, which the 131/131 probe confirms independently.

**What it does not:** the host files are not in this repository, so this is a reproduction of the mechanism, not a
diff of the host bytes. A direct `Compare-Object` on the host confirms both in one step — left-hand side
`C:\tmp\ask-bse-candidate`, which still exists, because the provisioner deletes `<target>.iips-previous` on success.

### Probe result (2026-12-07, operator-reported)

`provision-identity --verify-only --probe --data-root C:\iips-data --as-of 2026-11-27` — read-only, `RESULT
PASS`, `attestation READ_ONLY`.

| | |
|---|---|
| Records | 65 issuers / 65 securities / 66 listings / 0 corporate actions — unchanged from the publication |
| Probe class | `DECLARED_IDENTIFIER_SELF_CONSISTENCY` — one observation per roster security (ISIN path) and one per listing (exchange/symbol path) |
| Counts | **131 observed, 131 resolved, 0 unresolved, 0 `ISSUER_KEY_CONFLICT`** (65 + 66 = 131) |
| ASK security | `probe-isin:IN:ISIN:INE491J01022` → `IN:CIN:L34300DL1988PLC030342`, basis `ISIN` |
| ASK listings | `IN:BSE:544022:B:EQUITY` → **RESOLVED**, basis `EXCHANGE_SYMBOL`; `IN:NSE:ASKAUTOLTD:EQ:EQUITY` → **RESOLVED**, same issuer |

**What this closes.** The appended record is exactly `IN:BSE:544022:B:EQUITY`, on the CIN issuer, and ASK's NSE
listing is still present and still resolves. The 66 listing probes are 65 NSE entries plus the one BSE entry, and
the 65 NSE symbols and 65 ISINs are the same sets the W15 reconstruction carries — so no listing or security was
lost, replaced or re-keyed by the publication.

**What it does not close, and does not claim.** The probe class is self-consistency: it proves the published set
resolves *its own declared identifiers*. It is **not** a reading of holdings and establishes nothing about any
portfolio, watchlist or broker surface. The two byte-level questions above also remain open — the probe enumerates
listings but does not explain the roster's 2 unexplained bytes or the listing map's equal-length, different digest.

### Fidelity gap this probe exposes: issuer key basis in the W15 packages

The same output names the governed issuer for all 65 securities, and **64 of them are CIN-keyed**; the only
`IN:EQISIN:`-keyed issuer in the governed set is Bank of Baroda (`IN:EQISIN:INE028A01039`). Both W15 packages key
the opposite way: `evidence/w15-candidate-o1-roster-impact-2026-11-27/outcomes-65.json` records 64 resolved rows
as `IN:EQISIN:<ISIN>` (ASK being the one unresolved row), and the 2026-12-07 successor inherits that convention. So
for 64 of 65 rows the packages' `issuerId` is **not** the governed issuer ID, even though `securityId` and
`listingId` match exactly.

**Closed by regenerating the successor against the governed keys.** The successor now takes its issuer IDs from
`evidence/governed-issuer-key-basis-2026-12-07/probe-isin-to-issuer-2026-12-07.json`, transcribed from this probe and
pinned by `tests/investment/governedIssuerKeyBasis.test.ts`. Every one of its 65 `issuerId` values is now an ID the
governed set actually carries, and the drift report was split so the two kinds of change can never be confused:

| | |
|---|---|
| Rows whose `issuerId` differs from the frozen record | **64 of 65** — 63 previously-resolved rows re-expressed
(frozen `IN:EQISIN:<ISIN>` → governed `IN:CIN:<CIN>`) plus ASK, which the frozen record left unresolved and which is
the row this correction exists for |
| Rows keeping the frozen issuer ID | **1** — Bank of Baroda, whose governed key *is* `IN:EQISIN:INE028A01039` |
| Resolution drift | **0** — same security, same listing, same state, same resolution basis for every previously
resolved row |
| Resolution changes | **1** — ASK, `AMBIGUOUS_LISTING` → `IN:BSE:544022:B:EQUITY`, the accepted correction |

The frozen predecessor is untouched: it keeps its `IN:EQISIN:` keys and remains byte-identical to its
`SHA256SUMS.txt`. A key-basis re-expression is recorded here as exactly that, never as an identity regression.

## 5. The successor package

`evidence/w15-candidate-o1-roster-impact-2026-12-07/` — generated by
`iips-platform/scripts/generate-w15-successor-package.ts`. The identity sources are named
`reconstructed-*` on purpose: they are a reconstruction, not a governed deposition, and they carry no
certified sector data, so they are deliberately not named `eligible-roster.json`. The predecessor
`evidence/w15-candidate-o1-roster-impact-2026-11-27/` is **untouched** and its `SHA256SUMS.txt` re-verifies.

| | |
|---|---|
| Rows | **65** |
| Resolved | **65** |
| Unresolved | **0** |
| ASK | `RESOLVED` → `IN:BSE:544022:B:EQUITY` (basis `ISIN`, no variant used) |
| Resolution drift vs the frozen record | **0** of the 64 previously-resolved rows |
| Resolution changes | exactly 1 — ASK |
| Rows whose `issuerId` differs from the frozen record | **64** — 63 key-basis re-expressions + ASK (null → governed key) |
| Rows keeping the frozen `issuerId` | **1** — Bank of Baroda, whose governed key is the equity-ISIN form |
| Issuer keys | **64 `IN:CIN:`, 1 `IN:EQISIN:`** — the governed mix, every ID taken from the governed set |
| `rosterLabel` | names `w12-order8-identity-handoff-2026-12-06` **and** says it is a reconstruction |

**Issuer key basis.** The package no longer invents `IN:EQISIN:<ISIN>` keys. It reads
`evidence/governed-issuer-key-basis-2026-12-07/probe-isin-to-issuer-2026-12-07.json` — the ISIN → `issuerId`
mapping of the governed set, transcribed from the 131/131 read-only probe (§4c) — and the generator refuses to run
if any of the 65 ISINs is missing from it. The drift report separates *resolution drift* (substance: security,
listing, state — must be 0) from *key-basis re-expression* (form: the same row named by its governed CIN key), so
the 64-row change is reported as what it is and cannot be read as 64 identity regressions. The frozen predecessor
keeps its `IN:EQISIN:` keys untouched.

**Limitation, stated plainly.** The revision-4/5 runtime roster
(`H:\IIPS\runtime\iips-data\investment\identity`, rosterVersion `sha256:4baa4e59…e7199`, 2388
issuers/securities/listings) is a host artifact and is not published in this repository, and **the 2026-12-07
publication did not touch it**. The successor's identity source set is therefore **reconstructed from the frozen
package's own outcome record** for securities and listings — the `securityId`/`listingId` each resolved row
recorded — with issuer IDs from the governed `C:` set and the ASK listings from the evidence in §2. Every rebuilt
listing names its provenance in `sourceRef`; `effectiveFrom` is the sealed observation date, not a listing-history
date, except ASK's BSE listing, which carries the owner-supplied `2023-11-15`.

What that means: the package proves the **resolver behaviour** (including ASK → BSE), that the correction moved
exactly one row, and that its issuer IDs are governed ones. It does **not** re-resolve the 65 holdings *from* the
governed roster — that needs the generator run against `C:\iips-data\investment\identity`, which is not in this
repository and has not been done.

## 6. Not claimed

- **No host execution by Arena.** The publication and the probe in §4c are operator-reported; the governed
  directory is not in this repository and nothing here was run against it.
- No roster-sourced re-resolution of the 65 holdings from the governed set (§5), and no observation of, or claim
  about, the 2,388-issuer runtime roster under `H:\IIPS\runtime\…`.
- No change to D4-c sets, the W12 variant mechanism, the W10/W11 scripts, `seriesVariants` semantics, or
  any NSE-only behaviour.
- `IN:BSE:544022:EQ:EQUITY` is not emitted; the P7 record stating `EQ` remains a preserved, conflicting
  source record.
- The published host set's `rosterLabel` still names the scratch source directory (§4c, fact 2). It was **not**
  republished to change it; only the package's own label carries the lineage.

## 7. Operative identity set — scope and the remaining integration dependency

Two identity sets exist on the host and they are not the same artifact.

| Set | Path | Scale | Status after 2026-12-07 |
|---|---|---|---|
| Governed `C:` set | `C:\iips-data\investment\identity` | 65 issuers / 65 securities / **66** listings / 0 actions | **Operative for the bounded ASK/W15 correction.** Carries the appended BSE listing; read by the 131/131 probe |
| Runtime `H:` roster | `H:\IIPS\runtime\iips-data\investment\identity` | 2,388 issuers / securities / listings (revision 4/5, rosterVersion `sha256:4baa4e59…e7199`) | **Not modified, not probed, not verified** by any part of this work |

The `C:` set is operative **for this correction** because it is the only set observed to meet the correction's
precondition — ASK's CIN issuer and its NSE listing already present, so the change is one appended listing and
nothing else — because it is the set the owner's own publish and verify commands targeted, and because its scale is
the 65-holding scale the W15 package describes.

**Remaining integration dependency.** Whether IRR's runtime reads the `C:` set or the `H:` roster is an owner
decision this record does not make. If the runtime source is the `H:` roster, then ASK's BSE listing is **not** in the
runtime identity set, and closing that needs the same correction applied there — a separate provisioning act against a
set that has not been read, probed or modified here, and one that this work does not authorise. Until that is answered,
the claim is scoped exactly: *ASK's BSE listing is published in `C:\iips-data\investment\identity`.*
