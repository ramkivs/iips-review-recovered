# W05 Step 1 capture — test-G stale assertion corrected to the strict-mode `Get-W05Prop` read (2026-12-06)

Scope: `iips-platform/tests/investment/w05Step1Capture.test.ts` (test G) only.
Test-contract correction only: **no production behaviour changed** (`tools/windows/W05-SCRIPT-HELPERS.psm1`,
`W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1` and every `src/` file are untouched). This record
makes **no W05 completion or acceptance claim**; W05's standing status is as recorded in tracker
§16.383 and is unchanged by this entry.

## 1. The stale assertion

Test G ("stored identity and resolver state travel side by side, divergence recorded", added
2026-11-28 in `cb14067d` with capture contract v2) pinned the mechanism the helper used at the
time to read the served resolver fields:

```ts
assert.match(helpersCode, /resolverState\s*=\s*\$item\.state/, 'served resolver state carried on the row');
assert.match(helpersCode, /resolverReason\s*=\s*\$item\.reason/, 'served resolver reason carried on the row');
```

`helpersCode` is `tools/windows/W05-SCRIPT-HELPERS.psm1` with comments and string literals
stripped. PR #667 (`9171073b`, 2026-12-02, "fix(w05): repair fixtures and strict-mode capture")
changed the two reads to

```powershell
$resolverState  = Get-W05Prop -Object $item -Name 'state'
$resolverReason = Get-W05Prop -Object $item -Name 'reason'
```

without updating the test (the test file's last change remains `cb14067d`). Since then the file
reports 11 tests / 10 pass / **1 fail**, and `npm run test:iid` reports 1,726 / 1,727 — the single
platform failure recorded in the W19 regression bundle
(`evidence/integration/w19-current-main-regression-2026-12-05/`) and tracker §16.392 item (5).

## 2. Why the implementation change was correct and the assertion stale

`Get-W05Prop` (same module, L68) is a strict-mode-safe optional property read: it looks the key
up through `PSObject.Properties[$Name]` and returns `$null` for an absent key. Its docstring
records the root cause it fixed — the 2026-11-29 W04-embedded STEP1 failure
`STL-03-W04-20261129T121416Z` (`PropertyNotFoundException` at
`W05-STEP1-CAPTURE-REVISION1-IDENTITIES.ps1:259`): under `Set-StrictMode -Version Latest` a
direct `$item.state` on a served object that does not carry `state` throws instead of yielding
`$null`, and the whole capture degraded to FAILED-EXCEPTION. The same commit moved the other
`$item.*` reads (`observationId`, `portfolioId`, `raw`, `upstreamStatus`) behind the accessor.

The **contract** test G guards is unchanged by that commit: the served resolver state and reason
are still read from the served item's `state` / `reason`, carried on the census row verbatim
(`resolverState = $resolverState`, `resolverReason = $resolverReason`, L572–573), and a stored
identity on a row whose resolver state is not `RESOLVED` is recorded in `DivergentRows` (L559–560),
which Step 1 reports as the `stored-identity-vs-resolver-state` check. Only the read mechanism
changed — from a strict-mode-throwing direct read to the accessor — so the assertion was pinning a
superseded implementation shape, not a behaviour.

## 3. The correction (commit `bd46f7f6`)

Test G now validates the current strict-mode implementation **and** the unchanged contract; the
two stale regexes are replaced and the contract is strengthened, not relaxed:

| # | Assertion (on what) | Pins |
|---|---|---|
| 1 | `resolverState\s*=\s*Get-W05Prop -Object \$item -Name ''` (stripped) | state read goes through the accessor from `$item` |
| 2 | `resolverReason\s*=\s*Get-W05Prop -Object \$item -Name ''` (stripped) | reason read goes through the accessor from `$item` |
| 3 | `resolverState\s*=\s*Get-W05Prop -Object \$item -Name 'state'` (**raw**) | the exact served property `state` (the stripper collapses literals to `''`, so #1 alone could not tell `state` from any other name) |
| 4 | `resolverReason\s*=\s*Get-W05Prop -Object \$item -Name 'reason'` (**raw**) | the exact served property `reason` |
| 5 | `function Get-W05Prop \{[\s\S]*?\$Object\.PSObject\.Properties\[\$Name\]` (stripped) | the strict-mode guarantee itself: the accessor reads via `PSObject.Properties` |
| 6 | `doesNotMatch /\$item\.(state\|reason)\b/` (stripped) | no direct strict-mode-throwing read remains anywhere in the module |
| 7 | `resolverState\s*=\s*\$resolverState` (stripped) | the served state is carried on the row verbatim (the original message said "carried on the row"; the old regex only checked the local read) |
| 8 | `resolverReason\s*=\s*\$resolverReason` (stripped) | the served reason is carried on the row verbatim |
| 9–10 | `DivergentRows` (helpers) / `stored-identity-vs-resolver-state` (Step 1) | unchanged from the original test |

Non-vacuity: five single-defect mutations of the helpers module (direct read reintroduced; wrong
property name; carriage dropped; accessor made non-strict; reason read reverted) each fail test G
exactly (11 tests · 10 pass · 1 fail) and the module is restored to its committed blob after each
— verbatim log in the evidence bundle (`test-g-mutation-proof.txt`).

## 4. Verification evidence (IRR Linux sandbox, 2026-12-06; Node `v22.22.3`)

Executed at commit `bd46f7f6` with a clean `iips-platform/` tree; manifest and file SHA-256s in
`environment.txt`.

| Suite | Command | Before (`main@c902e353`) | **At `bd46f7f6`** |
|---|---|---|---|
| Affected file | `cd iips-platform && npx tsx --test tests/investment/w05Step1Capture.test.ts` | 11 · 10 pass · **1 fail** | **11 · 11 pass · 0 fail · exit 0** |
| Complete IID suite | `cd iips-platform && npm run test:iid` | 1,727 · 1,726 · **1 fail** · exit 1 | **1,727 · 1,727 · 0 fail · exit 0** |
| Platform regression | `cd iips-platform && npm test` | 678 · 678 | **678 · 678 · 0 fail · exit 0** |

**Remaining failures: none** in the three suites above. Not executed here: the Windows-only
Pester suite (`tools/windows/W05-SCRIPTS.Tests.ps1`) and the PowerShell Step 1 capture itself —
this sandbox has no PowerShell; CI (`.github/workflows/ci.yml`) does not run the `iips-platform`
suites, so the committed TAP files are the execution evidence.

## 5. Evidence bundle

`evidence/integration/w05-step1-capture-test-g-correction-2026-12-06/` — `environment.txt`,
the three verbatim `.tap` logs (no whitespace normalization required: zero failures, no
`actual:` echo), `test-g-mutation-proof.txt`, this bundle's `README.md`, and `SHA256SUMS`
covering every file.

## 6. Publication

Test correction commit `bd46f7f6` (branch `arena/4932af06-iips-review-recovered`); this record,
the evidence bundle and tracker §16.393 follow in the next commit on the same branch. W19
tracker §16.392 outstanding item (5) — "W05 test-G correction + `test:iid` re-run" — is
discharged by this entry; W19's IPD-owned items and its **OPEN / NOT ACCEPTED** status are
unchanged.

**Publication note (added 2026-12-06).** PR #705 **MERGED** into `main` at `2026-12-06T06:45:44Z`, merge commit `8024b0d324e0` (commits `bd46f7f6`, `d8a22c12`). W05 was subsequently recorded as **ACCEPTED / COMPLETE** by explicit owner direction on the published verification — see tracker §16.394 and the "Status update — 2026-12-06" section of `docs/integration/W05-PRINCIPAL-ACCEPTANCE-RECORD-2026-11-23.md`. The scope statement in §1 of this record ("no W05 completion or acceptance claim") describes this record's own scope at publication and is unchanged.
