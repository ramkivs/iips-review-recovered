# Tracker collision correction — PR #699

**Branch** `arena/04f25b84-iips-review-recovered` · **Base commit** `315e25e8c77de1afacd6dbcb3a60d75d993f6b45`
**`main` measured at** `7a445763ecfb2fbbab54adfea16079198dd19aee` · **Date** 2026-12-09
**Nature** Documentation/tracker renumber only. No code, calibration, mapping, engine, schema or evidence-payload change. Merge not performed; PR #699 not merged; the three outstanding merge conflicts not resolved here.

---

## 1. What the collision was

`main` and this branch both allocated master-tracker section numbers from **§16.390** upward, independently, after a common ancestor at §16.389. Both were then published. The result was two different sections wearing the same number for the same range:

| § | `main` content | branch content |
| :-- | :-- | :-- |
| §16.390 | Snapshot-to-Live W19 — eligible-scope execution initiated | W10 62 Blocked Inputs — Formal PA Decision Record |
| §16.394 | Snapshot-to-Live W05 — ACCEPTED / COMPLETE | W10 62-Input PA Reconciliation — Batch 3 COMPLETE |
| §16.400 | Identity / W12 Order-8 — 65-holding handoff investigation | PA055 Decision Recorded — `PA-B4-CAL-055: APPROVED` |
| §16.404 | Identity / W12 D6 — EXECUTED AND VERIFIED on host | Batch 4 Part B Ratification Recorded |

### The verified overlap is §16.390–§16.418, not §16.390–§16.404

The collision was initially scoped to §16.394–§16.404 (11 numbers). Measurement widened it twice:

1. Divergence begins at **§16.390**. Content is identical up to §16.389 (287 shared headings).
2. `main` additionally occupies **§16.412–§16.416** — as section headings. The branch occupies the same five numbers as **bullet records** carrying hash-anchored "preserved-prior" boundaries. Both sides *chose* those numbers, so both cannot hold them.
3. The branch's **§16.417/§16.418** reproduce `main`'s W19/W18 entries, re-homed by an earlier PR #703 reconciliation. Those are branch-side numbers; `main` has never chosen §16.417.

`main`'s highest section is **§16.416**; its declared next-free pointer is §16.417. The branch's highest was §16.497.

---

## 2. Direction of the correction

`main` owns the contested numbers. Its sections are published and are already the target of **116 external citations across 23 files**. Renumbering `main` is therefore not available, and would rewrite historical records — prohibited.

The branch renumbers **its own** content, additively and in recorded order, to the first range beyond both trees' allocations.

**Offset: `+108`. §16.390–§16.418 → §16.498–§16.526 (29 sections).**

§16.498 was not invented: it is the branch's own live next-free marker at `315e25e8`, so the migration consumes exactly the allocation the branch had already declared.

### Complete old → new mapping

| old | new | | old | new | | old | new |
| :-- | :-- | :- | :-- | :-- | :- | :-- | :-- |
| §16.390 | §16.498 | | §16.400 | §16.508 | | §16.410 | §16.518 |
| §16.391 | §16.499 | | §16.401 | §16.509 | | §16.411 | §16.519 |
| §16.392 | §16.500 | | §16.402 | §16.510 | | §16.412 | §16.520 |
| §16.393 | §16.501 | | §16.403 | §16.511 | | §16.413 | §16.521 |
| §16.394 | §16.502 | | §16.404 | §16.512 | | §16.414 | §16.522 |
| §16.395 | §16.503 | | §16.405 | §16.513 | | §16.415 | §16.523 |
| §16.396 | §16.504 | | §16.406 | §16.514 | | §16.416 | §16.524 |
| §16.397 | §16.505 | | §16.407 | §16.515 | | §16.417 | §16.525 |
| §16.398 | §16.506 | | §16.408 | §16.516 | | §16.418 | §16.526 |
| §16.399 | §16.507 | | §16.409 | §16.517 | | | |

The map is **total** on §16.390–§16.418 and **identity** everywhere else. Being total, injective on its domain and disjoint from `main`'s heading set, applying it is order-independent and idempotent.

### Sections deliberately left alone

| range | why |
| :-- | :-- |
| §§1–16.389 | shared history, identical on both sides |
| §16.419–§16.497 | branch-only; `main` never used them |
| §16.412–§16.416 *on `main`* | `main`'s own sections; untouched |

---

## 3. The provenance rule that makes this safe

> **A line is branch-side if and only if its text does not appear verbatim in `main`'s copy of the same file.**

Main's historical bytes are therefore structurally untouchable: identical text is skipped *before* any substitution runs. This is a property of the data, not a judgement applied per line, so it cannot drift or be argued with.

**26,701 of 28,172 lines** in the tracker are byte-identical to `main` and were frozen. A further property falls out for free:

**Historical "Next free line" markers stay frozen.** The tracker records, at nearly every section, what the next free number was at that moment. All except the newest are shared with `main` and were true when written. Retro-editing them would falsify the record. Only the branch's **single live marker** advanced, and it advanced to the new high-water mark, not by the naive offset:

`Next free line: §16.498` → **`Next free line: §16.527`**

A blind `+108` would have produced §16.606, leaving 498–526 looking free when the migration had just consumed them.

---

## 4. Provenance on every migrated heading

All **24** migrated headings (22 section headings + §16.417/§16.418) carry a line immediately beneath, following the convention already established on `main` for its own §16.406–§16.408:

> *(Renumbered from §16.390 at the PR #699 collision correction — see the §16.498 reconciliation note below. Content unchanged; only the section number and its references moved.)*

### The five hash-anchored boundaries get an extra note

§16.412–§16.416 on the branch each record a `pre-§16.41x anchor` as a SHA-256 digest plus a line count, as evidence that everything before them was preserved verbatim. Renumbering the label changes what the anchor *names*, even though the bytes it hashes are untouched. Per direction, the label moved **and** the discrepancy is stated rather than left implicit:

> — [anchor-label provenance: this anchor was recorded as the pre-`§16.412` boundary; it is now `§16.520` after the PR #699 collision correction. The pinned digest and line count are unchanged; only the label naming the boundary moved.]

**The digests and byte counts themselves were not regenerated, recomputed or replaced.** They still describe the same bytes. What is recorded is that the *name* of the boundary moved.

---

## 5. Changed references and files

**411 citations on 198 lines across 13 files.** Breakdown, measured:

| citations | lines | file |
| --: | --: | :-- |
| 285 | 107 | `IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md` |
| 35 | 29 | `docs/integration/W10-BATCH4-PARTC-A13-ADDENDUM-MANIFEST-BRIEF-2026-12-04.md` |
| 32 | 19 | `docs/integration/W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET-2026-12-04.md` |
| 18 | 7 | `docs/integration/W10-BATCH4-PARTB-NOT-APPLICABLE-DECISION-BRIEF-2026-12-04.md` |
| 15 | 13 | `docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md` |
| 11 | 9 | `docs/integration/W10-BATCH4-PA-QUAL-01-DECISION-PACKET-2026-12-04.md` |
| 5 | 5 | `docs/integration/W10-PHASEA-QGAP2-QGAP3-PA-DECISION-PACKET-2026-12-04.md` |
| 5 | 4 | `docs/integration/W11-DY-AU002-QUAL-VER-GATE-INVESTIGATION-2026-12-08.md` |
| 1 | 1 | `docs/integration/W10-PHASEA-IMPL-AUTHORITY-DECISION-PACKET-2026-12-04.md` |
| 1 | 1 | `docs/integration/W11-DA-B5-BATCH5-METHODOLOGY-DECISION-REPORT-2026-12-04.md` |
| 1 | 1 | `docs/integration/W11-DN-G3-SCOPE-AND-DISPOSITION-REGISTER-2026-12-08.md` |
| 1 | 1 | `docs/integration/W11-DW-SD3-AUTO-AU002-CAPACITY-UTILISATION-BAND-PROPOSAL-2026-12-08.md` |
| 1 | 1 | `docs/integration/W11-DX-AU002-CAPACITY-UTILISATION-METHODOLOGY-CONFIRMATION-2026-12-08.md` |

Twelve of the thirteen are **new** files that do not exist on `main`, so every citation in them is branch-side and every one moves.

Authority instruments in scope: `W10-BATCH4-V2-PA-ENGINEERING-AUTHORIZATION-AND-A13-DOCKET` (the engineering-authorization instrument), `W10-BATCH4-PARTC-A13-ADDENDUM-MANIFEST-BRIEF` (Parts C/D manifest brief, revisions 1–3), `W10-BATCH4-PARTB-NOT-APPLICABLE-DECISION-BRIEF` (Part B brief, §5 ratification), `W10-BATCH4-PA-QUAL-01-DECISION-PACKET`, and the Phase A packets. Their **substance is unchanged** — no ruling, status, hash, grant or boundary was edited; only section *numbers pointing at the tracker* moved.

---

## 6. Treatment of the four files shared between `main` and the branch

Eight files exist on both sides and cite the range. Four are byte-identical (no action). The four that differ are the hazard: a per-file `s/16.N/16.M/` would corrupt `main`'s citations inside them.

| file | `main` cites | branch cites | treatment |
| :-- | --: | --: | :-- |
| `MASTER_TRACKER …md` | 117 | 211 | line-scoped rewrite; 26,701 shared lines frozen |
| `W05-PRINCIPAL-ACCEPTANCE-RECORD-2026-11-23.md` | 4 | 0 | **not touched** — all its citations are `main`'s |
| `W05-STEP1-CAPTURE-TEST-G-…CORRECTION-2026-12-06.md` | 4 | 0 | **not touched** — has zero branch-only lines |
| `docs/snapshot-to-live-runbooks/00-MASTER-RUNBOOK.md` | 2 | 0 | **not touched** — all its citations are `main`'s |

The middle two are the clearest demonstration of why the rule is line-level rather than file-level. `W05-STEP1-…` has three lines citing §16.392/§16.393 that are **byte-identical on both sides** and refer to `main`'s sections. A file-level rewrite would have silently repointed `main`'s own citations to §16.500/§16.501. The line-identity rule skips them with no special-casing.

---

## 7. Validation results

All checks run against the working tree after the rewrite, with `main` @ `7a445763` as the comparison base.

| # | check | result |
| :-- | :-- | :-- |
| V1 | duplicate section headings in the tracker | **0** |
| V2 | heading numbers used by both trees, ≥§16.390 | **none** (287 shared, all ≤§16.389) |
| V3 | branch sections in the new range | **§16.498–§16.526**, contiguous, no gaps |
| V4 | lines byte-identical to `main` | **26,701**; shared lines containing a new number: **0** |
| V5 | citations to §16.5xx without a defining section | **only `§16.527`** — the live next-free pointer, by design |
| V6 | branch-only lines still citing §16.390–§16.418 | **0** |
| V7 | `main`-side external citations still valid | **116/116** |
| V8 | branch-side external citations resolving | **139/139** |
| V9 | guard-band integrity (§16.419–§16.497) | citation multiset **262 → 262, identical** |
| V10 | `main` tracker content mutated | **none** — no shared line altered |

Notes on the two rows that need interpretation:

- **V5** reports `§16.527` as "cited but not defined" because it is the next-free pointer — it names a section that does not exist yet, which is what a next-free pointer is for. The other four apparent misses, §16.520–§16.524, *are* defined: they are branch bullet records rather than `##` headings, and each is cited only by its own preserved-prior boundary line.
- **V9** is the guard band. §16.419–§16.497 sit above the migrated range and below the old maximum; none of them may move. Their citation multiset was compared before and after and is identical.

### Sections outside the collision

Confirmed unchanged: §§1–16.389 (287 headings, byte-identical to `main`) and §16.419–§16.497 (79 headings, citation multiset unchanged). The only edits anywhere in the tracker outside the migrated block are the added provenance lines, the five anchor-label notes, the reconciliation note, and the single advanced next-free marker.

---

## 8. What was deliberately not done

- **`main`-side records were not rewritten.** No shared line was edited. `main`'s §16.394 still reads "Snapshot-to-Live W05 — ACCEPTED / COMPLETE" and its 116 external citations still resolve to it.
- **The three outstanding merge conflicts were not resolved.** This commit is a renumber on the branch; the merge remains for the merge.
- **PR #699 was not merged and its history was not rewritten.** This is a forward commit on the branch tip.
- **Original authority decisions were not modified.** Every ruling, grant, status, digest and boundary retains its substance; only tracker *section numbers* moved.
- **Evidence payloads were not touched.** No file under `evidence/` was modified.
- **The pinned anchor digests were not regenerated.** They still hash the same bytes; the label that names each boundary moved and the move is recorded.

---

## 9. Known residual, stated rather than hidden

`main`'s live next-free pointer is **§16.417**, and its highest section is §16.416. After this correction the branch occupies §16.498–§16.526. The two do not collide on any *chosen* number, and no `main` content moves. But when `main` next allocates, it will allocate §16.417 — a number the branch previously used for the re-homed W19 entry, which is now §16.525. That is the intended outcome: `main` keeps its own pointer, and the branch's W19/W18 entries move with the rest of the branch range. Any future merge must take `main`'s tracker as the base and re-apply this branch's migrated block additively, exactly as PR #703 did before it.

**The collision set and therefore this mapping are valid against `main` @ `7a445763` only.** A later `main` advance that allocates §16.498 or above would require a fresh collision check before the merge.

---

## 10. Reproduction

```
scripts/…  (not committed — the rewrite was performed once, by rule, and verified)

rule      : line is branch-side iff its bytes are absent from main's copy
map       : §16.NNN -> §16.(NNN+108) for NNN in 390..418; identity elsewhere
live mark : §16.498 -> §16.527  (high-water, not offset)
```

The rewrite is a pure function of `(file bytes, main bytes)`. Given the same two inputs it produces the same output, and re-running it on its own output is a no-op, because §16.498–§16.526 lies entirely outside the map's domain.
