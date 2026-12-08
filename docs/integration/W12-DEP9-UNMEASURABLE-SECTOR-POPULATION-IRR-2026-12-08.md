# W12 `DEP-9` (Option B), IRR side — valuation ingestion admits the unmeasurable sector population, and reports it (2026-12-08)

| Field | Value |
|---|---|
| **Document ID** | `W12-DEP9-UNMEASURABLE-SECTOR-POPULATION-IRR-2026-12-08` |
| **Date** | `2026-12-08` |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) — consumer side of `DEP-9` Option B |
| **Branch** | `arena/89059f91-iips-review-recovered` |
| **Base** | branch cut at `c57fc3f9091e7a299726f06a1e2fdb6277d2667a`; **merged up to `origin/main` `d0656b0a` (merge of PR #718, `DEP-6`) before implementation** |
| **Authority** | Option B — *holdings without measurable sector assignments become a first-class, explicitly reported unmeasurable population* (owner decision, 2026-12-08), recorded in IPD `W12-DEP9-UNMEASURABLE-SECTOR-POPULATION-2026-12-08` §8.2: *"valuation ingestion must accept the unmeasurable population as a named population, report it beside the measurable coverage, and neither refuse the run outright nor zero-fill."* |
| **IPD half** | COMPLETE and merged: IPD PR #274, merge commit `cdbcdb6fc6484c050d17b83416f77b860fb8f7f8` (`classifySectorMeasurability`, fail-closed `partitionSectorCoverage`, `coverage.sectors.totalIssuers` / `measurableIssuerCount` / `unmeasurableIssuerCount`, limitation `SECTOR_COVERAGE_UNMEASURABLE`, invariant `measurable + unmeasurable === totalIssuers`). |
| **Status** | **IMPLEMENTED.** The run is neither refused outright nor permitted to zero-fill: the population is admitted only as an explicitly reported population with the IPD-exported denominator, and absence of it is a refusal with nothing written. |

> This record implements the IRR half of `DEP-9` Option B. It assigns no sector to anything, widens no
> vocabulary, approves nothing on anyone's behalf, and re-opens no decided item. `DEP-6` is not
> repeated: its definition stands, its refusal is refined exactly as `DEP-9` decides, and its pins pass.

---

## 1. What the IPD half exports, and what IRR consumes

The IPD Mapping-2 export report (`IPD_IRR_IDENTITY_SOURCE_EXPORT_V1`) carries the measurability partition in `coverage.sectors` — computed fail-closed by IPD (`OUTPUT_INVARIANT_VIOLATION` ⇒ no artifacts), Mapping-2 only, additive, with the three exported identity files byte-identical before and after that amendment:

| Field | Meaning (verbatim semantics) |
| --- | --- |
| `totalIssuers` | **Denominator** — holdings in the exported population. Never the master, never the measurable subset. |
| `measurableIssuerCount` | Holdings carrying a ratified canonical sector (`ownerApprovedMappings + rel1AcceptedPreserved`). |
| `unmeasurableIssuerCount` | The explicitly reported unmeasurable population (`explicitlyUnclassified + undecidedNull`). |

**IRR consumes that declaration; it never reconstructs it.** The ingestion bundle may carry
`sector-population.json` — either the `coverage.sectors` object verbatim, or the same object nested
under `coverage` as an extracted IPD report fragment (plus an optional provenance `source` block:
`repository`, `mappingVersion`, `reportSchema`). The declaration is read once, digested into the run's
provenance like every other consumed file, validated fail-closed, and its numbers are carried into the
coverage report unchanged. The roster is consulted only to **refuse a contradiction** (§4); when no
declaration is supplied, the report carries `null` counts — never re-derived ones.

## 2. What changed

### 2.1 The ingestion contract (valuation side)

- **`ingestion/sectorPopulation.ts` (new).** The consumption and validation authority:
  - `parseSectorPopulation` — strict parse of the declaration. Fail-closed on: invalid JSON, wrong
    shape, unknown schema marker (`IRR_SECTOR_POPULATION_V1`), non-integer/negative counts, and the
    three invariants (`measurable + unmeasurable === total`, `measurable === ownerApprovedMappings +
    rel1AcceptedPreserved`, `unmeasurable === explicitlyUnclassified + undecidedNull`). Every failure
    throws `SectorPopulationError` carrying a stable code and writes nothing.
  - `admitGovernedRoster` — the admission gate replacing the bare vocabulary refusal on the ingest
    path. Defective values (typos, padding, non-vocabulary strings) are still refused by the same
    authority as before (`findInvalidIssuerSectors`), before anything is built or written. The two
    governed absence states (`'UNCLASSIFIED'`, `null`) are then:
    - **refused** when no `sector-population.json` is supplied — naming every admitted-in-absence
      issuer and state (`GOVERNED_ABSENCE_REQUIRES_POPULATION_REPORT`), nothing written;
    - **admitted** when a declaration is supplied and the roster does not contradict it;
    - **refused** on any contradiction between roster and declaration (`SECTOR_POPULATION_MISMATCH`),
      naming each mismatched field — nothing written. The census is a *refusal check*, never a source
      of reported numbers.
- **`cli/ingest.ts`** — the guard call is replaced by the admission gate; the declaration is digested
  into provenance; a multi-input run may carry the declaration on at most one bundle
  (`sector-population.json` from two bundles describes two populations; combining them would be
  reconstructing one — refused, nothing written). The coverage report is published in the same unit
  as the dataset, as before.
- **`ingestion/multiInput.ts`** — `InputBundle` carries the admission; bundle provenance lists only
  canonical sectors (absence states are not sectors).

### 2.2 The dataset contract

- `IssuerRecord.sector` is now `IssuerSector = SectorName | 'UNCLASSIFIED' | null`. The two absence
  states are explicit, distinct values in the written dataset and round-trip byte-honestly
  (`UNCLASSIFIED` stays `"UNCLASSIFIED"`, `null` stays `null`). The vocabulary union `SectorName`
  itself is untouched; the thirteen canonical names and `SECTOR_NAMES` are unchanged.
- `EngineExecutionRecord.sector` is widened honestly (`string | 'UNCLASSIFIED' | null`); reaching it
  with an absence state is impossible by the new refusal in `execution/inputs.ts`
  (`SECTOR_UNMEASURABLE` — refused by name before any engine lookup, never run, never approximated).
  `QualificationContext.sector` / `IssuerEngineQualificationReport.sector` are widened to
  `IssuerSector`; no engine matches an absence state, so all engines resolve `NOT_APPLICABLE` with the
  absence state named in the note.

### 2.3 The reporting contract

- `CoverageReport` (`coverage/measure.ts`, `reportVersion: 1`, additive) gains
  `unmeasurablePopulation: UnmeasurablePopulationReport | null` — the IPD-exported denominator and
  counts when a declaration was consumed (`null` numbers otherwise), the always-complete list of the
  admitted holdings with their distinct states, and a disclosure note. `offVocabularyIssuers` now
  carries **defective values only**; governed absence is reported as the population, never as a defect.
  Sector measurement semantics are byte-identical for measurable issuers (pinned by test: a bundle with
  the unmeasurable holdings and one without produce identical `issuersConsidered`,
  `statementCoveragePct` and `operatingMetricCoveragePct` for every sector).
- `renderCoverageSummary` / `sectorVocabularyLines` print the population unconditionally (like the
  G-7 vocabulary block): the denominator, measurable/unmeasurable split, the two states separately,
  one line per admitted holding, and a vocabulary line that no longer claims "every issuer carries a
  canonical sector" when governed absence was admitted.
- `investmentCoverage.ts` (the served read model) carries the population through, renders the
  unmeasurable admission as a note beside the measurable position, and its rows/`investmentCoverageView`
  render `null` as `null (undecided absence)` — never as a sector, never omitted silently. The HTML
  view already renders notes, so the disclosure appears there too. The served JSON gains the field
  end-to-end (the endpoint serializes the report verbatim; no field whitelist).
- Frontend: the projection type (`investmentCoverageInvestment.ts`) declares the optional field; the
  page (`InvestmentCoveragePage.tsx`) renders a disclosure panel beside the measurable coverage.
- `verify-installed-dataset.ts` — the sector-assignment check now requires canonical-or-governed-absence
  (never anything else) and names the governed absences in its detail; the distinct-sector expectation
  counts canonical assignments only.

## 3. What deliberately did not change

- `SECTOR_NAMES` and `SectorName` — exactly the thirteen; `UNCLASSIFIED` is not a sector, `Services`
  is not a sector and was not added; no mapping was ratified or inferred.
- `sectorValidation.ts`'s `findInvalidIssuerSectors` / `assertValidIssuerSectors` semantics — unchanged
  and still strict (the raw guard; DEP-6's pins pass unmodified). Only `governedAbsenceState` was added.
- `lint-roster-sectors.ts` — untouched; still rejects committed rosters carrying either absence state.
- Identity ingestion (`identity/sources.ts` et al.) — untouched, as DEP-6 requires.
- No sector was assigned to any holding; the 55 `null` and 4 `UNCLASSIFIED` holdings of the ODR
  Group-1 (REL-1 profile: 6 measurable / 59 unmeasurable / 65) and the full universe (6 / 2,382 /
  2,388) remain exactly as governed.
- No zero-fill anywhere; unmeasurable holdings are excluded from every sector-specific calculation by
  construction (string equality on canonical names) and by pin.
- No validation was weakened; no `--allow-errors` bypass was widened; no refusal was removed for
  defective values or for a missing/contradictory declaration.
- `reportVersion` stays `1` (additive field, per repo convention).
- DEP-6's records and tests — header/title comments only; all 10 pins pass unchanged.

## 4. Inconsistent denominators and absence states — the refusal paths (all fail closed)

| Case | Code | Outcome |
| --- | --- | --- |
| No `sector-population.json`, absence states present | `GOVERNED_ABSENCE_REQUIRES_POPULATION_REPORT` | run refused; every absence-state issuer named with its state; nothing written |
| Declaration: non-integer/negative count | `SECTOR_POPULATION_COUNT` | refused; nothing written |
| Declaration: partition does not add up | `SECTOR_POPULATION_INVARIANT` | refused; nothing written (IPD's fail-closed rule restated consumer-side) |
| Declaration: `measurable != mappings + preserved` | `SECTOR_POPULATION_INVARIANT` | refused; nothing written |
| Declaration: unknown schema marker | `SECTOR_POPULATION_SCHEMA` | refused; nothing written |
| Declaration vs roster contradiction | `SECTOR_POPULATION_MISMATCH` | refused, mismatched fields named; nothing written |
| Two bundles carry declarations | explicit error from the CLI | refused; nothing written (no reconstructed union population) |
| Defective value (typo/padding/etc.), with or without declaration | `invalid sector …` (S3-D1 path) | refused; nothing written |
| No declaration, no absence states | — | ingests exactly as before; `unmeasurablePopulation: null` |
| Multi-bundle, at most one declaration | — | admitted; the declaration's single bundle is the population |

## 5. Verification

| Gate | Command | Result |
| --- | --- | --- |
| Types (platform) | `tsc --noEmit` | **0 errors** |
| New suite | `tsx --test tests/investment/w12Dep9UnmeasurablePopulation.test.ts` | **19 / 19 pass** |
| DEP-6 pins (updated comments only) | `tsx --test tests/investment/w12Dep6IngestionHandling.test.ts` | **10 / 10 pass** |
| Read-path vocabulary suite (pins updated for `DEP-9`) | `tsx --test tests/investment/sectorVocabularyReadPath.test.ts` | **43 / 43 pass** |
| Full IID suite | `npm run test:iid` | **1,944 tests · 1,943 pass · 0 fail · 1 skipped** |
| Platform suite | `npm test` | **678 / 678 pass** |
| Roster lint | `npm run lint:rosters` | **19 rosters checked, 0 failed** |
| Frontend typecheck / tests / build | project CI `Typecheck · Test · Build` on PR #714 (run 48018667548) | **PASS (2026-12-08T08:21Z)** — Node 22, `npm ci` with the read-only IPD token, client typecheck, full Vitest suite, production build, both strict server typechecks; Windows runner SQLite/IPC/restart proof also PASS (run 48018667023). The local sandbox cannot install frontend dependencies (TLS verification error on the private `codeload.github.com` tarballs), so the gates were exercised by CI, not locally. |

**End-to-end admission, exercised in tests:** the governed 65-holding REL-1 profile (6 `Auto` 1 +
`Consumer` 4 + `Technology` 1 / 4 `UNCLASSIFIED` / 55 `null`) ingests to a dataset carrying all 65
issuers verbatim; `coverage-report.json` reports `totalIssuers 65, measurableIssuerCount 6,
unmeasurableIssuerCount 59, explicitlyUnclassified 4, undecidedNull 55`; sector measurements reach
exactly the 6 measurable holdings; both absence states are enumerated per issuer with distinct states.

## 6. The operator-facing artifact

`sector-population.json` — place it in the ingestion bundle (beside `roster.json`), either:

- the `coverage.sectors` object of the IPD Mapping-2 `IPD_IRR_IDENTITY_SOURCE_EXPORT_V1` report, or
- that object nested under `coverage` (extracted report fragment), optionally with a `source` block
  (`repository`, `mappingVersion`, `reportSchema`) echoing the export's provenance.

It records the IPD-exported partition; IRR validates it and consumes it; IRR never corrects, resizes
or re-derives it. It is digested into the run's provenance like any other consumed file.

## 7. Claims, and what is not claimed

| Claim | Basis |
| --- | --- |
| Valuation ingestion admits the unmeasurable population as a named population | §2.1; end-to-end test, governed 65 profile |
| The denominator is the IPD-exported value, never reconstructed | declaration consumed; roster census used only to refuse contradictions; `null` counts when no declaration |
| Absence states are distinct everywhere they appear | `IssuerSector`, `UnmeasurableIssuerEntry.state`, report counters, CLI output, served page, HTML notes |
| Unmeasurable holdings never reach a sector calculation and are not zero-filled | string-equality membership; pinned by test (measurable measurements byte-identical with and without the population) |
| Measurable semantics are unchanged | pinned by test; `measureCoverage` sectors path unchanged for canonical issuers |
| Defective values are still refused | S3-D1 path intact (§2.1); pinned by test |
| The run is never partially written | every refusal fires before any build/write; pinned by tests (`existsSync(datasetDir) === false`) |

**Not claimed.** That any sector was assigned (Option A remains unapproved and undone); that the IPD
record's §8.2 / §6 "not made here" lines were edited (IPD owns that record; this PR is the notice);
that the W12 dependency register gained a new line (numbering is shared with in-flight streams); that
the frontend was typechecked or built in this environment (§5); that the `D3` classification itself was
validated (IPD's `D3` custody bundle is the authority); that anything was installed, published or
activated; that `DEP-6` is anything other than what its merged record says.

## 8. Conflicts

None. The change fits the existing contract: additive report fields, a widened issuer-record sector
union (the vocabulary is untouched), one additive CLI input file, one new refusal code for the
multi-bundle case, and one narrowing of the raw guard's call sites (its semantics are unchanged and
its pins pass). No governance decision was required and none was invented.

## 9. What remains open

1. **Option A (assign sectors to the unmeasurable population)** — unapproved; `Services` remains outside the vocabulary.
2. **The IPD record (`W12-DEP9-…-2026-12-08.md`) §6/§8.2** still says the IRR-side change is not made; it is made here. Updating the IPD record is an IPD-side edit, not performed by this change.
3. **`W12-D3` Governed NSE Evidence Custody** — unchanged, still blocked on the new-session handoff path; this work is unrelated and does not unblock it.
4. **Frontend gates** — PASSED on project CI on the PR (§5), including the production build.
5. The malformed-then-merged local draft of the master tracker present in the working tree before this branch merged `main` (`§16.402–404` renumber draft) was **superseded** by `main`'s tracker (PR #713/#716 lineage) and preserved at `/tmp/pre-merge-backup/TRACKER-local.md` (and the pre-merge `W12-ORDER8-MAPPING2-IDENTITY-HANDOFF-STATUS-2026-12-07.md` draft at `/tmp/pre-merge-backup/docs/integration/`). `/tmp` is not durable; if those drafts are wanted, they must be recovered before the sandbox expires. No information was lost: every event in the drafts is recorded on `main`.
