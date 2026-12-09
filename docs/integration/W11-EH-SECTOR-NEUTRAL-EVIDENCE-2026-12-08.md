# W11-EH — Sector-neutral evidence intake: architecture, contract, and the Auto authority boundary

**Work item:** W11-EG (investigation + implementation) → this record (W11-EH)
**Date:** 2026-12-08
**Status:** Envelope **IMPLEMENTED**. Adapters **REGISTERED: 0 — deliberately**. Auto **NOT IMPLEMENTED — no authority exists**. Hospitality **UNCHANGED**.
**Authority:** standing W11-EF direction, W05 rights contract, canonical metric library. No new methodology decision taken. Nothing certified, qualified, registered or routed.

---

## 1. Shared versus hospitality-specific: the actual seam

The task asked for the precise boundary. Reading the modules rather than the documentation gives a cleaner answer than `W11-EA` §A8 implied.

### 1.1 `W11-EF`'s archive contract is *already* sector-neutral

`externalArchive.ts` imports exactly four things:

| Import | Sector-bound? |
|---|---|
| `node:crypto`, `node:fs`, `node:path` | no |
| `SourceRightsDeclaration`, `SourceRightsState` from `fundamentals/manifest` | no — W05 rights are portfolio-wide |

There is **no** hospitality import, constant or branch anywhere in it. §A8 of `W11-EA` described the sector gap as if it lay across the whole evidence path; it does not. The archive half was already neutral. The sector coupling is entirely in the two files that sit **beside** it.

### 1.2 What is genuinely hospitality-specific

| Surface | File | Why it is sector-bound |
|---|---|---|
| `DOCUMENT_INTAKE_SCHEMA = 'HOSP-DOC-INTAKE-V1'` | `intake.ts` L53 | schema id names hospitality |
| `issuer.sector !== 'Hospitality'` → `SECTOR_NOT_HOSPITALITY` | `intake.ts` L516 | hard sector gate |
| `HOSPITALITY_OBSERVATION_SCHEMA = 'HOSP-OBS-V1'` | `hospitalityObservation.ts` L33 | schema id |
| `HOSPITALITY_INPUT_FIELDS` (9 fields) | `hospitalityObservation.ts` L42 | hospitality metric vocabulary |
| `HOSPITALITY_ENGINE_ID/VERSION` gates | `validation.ts` L65/L68 | engine pinning |
| `record.issuer.sector !== 'Hospitality'` | `validation.ts` L83 | hard sector gate |
| `FIELD_SOURCES` / `FIELD_METRIC` maps | `intake.ts` L719/L731 | per-field hospitality document requirements |

### 1.3 What is reusable, and was already there

| Surface | Where | Note |
|---|---|---|
| 13-sector vocabulary | `SECTOR_NAMES` / `SectorName`, `operatingMetrics.ts` L12–L25 | runtime-checked list, `S3-D1` |
| Canonical metric library with **sector, unit, range** per metric | `OPERATING_METRICS` | the authority the new envelope reads |
| W05 rights contract | `rightsRecord.ts`, `manifest.ts` | portfolio-wide, sector-free |
| External archive | `externalArchive.ts` | confirmed neutral above |
| Dataset path | `IIPS_INVESTMENT_FUNDAMENTALS_V1` | carries `issuerIds` + `sectors`; sector-neutral |

**The seam is therefore:** *archive + rights + metric library + sector vocabulary are shared; observation schema and per-field document rules are per-sector.*

---

## 2. The sector-neutral envelope

`iips-platform/src/qualification/observations/evidenceEnvelope.ts` (new, ~530 lines), `IIPS-EVIDENCE-ENVELOPE-V1`.

### 2.1 Two verdicts that must never merge

The design problem worth stating: it is easy to build a validator that returns one boolean, and that boolean inevitably means "the evidence is fine", which then gets read as "the evidence counts". The envelope returns **three** distinct things:

| Field | Meaning | Who may gate on it |
|---|---|---|
| `state` | the **record** is well-formed and sourced | nobody, alone |
| `sectorAcceptance` | a **sector adapter** judged it (`ACCEPTED_BY_ADAPTER` / `NOT_EVALUATED`) | nobody, alone |
| **`usable`** | `state === ADMISSIBLE` **and** `sectorAcceptance === ACCEPTED_BY_ADAPTER` | **the only safe gate** |

`satisfiesSector` is the literal type `false`. An envelope cannot claim to satisfy a sector — there is nowhere to write it.

This distinction was not free. The first implementation let a missing adapter set `state: 'REFUSED'`, and the test caught it: `ADMISSIBLE` became unreachable for every sector, collapsing the three-valued design into an always-false boolean. The fix was to hold adapter findings apart from envelope findings, because **a missing adapter is a fact about the platform, not a defect in the record** — and to put the fail-closed guarantee in `usable`, where it belongs.

### 2.2 What the envelope checks

**Sector-neutral (envelope):** schema id · sector in the governed 13 · issuer identified · metric exists · metric belongs to that sector · unit matches the canonical definition · value present, numeric, in range · period present, ISO, ordered, ≤ 366 days · locator present · source is `external:` · digest is 64 hex · size ≥ 2048 · capture provenance stated · rights established.

**Sector-specific (adapter):** which metrics the sector recognises, and the sector's own `assertObservationAdmissible`. `SECTOR_ADAPTERS` is a `Map` with **zero production entries**.

### 2.3 The cross-sector guard is derived, not invented

`OPERATING_METRICS` already carries `sector` on every definition. So `AU_CAPACITY_UTILISATION` is declared `'Auto'` and `HM_OCCUPANCY` is declared `'Hospitality'` **by existing authority**. The envelope's check is one line:

```ts
if (metric.sector !== envelope.sector) → METRIC_NOT_OF_SECTOR
```

No new rule was written. A new sector assignment would have to change the canonical library, which is a governed act in its own right.

### 2.4 Rights: one implementation, not two

The envelope **delegates** to `W11-EF`'s `evaluateArchiveRights` rather than reimplementing it. Absent → `UNKNOWN`; `UNKNOWN` → refuse; `OPERATOR_ASSERTED` needs a basis; `SYNTHETIC` on a real filing → refuse; acquisition vocabulary closed with **no automated member**. `independentSourceRightsVerification` and `redistribution` remain literal types, and the envelope adds a **runtime** check on both — because a literal type can be defeated by a cast or by untrusted JSON, which is exactly when a runtime check earns its keep.

---

## 3. Implementation authority: what was and was not authorised

### 3.1 Authorised, and therefore implemented

| Decision | Authority | Implementation |
|---|---|---|
| External bytes only, digest-identified | W11-EF (PA 2026-12-08) | reused, not rebuilt |
| Rights fail-closed, assertion ≠ verification | W05 `rightsRecord.ts`, `manifest.ts` | reused |
| Sector vocabulary and metric sector/unit/range | canonical library `OPERATING_METRICS` | read as authority |
| A neutral envelope that cannot imply sector acceptance | this tranche — technical contract, no methodology content | implemented |
| Separating shared from sector validation | this tranche — refactor, no behaviour change | implemented |

### 3.2 NOT authorised, and therefore not implemented

**A sector observation schema.** `W11-DH` created `HOSP-OBS-V1` under a specific authorisation for Hospitality. No equivalent authorisation exists for Auto. `W11-EG` does **not** invent `AUTO-OBS-V1`, does not register an adapter, and does not admit an Auto observation. Writing a schema would be indistinguishable in form from the authorised Hospitality one, which is precisely why it must not be done on the strength of "the envelope made it easy".

### 3.3 The genuine new decision, stated precisely

> **PA-W11-EH-01 — Auto (and other-sector) observation schema authorisation.**
> *Question:* should a sector observation schema (`<SECTOR>-OBS-V1`) and a `SectorEvidenceAdapter` registration be authorised for Auto, and on what basis is the Auto observation vocabulary adopted?
> *Alternative A:* authorise Auto only, scoped to the 8 `AU-*` inputs, following the `HOSP-OBS-V1` precedent.
> *Alternative B:* authorise a generic sector schema covering all 13 sectors, with per-sector field lists.
> *Alternative C (status quo):* no schema; every sector stays `NOT_EVALUATED`; the envelope is available but unused.
> *Consequence of A/B:* an observation schema is the gate that makes evidence consumable — authorising one without resolving `AU-002` (`CONFLICT`) and `AU-007` (`UNMAPPED`) would produce a schema whose inputs cannot be scored.
> *Recommendation:* **C until `AU-002`/`AU-007` are resolved**, because a schema that admits observations no engine may consume adds surface without adding capability. This tranche does not decide it.

---

## 4. Auto intake readiness — the honest position

`scripts/w11-eg-check.ts` reports it; the register records it. Auto needs:

| Requirement | State |
|---|---|
| Sector in the governed vocabulary | **present** (`'Auto'`) |
| Canonical metric definitions | **present** — 3 (`AU_CAPACITY_UTILISATION`, `AU_MARKET_SHARE`, …) |
| Sector observation schema | **absent** — no `AUTO-OBS-V1` anywhere |
| Registered adapter | **absent** — `SECTOR_ADAPTERS.size === 0` |
| `AU-002` Capacity utilisation | **`CONFLICT`** — bands `<5/5–7/7–10/≥10` cannot be a % of installed capacity |
| `AU-007` | **`UNMAPPED`** |
| Filing-backed dataset (`Q-GAP-4`) | **0** — per `W11-DZ` |

**`W11-DZ` (`ab5077c`) had already established the decisive point, and this tranche confirms the mechanism:** Auto's blocker is not a missing disclosure. It is that filings were retrieved by an automated tool and `ACQUISITION_METHODS` has **no automated member** — declaring `MANUAL_PERSONAL_LOCAL` would be a false provenance declaration — and that `fetch_page` returns re-typeset text, so **no source-byte SHA-256 can be computed at all**.

That second point is why `W11-EF` matters here: the envelope requires a digest over **actual source bytes**. A re-typeset page cannot produce one. So the envelope does not merely permit a manual operator capture — it *structurally requires* one, and refuses the automated path by construction rather than by policy. **`Q-GAP-4` is not reduced by this tranche and is not claimed to be.**

### 4.1 Auto envelope, evaluated

An Auto envelope citing `AU_CAPACITY_UTILISATION` with a real `external:` reference is `state: ADMISSIBLE` and `usable: false`. That is the correct and complete answer today: the platform can *describe* an Auto claim the moment an operator supplies bytes; it may *consume* one only after the schema decision above.

---

## 5. Hospitality compatibility

Untouched, deliberately. `intake.ts` and `validation.ts` are unmodified by this tranche; no adapter was registered for Hospitality either, because migrating a governed schema into a new interface is a change to a decision surface, not a refactor.

Consequence, stated plainly: **Hospitality intake behaves exactly as it did.** `HOSP-DOC-INTAKE-V1` still validates, `w11-dh-document-intake` still passes 37/37, and the envelope does not read or alter any Hospitality record. The two systems coexist; unifying them is `PA-W11-EH-01`'s business, not this tranche's.

---

## 6. The two `w11-dh-check` failures — resolved

The brief asked to distinguish pre-existing failures from regressions. Done, definitively.

**Method:** `git worktree add /tmp/dh45 45c032a` — an isolated checkout of the pristine commit, no disturbance to the working tree — then ran `w11-dh-check.ts` there.

**Result:** identical. `FAIL — 2 of 74`, the same two assertions.

**Root cause:** `w11-dh-check.ts` L221 asserts `!/V3/.test(EngineRegistry.ts)`. `W11-DL` (`ec76ff6`, "execute PA approval of all nine decisions") later added `CERTIFIED_ENGINES_V3` with 3 entries — a **legitimate, authorised** registry amendment. That took `PENDING_VERIFICATION` from 8 to 12, breaking the L222 assertion (which hard-codes `=== 8`).

| | |
|---|---|
| Pre-existing? | **Yes** — reproduced at pristine `45c032a` |
| Regression from W11-EG? | **No** — W11-EG touches no registry file |
| Are the assertions *violated*? | **No** — they encode a world W11-DL legitimately superseded |
| Correct disposition | Rewrite the assertions to the current policy (no *certified* engine; 12 pending split 9 v2 + 3 v3) |

Not repaired here: `w11-dh-check` guards the W11-DH tranche's snapshot, and rewriting its assertions without that tranche's authority would quietly change what it attests. Recorded as debt with the exact fix.

---

## 7. Verification

| Check | Result |
|---|---|
| `w11-eg-sector-neutral-evidence.test.ts` (new) | **39 / 39** |
| `w11-ee-external-archive.test.ts` | **47 / 47** |
| `w11-dh-document-intake.test.ts` | **37 / 37** |
| `g3-utilities-peratio` | **53 / 53** |
| `g3-materials-mm004-mm008` | **32 / 32** |
| `g3-capital-markets-cm001` | **22 / 22** |
| `w10-reconciliation-check` | **PASS** — 116 · 62/37/17 |
| `w11-dc-check` | **PASS** — 91 |
| `w11-dd-check` | **PASS** — 153 |
| `w11-de-check` | **PASS** — 104 |
| `w11-ee-check` | **PASS** — 0 new leaks, 40/40 grandfathered |
| `w11-eg-check` | **PASS** — 13 sectors probed, 0 usable |
| `w11-dh-check` | **2/74 — pre-existing, proven at pristine `45c032a`** |
| `tsc --noEmit` | only the known `W11-ED` `UtilitiesScoreEngineV3` `TS2552` |

### 7.1 Test cases mapped to the brief

| Required case | Test |
|---|---|
| valid sector-neutral envelope | "a correct envelope is ADMISSIBLE…" |
| valid hospitality intake regression | `w11-dh-document-intake` 37/37 |
| valid Auto schema validation *(if authorised)* | **N/A — not authorised**; "Auto intake remains closed" covers the refusal |
| cross-sector schema misuse | "an Auto metric cited in a Hospitality envelope is refused" (+ reverse) |
| missing sector adapter | "a perfectly-formed Auto envelope…", "no sector has an adapter" |
| missing/invalid metric, unit, period | 6 tests under "observation shape" |
| missing external archive | `W11-EF` suite (root resolution) |
| digest mismatch / post-intake modification | `W11-EF` suite (`DIGEST_MISMATCH`, re-verification) |
| unknown rights / assertion without verification | "UNKNOWN rights fail closed", "an envelope that casts in an independent-verification claim is refused" |
| attempted in-repository storage | "an in-repository source reference is refused" + `W11-EF` root/symlink tests |
| no source bytes in Git artifacts | "the envelope carries no field capable of holding document bytes" + leak guard |

---

## 8. Remaining blockers

1. **`PA-W11-EH-01`** — sector observation schema authorisation (blocks Auto *and* any adapter).
2. **`AU-002` `CONFLICT`**, **`AU-007` `UNMAPPED`** — Auto's own authority decisions; 2 blocked REQUIRED inputs.
3. **`Q-GAP-4`** — 0 filing-backed Auto datasets. Requires manual operator capture; not completable here.
4. **40 grandfathered source documents** — pinned and inert; remediation is a separate authorised step.
5. **`UtilitiesScoreEngineV3` `TS2552`** — one missing import; needs a manifest reissue.
6. **`w11-dh-check` L221/L222** — stale assertions; exact fix recorded in §6.

## 9. Next roadmap step

The envelope now exists and is proven inert-by-default. Two independent tracks:

- **Evidence track:** a manual operator capture of an Auto filing through the `external:` contract would prove the byte path end-to-end — but yields nothing consumable until `PA-W11-EH-01`.
- **G-3 track:** the highest-value remaining work is not intake but the **5 structurally-unblocked engines** (G-3 4 of 12), which need methodology decisions rather than evidence plumbing.

Recommend the G-3 track: it advances a governed count, while the evidence track cannot move a single metric until the schema decision is taken.

**No certification, qualification, registration or routing is claimed or implied. No engine becomes routable. The verification gate remains NOT ENTERED. No Auto observation exists. No source document entered the repository.**
