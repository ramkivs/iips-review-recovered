# W11 — Order 9 / Wave 4: Industrials (`IES-014`) `v2.0.0` — Audit and Phase / Wave Plan

| Field | Value |
| :--- | :--- |
| Work item | Order `9`, Wave `4` — `sector.industrials` (`IES-014`) → `v2.0.0` (in place; **not** `v3.0.0`) |
| Baseline audited | `main@b629d4f` (PR #899, 2026-12-23) |
| Attached evidence | One spreadsheet row (Order 9 / Wave 4 / Industrials / `v2.0.0`), transcribed verbatim in §1 |
| Status of this document | **AUDIT + PLAN ONLY (Rev 2: D1 flipped to `v3.0.0`).** This document approves nothing and changes no code, mapping, pin, gate or registry line. Rev 2 (§0.1 + §9) records the PA-confirmed flip to Phase 2V as the primary path; §§1–8 are preserved as the original audit trail |
| Companion register | `docs/integration/W11-INDUSTRIALS-ORDER9-WAVE4-PHASE-PLAN-2026-12-23.csv` (one row per Phase 0–3 task) |

---

## 0. Executive verdict

**The row's target (`v2.0.0`, Wave 4, Order 9) is correct. Its blocker statement is stale in three material ways, and its "remaining work" omits the two wires that actually stand between today and end-to-end.**

1. **Why `v2`, not `v3` (§3):** in this repository a version number names a *methodology generation*, not a maturity level. `v2.0.0` (Batch 4) already carries the only methodology delta Industrials needs — `PA-B4-NA-04` backlog `NOT_APPLICABLE` + NaN-poisoning fix on a closed 6-segment enum — with bands byte-identical to `v1`. Every sector that went to `v3` did so because it needed a delta that *cannot* be added to pinned `v2` files (band re-anchoring, field removal, new derivations: Telecom `TL-007` removal, Auto `AU-007` removal + `AU-002` correction, Materials `MM-007` removal + `MM-004/MM-008` bands, Utilities `PE_RATIO`, Energy `ROCE/EV-EBITDA/FCF-yield`, Capital Markets `CM-001`, Insurance `IM-007`). Industrials has **no such delta pending**: all 14 fields are `MAPPED`/`DERIVED` with authorised bands, `0` red. Cloning `v2` into a `v3` would add a new pin, registry entry, `E-06` corpus floor and `V-12` proof burden for **zero methodology change** — and would orphan the KEC qualification, whose waiver tuple is bound to `engineVersion: '2.0.0'` exactly.
2. **"No 14-field real-filing dataset yet" is now false (§2, A6):** KEC International now has a governed 14-input account — **13 `RESOLVED` + 1 `WAIVED_BOUNDED`** (`GOV-WAIVER-01`, `aftermarketShare` proven `NOT_DISCLOSED`) — ruled probe **14/14**, adapter `2.0` `COMPLETED` (composite `56.4`), issuer **`QUALIFIED_WITH_WAIVER` live** (§16.563; `qualification-act.json`). What remains is not "assemble a dataset" but "harden it (INR basis, fresh R-6 anchor), add a second issuer, and prove band coverage both-sides" (Phase 1).
3. **"Clear `PA-B4-QUAL-01` → flip promotion" conflates two different acts (§4):** `PA-B4-QUAL-01` is the **Batch-4-wide** gate (all 8 `v2` engines), decided **Option Q-1 `NOT PASSED`** on 2026-12-04. Industrials-specific gaps from that packet are since *mostly* closed (Phase A derivations, `TRACKED_ENGINE_PROFILES_V2` profile, KEC dataset), but the gate itself cannot pass on Industrials evidence alone — Telecom/Auto/Materials reds are not Industrials' to clear. Promotion therefore needs a **fresh Industrials-scoped qualification act** (D2, §5), not a reopened Batch-4 gate. The registry flip itself (Q-2 posture: `PENDING_VERIFICATION → VERIFIED`, `liveQualificationAllowed` stays `false`) is a 2-file Stage-3 pin act that has **not** been authorised (Q-GAP-6 still open).
4. **Two wires are missing from the row (§2, A7–A8):** (a) the W11 executor still dispatches **`apiVersion: '1.0'` only** (`certifiedEngineExecutor()`, `execute.ts:42`) and qualification defaults to the `v1` profiles — the V2 profile is opt-in (`QualificationRequest.profiles`) and nothing in the shipped W11 path selects it; (b) the **screener** (`ScreenProducerAdapter`) still instantiates the **v1** `IndustrialsEngine` against the frozen `IN-001` golden. The UI, by contrast, needs **no** Industrials-specific code (version toggle already shipped; §2 A7). "Wire UI/screener to `'2.0'`" must be split: UI = verify only; executor = build; screener = build last, separately gated (it moves golden composites).

**Next step:** rule on **D1–D7** (§5). D1–D3 decide the generation and gate scope. Phases 1–2 (evidence hardening + wires) can proceed under existing authorities once D1/D5 are answered; Phase 3 (registry promotion) waits for D2/D6/D7.

**Wave placement: stay Wave 4 / Order 9.** Wave 5 is the red-blocker design-and-build cohort (Telecom order 13, Auto order 12, Materials). Industrials has no build cohort — its remaining work is evidence, wiring and one PA act. Forcing it to `v3` would artificially inflate it into Wave 5 scope.

> **Rev 2 supersession (2026-12-23, PA-confirmed):** D1 is **flipped to `v3.0.0`** — Phase 2V (§9) is now the primary path and the §0/§5 "promote `v2` in place" recommendation is superseded. Rationale as stated by PA: live qualification/verification and routing constructs are `v3.0`-only, so Industrials joins the `v3` generation for uniformity. Two premise corrections recorded in §0.1 do not change the decision. §§1–8 below remain the audit trail for why `v2` *would* have sufficed; §9 is the controlling execution spec.

### 0.1 Rev 2 — confirmed decisions (D1 flipped; D2–D7 confirmed as specified)

| ID | Rev 2 ruling | Exact meaning (see §9) |
| :--- | :--- | :--- |
| **D1** | **`v3.0.0` (Phase 2V)** — clone, do not promote `v2` in place | New scorer/calibration/host + `CERTIFIED_ENGINES_V3` entry + `PA-W11-VER-01` enrolment (§9.2–9.3). `v1`/`v2` files stay byte-identical; `v2` KEC act remains reproducible history |
| **D2** | **Industrials-scoped act; Batch-4 `PA-B4-QUAL-01` NOT reopened** | Promotion rides `PA-W11-VER-01` (gate Rev-next + A13 Rev 19), never a Batch-4 gate PASS claim (§9.1) |
| **D3** | **`aftermarketShare`: ALWAYS-required + per-issuer waiver, unchanged** | V3 scorer ports the V2 waived channel verbatim; generalisation to subsector-NA would be a *new* methodology decision, not part of this flip (§9.1, §9.4) |
| **D4** | **Closed 6-segment enum, unchanged** | `distributor/logistics/trading` fail closed in V3 exactly as V2; no new segment weights (§9.1) |
| **D5** | **V3 executor + screener wiring; screener in its own commit** | Version-aware W11 executor (new — no peer has one yet) + screener opt-in with np12 re-pin in a separate commit (§9.3 C4–C5) |
| **D6** | **Hardened KEC + second issuer, on `v3`** | KEC re-cut under V3 profile (parity with V2 probe expected), issuer-2 intake, new waiver `GOV-WAIVER-02` tuple + KEC v3 re-qualification act (§9.4) |
| **D7** | **`v3` peer registry posture** | `PENDING_VERIFICATION`, gate `PA-W11-VER-01`, `liveQualificationAllowed: false`, `routingEligible: false` (Materials-entry template, §9.3 C2) |

**Premise corrections (recorded, decision stands):** (i) "all other engines on `v3`" = **10 of 13** today (Banking `IES-006` and Technology `IES-015` are `v1`-only; Industrials becomes the 11th `v3` entry). (ii) "`v3`-only live qualification/routing" = the *verification gate* (`PA-W11-VER-01`) and opt-in dispatch (`apiVersion: '3.0'`, W-R5) are `v3` constructs, but **every** `CERTIFIED_ENGINES_V3` entry — `VERIFIED` ones included — still carries `liveQualificationAllowed: false` / `routingEligible: false`; liveness continues to ride issuer acts (KEC-on-`v2` §16.563 is the precedent). The flip is therefore confirmed on **generation uniformity + single-gate governance**, not on any automatic liveness the `v3` label would confer.

---

## 1. Transcription of the attached row (verbatim, abridged only for line-wrap)

| Column | Cell |
| :--- | :--- |
| Order | `9` |
| Wave | `Wave 4 (Clean v2-only — 0 red rows)` |
| Sector Engine | `Industrials (IES-014)` |
| Target E2E Version | `v2.0.0` |
| Why This Position | `10G/4A/0R (14 fields); IndustrialsEngineV2 plugin, apiVersion: '2.0' & PA-B4-VER-01 already exist; no v3 needed` |
| Remaining Work to Go End-to-End | `✅ v2.0.0 W10 profile added + all 4 amber fields proven resolving (archetype, evEbitda, roce, aftermarketShare); adapter 2.0 dispatch verified honest. ⏳ Prove amber fields on real filings (14-field dataset) → clear PA-B4-QUAL-01 → flip promotion + wire UI/screener to apiVersion: '2.0'` |
| Main Dependency / Blocker | `PA-B4-QUAL-01 still NOT PASSED — promotion deliberately held; no 14-field real-filing dataset yet` |

---

## 2. Audit verdict by claim

| # | Claim in the row | Verdict | Evidence at baseline `b629d4f` |
| :--- | :--- | :--- | :--- |
| A1 | `10G/4A/0R`, 14 fields, 0 red | ✅ **Confirmed** | `W10-REQUIRED-INPUT-RECONCILIATION-…-2026-12-04.md` §4.9 rows 63–76 + §2 totals (`sector.industrials 14 · 10 · 4 · 0`). AMBER = `archetype` (PA 035), `evEbitda` (PA 036), `roce` (PA 037), `aftermarketShare` (PA 039) — all *conditional approval · implemented · tested* |
| A2 | `IndustrialsEngineV2` plugin + `apiVersion: '2.0'` exist | ✅ **Confirmed** | `sector-engines/industrials/IndustrialsEngineV2.ts` (+ scorer/calibration/evidence V2, `industrials-calibration-2.0.0.json`, golden/expected/validation `2.0.0` sets); `ENGINE_FACTORY_V2['sector.industrials']` in `EngineApiAdapter.ts:130`; `validateRequest`/`listEngines('2.0')` branches; `CERTIFIED_ENGINES_V2` entry (`IES-014 v2.0 (PA-B4-NA-04)`) |
| A3 | `PA-B4-VER-01` already exists (implied: passed) | ✅ **Confirmed, with scope limit** | **PASS, PA signed off 2026-12-04** (70/70 SHA-1 parity, `684/684` npm test — `W10-BATCH4-PA-QUAL-01-DECISION-PACKET` §1). It verifies the `v2` *build* and `v1` preservation. It does **not** qualify any issuer and does not cover `v3` (the `PA-W11-VER-01` gate does). Registry still reads `PENDING_VERIFICATION` because Q-2's Stage-3 sync was never authorised — a paperwork lag, not a verification failure |
| A4 | "No `v3` needed" | ✅ **Correct conclusion; reasoning incomplete** | True today (§3). But the row gives no *trigger test* for when `v3` would become necessary (band change / removal / enum expansion / NA generalisation). §3 supplies it. Also unstated: there are **zero** `*V3*`/`*3.0.0*` files under `sector-engines/industrials/` and no `sector.industrials` entry in `CERTIFIED_ENGINES_V3` (10 entries, none Industrials) |
| A5 | "`v2.0.0` W10 profile added" | ✅ **Confirmed** | `TRACKED_ENGINE_PROFILES_V2` (`mapping.ts:3659`): Industrials profile derived from V1 declarations with exactly 3 applicability deltas — `backlog` NA only for `transportation`; `aftermarketShare` ALWAYS required; `projectRiskExposure` ALWAYS required. Proven by `tests/investment/w10-industrials-v2-qualification.test.ts` (synthetic V6). **Caveat the row omits:** the profile is *opt-in*; defaults everywhere remain the `v1` profiles (`qualify.ts:138`, `inputs.ts:17,327`) |
| A6 | "all 4 amber fields proven resolving" + "no 14-field dataset yet" | ⚠️ **Half stale, half overstated** | *Synthetic:* all 4 `RESOLVE` (`w10-industrials-v2-qualification.test.ts`). *Real filings (KEC, FY24–FY26):* `archetype` resolved (`epc`), `roce` resolved (12.59%), `evEbitda` resolved **only after** KEC-2 bound-nil cash-side ruling (net debt 4,966.5 cr; §16.560–561), `aftermarketShare` **does not resolve** — proven `NOT_DISCLOSED` (21/21 hit pages, §16.549) and carried as **waived**, not resolved. Ruled probe: **13 RESOLVED + 1 WAIVED = 14/14**; `QUALIFIED` with `waivers=[GOV-WAIVER-01]` (§16.566). So the dataset the row says does not exist **does exist** — for one issuer, with one waiver and two carried caveats (KEC-3 intake basis, KEC-4 JV/L-036). KEC is **`QUALIFIED_WITH_WAIVER`, live at issuer level** (§16.563) |
| A7 | "adapter 2.0 dispatch verified honest" | ✅ **Confirmed** | `tests/integration/v2-industrials-api.test.ts` + `batch4-v2-engines-and-na-guard.test.ts` (8/8): strict factory (zero `2.0→1.0` fallback), `PENDING_VERIFICATION` travelling on responses, unauthorised-NA (`aftermarketShare`) and off-enum (`logistics`) refused, `liveQualificationAllowed: false` honoured (`422` on `LIVE_QUALIFICATION` in mixed mode). **Honest ≠ live:** dispatchable for verification, not routable for ordinary issuers |
| A8 | Remaining = "prove on real filings → clear `PA-B4-QUAL-01` → flip promotion + wire UI/screener" | ❌ **Incomplete chain** | Omits: (i) fresh R-6 anchor (archived ₹511.30 @2026-03-30 is **superseded as a live anchor**, §16.563); (ii) INR-vs-crore governed-build basis (probe caveat, §16.547); (iii) W11 executor still `1.0`-hardcoded (`execute.ts:42`); (iv) screener still V1 (`ScreenProducerAdapter` factory → `IndustrialsEngine`); (v) second-issuer + both-sides band coverage; (vi) the D2 gate-scope decision (§4). UI needs no build (toggle shipped in `EngineRegistry.tsx`/`api/engines.ts`; `ExecutiveDashboard` already maps `Industrials → sector.industrials`) — only verification that it surfaces `verificationStatus`/waivers honestly |
| A9 | Blocker = "`PA-B4-QUAL-01` NOT PASSED; promotion deliberately held" | ✅ **Fact confirmed; ❌ mis-scoped** | `PA-B4-QUAL-01: NOT PASSED (Option Q-1)` stands (§16.521) and the registry lock is deliberate. But Q-1 governs **all 8** Batch-4 engines (`Q-GAP-1..6`). Reporting it as *Industrials'* blocker implies Industrials evidence alone clears it. It cannot (§4). The Industrials-actionable residue is Q-GAP-6 (registry act) + Q-GAP-5 (host capture-bound proof), not the whole gate |

**Net:** target version and wave are right; the dependency cell should be rewritten (§7). Nothing in the row is fabricated — it is a pre-KEC snapshot (pre-§16.547) that has not been updated for §§16.547–16.566.

---

## 3. Why `v2.0.0` and not `v3.0.0` — the generation rule

### 3.1 What each generation *is* in this repository

| Generation | Instrument | Methodology delta vs previous | Registry / gate |
| :--- | :--- | :--- | :--- |
| `v1.0.0` | Certified LTS (`program-v1.1.0`/`v1.2.0`, 13 engines) | Frozen baseline. Industrials defect: omitted `backlog` → `pair(NaN, 0.40)` poisons composite to `NaN` | `CERTIFIED_ENGINES` (13) |
| `v2.0.0` | Batch 4 (`PA-B4-NA-04` + `PA-B4-NA-GUARD`, Part C A13 Rev 3) | **NA-guard generation only:** closed enums, `backlog` NA for `transportation` with growth renormalisation (NaN fix), `aftermarketShare` explicitly *excluded* from NA. **Bands/weights byte-identical to `v1`** (calibration diff = profile/version/programme header only) | `CERTIFIED_ENGINES_V2` (8); verified by `PA-B4-VER-01: PASS`; qualification by `PA-B4-QUAL-01: NOT PASSED (Q-1)` |
| `v3.0.0` | G-3 per-sector grants + `PA-W11-SCORE-*` instruments; gate `PA-W11-VER-01` (Rev 7+) | **Score-instrument generation:** field removals (`TL-007`, `AU-007`, `MM-007`), band re-anchoring (`CM-001`, `IM-007`, `MM-004/008`, `UM-PE-RATIO`, `EM-ROCE/EV-EBITDA`), new derivations bound to bands. Pinned `v2` files **cannot** be edited to do this — hence a new generation | `CERTIFIED_ENGINES_V3` (10 today); `PENDING_VERIFICATION` until `PA-W11-VER-01` corpus (`E-06`) passes; `v2` promotion *skipped* for Wave-3 four (registry comment, `EngineRegistry.ts` §V3) |

Version ≠ maturity. `PENDING_VERIFICATION → VERIFIED → live` is a *posture within* a generation (registry fields + gate acts); `v1→v2→v3` is a *methodology* change. Hospitality/`v3` peers prove the point: several are `VERIFIED` yet still `liveQualificationAllowed: false` — generation and liveness move independently.

### 3.2 Industrials against the `v3` trigger test

`v3` is required **iff** at least one holds: (a) a band/threshold/score changes; (b) a field is removed or a pillar reweighted; (c) a new derivation must be bound to frozen bands; (d) the selector taxonomy changes. Industrials today:

| Trigger | Industrials state | Triggered? |
| :--- | :--- | :--- |
| (a) Band change | All 12 `IM-*` band families authorised and frozen since `v1`; `v2` calibration identical. Phase A (`PA-PH-A-03/06/11/16`) bound *derivations* (`FCF_YIELD_MCAP_PCT`, `ROCE_CLOSING_PCT`, `EV_TO_TRAILING_EBITDA_X`, `IN_ORDER_GROWTH_YOY_PCT`, `PROJECT_RISK_EXPOSURE_PCT`) to those frozen bands via G-1/G-2 — no re-anchoring | **No** |
| (b) Removal / reweight | No `PA 0xx REJECT` field remains scored: the one historical case, `projectRiskExposure` (`PA 042 REJECT CURRENT METRIC`), was *replaced* (`PA-PH-A-16`) and is GREEN `DERIVED` in the `v1` profile already. No `PA-PH-A-17/18/19`-style removal ruling exists for Industrials (contrast `TL-007`/`AU-007`/`MM-007`) | **No** |
| (c) New derivation | None pending: `backlog`→`BACKLOG_TO_REVENUE_X` (PA 038), `orderGrowth` (PA-PH-A-11), `projectRiskExposure` (PA-PH-A-16), `fcfYield` (PA-PH-A-03) all implemented + tested. Remaining amber is *approval finality / real-issuer proof*, not missing code | **No** |
| (d) Taxonomy change | Closed 6-segment enum + `PA-B4-NA-GUARD` backlog-only NA is the *ratified* `v2` position (Part B §5.2). `distributor/logistics/trading` fail closed **by design** (Q-GAP-3 deferred, not forgotten) | **No** (unless D4 reverses it) |

**Conclusion:** promoting `v2` in place is the minimal, honest path. A `v3` clone would: duplicate a verified scorer/calibration (65-file Batch-4 pin surface + new A13 Rev), require a fresh `G-3.Industrials` grant + `SD-3/SD-4` confirmations, enrol in `PA-W11-VER-01` with an `E-06` corpus floor (8–12 observations, both-sides-of-threshold per family) and a `V-12` no-inflation proof (non-trivial here: backlog-NA renormalisation and always-required `aftermarketShare` interact exactly as in Auto finding F3), and strand `GOV-WAIVER-01` (tuple-matched on `2.0.0`) plus the KEC `QUALIFIED_WITH_WAIVER` act. Phase `2V` (§6) costs this fallback so D1 is an informed choice, not a default.

**`v3` becomes necessary only if** D3/D4 are answered the other way: restoring subsector `NOT_APPLICABLE` for `aftermarketShare`/`projectRiskExposure` as a *general* rule, expanding the segment enum, or re-anchoring any band. Those are methodology changes to pinned `v2` files — correctly a new generation.

---

## 4. What is actually blocking — `PA-B4-QUAL-01` decomposed for Industrials

`PA-B4-QUAL-01` (Option Q-1, 2026-12-04) satisfied `Q-SAT-1..6` (build verified, fences enforced, pins intact) and left `Q-GAP-1..6` open **for the 8-engine Batch-4 cohort**. Industrials' slice today:

| Gap | Batch-4 meaning | Industrials residue at `b629d4f` | Phase |
| :--- | :--- | :--- | :--- |
| Q-GAP-1 W10/W11 `v2` wiring | No `v2` profiles/executor in `src/investment/**` | **Half closed:** `TRACKED_ENGINE_PROFILES_V2` industrials profile + waiver threading (`PREPARED.waivedFields`) done. **Open:** shipped executor still `apiVersion: '1.0'` (`execute.ts:42`); profile selection still caller-opt-in | 2.1 |
| Q-GAP-2 Batch 5/6 structural blockers | `15 HOLD` + `4 REJECT` across 7 sectors | **Closed for Industrials:** its HOLDs (`roce/evEbitda/fcfYield/orderGrowth`) cleared by Phase A common derivations; its REJECT (`projectRiskExposure` PA 042) replaced by PA-PH-A-16. This is precisely why Industrials is `0R` while Telecom/Auto/Materials are not | — (evidence: §4.9 rows 68–76 GREEN/AMBER, none RED) |
| Q-GAP-3 Selector taxonomy (§5.2(2)) | Utilities + Industrials enums unresolved | **Closed-by-design, pending D4:** closed-6 + backlog-only NA ratified; off-enum fail-closed is intended behaviour, evidenced in tests. Only a D4 reversal reopens it (→ `v3` trigger §3.2d) | 0 (D4) |
| Q-GAP-4 `W05` filing datasets | `0` filing-backed `v2` datasets | **Closed for KEC, open as a class:** WI8 + `delta-v2.json` (order book/intake/contract assets/shares/R-6 BhavCopy verified, §16.557) prove 13+1. **Open:** governed INR build, fresh price anchor, second issuer, both-sides coverage (§5 Phase 1) | 1 |
| Q-GAP-5 Host `W09→W10→W11` capture-bound proof + IPD | `STL-07-W10 NOT SUFFICIENT 53/115`; `STL-09 REFUSAL_RECORDED` | **Open at Batch-4 scope;** Industrials E2E probe exists (`§16.566` ruled probe: qualify→prepare→adapter `2.0 COMPLETED 56.4`) but is a *deleted-after-run probe*, not a capture-bound host chain record. Phase 2.4 must re-issue it as a retained test/artifact | 1.2, 2.4 |
| Q-GAP-6 Registry transition (Stage-3 act) | `CERTIFIED_ENGINES_V2` locked `PENDING_VERIFICATION` | **Open — the promotion act itself.** Needs fresh PA authorisation (industrials-scoped, D2/D7) + 2-file re-pin. `PA-B4-VER-01 PASS` already satisfies its verification prerequisite (Q-SAT-1) | 3 |

Two consequences the row misses:

* **KEC `QUALIFIED_WITH_WAIVER` (live, issuer-level) ≠ engine promotion.** §16.563 is explicit: registry flag unchanged, `PA-B4-QUAL-01` unchanged. One waived single-issuer qualification on a superseded price anchor with carried caveats (KEC-3/4, H1-FY27 drift ~₹7,793 cr noted) cannot by itself carry a generation promotion — hence D6 (second issuer / clean proof) in §5.
* **The waiver expires.** `GOV-WAIVER-01` (`expiresOn 2027-12-21`, periods FY24–FY26) is tuple-exact: other issuers, later periods, or a `v3` engine do not match. D3 must state the *general* `aftermarketShare` rule before Phase 1 picks the second issuer — an `eandc/epc` issuer without disclosure would need its own waiver act; a capital-goods issuer disclosing spares/service % would prove the field `RESOLVED` clean.

---

## 5. PA decisions required (Phase 0)

| ID | Question | Recommendation | If answered otherwise |
| :--- | :--- | :--- | :--- |
| **D1** | Generation: promote `v2` in place, or clone to `v3`? | **`v2` in place** (§3). `v1`/`v2` engine+calibration bytes untouched; promotion is registry/gate acts only | `v3` → execute Phase 2V (§6): G-3 grant, new pins, `PA-W11-VER-01` enrolment, new waiver tuple, KEC re-qualification. Costed there so the choice is informed |
| **D2** | Gate scope: reopen Batch-4 `PA-B4-QUAL-01` for all 8, or fresh Industrials-scoped act? | **Fresh Industrials-scoped qualification act** referencing Q-GAP closure for `IES-014` only; Batch-4 `PA-B4-QUAL-01: NOT PASSED (Q-1)` left standing for the other 7 (Telecom/Auto/Materials proceed as `v3` Wave 5 regardless) | Reopening Batch-4 blocks Industrials promotion on unrelated reds and forces a 8-engine evidence programme — explicitly not recommended |
| **D3** | General `aftermarketShare` rule in `v2`: (i) ALWAYS-required + per-issuer waiver (status quo), (ii) restore `v1` subsector NA (`eandc/epc/transportation/logistics` → NA, quality renormalises), or (iii) ALWAYS-required, no waiver mechanism for new issuers? | **(i) status quo** for promotion; diarize waiver expiry/review. (ii) is a `v2`-file methodology change → becomes a `v3` trigger (§3.2) and must be decided as such, not smuggled into a promotion | (ii) → D1 flips to `v3`. (iii) → second issuer must disclose %; KEC remains the sole waived exception |
| **D4** | Subsegment enum: keep closed 6 (`distributor/logistics/trading` fail-closed)? | **Keep closed 6** for `v2` promotion. Expansion is a `v3` trigger and needs its own calibration-weight rulings per added segment | Expansion → `v3` + per-segment weights `w` + `leverageAlert` decisions |
| **D5** | Wires: authorise (a) W11 executor to dispatch `sector.industrials` under `'2.0'` for V2-profile-qualified issuers, (b) screener producer to score Industrials under `v2`? | **Yes to (a)** in Phase 2.1 (profile-driven, not a global flip). **(b) yes, but sequenced last** (Phase 2.2, separate commit + `np12-n4` re-pin) because it moves golden composites | No to (b) → E2E stops at qualification+execution; screener stays `v1` with the divergence disclosed |
| **D6** | Evidence sufficiency for promotion: KEC qualified-with-waiver alone, or + second issuer + fresh anchor? | **KEC hardened (Phase 1.1–1.2) + one additional issuer** straddling band thresholds (Phase 1.3–1.4). KEC alone proves the *path*; promotion claims the *engine* | KEC alone → promotion record must carry single-issuer/single-sided-band limitations verbatim (the `VERIFIED WITH LIMITATIONS` precedent) |
| **D7** | Registry transition form: Q-2 sync (`VERIFIED`, `liveQualificationAllowed: false`) or full live flip? | **Q-2 form** (matches every `VERIFIED` `v3` peer; issuer acts remain the live-effectiveness vehicle, as KEC already demonstrates). 2-file Stage-3 re-pin: `EngineRegistry.ts` + `np12-n4-screen-producer.test.ts` | Full flip must explicitly supersede the Q-1 lock language — a separate sentence in the act, not implied by `VERIFIED` |

---

## 6. Phase / wave plan

```
Phase 0 (D1–D7 rulings) ──► Phase 1 (dataset hardening) ──► Phase 2 (wires: executor → UI-verify → screener)
        │                                                              │
        └────────────── Phase 2V (v3 fallback, only if D1/D3/D4 flip) └─► Phase 3 (PA promotion act + registry)
```

### Phase 0 — Decisions (§5)

No code. D1/D3/D4 fix the generation; D2/D7 fix the promotion instrument; D5/D6 fix scope of Phases 1–2. **Exit:** D1–D7 recorded. Phase 1 needs D1+D3+D6; Phase 2 needs D5; Phase 3 needs all.

### Phase 1 — Real-filing dataset hardening (closes Q-GAP-4/5 for Industrials)

1. **1.1 KEC governed build.** Promote `delta-v2.json` asserted values into a versioned V6 dataset in **INR** (bundle is crore — governed derivations expect INR; the §16.547 probe caveat must be closed, not carried): `IN_ORDER_BOOK` (close FY24–26), `IN_ORDER_INTAKE` t/t−1 (KEC-3 caveat attached), `CONTRACT_ASSETS_UNBILLED` (Note 20, net of ECL), shares outstanding, `L-036 = 0.0` (KEC-4), KEC-2 bound-nil `CURRENT_INVESTMENTS`. Frozen WI8 extraction untouched.
2. **1.2 KEC re-probe, retained.** Re-run under `TRACKED_ENGINE_PROFILES_V2` → `prepareEngineExecution` → adapter `'2.0'`: expect **13 RESOLVED + 1 WAIVED (`GOV-WAIVER-01`)**, `QUALIFIED_WITH_WAIVER`, `COMPLETED` deterministic (repeat `requestId` → same `snapshotRef`/`evidenceRef`). **Fresh R-6 anchor:** archived ₹511.30 is probe-only; live assessment needs a BhavCopy close within 7 days of `asOf` (selectPrice rule). Label output *ruled-treatment*; raw evidence still reads `NOT_DISCLOSED` for `aftermarketShare`, `proxyUsed: false`.
3. **1.3 Second issuer.** Criteria (name chosen at intake, not here): different `subsegment` from KEC `eandc` (prefer `capital-goods`/`electrical-equipment` for `backlog`-applicable proof; a `transportation` issuer additionally exercises the backlog-NA renormalisation — the *only* NA path `v2` allows); `archetype` + `revenueMixPct` evidenced; all 14 inputs at filing-grade locators incl. `IN_AFTERMARKET_SHARE_PCT` disclosed % **or** `NOT_DISCLOSED` proof + waiver disposition pre-ruled per D3; BhavCopy R-6 in custody (hash-verified, per §16.557 pattern). No vendor panels, no estimates.
4. **1.4 Band-coverage audit.** Across KEC + issuer-2, tabulate every `IM-*` field against its `2.0.0` bands. KEC alone is single-sided on several (e.g. `ebitdaMargin 7.02%` floor-band only `<8`; `projectRiskExposure 51.59%` top band only `≥50`; `evEbitda ~11.26×` bottom band only `<12…` boundary-adjacent — recompute at 1.2). Issuer-2 selection (or a third issuer) must straddle ≥1 threshold per scored field, or the promotion act carries explicit single-sided limitations per field (the `LIM-V09-SINGLE-SIDED` precedent). Also confirm `orderGrowth` prior-period (SD-4) comparatives and `bookToBill` intake/revenue coherence on both issuers.

**Exit:** two governed datasets, both `QUALIFIED` (or `QUALIFIED_WITH_WAIVER` with named waivers), coverage table signed off as promotion evidence.

### Phase 2 — Wires (engineering; no registry promotion implied)

1. **2.1 W11 executor (Q-GAP-1 residue).** Add profile-driven dispatch: when qualification used `TRACKED_ENGINE_PROFILES_V2` for `sector.industrials`, execute via `apiVersion: '2.0'` (new executor factory alongside `certifiedEngineExecutor()`, which stays `'1.0'` byte-identical for all other engines); thread `waivedFields` (already in `PREPARED`, `inputs.ts:273–321`) into the `'2.0'` request guard channel. Refusal semantics unchanged: unqualified / wrong-profile / waived-with-value all fail closed. Tests: KEC-shaped E2E (qualify→prepare→execute→`COMPLETED` + determinism), cross-profile refusal, unwaived-regression (absent `aftermarketShare` without waiver still blocks).
2. **2.2 Screener (last, separate commit).** `ScreenProducerAdapter` industrials factory → `IndustrialsEngineV2` behind the D5(b) authority; assess `IN-001` golden impact (v1 NaN-poisoning vs v2 renormalisation changes composites wherever `backlog` omitted/NA); re-pin `np12-n4-screen-producer` (51 tests) + `GDS-05` growth-input keys review (v2 `backlog` optional for `transportation`). If D5(b) = no, record the `v1`-screener/`v2`-execution divergence explicitly in the promotion packet instead.
3. **2.3 UI verification (no build expected).** Confirm `GET /api/engines?apiVersion=2.0` lists Industrials with `PENDING_VERIFICATION` (→ `VERIFIED` after Phase 3), the registry toggle renders it, and any execute surface used for qualified issuers sends `'2.0'` **and displays `verificationStatus` + waivers** (a bare verdict on a waived qualification would be dishonest by omission). `SectorIntelligence` defaults `fetchEngines()` to `'1.0'` — leave or make per-engine-version-driven; either way record the choice here.
4. **2.4 Regression fence.** `tsc --noEmit`; `w10-industrials-v2-qualification`, `kec1Waiver` (19), `v2-industrials-api`, `batch4-v2…` **8/8**; V1/V2 replay byte-identical (`industrials-acceptance`, expected-outputs `2.0.0`); `w10IssuerEngineMapping`; `lint:rosters`. **No edits** to any `v1`/`v2` engine, calibration, golden or replay file — Phase 2 touches executor/producer/UI wiring and tests only.

**Exit:** KEC (fresh anchor) runs qualified→executed→screened (if D5b) entirely on `2.0`, with `v1` paths untouched.

### Phase 3 — Promotion (PA act; closes Q-GAP-6)

1. **3.1 Packet.** Industrials-scoped closure matrix mapping Q-GAP-1..6 → Phase 1/2 evidence (Q-GAP-3 closed-by-design per D4; Q-GAP-2 closed by Phase A record). Explicitly *not* a Batch-4 `PA-B4-QUAL-01 PASS` claim (D2).
2. **3.2 Registry Stage-3 (Q-2 form, D7).** `CERTIFIED_ENGINES_V2` Industrials entry: `verificationStatus: PENDING_VERIFICATION → VERIFIED`, `freezeManifest`/`readinessCertificate`/`frozenBaseline` anchors replaced with `PA-B4-VER-01 PASS` + promotion-act references; `liveQualificationAllowed: false` retained. Coordinated 2-file re-pin (`EngineRegistry.ts` + `np12-n4-screen-producer.test.ts`) per Q-2 precedent; all other 7 `v2` entries and all `v1`/`v3` files untouched.
3. **3.3 Live-effectiveness refresh.** Re-issue KEC qualification act at the assessment date (fresh R-6, H1-FY27 drift caveat dispositioned with evidence or carried verbatim); diarize `GOV-WAIVER-01` expiry `2027-12-21` review. Issuer-level liveness continues to ride issuer acts, not the engine flag — as §16.563 already established.

**Exit:** Industrials `v2.0.0` is `VERIFIED`, wired E2E on `'2.0'`, with KEC live-qualified under waiver — Wave 4 / Order 9 **done**. Batch-4 `PA-B4-QUAL-01` remains `NOT PASSED` for the other seven engines by design (D2), most of which exit via `v3` Wave 5 instead.

### Phase 2V — `v3` fallback (only if D1/D3/D4 flip; NOT recommended on current evidence)

`G-3.Industrials` grant → clone scorer/calibration/host (`IndustrialsScoreEngineV3` + `industrials-calibration-3.0.0.json` + adapter-hosted `IndustrialsEngineV3`, peer pattern: no `DecisionV3`/`EvidenceV3`) → `CERTIFIED_ENGINES_V3` entry + `ENGINE_FACTORY_V3` (bump `CERTIFIED_ENGINES_V3.length` assertions `10 → 11`) → `PA-W11-VER-01` enrolment: `E-06` corpus (KEC + issuer-2 re-cut to `v3` tuples, ≥8–12 obs, both-sides), `V-12` no-inflation proof across segments incl. backlog-NA/aftermarket interactions, fresh waiver tuple (KEC-1 does not port), new A13 pin revision. Estimated as a Wave-5-sized programme (cf. Telecom §5) to arrive at scores identical to `v2` unless D3/D4 changes are also adopted — at which point the methodology deltas must be specified band-by-band first (SD-3 discipline: no invented bands).

---

## 7. Corrected tracker row (proposed replacement)

| Column | Corrected cell |
| :--- | :--- |
| Order | `**9**` |
| Wave | `**Wave 4** *(Clean v2-only — 0 red rows; evidence + wire + promotion act, no build cohort)*` |
| Sector Engine | `**Industrials**` (`IES-014`) |
| Target E2E Version | **`v3.0.0` (Rev 2, D1 flipped — Phase 2V, §9)** *(methodology identical to `v2.0.0`: bands/enum/NA/waiver rules carried verbatim; `v2` promotion-in-place superseded)* |
| Why This Position | `10G/4A/0R (14 fields)`. `IndustrialsEngineV2` + `apiVersion: '2.0'` built and `PA-B4-VER-01: PASS`; bands identical to `v1` (NA-guard-only generation). AMBER×4 (`archetype/evEbitda/roce/aftermarketShare`) implemented + synthetic-proven; on KEC real filings 3 resolve + 1 waived (below) |
| Remaining Work to Go End-to-End | **Rev 2 (Phase 2V primary):** build `IndustrialsScoreEngineV3` + `industrials-calibration-3.0.0.json` (bands deep-equal `v2`) + in-adapter `IndustrialsEngineV3` host (decision overrides carried) + `CERTIFIED_ENGINES_V3` entry (`PENDING_VERIFICATION`, gate `PA-W11-VER-01`); `TRACKED_ENGINE_PROFILES_V3` + **`GOV-WAIVER-02`** (`3.0.0` tuple, §9.4); version-aware W11 executor `'3.0'`; screener own commit + np12 re-pin; hardening of KEC (13R+1W on `v2`, `QUALIFIED_WITH_WAIVER` §16.563) re-cut on `v3` + second issuer; A13 Rev 19 + gate enrolment → `E-06` → `VERIFIED` |
| Main Dependency / Blocker | **Rev 2:** D1 **flipped to `v3.0.0`**; D2–D4 confirmed (scoped act — Batch-4 `PA-B4-QUAL-01 Q-1` untouched; enum/aftermarket rules frozen); D5/D7 confirmed (v3 wires + peer posture); D6 confirmed (KEC-hardened + issuer-2 on `v3`, `GOV-WAIVER-02` new act required — `GOV-WAIVER-01` is `2.0.0`-tuple-bound and cannot match `v3`) |

---

## 8. Guardrails (only these)

1. **No fabrication.** Missing/`NOT_DISCLOSED` stays missing (fail closed / waived-by-tuple); no proxy aftermarket %, no AMFI-style substitution, no invented bands. Every assumption (INR basis, R-6 anchoring, waiver scope/expiry) is written next to the data it governs.
2. **Don't break `v1`/`v2`.** No edits to V1/V2 engine, calibration, golden, replay or pin files in Phases 1–2. `batch4-v2…` stays **8/8**; `70/70` Stage-2 pins intact until the Phase-3 Stage-3 act re-pins exactly 2 files.
3. **Waiver ≠ qualification ≠ promotion.** `GOV-WAIVER-01` (KEC, FY24–26, exp. 2027-12-21), issuer qualification acts, and the engine registry act are three separate instruments (§16.563 precedent). Never let one speaker silently imply another; payloads must surface waivers + `verificationStatus`.
4. **No silent version bleed.** Executor/screener `'2.0'` dispatch must be profile-driven and issuer-scoped; defaults elsewhere stay `'1.0'`. Zero `2.0→1.0` fallback (Batch-4 amended-5a rule).

---

## 9. Rev 2 execution spec — Phase 2V as primary path (controlling; supersedes §5 D1/D5/D6/D7 recommendations and §6 Phase 2V fallback framing)

### 9.1 Scope & rules — confirmed (D2–D4)

* **Industrials-scoped only.** No `PA-B4-QUAL-01` reopening, no other-sector edits. Promotion instrument = `PA-W11-VER-01` gate Rev-next + `PA-W11-A13-V3-MANIFEST` Rev 19 enrolment (Industrials is absent from the current gate — `verification-gate-rev9` engines list contains no `sector.industrials` — so enrolment is additive, outcome `NOT ENTERED` until the `E-06` corpus freezes).
* **Methodology freeze.** `v3.0.0` bands, segment weights/`leverageAlert`s, `archetypeRisk`, verdict mapping, pillar formulas, closed-6 enum, backlog-only NA and ALWAYS-required `aftermarketShare`/`projectRiskExposure` are **byte/rule-identical to `v2.0.0`**. The V3 calibration loader must *refuse to load* on any divergence (deep-compare `bandScores`/`segments`/`archetypeRisk`/`verdictMapping` against the `2.0.0` JSON — stronger than peer family-presence checks, and the mechanical guarantee behind "no silent band/rule edits"). Correctness proof = **parity suite**: V3 scorer ≡ V2 scorer (pillars, composite, NA/waived echoes, refusals) across golden + boundary + KEC-shaped inputs.
* **Decision overrides carry forward (explicit, not peer-default).** V3 peers generally take verdicts as pure band reads — **Industrials must not**: the V3 host reuses `IndustrialsDecision` exactly as the V2 host does (per-segment `leverageAlert` breach cap + `governance/orderCancellation/epcCostOverrun/defenseProgramFail/marginCompression` caps, `overridesApplied` echoed). Dropping these would silently change verdicts (KEC `debtEbitda 3.259 ≥ eandc alert 3.0` → `leverage-breach` cap) and is out of scope for a generation clone.
* `v1`/`v2` engine, calibration, golden, replay and pin files: **untouched**. `PA-B4-VER-01 PASS` / `PA-B4-QUAL-01 Q-1` postures: untouched (historical record for `v2`).

### 9.2 Build — new files (peer pattern: scorer + calibration loader/JSON + in-adapter host; no `DecisionV3`/`EvidenceV3`, no `*-3.0.0` golden sets)

| # | Artifact | Content rule |
| :--- | :--- | :--- |
| B1 | `sector-engines/industrials/scoring/IndustrialsScoreEngineV3.ts` | Verbatim port of `IndustrialsScoreEngineV2` (guard validation, `REQUIRED_NUMERIC_ALWAYS`, backlog-NA renorm over 0.60, waived-`aftermarketShare` intra-quality renorm over 0.60, contradiction guards); header records "deltas vs v2.0.0: none — generation clone per D1 Rev 2" |
| B2 | `sector-engines/industrials/calibration/IndustrialsCalibrationV3.ts` + `industrials-calibration-3.0.0.json` | JSON = `2.0.0` bands/segments/`archetypeRisk`/verdictMapping (deep-compared at load); header: profile `industrials-calibration-3.0.0`, version `3.0.0`, contractVersion citing D1 Rev 2 + `PA-B4-NA-04` carry-forward |
| B3 | Host `IndustrialsEngineV3` **inside `EngineApiAdapter.ts`** (Telecom/Materials/Auto peer pattern) + `ENGINE_FACTORY_V3['sector.industrials']` | `capabilities: ['metrics','scoring','calibration']` (peer template); verdict via `IndustrialsDecision` (§9.1); metadata echoes `verificationStatus` (registry-read), `notApplicableFields`, **`waivedFields`**, `overridesApplied`; `apiVersion: '3.0'` branch threads `waivedFields`/NA declarations inputs-win (existing `'3.0'` merge block; **no** `__naGuard` synthesis — scorer's own guard validates) |

### 9.3 Wiring & pins — commit order (D5, D7 confirmed)

| Commit | Contents | Pins / assertions touched |
| :--- | :--- | :--- |
| **C1** | B1+B2 only (unwired) + parity tests vs V2 scorer | none (additive files) |
| **C2** | B3 host/factory + registry entry (below) + `v3-industrials-api.test.ts` | `CERTIFIED_ENGINES_V3.length 10 → 11` in `v3-hospitality-api.test.ts:69` + `v3-wave3-api.test.ts:94` (same commit set) |
| **C3** | Qualification: `INDUSTRIALS_FIELDS_V3` (= `INDUSTRIALS_FIELDS_V2` derived by map, **zero deltas asserted**) + `profileV3()` reading `CERTIFIED_ENGINES_V3` + `TRACKED_ENGINE_PROFILES_V3` (Industrials-only this tranche; first V3 profile in repo) + `GOV-WAIVER-02` (§9.4) + `w10-industrials-v3-qualification.test.ts` | `mappingDigest`/counts for V1/V2 sets unchanged (separate opt-in set, V2-profile precedent) |
| **C4** | W11 executor: version-aware dispatch factory — V3-profile Industrials qualifications execute `apiVersion: '3.0'`; `certifiedEngineExecutor()` (`'1.0'`) byte-identical for all existing paths | executor tests (new V3 E2E + 1.0/2.0 regressions) |
| **C5** | **Screener — own commit:** `ScreenProducerAdapter` Industrials factory → V3 host behind governed opt-in; GDS-05 growth-key review (backlog-NA transportation) | `np12-n4-screen-producer` re-pin (51 tests) **in this commit only** |
| **C6** | A13/gate enrolment via `scripts/w11-*` regen (never hand-edit pins): Manifest **Rev 19** (B1/B2 + new blobs) + gate Rev-next enrolling `sector.industrials` at `NOT ENTERED` (E-06 outstanding) | Stage-2 `70/70` intact (additive ledger extension, Rev14–18 precedent) |

**Registry entry (C2, Materials-template posture):** `engineId: 'sector.industrials'`, `ies: 'IES-014'`, `engineVersion: '3.0.0'`, `calibrationProfile: 'industrials-calibration-3.0.0'`, `calibrationVersion: '3.0.0'`, `capabilities: ['metrics','scoring','calibration']`, `verificationStatus: 'PENDING_VERIFICATION'`, `verificationGate: 'PA-W11-VER-01'`, `frozenBaseline: 'PENDING PA-W11-VER-01'`, `liveQualificationAllowed: false`, `routingEligible: false`. (No engine is `routingEligible` today; dispatch stays explicit-`'3.0'`-only, zero fallback — W-R5.)

**Honesty note on C4/C5:** no peer sector has V3 executor/screener wiring yet (all dispatch today is adapter-direct; screener factory is V1 for all 13). C4/C5 therefore *create* the V3 W11-path precedent for Industrials rather than following one — scoped to Industrials only, defaults elsewhere unchanged.

### 9.4 Evidence & waiver — confirmed (D6)

**KEC on `v3` (hardened, re-cut):** governed INR V6 build per Phase 1.1/1.2 (unchanged tasks), qualified under `TRACKED_ENGINE_PROFILES_V3`, executed via C4/`'3.0'`. **Parity expectation:** identical inputs+bands ⇒ composite **56.4** and `IndustrialsDecision` verdict (incl. `leverage-breach` cap) exactly as V2 probe (§16.566) — any divergence is a clone defect, not a methodology change. Fresh R-6 anchor required (archive superseded for live use); KEC-3/KEC-4 caveats carry verbatim; H1-FY27 drift caveat dispositioned or carried.

**Second issuer on `v3`:** Phase 1.3/1.4 criteria unchanged, cut under V3 profile; `E-06` enrolment spec declares floor at C6 (recommend: 12 observations, every `IM-*` family both-sides of ≥1 threshold, ≥2 subsegments incl. one `transportation` backlog-NA path; corpus `NOT_ASSEMBLED` until custody hashes verify). `V-12` note: V3≡V2 parity inherits the Batch-4 position; no new inflation proof arises from the clone itself.

**Waiver — exact `v3` tuple (§9.4, the D6 crux):** `GOV-WAIVER-01` cannot match `v3` (`matchGovernanceWaiver` is exact-tuple; `resolve.ts:581` queries `mapping.engineVersion`, which under the V3 profile is `'3.0.0'`). Required, in order:

1. **New PA act** extending the KEC aftermarket treatment to generation `3.0.0` on the *same* evidence basis (`NOT_DISCLOSED` proof §16.549, periods FY24–FY26) — `§16.559` itself was scoped to the `v2.0.0` qualification layer, so a fresh `rulingRef` is required; do not edit `GOV-WAIVER-01` (the `v2` KEC act §16.563 must stay reproducible).
2. **New registry entry** in `qualification/waivers.ts` (C3): `waiverId: 'GOV-WAIVER-02'`, `rulingRef: <new act ref>`, `engineId: 'sector.industrials'`, **`engineVersion: '3.0.0'`**, `field: 'aftermarketShare'`, `issuerId: 'IN:CIN:L45200MH2005PLC152061'` (KEC), `periodEnds: ['2024-03-31','2025-03-31','2026-03-31']`, `expiresOn: <act date + 12 months; recommend mirroring 2027-12-21 review point>`, `proxyUsed: false`. `GOV-WAIVER-01` (`2.0.0`, exp. `2027-12-21`) coexists untouched and matches only V2-profile resolutions.
3. **Zero generic-code change** in `resolve.ts`/`qualify.ts`/`inputs.ts` (matcher + `WAIVED` handling already generation-generic) — tests must prove isolation both ways: GOV-02 matches `3.0.0` only, GOV-01 matches `2.0.0` only, cross-version/expired/other-issuer/other-period all block; V3 scorer waived-contradiction + renorm arithmetic (C1 parity covers).
4. **KEC re-qualification act (v3):** new `qualification-act-v3.json` parallel to §16.563 (`engineVersion: '3.0.0'`, active waiver `GOV-WAIVER-02`, 13 RESOLVED + 1 WAIVED of 14, caveats + fresh price anchor carried). Issuer-level liveness rides this act; engine registry flag stays `false` (§9.3). The `v2` act is **not** superseded as history — it remains the live record for `2.0` resolutions until the v3 act's assessment date.
5. **Issuer-2 waiver (if needed):** if issuer-2 is `NOT_DISCLOSED` on `aftermarketShare`, it needs its **own** tuple (`GOV-WAIVER-03`, its `issuerId`/periods) under its own act — per-issuer scope per D3 status quo; no class-wide extension without a separate ruling.

### 9.5 Gate exit (unchanged in form, `v3` in substance)

`E-06` corpus frozen (KEC-hardened + issuer-2, §9.4) → `PA-W11-VER-01` Rev-next entry `ENTERED` → verification record `VERIFIED WITH LIMITATIONS` (waiver + KEC-3 caveat + subsegment coverage carried verbatim, Auto-VR precedent) → registry `verificationStatus: PENDING_VERIFICATION → VERIFIED`. `liveQualificationAllowed`/`routingEligible` remain `false` (peer posture, D7). Batch-4 `PA-B4-QUAL-01` remains `NOT PASSED (Q-1)` — untouched by construction (D2).

---

## Appendix A — Evidence index (baseline `b629d4f`)

* Row state: `docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md` §4.9 (rows 63–76), §2 totals.
* `v2` build + verification: `iips-platform/src/sector-engines/industrials/{IndustrialsEngineV2,scoring/IndustrialsScoreEngineV2,calibration/IndustrialsCalibrationV2}.ts`; `industrials-calibration-2.0.0.json` (diff vs `1.0.0` = header only); `docs/integration/W10-BATCH4-PA-QUAL-01-DECISION-PACKET-2026-12-04.md` (`PA-B4-VER-01 PASS`, `PA-B4-QUAL-01 Q-1 NOT PASSED`, Q-GAP-1..6, §3 ledger row 5).
* Registry/factory: `EngineRegistry.ts` `CERTIFIED_ENGINES_V2` Industrials entry (`PENDING_VERIFICATION`, `liveQualificationAllowed: false`, gate `PA-B4-VER-01`), `CERTIFIED_ENGINES_V3` (10 entries, no Industrials; Wave-3 comment "v2 promotion is skipped"); `EngineApiAdapter.ts` `ENGINE_FACTORY_V2:130`, `validateRequest`/`listEngines('2.0')`.
* W10 profile: `qualification/mapping.ts` `INDUSTRIALS_FIELDS` + `INDUSTRIALS_FIELDS_V2` (3 deltas), `TRACKED_ENGINE_PROFILES_V2:3659`; `tests/investment/w10-industrials-v2-qualification.test.ts`.
* KEC real filings: `evidence/real-issuer/WI8-INDUSTRIALS-KEC-2026-11-07/{ingest-input/delta-v2.json,qualification-act.json}`; tracker §§16.547–16.549 (intake, `NOT_DISCLOSED`), §16.557 (BhavCopy verified), §§16.559–16.561 (KEC-1..4 rulings, KEC-2 impl., 13/14 probe), §16.563 (QUALIFIED_WITH_WAIVER live), §16.566 (KEC-1 impl., 14/14 ruled probe, composite 56.4); `qualification/waivers.ts` (`GOV-WAIVER-01`); `tests/investment/kec1Waiver.test.ts` (19).
* Wires still on `v1`: `investment/execution/execute.ts:42` (`apiVersion: '1.0'`), `investment/execution/inputs.ts:17,327` + `qualification/qualify.ts:138` (default `TRACKED_ENGINE_PROFILES`), `sector-engines/cross-sector/screen/ScreenProducerAdapter.ts` (`ENGINE_FACTORY_BY_ID → IndustrialsEngine` v1).
* UI already versioned: `frontend/src/api/engines.ts` (`'1.0'|'2.0'|'3.0'`, default `'1.0'`), `frontend/src/features/engines/EngineRegistry.tsx` (toggle), `ExecutiveDashboard.tsx` (`Industrials → sector.industrials`).
* Peer `v3` pattern + Wave-5 contrast: `docs/integration/W11-TELECOM-ORDER13-WAVE5-AUDIT-AND-PHASE-WAVE-PLAN-2026-12-23.md`; `W11-EX-AUTO-V3-AUDIT-AND-WAVE-PLAN-2026-12-23.md`; `W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET-2026-12-04.md` §6 (SD-2/SD-3/SD-4, G-3.Industrials row).

## Appendix B — Checks run at baseline

```text
find iips-platform/src/sector-engines/industrials -iname '*V3*' -o -iname '*3.0.0*'  → 0 files
find iips-platform/src/sector-engines/industrials -iname '*V2*' -o -iname '*2.0.0*'  → 8 files (host/scorer/calibration ×2, evidence, golden/expected/validation/calibration JSON)
diff industrials-calibration-1.0.0.json industrials-calibration-2.0.0.json           → header lines only (profile/version/programme/contractVersion)
grep sector.industrials EngineRegistry.ts                                            → CERTIFIED_ENGINES_V2 entry only; absent from CERTIFIED_ENGINES_V3
grep apiVersion investment/execution/execute.ts                                      → '1.0' only (line 42)
grep IndustrialsEngine cross-sector/screen/ScreenProducerAdapter.ts                  → v1 class only
```

No files were modified by this audit. (Test suites were cited from their recorded results — §§16.560/16.566, packet §1 — not re-run; `node_modules` is absent in this sandbox.)
