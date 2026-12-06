# W05 — Step 1 capture test-G assertion correction — execution evidence (IRR side) — 2026-12-06

**Status: test-contract correction evidence only. Not a W05 completion or acceptance claim; no
production code changed.** Companion record:
`docs/integration/W05-STEP1-CAPTURE-TEST-G-STRICT-MODE-ASSERTION-CORRECTION-2026-12-06.md`;
tracker entry §16.393.

## 1. What was executed

| Field | Value |
|---|---|
| IRR commit (test correction) | `bd46f7f6d8e62e0e78acd2cc2cac363848f582ed` — `fix(w05): correct stale test-G assertion to the strict-mode Get-W05Prop read` (parent `9e34ba4f`); working tree clean at execution (`git status --porcelain` → only this new bundle directory) |
| File changed | `iips-platform/tests/investment/w05Step1Capture.test.ts` only (+19 / −2; test G) |
| Production file under assertion | `tools/windows/W05-SCRIPT-HELPERS.psm1` — **unchanged**; blob `451dd93bae2344416242dff97667ade6653c2caf` (last commit `7c954bb7`) |
| Environment | Linux sandbox (not the Windows operator host); Node/npm/tsx versions, package manifests and SHA-256s in `environment.txt`. The Windows-only Pester suite (`tools/windows/W05-SCRIPTS.Tests.ps1`) was **not** executed here (no PowerShell) |
| Suites | the two `iips-platform` suites the W19 baseline ran (`npm test`, `npm run test:iid`) plus the single affected file |

## 2. Results

| Suite | Command | Before (at `main@c902e353`, W19 bundle) | **At `bd46f7f6`** | Log |
|---|---|---|---|---|
| Affected file, isolated | `cd iips-platform && npx tsx --test tests/investment/w05Step1Capture.test.ts` | 11 tests · 10 pass · **1 fail** (test G) | **11 tests · 11 pass · 0 fail · exit 0** | `platform-iid-w05Step1Capture-single.tap` |
| IRR platform IID | `cd iips-platform && npm run test:iid` | 1,727 · 1,726 pass · **1 fail** · exit 1 | **1,727 · 1,727 pass · 0 fail · exit 0** | `platform-iid.tap` |
| IRR platform regression | `cd iips-platform && npm test` | 678 · 678 pass | **678 · 678 pass · 0 fail · exit 0** | `platform-regression.tap` |

The three `.tap` files are the verbatim `tsx --test` output (with the `npm run` header lines and a
final `exit_code=N` line appended). **No whitespace normalization was needed**: with zero
failures the TAP contains no verbatim `actual:` echo, and `grep -c -E '[[:space:]]+$'` → 0 on
all three files. `SHA256SUMS` covers every file in this directory.

## 3. Non-vacuity proof for the corrected detector (test G)

The test file's methodology requires every detector to fire on the exact pinned-defect shape.
`test-g-mutation-proof.txt` is the verbatim log of the script below (the full script also prints
the commit, the sed expression, the applied `git diff -U0` lines and the restored blob identity
for each mutation), run at `bd46f7f6` with a clean tree: each mutation applies one defect to the
helpers module, runs the single-file suite, and restores the file from the committed blob; the
final tree check is empty. No post-processing was applied to the log.

| Mutation | Defect shape reintroduced | Result |
|---|---|---|
| MUT-1 | `$resolverState = $item.state` — the superseded direct read | 11 tests · 10 pass · **1 fail = G** |
| MUT-2 | `-Name 'status'` instead of `'state'` — identical after the test's string-stripping, caught by the raw-source pin | 11 · 10 · **1 fail = G** |
| MUT-3 | row carriage dropped (`resolverState = $null`) | 11 · 10 · **1 fail = G** |
| MUT-4 | `Get-W05Prop` reads the property directly (throws under strict mode) | 11 · 10 · **1 fail = G** |
| MUT-5 | `$resolverReason = $item.reason` — reason read reverted | 11 · 10 · **1 fail = G** |

Script (reproducible from the repository root at `bd46f7f6`):

```bash
H=tools/windows/W05-SCRIPT-HELPERS.psm1
cd "$(git rev-parse --show-toplevel)"
run() { (cd iips-platform && ./node_modules/.bin/tsx --test tests/investment/w05Step1Capture.test.ts > /tmp/m.tap 2>&1); echo "   result: $(grep -E '^# (tests|pass|fail)' /tmp/m.tap | tr '\n' ' ' | sed 's/ $//')"; echo "   failing: $(grep -E '^\s+not ok' /tmp/m.tap | sed -E 's/^\s+not ok [0-9]+ - //' | cut -c1-90 | tr '\n' ';')"; }
mut() { echo; echo "=== $1 ==="; echo "   sed: $2"; sed -i "$2" "$H"; echo "   applied diff: $(git diff --numstat -- "$H" | awk '{print "+"$1" -"$2}')"; git diff -U0 -- "$H" | grep -E '^[-+][^-+]' | sed 's/^/   /'; run; git checkout -q -- "$H"; echo "   restored: helpers blob = $(git hash-object "$H") (HEAD blob = $(git rev-parse HEAD:"$H"))"; }
echo "commit: $(git rev-parse HEAD)"
mut "MUT-1 reintroduce the direct read: \$resolverState = \$item.state" "s/^\(\s*\)\$resolverState = Get-W05Prop -Object \$item -Name 'state'/\1\$resolverState = \$item.state/"
mut "MUT-2 wrong property name: -Name 'status' (identical after string-stripping)" "s/^\(\s*\)\$resolverState = Get-W05Prop -Object \$item -Name 'state'/\1\$resolverState = Get-W05Prop -Object \$item -Name 'status'/"
mut "MUT-3 drop the row carriage: resolverState = \$null" "s/^\(\s*\)resolverState\s*= \$resolverState/\1resolverState          = \$null/"
mut "MUT-4 Get-W05Prop reads the property directly (strict-mode throwing)" "s/\$property = \$Object\.PSObject\.Properties\[\$Name\]/\$property = \$null; if (\$null -ne \$Object.\$Name) { }/"
mut "MUT-5 revert the reason read: \$resolverReason = \$item.reason" "s/^\(\s*\)\$resolverReason = Get-W05Prop -Object \$item -Name 'reason'/\1\$resolverReason = \$item.reason/"
echo; echo "final tree check (helpers must be absent from this list):"; git status --porcelain -- "$H"; echo "(end)"
```

## 4. Scope statement

- Changed: one test file (test G and its explanatory comment). Nothing under `src/`, `tools/`,
  `frontend/` or any evidence path other than this new directory.
- Not executed here: the Windows Pester suite and the PowerShell Step 1 capture itself; CI does
  not run the `iips-platform` suites (`.github/workflows/ci.yml`), so the TAP files in this
  bundle are the execution evidence.
- Status statements: none introduced for W05 (tracker §16.383 is untouched). For W19, tracker
  §16.392 outstanding item (5) ("W05 test-G correction + `test:iid` re-run") is discharged by
  this evidence; W19's other outstanding items and its OPEN / NOT ACCEPTED status are unchanged.
