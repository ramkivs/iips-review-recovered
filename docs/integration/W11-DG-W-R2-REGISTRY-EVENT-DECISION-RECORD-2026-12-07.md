# W11-DG — `W-R2` Registry Event: Governance Decision Record

**Status: DECISION RECORD PREPARED — DECISION PENDING.** *(Historical status as issued 2026-12-07.)*

> **RESOLVED — 2026-12-08 (`W11-DL` `D-2`, `W11-DM` scope ruling).** The decision this record prepared has
> been taken and implemented. `EngineRegistryEntryV3` and `CERTIFIED_ENGINES_V3` now exist with three
> entries, all `PENDING_VERIFICATION`; `getEngineEntryByVersion` accepts `'3.0.0'` and **throws** on an
> unrecognised version (the `W-R5` fall-through described in §2 is fixed — `D-1`). The new blob is pinned
> in the Revision 3 manifest. The "governance event" framing in §1 — that a new `approvedBlob` requires a
> formal ratification ceremony — was retired by the `W11-DM` scope ruling: the pin is retained because it
> is a real integrity check, the ceremony around it is not. **Nothing was certified, registered, routed,
> qualified or released by the resolution**; the three v3 entries remain non-routable and
> non-live-qualifiable, and `W-R2`'s eligibility leg still turns on `E-06`. See tracker §16.467 and
> `docs/integration/W11-DM-APPLICATION-SCOPE-DECISION-2026-12-08.md`.

This document answers one question: *what exactly must the Program Authority decide for a `v3.0.0` registry entry to become possible, and what does saying yes cost?* It records the defect, the required change, every assertion that change collides with, and the certification boundaries it may not cross. It does **not** make the decision.

Prepared under the standing authorisation for investigation and documentation. The decision is recorded as **PENDING** until formally established.

---

## 1. Current state — verified, not carried forward

| Fact | Value | How verified |
| :--- | :--- | :--- |
| Registry file | `iips-platform/src/integration/EngineRegistry.ts` | read |
| Its blob (current, `39829c2797de7dd05757ce1238950f38ab4a13db`) | **equals** its `approvedBlob` pin | `git hash-object` vs `A13_B4_INTEGRATION_UPDATES` |
| Adapter file | `iips-platform/src/integration/EngineApiAdapter.ts` | read |
| Its blob (`d1a5f2b2599669a0e0b8bd1aa720a1272204506a`) | **equals** its `approvedBlob` pin | `git hash-object` vs same table |
| `CERTIFIED_ENGINES` (v1) | 13 entries, unchanged | `A13_*` guard |
| `CERTIFIED_ENGINES_V2` | 8 entries, **all `PENDING_VERIFICATION`** | `w11-de-check` |
| `EngineRegistryEntryV3` | **does not exist** | `grep` |
| `CERTIFIED_ENGINES_V3` | **does not exist** | `grep` |
| `getEngineEntryByVersion` accepted versions | `'1.0.0' \| '2.0.0'` | `EngineRegistry.ts:511` |
| `'3.0.0'` union member | **absent** | `EngineRegistry.ts:511` |
| v3 route | **none** | `grep src/integration` |
| Working tree | clean; both pinned files byte-identical to their pins | `git status` |

**The blocker, stated once.** `W-R2` requires `EngineRegistryEntryV3`, `CERTIFIED_ENGINES_V3` and `getEngineEntryByVersion('3.0.0')` (readiness record §3). Every one of those lands in `EngineRegistry.ts` — a file whose SHA-1 is an **approved Stage-2 `approvedBlob`**. Editing it fails the A13 guard until the Program Authority ratifies a new `approvedBlob`. That is the governance event.

---

## 2. The defect this decision also discharges

`W-R5` (recorded in readiness record §8.8, tracker §16.463) found and measured:

```
getEngineEntryByVersion('sector.hospitality', '3.0.0')  ->  engineVersion 1.0.0
```

The signature is typed `'1.0.0' | '2.0.0'`, so typed callers cannot reach it. But the body's final statement is:

```ts
if (engineVersion === '2.0.0') return getEngineEntryV2(engineId);
return getEngineEntry(engineId);          // answers ANY other version with v1.0.0
```

An untyped caller — a JSON-driven route, plain JavaScript, an `as any` cast — asking for `v3.0.0` receives a **v1.0.0 engine and no refusal**. `PA-W11-VER-01` §8 rule 4 prohibits exactly this: *"a quieter answer from `v1` is a silent downgrade and is prohibited."*

It is **latent, not active**: no `v3.0.0` caller exists (`§16.462` §8.6), and the `'3.0.0'` member is not in the union, so nothing in the platform can currently reach it. The `W-R2` change is therefore the correct and only place to fix it — the fix *is* the union member `W-R2` adds. **`W-R2` must not be implemented without closing this**, or the registry will gain a v3 entry while the lookup that serves it still downgrades silently.

---

## 3. What Revision 3 would have to contain

The manifest is **absolute, not additive**: `PA-W11-A13-V3-MANIFEST` Revision 2 lists 9 entries with no `change` field, and its own `notProposed` block already declares the boundary this decision would move —

> *"no integration-registry edit: no `EngineRegistryEntryV3` and no `CERTIFIED_ENGINES_V3` until certification (`W-R2`)"*

A Revision 3 is therefore not a nine-entry list plus one line. It is a **re-issued manifest** whose `notProposed` no longer excludes the registry, plus a ratified pin.

| # | Change | File / artifact | Nature |
| :---: | :--- | :--- | :--- |
| 1 | `EngineRegistryEntryV3` interface, `CERTIFIED_ENGINES_V3` list (3 engines), `getEngineEntryByVersion` overload for `'3.0.0'` | `src/integration/EngineRegistry.ts` | **M** (modify) |
| 2 | Close the silent downgrade: unknown version must **throw or return `undefined`**, never fall through to `getEngineEntry` | same | **M** |
| 3 | Revoke the assumption that v3 is absent: `!/V3/.test(registry)` must become a *positive* assertion that the v3 entry is present and `PENDING_VERIFICATION` | `scripts/w11-de-check.ts` | **M** |
| 4 | `verifiedStatus: 'PENDING_VERIFICATION'`, `certified: false`, `liveQualificationAllowed: false` on all three v3 entries | same as 1 | **M** |
| 5 | New `approvedBlob` pins for the modified files; `A13_B4_INTEGRATION_UPDATES.length` 2 → 3 | `tests/regression/np12-n4-screen-producer.test.ts` | **M** |
| 6 | `A13_W11_A13_V3_MANIFEST_REVISION` 2 → 3; entry count 9 → 10 (or 9 + declared M-only set) | same | **M** |
| 7 | `v3-a13-pin-manifest-rev3.json` — new artifact, new digest, supersedes `78b83cdb…` | `docs/integration/artifacts/w11-dg-2026-12-07/` | **A** (add) |
| 8 | `w11-dd-check` manifest assertions: `revision === 2` → 3, `entries.length === 9` → new count, `Object.keys(a13Pins).length === 9` → new count | `scripts/w11-dd-check.ts` | **M** |
| 9 | Acceptance suite's frozen-pins expectations (`manifest.paths === 9`) | `tests/regression/w11-dc-v3-engine-acceptance.test.ts` | **M** |

**A note on item 3 that matters for honesty.** `w11-de-check`'s `!/V3/.test(registry)` is not an arbitrary gate — it is the gate's *proof that the posture did not move*. Changing it to permit a v3 entry is legitimate **only** if the replacement assertion is strictly stronger: the entry exists, is `PENDING_VERIFICATION`, `certified: false`, `liveQualificationAllowed: false`, and is **not routable**. A Revision 3 that merely deletes the assertion would be a regression dressed as a ratification, and should be refused.

---

## 4. Assertion collision map — every check that fails without ratification

Measured by reading each assertion, not inferred. Each is `PASS` today and would fail on the change in column 2.

| Assertion | File:line | Breaks on |
| :--- | :--- | :--- |
| `A13_B4_INTEGRATION_UPDATES.length === 2` | `np12-n4…:1308` | item 5 |
| `A13_W11_A13_V3_MANIFEST_REVISION === 2` | `np12-n4…:1312` | item 6 |
| `A13_W11_A13_V3_MANIFEST.length === 9` | `np12-n4…:1313` | item 6 |
| `manifest.revision === 2` | `w11-dd-check.ts:118` | item 8 |
| `manifest.entries.length === 9` | `w11-dd-check.ts:121` | item 8 |
| `Object.keys(a13Pins).length === 9` | `w11-dd-check.ts:135` | item 8 |
| `!/V3/.test(registry)` | `w11-de-check.ts:152` | item 3 |
| `(registry.match(/PENDING_VERIFICATION/g)).length === 8` | `w11-de-check.ts:153` | item 1 (3 more entries) |
| `committed.manifest.paths === 9` | `w11-dc-v3-engine-acceptance…:248` | item 9 |

**Six distinct files change, and four of them are test or checker files.** This is why `W-R2` is a governance event rather than an edit: the change necessarily rewrites the guards that currently prove the posture has not moved, and that rewrite must be authorised by the same authority that relies on those guards.

---

## 5. The governance decision required

**Option A — APPROVE Revision 3 registry event (recommended, conditional).**

Ratify a Revision 3 manifest that (a) adds `EngineRegistryEntryV3` / `CERTIFIED_ENGINES_V3` / `getEngineEntryByVersion('3.0.0')` in `PENDING_VERIFICATION`, non-certified, non-routable state; (b) closes the silent `v3 → v1` downgrade by refusal; (c) replaces `w11-de-check`'s absence assertion with a **stronger** presence-and-posture assertion; (d) re-pins the two `approvedBlob`s and re-numbers the A13 guard.

*Effect:* `W-R2` closes **structurally**; the registry becomes capable of naming a v3 engine. It does **not** certify one — `certified: false` stays, `liveQualificationAllowed: false` stays, no route is created.

**Option B — DEFER pending `W-R1` gate entry.**

Record that the registry event waits until at least one engine reaches `VERIFIED` at `PA-W11-VER-01`, on the reasoning that a registry entry with no verified engine is a slot with no occupant. This keeps all nine assertions intact and costs nothing measurable today.

*Effect:* `W-R2` stays OPEN by decision rather than by blockage — a cleaner record — but the `v3 → v1` defect stays latent in the meantime.

**Option C — REFUSE, and fix only the downgrade.**

Authorise item 2 alone (unknown version refuses instead of falling through), leaving `EngineRegistryEntryV3` unbuilt. This still edits the pinned blob (item 2 is an **M** change to `EngineRegistry.ts`), so it still requires a ratified `approvedBlob` — but it needs no new manifest revision and touches no count.

*Effect:* the forbidden fallback closes; `W-R2` stays OPEN; the surface is smaller.

**Recommendation: Option A.** The defect and the registry event are the same edit, Revision 3 must re-pin the registry anyway, and Option B leaves a prohibited fallback in place for no benefit — the "slot with no occupant" objection does not apply to an entry that is explicitly `PENDING_VERIFICATION`.

**This recommendation is not a decision and creates no authority.** The decision remains `PENDING` until the Program Authority records it.

---

## 6. Certification boundaries this decision may not cross

Stated so that approving the registry event cannot be mistaken for approving an engine.

| Boundary | State after any option |
| :--- | :--- |
| `governance.status` on all three v3 calibrations | `PENDING_VERIFICATION` — unchanged |
| `liveQualificationAllowed` | `false` — unchanged |
| `certified` | `false` — unchanged |
| `PA-W11-VER-01` gate | **NOT PASSED — GATE NOT ENTERED** (4/8 entry criteria) |
| `PA-B4-QUAL-01` | **NOT PASSED** |
| Routing | **no v3 route**; `V1_ONLY` remains the default |
| `W-R4` real-issuer observations | **0** against floors of 12 / 12 / 8 |
| `v1.0.0` engines, calibrations, mappings | byte-identical to `5ca181c7` |

A registry entry is `W-R2`'s *only* product. It confers no verification, no qualification and no route. `AC-08` refuses any calibration whose `governance.certified` is not `false`, so the certification boundary cannot be crossed by editing a JSON field — it would fail three tests and the A13 manifest.

---

## 7. Evidence base

| Artifact | Digest / value |
| :--- | :--- |
| `PA-W11-A13-V3-MANIFEST` Revision 2 | `78b83cdb31d3d30116bcf4b3371524811f1f538c8bdedeccf2c768ac692c2807` |
| Acceptance evidence Revision 2 | `41fedd6f678a510c7c3903153c4e2aab51bae95bfea9ef1761a01fda026bf447` |
| `verification-gate.json` | `d80fb8d48bbcefe7b16421cf52edb98e6b35c7f6df21e4ea52845e1d4a2cc337` |
| `EngineRegistry.ts` blob | `39829c2797de7dd05757ce1238950f38ab4a13db` |
| `EngineApiAdapter.ts` blob | `d1a5f2b2599669a0e0b8bd1aa720a1272204506a` |
| A13 baseline | `5ca181c7564a063a01265efdfdc5996563888d49` (tree `d428cdd6…`) |
| Git tree at time of writing | clean |

---

## 8. What is not claimed

- No registry change is implemented, staged or proposed for automatic application.
- The recommendation in §5 is analysis, not authority.
- `W-R2` remains **OPEN**; this record makes it *ready* to be decided, not decided.
- Nothing here certifies, qualifies, routes or releases any engine.
- The `v3 → v1` downgrade remains present in the working tree until a ratified revision removes it.
