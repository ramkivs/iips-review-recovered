# ASK BSE correction — byte-level comparison (2026-12-07)

Answers two questions left open by the publication run of 2026-12-07, without touching the host identity
directory:

1. the roster shrank by **21 bytes** while the preparation step was supposed to leave it byte-identical;
2. the published listing map has the **same byte length** as the candidate but a **different digest**.

## What was run

`byte-comparison.txt` is the transcript of a **reproduction in Arena** of the exact publish sequence —
`prepare-ask-bse-correction.ts` then `provision-identity.ts --execute` — against a 65-holding governed set
built from this repository's `evidence/w15-candidate-o1-roster-impact-2026-12-07/identity-sources/`, held
at its **pre-correction** state (the appended BSE entry removed) and carrying the W12 order-8 handoff's
composed roster label. Same code, same order of operations, same 65-holding scale as the host set.

## Findings

| Question | Answer |
|---|---|
| Roster, −21 bytes | **Entirely the composed label.** `rosterLabel` goes from
`Merged from 1 operator-supplied identity source set(s): w12-order8-identity-handoff-2026-12-06` (94 chars)
to `…: ask-bse-candidate` (73 chars); 94 − 73 = 21. In the reproduction the same mechanism gives −29 for a
94 → 65 char label, and the reproduction's file delta equals its label delta exactly. Everything in the
roster except `rosterLabel` is deep-equal: 65 issuers, 65 securities, unchanged. |
| Listing map, equal length / different digest | **Key canonicalisation of the one appended entry.** `serializeIdentityFile` (`src/investment/identity/provision.ts`) writes canonical bytes — keys sorted, two-space indent, trailing newline — while `prepare-ask-bse-correction.ts` writes the appended entry with its own key order. Byte length is independent of key order, so the published file has the same size and a different digest. The reproduction shows 66 entries, deep-equal, in the same order, with the same listing IDs; the only changed lines are the 10 key/value lines of that one entry. |

**No identity record was added, removed, renamed or re-keyed by the publication.** The one record-level
change is the appended `IN:BSE:544022:B:EQUITY`, which the 131/131 probe independently confirmed.

## Limit — stated, not glossed

The host files are not in this repository, so this is a reproduction of the *mechanism*, not a diff of the
host bytes. The host numbers are consistent with it to the byte (94 − 73 = 21), and the probe already
proved the host record set is unchanged; a direct `Compare-Object` on the host would confirm both in one
step, and would need `C:\tmp\ask-bse-candidate` (still present on the host) as the left-hand side because
the provisioner deletes `<target>.iips-previous` on success.

```powershell
Compare-Object (Get-Content C:\tmp\ask-bse-candidate\eligible-roster.json) `
               (Get-Content C:\iips-data\investment\identity\eligible-roster.json)
Compare-Object (Get-Content C:\tmp\ask-bse-candidate\listing-map.json) `
               (Get-Content C:\iips-data\investment\identity\listing-map.json)
```

Expected: the roster diff is the single `rosterLabel` line; the listing-map diff is the key order of the
`IN:BSE:544022:B:EQUITY` entry and nothing else.
