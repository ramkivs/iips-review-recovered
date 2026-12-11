# W06 identity handoff — accepted series variant (ASKAUTOLTD D5)

**Date:** 2026-12-09
**Scope:** IRR only. No host run, no publish, no manifest sealing, no `-ThetaM`.
**Commit:** `a8268c6c` on `arena/89059f91-iips-review-recovered`
**Status:** root cause identified and fixed in the handoff adapter; unit/static tests green.
**Not claimed:** W06/W13/W20 acceptance, Pester execution, or any Windows-host result.

---

## 1. Symptom

The 2026-12-09 W09 → W06 → W13 run reported **65 in-scope holdings, 64 identity-unresolved**,
while W06's own gate appeared sound. Thirteen of the fourteen earlier hypotheses (W06 gate regex,
`binding.listingId` / `exchangeSegment` derivation, stale runtime identity cache) were disproved by
executing the real code before any edit was made.

## 2. What was proven healthy first

A governed 65-holding identity set was built from
`evidence/w12-identity-roster-resolution-2026-12-08/identity-roster-resolution-64.json`
(65 issuers, 65 securities, 66 listings including `IN:BSE:544022:B:EQUITY`, empty corporate-action
table) and driven through the **real** `loadIdentitySources` + `computeIdentityCoverage`:

```
available: true   issues: 0
counts: observed 65, assessable 65, RESOLVED 65, everything else 0
```

Re-implementing W06's exact gate predicate over that real route response yields **65/65 pass**.

So the cause was **not** the identity data, the resolver, the route payload, or the W06 gate.

## 3. Root cause

`frontend/server/market-data/w06CoverageHandoff.ts`, `projectInScopeHoldingItem`.

ASKAUTOLTD's broker capture stores the **BSE group-B series**, `ISIN:INE491J01022:B`, while the
governed listing the resolver binds is the **NSE `EQ` listing** `IN:NSE:ASKAUTOLTD:EQ:EQUITY`,
reached through the owner-accepted **D5** treatment that declares `seriesVariants: ["B"]` on that
listing. When the resolver binds through such a declaration it reports the accepted match as
`seriesVariantUsed: "B"` on the binding/resolution envelope.

The adapter made two mistakes, both of which rejected the row *after* the resolver had explicitly
resolved it:

1. The raw-coherence check compared the stored series to `listing.series` **alone**:
   `raw['securityIdentity.series'].trim() !== listing.series` → `B !== EQ` → unresolved.
2. The canonical D01 coherence check was passed `series: listing.series`. That check compares the
   supplied series against the series **inside `storedSecurityId`** — so it compared `EQ` against a
   stored `:B` and failed again, one layer down.

Conclusion: **a row the governed identity model had explicitly RESOLVED collapsed to
`identityResolved: false`.** `w13W06IdentityHandoff.ts` accepts unresolved rows silently (they are
not failures), which is exactly why W06 looked fine and W13 reported 64.

### Reproduction (before / after, identical inputs)

| source | result |
| --- | --- |
| `HEAD` before fix | `rows 65, resolved 64, unresolved 1` → `holding:DHAN_PORTFOLIO:0006`, reason `raw["securityIdentity.series"] contradicts resolved binding.listingId series.` |
| with fix | `rows 65, resolved 65, unresolved 0` |

Row `0006` is ASKAUTOLTD — the exact host signature.

## 4. The fix (minimal, governed, no fallback identity)

- The stored series is admitted when it **equals the listing series**, or when it **equals the
  reported `seriesVariantUsed`**. Nothing else.
- The adapter **does not re-derive** `seriesVariants` from the listing map; the resolver already
  adjudicated against the owner-declared value. There is no `listing.seriesVariants` reference.
- Nothing is inferred from symbol, `companyId`, or row position — there is no literal
  `ASKAUTOLTD`, `INE491J01022`, or row id anywhere in the admission logic.
- The stored D114 `securityId` is **never rewritten**; it keeps its own series and is sent to D01
  unchanged, because D01 keys on the stored broker identity.
- The D01 coherence check now keys on the series **inside** `storedSecurityId`.

### Fail-closed behaviour is preserved

Mutation testing over the real 65-row route response — all still reject with an explicit reason:

| mutation | outcome |
| --- | --- |
| ASK: accepted variant removed from the resolution | unresolved |
| ASK: `seriesVariantUsed` set to a wrong value | unresolved |
| ASK: stored series mutated to `ZZ` | unresolved |
| plain EQ row: stored series `ZZ`, no variant | unresolved |
| raw ISIN contradicts the binding | unresolved |
| raw exchange contradicts the listing | unresolved |
| item state `UNMATCHED` | unresolved |
| binding not assessable | unresolved |
| listing not `EQUITY` | unresolved |
| binding/resolution `listingId` disagree | unresolved |
| blank `companyId` | unresolved |
| `raw.active = false` | unresolved |

## 5. Preserved exceptions

- **ASKAUTOLTD** — the D5 series-variant treatment is preserved explicitly and is now the tested
  case rather than an accidental rejection.
- **BANKBARODA** — `IN:EQISIN:INE028A01039` (`issuerKeyBasis EQUITY_ISIN`) verified correct and
  **untouched**; not rewritten, not normalised.

## 6. Tests (extended in place, no new framework)

- `frontend/server/market-data/w06CoverageHandoff.test.ts` — the fixture builder gains
  `listingSeries` / `seriesVariantUsed`; a new describe block covers the variant path plus six
  fail-closed cases. **16/16 pass**; 3 of the new assertions fail against the unfixed source, so
  they are load-bearing. The pre-existing 66-item case (which must still report 64 unresolved on
  the old 2026-12-01 fixture) still passes unchanged.
- `tools/windows/snapshot-to-live/STL-SCRIPTS-W06.Tests.ps1` — new static **W06-12** contract over
  the adapter source (the `.ps1` itself was sound). 5 of its assertions fail against the unfixed
  source. **Pester was not executed** — no PowerShell is available in this environment; this is a
  static test addition only.
- `frontend/server/market-data/` + `w13W06IdentityHandoff`: **380/380 pass**.

## 7. Limitations

- No Windows host execution, so no W06 or W13 runtime acceptance is claimed here.
- The static Pester addition has not been run on a Pester host.
- The fix restores resolution for the one governed, owner-accepted variant case; it is not a
  general relaxation of series checking, and it introduces no manufactured or fallback identity.
