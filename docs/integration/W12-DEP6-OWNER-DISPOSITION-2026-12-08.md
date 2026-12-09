# W12 `DEP-6` — Owner disposition: unclassified issuers in valuation coverage (2026-12-08)

| Field | Value |
|---|---|
| **Document ID** | `W12-DEP6-OWNER-DISPOSITION-2026-12-08` |
| **Date** | `2026-12-08` |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) — owner disposition for `DEP-6` |
| **Base commit** | `fef7fc8e2d332e460455e595aad7c11486a8026a` (IRR `main`, merge of PR #714) |
| **Authority** | Owner decision **`DEP-9` Option B**, taken 2026-12-08 (IPD `W12-DEP9-UNMEASURABLE-SECTOR-POPULATION-2026-12-08.md`; IRR `W12-DEP9-UNMEASURABLE-SECTOR-POPULATION-IRR-2026-12-08.md`), recorded here as the standing disposition for `DEP-6`. Single-user; local personal use; non-production; `IIPS_LOCAL_PERSONAL_USE=1`. |
| **Subject** | The outstanding owner disposition named by the merged `DEP-6` record §5: *"the owner decision on unclassified issuers is untouched and still outstanding"* (IPD `W12-DEP6-IRR-MERGE-VERIFICATION-2026-12-08.md` §5) |
| **Status** | **`DEP-6` = COMPLETE — dispositioned (decided + implemented + verified).** |

> This record renders the owner disposition that `DEP-6` §5 named. It re-opens nothing: `DEP-9` Option B
> (owner decision, 2026-12-08) **is** the §5 second act, and this document records what it decides for
> `DEP-6`, what follows from it, and the contract that pins it. No vocabulary was added, no sector was
> assigned to any holding, no guard was weakened, and no state was coerced into another.

---

## 1. What was outstanding, precisely

The merged `DEP-6` definition (`W12-DEP6-INGESTION-HANDLING-DEFINITION-2026-12-08.md`, IRR PR #718,
merge `d0656b0a…`, verified IPD-side in `W12-DEP6-IRR-MERGE-VERIFICATION-2026-12-08.md`) pinned how IRR's
two ingestion seams treat the two governed absence states:

- **Identity ingestion** *accepts* `UNCLASSIFIED` and `null` (with the two states kept distinct on disk,
  distinct in `differingFields` comparisons, and the deliberate in-memory `null → UNCLASSIFIED` display
  default documented and test-pinned). This is the seam the W12 handoff travels.
- **Valuation ingestion** refused both (`NULL` / `NOT_IN_VOCABULARY`), naming the issuer, the value and
  the reason, writing nothing — a correct, deliberate refusal that the record declined to relax.

`DEP-6` §5 then named the one genuine boundary: **no code change inside the frozen thirteen-sector
vocabulary can admit the four `D3` holdings into valuation ingestion.** An owner act was required, in one
of two forms: (1) assign a sector per holding; or (2) decide that the valuation dataset may carry issuers
that cannot be measured, as an explicitly reported population rather than a refusal.

The IPD-side verification record left the item open in exactly those terms. The decision has since been
taken — once, by the owner, for `DEP-9` — and this document closes `DEP-6` on that basis.

## 2. The disposition (normative)

**`DEP-6` is dispositioned by `DEP-9` Option B. The unclassified issuers of the governed population are
not given sectors. They are carried into valuation coverage only as a first-class, explicitly reported
unmeasurable population, disclosed beside the measurable position, with the IPD-exported denominator.**

1. **No sector is assigned to any holding**, now or by this record, by inference or by default. Option A
   (expanding the frozen 13-sector vocabulary, including adding NSE `Services`) remains **unapproved** and
   undone. The four `D3` holdings (`ECOSMOBLTY`, `GATEWAY`, `GPPL`, `IGIL`) remain owner-ratified
   `UNCLASSIFIED` per ODR Group 1 §3/§4 (2026-12-06); the 55 `UNDECIDED_NULL` rows remain undecided.
2. **The two absence states stay distinct everywhere.** `null` (no owner decision; `UNDECIDED_NULL`) and
   `"UNCLASSIFIED"` (an owner decision) are neither collapsed nor interchanged: distinct serialisations,
   distinct counters (`undecidedNull` vs `explicitlyUnclassified`), distinct reasons in the raw guard
   (`NULL` vs `NOT_IN_VOCABULARY`), distinct `state` values in the report, distinct lines in every render,
   and distinct notes on the served page.
3. **Never silently coerced.** No absence state is coerced into a real sector, into the other absence
   state, or into any measurable category. The loader's documented `null → UNCLASSIFIED` *display*
   default stays exactly what it is — an in-memory display default, not a classification; the raw bytes
   and every comparison keep them distinct.
4. **Never zero-filled, never dropped from the denominator.** Unmeasurable holdings are excluded from
   every sector-specific calculation by string-equality membership and are reported with the exported
   denominator (`totalIssuers`), never re-derived, never reduced. Measurable coverage semantics are
   byte-identical with and without the population (pinned by test).
5. **Fail-closed where classification is required but unavailable.** A valuation run carrying absence
   states without a `sector-population.json` declaration is refused (`GOVERNED_ABSENCE_REQUIRES_POPULATION_REPORT`);
   a contradictory or broken declaration is refused (`SECTOR_POPULATION_MISMATCH` /
   `SECTOR_POPULATION_INVARIANT` / `SECTOR_POPULATION_COUNT` / `SECTOR_POPULATION_SCHEMA`); two declarations
   in one multi-input run are refused; defective values (typos, padding, non-vocabulary strings) are
   refused by the unchanged `S3-D1` authority with nothing written. Reaching an engine with an absence
   state is refused at the engine boundary (`SECTOR_UNMEASURABLE`) — never run, never approximated.
6. **Provenance is preserved.** The population declaration is consumed verbatim, digested into the run's
   provenance like every other consumed file, and never corrected, resized or re-derived. The raw
   vocabulary guard (`findInvalidIssuerSectors` / `assertValidIssuerSectors`) is unchanged and still
   strict — pinned by `DEP-6`'s ten tests, which were not weakened by this disposition.
7. **Consistent with `DEP-9` Option B** — identical rule, identical vocabulary boundary, identical
   fail-closed posture; `DEP-6` is the ingestion-side statement of the same owner decision.

## 3. Rationale

- **Why not a sector assignment (Option A / forced mapping).** It would fabricate classifications for
  59 of 65 holdings (4 ratified `UNCLASSIFIED` + 55 undecided) with no owner-approved mapping, no
  primary-filing determination and no admission of `Services` into the frozen vocabulary; it would also
  turn *recorded absence* into invented data, precisely the failure the governed-absence design exists
  to prevent, and it would silently reclassify owner-ratified states.
- **Why not outright refusal at the valuation seam (the pre-Option-B posture).** Option B is the owner's
  explicit instruction: the run may proceed **with** the unmeasurable population, disclosed,
  denominator-first, measurable semantics untouched — not refused, and not zero-filled. `DEP-6`'s
  refusal clause is thereby refined exactly as `DEP-9` decides, and not further: defective values remain
  refusals; absence-without-declaration and contradictions remain refusals.
- **Why the four `D3` holdings keep `UNCLASSIFIED`.** That is the owner's ratified decision (ODR Group 1,
  2026-12-06), not a gap in this record. This disposition neither re-opens nor second-guesses it.
- **Why the 55 `null` rows are left alone.** They are a *separate, outstanding owner-act classification
  matter* (an owner decision to map or to explicitly keep undecided is the same class of act as the
  `D3` one). Nothing here decides it, expedites it, or treats silence as a decision. They remain
  disclosed as unmeasurable; W12 coverage re-measurement stays blocked *for them*.
- **Single-user / personal-use basis.** The reversible, non-destructive elements are deliberate: no data
  was rewritten, no guard was removed, no vocabulary was widened, and reverting to the pre-Option-B
  posture is a contract-level change away — but that contract now exists in merged, tested form in both
  repositories, and this disposition records why.

## 4. Consequences

| Area | Consequence |
|---|---|
| `DEP-6` | **COMPLETE** — disposition rendered; ingestion handling defined (PR #718), implemented as admission-with-disclosure (PR #714), decision recorded (this document). The IPD-side verification record's §5 "still open" item is discharged. |
| `DEP-9` | Unchanged — **COMPLETE** across both repositories (IPD PR #274 / IRR PR #714). |
| Frozen 13-sector vocabulary | Unchanged. `Services` absent. `UNCLASSIFIED` is not a sector. |
| The four `D3` holdings | Remain owner-ratified `UNCLASSIFIED`; first-class identity citizens; excluded from sector measurement; disclosed per holding. |
| The 55 `UNDECIDED_NULL` rows | Remain undecided; disclosed; `lint-roster-sectors.ts` still rejects them for sector use; their classification act is the outstanding matter — **open**. |
| Measurable coverage | Byte-identical semantics; no zero-fill; denominator is the IPD-exported `totalIssuers` when declared (`null` when not — never re-derived). |
| `W12` valuation D1–D3 / θM | **UNDECIDED** — unchanged (tracker §§16.329–16.405; W20 gate BLOCKED). |
| Admission paths | Unchanged: identity ingestion accepts governed absence; valuation admission only against a declaration; no other path admits absence states. |
| Governance acts created by this record | None. It renders no new approval; it records the one already taken. |

## 5. Implementation contract (unchanged, restated for this disposition)

The disposition is effective because it is **already implemented and test-pinned** in IRR `main`
`fef7fc8e…`:

| Property | Where it lives | Pin |
|---|---|---|
| Raw guard refuses defects; absence states named distinctly; no suggested sector | `iips-platform/src/investment/ingestion/sectorValidation.ts` (`findInvalidIssuerSectors`, `assertValidIssuerSectors`; semantics unchanged) | `tests/investment/w12Dep6IngestionHandling.test.ts` — **10/10** (§"VALUATION INGESTION") |
| Admission gate for valuation ingestion; absence admitted only against `sector-population.json`; fail-closed refusals with named codes | `iips-platform/src/investment/ingestion/sectorPopulation.ts` (`parseSectorPopulation`, `admitGovernedRoster`) + `cli/ingest.ts` | `tests/investment/w12Dep9UnmeasurablePopulation.test.ts` — **19/19** (admission, denominator, refusals, no-zero-fill, byte-identical measurable semantics) |
| Dataset contract carries the states distinctly | `IssuerRecord.sector: IssuerSector = SectorName \| 'UNCLASSIFIED' \| null` (round-trips byte-honestly) | DEP-9 suite (end-to-end 65-holding REL-1 profile) |
| Engine boundary refuses absence states | `execution/inputs.ts` (`SECTOR_UNMEASURABLE`) | DEP-9 suite |
| Read model and page disclose the population beside measurable coverage; `null` renders as `null (undecided absence)` | `investmentCoverage.ts`, `investmentCoverageView.ts`, frontend coverage page | frontend suite (3,848 pass at this base — §16.409) |
| Roster lint still refuses absence states for committed sector rosters | `scripts/lint-roster-sectors.ts` | `npm run lint:rosters` — **19 checked, 0 failed** |
| Vocabulary authority unchanged | `contracts/operatingMetrics.ts` (`SECTOR_NAMES`, exactly 13) | DEP-6 suite (2 vocabulary tests); read-path suite — **43/43** |

## 6. Claims

| Claim | Basis |
|---|---|
| The owner decision for `DEP-6` exists and is Option B | IPD DEP-9 record §Authorization (*"Option B … (owner decision, 2026-12-08)"*); IPD PR #274; IRR PR #714; this document records it as the `DEP-6` disposition |
| `DEP-6` is closed | Merge of PR #718 (definition) + merge of PR #714 (Option B implementation, both repositories) + §2–§5 of this document + the fresh verification results recorded below |
| No vocabulary change and no sector assignment occurred | `SECTOR_NAMES` read and asserted (13); no overlay/manifest/supplement/vault file was touched by either the definition merge, the Option B merge, or this document |
| Absence states are distinct and undiluted | §2 (2–4); pinned by the DEP-6/DEP-9 suites at 10/10 and 19/19 re-run on this tree |
| Fail-closed holds where classification is unavailable | §2 (5); DEP-9 suite refusal cases; nothing written on any refusal |

**Not claimed.** That any sector was assigned to any holding (none was); that the 55 `null`-row matter is
decided (it is not); that `Option A` is approved (it is not); that valuation D1–D3 / θM moved (they did
not); that any dataset was installed, published or activated; that any IPD file was written; that the
`D3` evidence custody or transport-provenance situation changed (unchanged); that anything was verified
against a live vendor, a production system, or a real ingestion bundle (verification is the merged test
suites, the linter and the recorded gates — nothing more).

## 7. Verification — fresh results at this tree (Node v22.22.3 / npm 10.9.8, IRR `fef7fc8e…` + this change)

| Gate | Command | Result |
|---|---|---|
| Types (platform) | `npx tsc --noEmit` | **0 errors** |
| DEP-6 suite | `npx tsx --test tests/investment/w12Dep6IngestionHandling.test.ts` | **10 / 10 pass** |
| DEP-9 suite | `npx tsx --test tests/investment/w12Dep9UnmeasurablePopulation.test.ts` | **19 / 19 pass** |
| Read-path vocabulary suite | `npx tsx --test tests/investment/sectorVocabularyReadPath.test.ts` | **43 / 43 pass** |
| Roster lint | `npm run lint:rosters` | **19 rosters checked, 0 failed** |
| Platform suite | `npm test` | **678 / 678 pass** |
| Platform IID suite | `npm run test:iid` | **1,944 tests · 1,943 pass · 0 fail · 1 skipped** |

(The frontend gates for the pin half of this change are recorded in `W12-DEP8-IPD-PIN-UPGRADE-2026-12-08.md`
§4: full suite 3,848 pass / 1 skipped; production build and browser-bundle guard PASS.)

## 8. States of record

| Item | State |
|---|---|
| Definition merged | **MERGED** — PR #718 (`d0656b0a…`) |
| Implementation merged | **MERGED** — PR #714 (`fef7fc8e…`); IPD half PR #274 (`cdbcdb6…`) |
| Disposition recorded | **THIS DOCUMENT** — `DEP-6` COMPLETE |
| Formal closure | Effective on merge of the PR carrying this document; recorded in tracker §16.410 |
| Outstanding after closure | The 55 `UNDECIDED_NULL` rows classification act (owner); Option A (unapproved; separate governance act); W12 valuation D1–D3 / θM (UNDECIDED); PA supplement custody (retained); all other W12 dependencies per tracker §16.410 |
