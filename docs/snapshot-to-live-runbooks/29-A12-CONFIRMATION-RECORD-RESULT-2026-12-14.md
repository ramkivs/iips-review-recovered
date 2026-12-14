# 29 — A12 confirmation record: written, honest, and incomplete by one flag

**Date:** 2026-12-14 (UTC)
**Run:** `33-W12-A12-CONFIRMATION-RECORD.ps1`
**Output:** `G:\IIPS-Evidence\W12\A12-20261214\A12-CONFIRMATION-RECORD.md`
**Spend:** zero.

---

## 1. Run identity — this is the part that makes the record checkable

| | |
|---|---|
| report | `round-6/w13-report-5-w20-mxmu13vz-6d726ef2f913.json` |
| **report sha256** | `39ad4390a180ff5dabecd14ff17b414e7171cb08b44bc6a87ee7aba5d1564b4c` |
| portfolioId | `DHAN_PORTFOLIO` |
| revision | **5** |
| capturedAt | `2026-12-03T10:53:25.230Z` |
| provenanceDigest | `b381ad2ac919e4fe737e34da8649f18321397d3b01abc228fd281bc43d2a210c` |
| evaluatedAt | `2026-12-14T05:28:46.429Z` |

A12 requires the record to cite **a specific run by execution identifier**. That is now satisfied
categorically: the record names the exact file, its digest, the capture revision and the evaluation
instant. Anyone holding `39ad4390…` can verify the conclusions were derived from those bytes and no
others.

**Note the 11-day gap:** captured 2026-12-03, evaluated 2026-12-14. That is the snapshot the whole
exercise has been reading, and it is correctly labelled as such rather than presented as current.

---

## 2. D1 — population complete, monetary total **not** settled

| fact | value |
|---|---|
| unvalued rows carry a null exposure | **True** |
| **monetary total settled for whole population** | **False** |

This is the honest and correct reading, and the record states the reason itself:

> The denominator **population** is complete (65). The denominator **monetary total** is partial by
> construction: 2 of 65 rows are unvalued, so there is no complete observed total to compare against.
> `observedTotalIsPartial = true` states this.

And it draws the distinction that matters:

> This is the criterion that is **not** satisfied, and it is a **coverage consequence (W20/A14),
> not a D1 defect**: the policy is honoured, the arithmetic is correct, and the missing component is
> missing data rather than a wrong denominator.

**So D1 splits cleanly:**

- **D1 population clause — HONOURED.** Nothing excluded, nothing zeroed, unvalued rows present with
  null exposure.
- **D1 monetary clause — NOT MET**, and it **cannot be met while W20 is blocked.** It is the same
  defect as A14, seen from the A12 side.

That is not a second problem. It is the one problem, correctly labelled in two places.

---

## 3. D2 — HONOURED

Stale observations priced: **0**. Verdicts among priced rows: **`GOOD`**.

Unchanged from the derivation and consistent with it.

---

## 4. D3 — the record says "unconfirmed", and that is now fixable

The record wrote:

> **[ ] Unconfirmed.** The report shows one weighting and no source root was given, so it cannot be
> determined whether the engine can publish both.
>
> Re-run with `-SourceRoot C:\tmp\iips-review-recovered` to check the engine directly.

**That is accurate, and it understates what is already known.** The `-SourceRoot` flag was not passed,
so the script skipped the branch that checks the engine. I checked the engine directly:

```
frontend/server/investment/positionValuation.ts
  :104-106  observedShareOfValuedPct: number | null   "Published BESIDE storedWeightPercentage, never in place of it."
  :160-168  observedValuedSubtotal: number | null     "the pair D3 requires to be published side by side"
  :98,122   storedWeightPercentage                    retained
```

**The engine publishes both weightings.** So D3's true state is not "unconfirmed" — it is
**satisfied in the engine, unconfirmed against a report**, for a reason that is a property of the
artefact, not of the code:

> The saved report predates the D3 fix, so it carries only `storedActiveWeightPct` /
> `storedWeightPercentage`. A report generated from the current engine will carry both. Until one
> exists, the row is confirmed against source and tests, not against a report.

**One re-run with the flag moves D3 from "unconfirmed" to "satisfied in the engine, weaker citation
labelled". That is strictly better evidence for the same facts.**

---

## 5. Two defects found in the script itself

### 5.1 A check that cannot fail — line 120

```powershell
$d1PopulationOk = (($rows.Count - $inactive.Count) -eq $t.positions -or $true)
```

`-or $true` makes the expression **always true**, whatever the counts are. As written it verifies
nothing.

**Mitigation, and why this is not currently harmful:** the variable is assigned on line 120 and
**never read anywhere else in the file** — I grepped. It is dead code, so it has not influenced the
record. But a population check that is structurally incapable of failing is a trap for the next person
who wires it into an output, and it should be fixed or deleted rather than left looking like a check.

The population claim in the written record is still sound, because it is derived independently on
line 203 from `$rows.Count - $inactive.Count` and printed with both numbers visible.

### 5.2 `-SourceRoot` is optional and its absence silently weakens the result

The parameter defaults to `''`. Without it, D3 degrades from a source-verified conclusion to
"unconfirmed". The default should be the repository root, or the script should say loudly at the top
that D3 will be left unconfirmed. It does say so — at the *bottom*, inside the D3 section, after the
record has been written.

Not a blocker. A design smell in a script whose whole purpose is to state conclusions.

---

## 6. What A12 now has, and what it still lacks

| element A12 requires | state |
|---|---|
| policy per D1/D2/D3 | ✅ stated |
| observed evidence | ✅ for D1 population, D2, D3 distribution |
| **conclusion per decision** | ✅ written, with the gaps stated as defects not signatures |
| **cites a specific run by execution identifier** | ✅ digest + revision + capture time |
| **no discrepancy left as a note** | ⚠️ **D3 is left as "unconfirmed" when a flag would resolve it** |
| D1 monetary total settled | ❌ **cannot be met — same wall as W20/A14** |

**A12 is not closable.** Not because a document is missing, but because its own D1 monetary clause
depends on a complete valuation of 65 rows, and W20 established that two rows will not value. The
confirmation record now says exactly that, in its own words, which is the correct outcome.

---

## 7. The one command that improves this

```powershell
cd C:\tmp\iips-review-recovered
git pull --ff-only origin main
cd tools\windows\market-open-2026-12-13
powershell -ExecutionPolicy Bypass -File .\33-W12-A12-CONFIRMATION-RECORD.ps1 `
  -Report "G:\IIPS-Evidence\phase-4-valuation\ROUNDS-20261214T052437Z\round-6\w13-report-5-w20-mxmu13vz-6d726ef2f913.json" `
  -OutDir "G:\IIPS-Evidence\W12\A12-20261214" `
  -SourceRoot "C:\tmp\iips-review-recovered"
```

Spend-free. Same report, same digest `39ad4390…`. It rewrites the record with D3 checked against the
engine instead of left blank. **Nothing else in the record changes**, because nothing else depended on
the flag.

---

## 8. State of the three items

| item | state |
|---|---|
| **A12** | record **written and honest**; D3 improvable by one flag; **D1 monetary blocked on A14** |
| **A13** | seal works; publication absent (2 of 8 artefacts); needs scope decision |
| **A14 / W20** | **BLOCKED / DENOMINATOR_INDETERMINATE**, 63/65 — binding constraint |

**A14 blocks A12 and A13 both.** A12 cannot settle its monetary clause and A13 cannot publish a
complete-run package. Neither can be closed by writing anything further; both need either the W20
attribution or an explicit decision to close them as labelled partials.
