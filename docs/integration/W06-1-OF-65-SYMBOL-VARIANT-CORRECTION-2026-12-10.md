# W06 — the 1-of-65 DHAN holding: `ASKAUTOLTD` on BSE

**Date:** 2026-12-10
**Scope:** Task 11 Phase C — the single unresolved DHAN holding in W06 `STL-04-W06-20261210T081944Z`.
**Status:** Repository correction **complete and tested**. The installed dataset is **not** yet corrected — that requires the operator step recorded in §6, and W06 is therefore **not** yet 65/65.

---

## 1. The observation

| Field | Value |
| --- | --- |
| Observation | `holding:DHAN_PORTFOLIO:0006` |
| Portfolio | `DHAN_PORTFOLIO` |
| Broker symbol | `ASKAUTOLTD` |
| Exchange | `BSE` |
| Series (D114 `securityIdentity.series`) | `B` |
| ISIN | `INE491J01022` |
| Broker `securityId` | `ISIN:INE491J01022:B` |
| Result | `AMBIGUOUS_LISTING` / `MULTIPLE_SECURITIES_SHARE_LISTING` |

The W06 run resolved **64 of 65** holdings against the installed set (65 issuers / 65 securities / 66 listings), `rosterVersion` `sha256:86b717c0a6f412b7c35aa523db2b0b19be19bed278d5baea1e31bd41a51585b5`, with `identity-coverage-applicable` the only failing check. This holding was the only refusal.

The verbatim refusal:

```
security IN:ISIN:INE491J01022 is listed under BSE:544022:B at 2026-12-09, not under the observed BSE:ASKAUTOLTD
```

## 2. The authoritative identities

ASK Automotive Limited, CIN `L34300DL1988PLC030342`, equity ISIN `INE491J01022`, carries two listings:

| Listing | Exchange | Governed symbol | Series | Declared variants | Effective |
| --- | --- | --- | --- | --- | --- |
| `IN:NSE:ASKAUTOLTD:EQ:EQUITY` | NSE | `ASKAUTOLTD` | `EQ` | `seriesVariants: ["B"]` (ODR D5) | 2023-11-15 |
| `IN:BSE:544022:B:EQUITY` | BSE | `544022` | `B` | *(none, before this correction)* | 2023-11-15 |

**`544022` is BSE's own identifier for the scrip.** BSE lists ASK under scrip code 544022 in group B; that is the venue's record and it is correct. The broker export, meanwhile, reports ASK as **NSE only** and names it by its NSE trading symbol. `prepare-ask-bse-correction.ts` already recorded this: the scrip is owner-confirmed, and no repository source record establishes it.

Because the observation declares `exchange: BSE`, the authoritative resolution target is `IN:BSE:544022:B:EQUITY`.

## 3. Root cause

The resolver is **not** at fault. The trace is correct at every step until the last filter:

1. `frontend/server/investment/sources.ts:103` sets `exchange: holding.exchange ?? null` → `BSE`.
2. The ISIN path finds exactly one security, `IN:ISIN:INE491J01022`.
3. The venue pre-filter narrows to the security's single BSE listing → `[IN:BSE:544022:B:EQUITY]`.
4. Series `B` matches that listing **exactly**.
5. The symbol filter requires `entry.symbol === 'ASKAUTOLTD' && entry.exchange === 'BSE'` → `[]`.
6. Nothing survives → `AMBIGUOUS_LISTING` / `MULTIPLE_SECURITIES_SHARE_LISTING`.

**Nothing is ambiguous.** The ISIN identified one security; that security has one BSE listing. Only the **symbol spelling** differed — the same shape `seriesVariants` already solves for series, and the same shape this observation hits on the NSE venue (where `seriesVariants: ["B"]` admits it).

Classification: **missing governed data declaration**, not a resolver logic defect and not a broker-normalisation defect. The resolver correctly refuses to match a symbol a listing does not claim.

### Why the other two venues were already fine

| Observed exchange | Path | Result |
| --- | --- | --- |
| `NSE` | symbol matches exactly; series `B` admitted by ODR-D5 `seriesVariants` | `IN:NSE:ASKAUTOLTD:EQ:EQUITY`, `seriesVariantUsed: B` |
| `null` | documented EQ/earliest-listing preference | `IN:BSE:544022:B:EQUITY` |
| `BSE` | **exact symbol fails; no declaration to fall back on** | **refused** |

## 4. The correction

A new **owner-declared listing field, `symbolVariants`** — the symbol counterpart of the existing `seriesVariants`.

```json
{
  "listingId": "IN:BSE:544022:B:EQUITY",
  "securityId": "IN:ISIN:INE491J01022",
  "issuerId": "IN:CIN:L34300DL1988PLC030342",
  "exchange": "BSE",
  "symbol": "544022",
  "series": "B",
  "instrumentType": "EQUITY",
  "effectiveFrom": "2023-11-15",
  "effectiveTo": null,
  "symbolVariants": ["ASKAUTOLTD"]
}
```

The governed `symbol` is **never rewritten**. `544022` remains BSE's record of the scrip; the declaration adds an accepted *observation spelling*.

### Safeguards — the admission is deliberately narrow

`symbolVariants` is consulted **only** when the exact symbol filter matched nothing, and only when **exactly one** candidate listing declares the observed symbol. A listing's own symbol always wins. The existing `distinctSecurities.length === 1` requirement still governs, so a symbol can never pull a second security into a resolution. An undeclared symbol still fails closed with the unchanged diagnosis.

The resolution records `symbolVariantUsed`, mirroring `seriesVariantUsed`, so an aliased match is always distinguishable from an exact one. An exact `BSE:544022` match leaves it `null`.

### Loader validation (`sources.ts`)

`symbolVariants` is rejected with `INVALID_SYMBOL_VARIANTS` when it is not an array, contains a non-string, contains a member outside `/^[A-Z0-9&\-]{1,32}$/`, equals the listing's own symbol (a no-op declaration), or repeats a member. Members are upper-cased on load. A listing with no declaration has the field absent — never defaulted to an empty list.

### Negative-test matrix — every one fails closed (verified)

| Case | Outcome |
| --- | --- |
| Alias present, observed `BSE:ASKAUTOLTD` | `RESOLVED` → `IN:BSE:544022:B:EQUITY`, `symbolVariantUsed: ASKAUTOLTD` |
| Alias absent | `AMBIGUOUS_LISTING` / `MULTIPLE_SECURITIES_SHARE_LISTING` (the W06 failure, reproduced) |
| Alias in the wrong case only (`askautoltd`) | normalised on load, still resolves |
| Alias declared on **two** listings | **refused** — ambiguity is never resolved by preference |
| Alias equal to the listing's own symbol | `INVALID_SYMBOL_VARIANTS` |
| Duplicate alias members | `INVALID_SYMBOL_VARIANTS` |
| Non-string alias member | `INVALID_SYMBOL_VARIANTS` |
| Alias declared on a **different** security's listing | refused — the alias does not transfer |
| Undeclared symbol (`SOMETHINGELSE`) | refused |
| Different ISIN (`INE009A01021`) with ASK's symbol | refused — no second security is admitted |
| Series `BE` (not declared) | `AMBIGUOUS_LISTING`, no variant recorded |
| Exact `BSE:544022` observation | `RESOLVED`, `symbolVariantUsed: null` |

### Safeguards explicitly preserved

- **`BANKBARODA` / `IN:EQISIN:INE028A01039`** — untouched. Its issuer, its single NSE `EQ` listing and its symbol are byte-identical; it declares no variants.
- **The inactive `AIIL` (`PERSONAL-…`) observation** — out of scope and unaffected; no identity, no listing, no variant.
- **Exactly one listing** in the whole 66-listing set declares a `symbolVariants` field.
- No hard-coded 65, no forced coverage, no relaxed matching, no manufactured fallback.

## 5. Digests — what changes and what does not

Verified locally against the accepted IPD bytes of record (`$AcceptedPins` reproduced exactly: roster `2274784b…`, listing-map `5bf86195…`, corporate-actions `d6bc14d1…`).

| Artifact | Before | After |
| --- | --- | --- |
| Accepted `eligible-roster.json` | `2274784b…` | **unchanged** |
| Accepted `listing-map.json` | `5bf86195…` | **unchanged** (input) |
| Accepted `corporate-actions.json` | `d6bc14d1…` | **unchanged** |
| **Composed** `listing-map.json` | `67b9c1d4…` | **`82e15193e1a03581d14147629bf23adf77652761e4419e351c83f599a5bd29be`** |
| **Published** `listing-map.json` | `7d2eb732…` | **`d387bc81d354a4200023d33b96dc1f3f27a2b69dbb269b07690356468940546b`** |
| Published `eligible-roster.json` | `e08bdaad…` | **unchanged** |
| Published `corporate-actions.json` | `1d5ef030…` | **unchanged** |

### `rosterVersion` does **not** change

Measured on a scratch installation of the corrected set:

```
rosterVersion      sha256:86b717c0a6f412b7c35aa523db2b0b19be19bed278d5baea1e31bd41a51585b5   (unchanged)
listingMapVersion  sha256:14d87cbd7494f9b64dc53039df6d968d4e9f8443f154feb28bc7b075c2e649f1   (was be36ef15… on the accepted input)
```

`rosterVersion` is `digestOf(roster)` — it covers `eligible-roster.json` only. `listing-map.json` has its own `listingMapVersion`. Because the correction touches the listing map alone, **the roster digest of record is untouched**, and the earlier expectation that `rosterVersion` would necessarily change is **wrong** — recorded here so it is not asserted again.

## 6. Operator step (Windows host) — REQUIRED, and not performed by Arena

Arena has not installed anything, altered any local data, or started/stopped any service. The following is the exact command; the operator runs it.

```powershell
cd <IRR checkout>
pwsh -NoProfile -File tools\windows\w12-d6-install-accepted-roster.ps1 -Execute
```

That script was re-pinned in this change and now:

1. verifies the IPD bundle against `$AcceptedPins` (unchanged);
2. composes the candidate via `scripts/prepare-ask-bse-correction.ts`, which now emits the ASK BSE listing **with** `symbolVariants: ["ASKAUTOLTD"]`, and asserts `$ComposedPins` (listing map now `82e15193…`);
3. **fails the run** if the composed ASK BSE entry's `symbol` is anything but `544022`, or if its `symbolVariants` is not exactly `["ASKAUTOLTD"]`;
4. runs the preflight, which must report `merge` 65/65/66 and `refusals` 0, and whose candidate digests must match `$PublishedPins` (listing map now `d387bc81…`);
5. backs up, publishes, and runs `scripts/verify-w12-d6-install.ts`, which now also asserts `ask-bse-symbol-variant-declared`, `symbol-variants-declared-on-one-listing`, and the exact W06 row shape `ask-bse-broker-symbol-resolves`.

Preflight-only first if preferred (writes nothing to the governed directory):

```powershell
pwsh -NoProfile -File tools\windows\w12-d6-install-accepted-roster.ps1
```

Then re-run W06 against the existing W09 **revision-5** capture. Do not create a new capture.

```powershell
pwsh -NoProfile -File tools\windows\snapshot-to-live\RUN-ALL-STL.ps1 -...   # the existing W06→W13 runner, same capture
```

*(The operator supplies the runner invocation already documented for the 2026-12-09 run; Arena must not execute it.)*

**Expected result after the operator step:** 65/65 DHAN holdings resolve, `identity-coverage-applicable` passes, `rosterVersion` still `86b717c0…`, `listingMapVersion` `14d87cbd…`.

Should the run need undoing, the script's verified rollback is:

```powershell
pwsh -NoProfile -File tools\windows\w12-d6-install-accepted-roster.ps1 -Rollback -BackupDir <the backup-* directory it printed>
```

## 7. Tests

Extended in place — no new framework, no replacement of existing scripts.

- `iips-platform/tests/investment/listingSeriesVariant.test.ts` — the mechanism on ASK's real identity and the full negative matrix (§4), plus the loader validation rules.
- `iips-platform/tests/investment/askBseCorrection.test.ts` — the composed ASK BSE entry declares exactly `["ASKAUTOLTD"]` while its governed symbol stays `544022`.
- `iips-platform/tests/investment/w12D6Installation.test.ts` — the runbook pins the corrected composed and published digests, keeps the accepted pins immutable, keeps the superseded composed digest distinguishable as history, and asserts the verifier checks the alias.

Suites run: `iips-platform/tests/investment/*` — 2032 tests, 2020 pass, **11 failures, all pre-existing and unrelated** (`AC-2.11` payload determinism, `W05` refusal, two `S4-R7` fixture/lint, Windows `S4-R3` lockfile inspection). `frontend` `server/investment` + `server/market-data` via vitest — 69 files, 1036 tests, all pass.

**No claim is made that W06 or W13 passes on the host.** Unit tests are not host acceptance.
