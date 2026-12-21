# KEC-1 Waiver Mechanism — Design Note (checkpoint: no code until PA sign-off)

**Status: PROPOSED DESIGN — awaiting PA sign-off. No implementation exists yet.**
Ruling: KEC-1 `WAIVER_GRANTED` (PA Decision Brief, tracker §16.557, commit `eda6fe4`). Evidence: `IN_AFTERMARKET_SHARE_PCT` proven `NOT_DISCLOSED` for KEC across the 21-page locator set (§16.549). KEC-2 (cash-side bound nil) is implemented separately (§16.558, `93400ae`) and is not part of this note.

## 1. Why a waiver — and why it is not the fee-mix nil-to-zero

The hospitality fee-mix precedent resolves a **bound declared nil** to 0% (`resolve.ts`: `MANAGEMENT_AND_FRANCHISE_FEE_REVENUE` nilBinding PNL/INCOME → feeValue 0, noted on the resolution). That treatment is available because hospitality filers *declare* the nil — the declaration is evidence, and 0 is the true value of the declared item.

KEC-1 is different in kind: **no declaration exists**. KEC has aftermarket revenue; it simply never discloses the spares/service split as a number. Resolving the field to 0 would publish a false statement. So the mechanism proposed here is a **waiver**: the qualification explicitly proceeds *without* the field, the absence stays on the record as `NOT_DISCLOSED`, no value is synthesised (`proxyUsed: false` is a contract invariant, not a hope), and the quality pillar renormalises over its remaining components. The shared discipline with the precedent — bounded, explicit, noted on the resolution, refused by default — is retained; the value treatment is not.

## 2. Current behaviour (what blocks today)

Three layers, each fail-closed:
- **Mapping (v2.0.0):** `aftermarketShare` is ALWAYS required (`applicability: undefined`); PA-B4-NA-GUARD authorises NOT_APPLICABLE only for `backlog`. An absent observation is `MISSING` and blocks qualification.
- **Scorer (`IndustrialsScoreEngineV2`):** `aftermarketShare` ∈ `REQUIRED_NUMERIC_ALWAYS` — the scorer throws on absence. Quality is computed as `IM-008×0.40 + IM-011×0.35 + Execution×0.25` with **no renormalisation** on a missing IM-008 (v1.0.0 renormalised; v2.0.0 deliberately does not, because omission was never authorised).
- **Gate (`PA-B4-QUAL-01`, 14 checks):** the aftermarket check fails; verdict `NOT_QUALIFIED`.

## 3. Proposed mechanism

### 3a. Waiver registry (closed, dated, scoped)

A versioned registry of waiver entries, consulted **only** when the raw observation is absent. Each entry:

| Field | KEC-1 entry (proposed) |
|---|---|
| `id` | `KEC-1` |
| `engine` / `engineVersion` | `sector.industrials` / `2.0.0` |
| `field` | `aftermarketShare` (`IN_AFTERMARKET_SHARE_PCT`) |
| `issuerId` | KEC International (bundle issuer id) |
| `periodEnds` | the evidenced periods (FY24–FY26 closing instants) |
| `rulingRef` | PA Decision Brief KEC-1, `WAIVER_GRANTED`, tracker §16.557 (`eda6fe4`) |
| `evidenceRef` | §16.549 not-disclosed proof (21-page locator set) |
| `expiresOn` / review | **PA to set** (proposal: next annual-filing review, ≤24 months) |
| `proxyUsed` | `false` (invariant) |

Scope is a **tuple** — engine + version + field + issuer + periodEnds. Anything outside the tuple (other issuer, other period, later engine version, expired entry) does not match and the field behaves exactly as today: `MISSING`, blocks.

### 3b. Qualification-layer resolution: `WAIVED_BOUNDED`

New resolution status for the field when (i) the raw observation is absent/`NOT_DISCLOSED` **and** (ii) a registry entry matches the scope tuple. The resolution carries the metadata above (`rulingRef`, scope, `proxyUsed: false`); the underlying evidence record is **not** rewritten — it still reads `NOT_DISCLOSED`. The scorer input for the field is an explicit *declared-waived* marker (value absent), mirroring the existing `notApplicableFields`/`backlogNa` channel — never `0`, never `NaN`.

### 3c. Scorer: intra-pillar renormalisation only

`IndustrialsScoreEngineV2` gains a declared-waived channel for `aftermarketShare`, mirroring `backlogNa` exactly:
- waived declared **and** a value supplied → contradiction error (same pattern as `na-field-value-contradiction`);
- waived declared → IM-008 excluded and **quality renormalises over IM-011 (0.35) + Execution (0.25), i.e. over 0.60** — the v1.0.0 quality rule, restored for this declared case only;
- not declared → required as today (throws on absence).

Renormalisation is **intra-component only** (inside the quality pillar). Pillar weights, composite weights, archetype multipliers and every other pillar are untouched.

### 3d. Gate and verdict

The PA-B4-QUAL-01 aftermarket check reports `WAIVED_BOUNDED` instead of failing. **Recommendation (Option A):** the 14-check frame is unchanged; the waived check counts as *satisfied-with-disclosure*, and the verdict is annotated (e.g. `QUALIFIED_WITH_WAIVERS [KEC-1]`) so a waived qualification can never be mistaken for a clean one. Option B (exclude from denominator, 13/13) is rejected in this proposal because it silently rewrites the audited check frame.

`liveQualificationAllowed` remains `false` regardless — waiver ≠ qualification; the qualification act stays separate.

## 4. Leakage / isolation tests (required before merge)

1. **Issuer isolation:** another industrials issuer, same engine/field/period, no waiver → still `MISSING`, still blocks.
2. **Period isolation:** KEC period outside `periodEnds` → blocks.
3. **Expiry:** expired entry → blocks.
4. **Version isolation:** waiver does not apply across engine versions (tuple check).
5. **Contradiction:** waived-declared with a value present → scorer error (mirrors backlog NA contradiction).
6. **No proxy:** with the waiver active, no numeric aftermarket value exists anywhere in the payload; scorer input carries the marker only; `proxyUsed: false` asserted on the resolution.
7. **Renorm arithmetic:** quality with waiver = renorm over 0.35/0.25 (exact values asserted); composite otherwise identical to the same inputs with a numeric IM-008.
8. **Unwaived regression:** absent field without waiver → unchanged throw/block (existing tests stay green).
9. **Evidence untouched:** raw resolution still records `NOT_DISCLOSED`; waiver metadata is additive.
10. **Guard:** no issuer-specific branching in generic machinery — the waiver matches a *registry tuple*, the mechanism is issuer-agnostic (same architecture-guard discipline as §16.558).

## 5. Decisions requested from the PA

1. **Scope granularity:** per-issuer tuple for KEC FY24–FY26 (recommended) vs class-wide for any industrials issuer with proven non-disclosure. *(Class-wide would silently extend a KEC ruling to future issuers; not recommended without its own ruling.)*
2. **Gate treatment:** Option A (satisfied-with-disclosure + annotated verdict, denominator stays 14) vs Option B (exclude from denominator).
3. **Renormalisation:** confirm intra-quality-pillar renorm over 0.60 (v1 rule) as the treatment.
4. **Expiry:** set `expiresOn`/review point for KEC-1.
5. **Registry location:** closed constant in the qualification layer (auditable in code review, like other Rev-managed tables) vs policy content carried in the dataset. *(Proposal: code constant in the qualification layer; entries are PA instruments, not dataset data.)*

## 6. Non-goals

No proxy or estimated aftermarket figure from segment revenue (different evidence class; would need its own ruling). No ingestion-layer change (the dataset still honestly lacks the observation). No change to `liveQualificationAllowed`. No application to any other engine or field.
