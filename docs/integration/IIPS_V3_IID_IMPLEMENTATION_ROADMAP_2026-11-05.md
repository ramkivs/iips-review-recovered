# IIPS v3.0 — IID Implementation Roadmap

**Investment Intelligence & Decision Support Expansion — IID-01 / IID-02 / IID-03**

| Field | Value |
|---|---|
| Record type | Implementation roadmap (design-closure deliverable) |
| Date | 2026-11-05 |
| Repository | `ramkivs/iips-review-recovered` (IRR) |
| Baseline | `c40b7139ea364673fe2d3dea2ee8f85b8a9bc123` |
| Design of record | `docs/integration/IIPS_V3_IID_INVESTMENT_INTELLIGENCE_DESIGN_REFINEMENT_2026-11-05.md` — Part I (architecture) + **Part II (corrections R-1 … R-17, probe record, decision register)** |
| Evidence | `evidence/iid/Q1-NP04-COMPATIBILITY-PROBE-2026-11-05/` |
| Scope | single-user, local, decision-support only. No production concept, no admission step, **no trade execution** |
| Status | roadmap only — no IID functionality is implemented by this document |
| Operating authority | **`IID-PA-01-PERSONAL-USE-OPERATING-AUTHORITY-2026-11-15.md` (PART C) — the owner is the sole operational authority for this personal, single-user, non-production application. It wins over any approval or acceptance requirement in Parts A or B.** |

---

## 0. What this roadmap assumes

Part II of the design of record settled the open questions. This roadmap is built on those settled
answers and does not restate the architecture:

- **D-1 accepted** — XBRL-first ingestion with CSV as a first-class fallback; no vendor dependency in
  v1; sector-usable coverage is *measured* (R-16) rather than assumed, and methods whose mandatory
  inputs are absent are withheld, not approximated.
- **Q-1 answered by execution** — non-portfolio scope tokens are supported by the pinned NP-04
  artifact; the F2 surrogate approach is not needed. Eight checks recorded in the evidence bundle.
- **R-1 … R-17 applied** — identity is three-level (issuer / security / listing), the financial-period
  contract is explicit, dispositions are scope-split (`HELD` vs `CANDIDATE`), the change comparator
  reports the *observed* delta with separate categorical treatment, and boundary explanations are
  recoverable by reconciliation rather than best-effort hope.

Three facts from the probe shape the implementation order and are used below rather than rediscovered:

| Probe finding | Roadmap consequence |
|---|---|
| NP-04 accepts any non-empty scope token, including whitespace | IRR validates tokens (format + closed prefix set) before any write — IID-3 task 2 |
| NP-04 permits duplicate content and no-op appends | Idempotency is composer-side — IID-3 task 4 |
| NP-04 permits scope drift inside a chain; `validateArtifactChain` rejects it | Chain validation runs on write **and** read — IID-3 tasks 2 and 6 |

---

## 1. Phase map

> **Revision 3 (2026-11-05).** This part is the phase map as originally written. Nine corrections —
> identity, method-level enablement, operating-metric ingestion, NP-04 injection, listing identity and
> corporate actions, reproduction inputs, boundary states, limits/instrument scope, and the split of IID-0
> exit criteria from R-16 coverage — were accepted and are appended as **PART B** at the end of this
> document. **PART B wins on any conflict.**

IDs are stable, but **two phases swap relative to the design refinement's first sequence**, and the
reason is dependency-driven, not cosmetic:

| ID | Phase | Outcome | Size | Owner |
|---|---|---|---|---|
| **IID-0** | Foundations & qualification | Contracts, fixtures, dataset v0, ingestion path, coverage measurement. Unknowns closed. | M | IRR |
| **IID-1** | Identity & coverage | Every holding resolves to an issuer/security or is refused with a named state. | M | IRR |
| **IID-2** | Company assessment (IID-01) | Honest, evidence-backed fundamentals + valuation + risk for a resolved issuer. | L | IRR |
| **IID-3** | Persistence, read transport, thin slice | Assessments durably versioned and readable. **★ M-1** | M | IRR (port) / IPD (store) |
| **IID-4** | Holding disposition (IID-02) | RETAIN / ACCUMULATE / REDUCE / AVOID (and candidate verbs) with rationale and portfolio context. | L | IRR |
| **IID-5** | Change intelligence (IID-03) | What changed between versions, why, and whether it warrants review. **★ M-2** | L | IRR |
| **IID-6** | Product surface | Full UI: assessment, disposition, change timeline, coverage. **★ M-3** | M | IRR |

**Why persistence (IID-3) moved ahead of disposition (old IID-3 → new IID-4).** In the original
sequence nothing could be persisted until *two* engines were finished, so no part of the product
existed until most of the work was done, and the NP-04 integration risk sat unretired behind a large
engine build. Moving persistence and a thin read slice ahead of the disposition engine:

- delivers the first genuine end-to-end capability (§4, M-1) after three phases instead of five, so the
  user has something defensible to use well before the disposition and change engines exist;
- retires the only cross-repository integration risk early, now that its behaviour is known;
- lets the disposition engine be developed against *stored* assessments, which is how it will actually
  run — not against in-memory fixtures only.

Old→new ID mapping for cross-reading with the design refinement: old **IID-2** = new IID-2;
old **IID-3** = new **IID-4**; old **IID-4** = new **IID-3**; IID-5 and IID-6 unchanged (the thin
read slice of old IID-6 now ships inside IID-3).

### 1.1 Dependency graph

```
IID-0 ──► IID-1 ──► IID-2 ──► IID-3 ──★M-1──► IID-4 ──► IID-5 ──★M-2──► IID-6 ──★M-3
  │                                     │                    ▲
  └── coverage exercise (R-16) ─────────┴────────────────────┘
      (gates per-sector enablement, not the phase)
```

Strictly sequential on the critical path; only three things may run in parallel, and all three are
outside it: the R-16 coverage exercise (IID-0, operator-paced), operating-metric entry (IID-2, by
sector), and UI scaffolding against fixtures (IID-6, from IID-3 onward).

### 1.2 Per-sector enablement ladder

Because sector operating metrics are the constraint (R-3, R-16), sectors come online independently.
No phase is blocked by a sector being unavailable.

| Stage | Sectors | Why first |
|---|---|---|
| **G1 — statement-derivable** | Technology, Consumer, Industrials, Materials, Utilities (partly), Auto | Every mandatory method input is computable from P&L / BS / CF |
| **G2 — partial operating metrics** | Energy (reserves optional), Utilities (RAB operator-entered), Healthcare, Hospitality | Some methods withhold; usable output still results |
| **G3 — operating-metric-dependent** | Banking, Insurance, Capital Markets, Telecom | Primary methods need NIM/GNPA, EV/VNB, AUM flows, ARPU; these arrive via operator entry or vendor |

---

## 2. Phase specifications

Each phase below is specified against the same twelve attributes so it can be executed and accepted
without further interpretation.

---

### IID-0 — Foundations & qualification

> **Status (2026-11-05): IMPLEMENTED and evidenced.** Exit criteria were revised to E-0.1 … E-0.11 by
> Revision 3 and all pass; see **§B.J** for the criteria, the delivered file layout and
> `evidence/iid/IID-0-FOUNDATIONS-2026-11-05/`. The criterion set below is the pre-Revision-3 draft and is
> superseded by §B.J where the two differ. R-16 sector coverage (C-16.x) remains open — it is **not** part
> of IID-0.

**Outcome.** The contracts, fixtures, dataset path and unknown-closing evidence exist, so that no
later phase has to invent a data shape or discover a blocker mid-build.

**Functionality delivered.**
1. `contracts/` module: `Observation<T>`, presence/`MissingReason` vocabularies, branded `IssuerId` /
   `SecurityId` / `ListingId` / `PositionKey`, closed `DispositionVerb` unions, invariant validators
   INV-1 … INV-6.
2. Financial-period contract types (R-2) and the closed line-item table with per-item sign and
   duration — types only, no computation.
3. `FundamentalsReadPort` + fail-closed boundary + a local snapshot store reading
   `${IIPS_DATA_DIR}/investment/`.
4. Ingestion tool v0: **file-in only** (XBRL/CSV → normalised periods + manifest). No HTTP client to
   any exchange host.
5. Dataset v0: 3 reference issuers × 5 annual + 8 quarterly periods, deliberately including one
   restatement, one missing mandatory field, one merged/demerged issuer.
6. R-16 coverage report: 13 sectors × 2 issuers × 5 years sample, with per-sector tag coverage and a
   `coverage-report.json`.
7. Q-1 probe evidence (already produced) filed under `evidence/iid/`.

**Ownership.** IRR. Every item is either a pure contract, a local file reader, or measurement. IPD
ownership of ingestion is the *target* state (R-3 migration note); starting there would make IID-0 a
cross-repository change for no immediate benefit.

**Reuse.** `LiveDataRuntime` `DataSnapshot`/`DataSourceMeta` vocabulary; `pitReadPort` /
`pitReadBoundary` / `nonProductionPitStore` pattern; `canonical.ts` canonicalization for digests;
`persistence-service.ts` `IIPS_DATA_DIR` resolution; existing `.gitignore` entry for `.iips-data/`.

**New contracts.** The four contract modules above; `FundamentalsSnapshot` (same field set as
`DataSnapshot`, its own type); `Manifest` with `contentDigest` separated from `lastImportAt` (R-7).

**Dependencies and order.** Nothing blocks it. Probe (0.7) is already done; coverage (0.6) is
operator-paced and is the only item that may outlive the phase — see exit conditions.

**Data sources and persistence.** Operator-supplied XBRL/CSV files only. No persistence writes: the
dataset is files plus a checksummed manifest under the gitignored local data domain. Fixtures
committed under `fixtures/` are tiny (<100 KB each) and synthetic or public-domain extracts.

**Tasks (executable order).**
1. Create `iips-platform/src/investment/contracts/` with types, vocabularies and id parsers/validators.
2. Write `invariants.ts` + property-style tests over generated payloads (INV-1 … INV-6).
3. Define the closed line-item table (`lineItems.ts`): ~40 items with `duration | instant`, sign
   convention, unit and required statements. This is the reference every other phase reads.
4. Implement `fundamentalsReadPort.ts` (contract), `fundamentalsBoundary.ts` (fail-closed resolver),
   `localFundamentalsStore.ts` (manifest-guarded reader; rejects a dataset whose recomputed digest
   does not match the manifest).
5. Implement ingestion v0: XBRL/CSV parse → normalise → write `normalized/periods/*.json` + index +
   manifest. Assert at module level that no exchange host string exists.
6. Build dataset v0 for 3 issuers, including the deliberate defects.
7. Run the R-16 coverage exercise and publish `docs/integration/` report + `coverage-report.json`.
8. Record the Q-1 evidence pointer in the design of record (already done in Part II).

**Tests and acceptance criteria.**

| ID | Criterion |
|---|---|
| AC-0.1 | INV-1 … INV-6 each have a test that fails when violated, and a positive case that passes. |
| AC-0.2 | `parseIssuerId` / `parseSecurityId` / `parseListingId` reject the sector-reference forms (`Banking-H1` …) with a distinct error code, and reject malformed ISIN (bad Luhn) and structurally invalid CIN. |
| AC-0.3 | The line-item table is total: every item used anywhere in the codebase appears in it, asserted by a test that scans normalised fixtures. |
| AC-0.4 | Local store refuses a dataset whose recomputed `contentDigest` ≠ manifest digest (tamper test), and refuses a missing manifest. |
| AC-0.5 | Re-running ingestion on byte-identical inputs produces an **identical** `datasetVersion` and a changed `lastImportAt` (R-7). |
| AC-0.6 | Ingestion module graph contains no `http`/`https` import and no `nseindia.com` / `bseindia.com` string. |
| AC-0.7 | Coverage report exists for ≥4 of 13 sectors with per-line-item coverage percentages; the JSON validates against its own schema. |

**User-visible result.** None yet — and that is correct. Verifiable by: `npm test` in
`iips-platform` and `frontend`, plus the published coverage report.

**Independence.** Fully independent. Not blocked by anything; blocks IID-1.

---

### IID-1 — Identity & coverage

**Status: implemented and evidenced — see §B.J2** (Part B is authoritative; §B.J2 records the actual
acceptance-criteria results, coverage counts and limits).

**Outcome.** For every security the user holds or watches, either a defensible issuer+security
binding exists, or the item is refused with a named, displayable state. No silent substitution, ever.

**Functionality delivered.**
1. Three-level identity (R-1): issuer keyed on CIN with equity-ISIN fallback (`issuerKeyBasis`
   recorded); security keyed on ISIN; listing keyed on exchange+symbol with effective dates.
2. Multiple securities per issuer; `securityClass` gate (`EQUITY` assessable in v1).
3. Resolution ladder with `RESOLVED | AMBIGUOUS | UNMATCHED | INELIGIBLE | OUT_OF_SCOPE_SECURITY |
   STALE_REFERENCE | REJECTED_MALFORMED_ISIN | ISSUER_KEY_CONFLICT`.
4. Corporate-action table + application (split/bonus adjustment, merger re-keying, demerger
   distribution, symbol change, delisting).
5. Coverage computation over read-only G3 holdings, broker-import preview rows and the watchlist.
6. `CompanyIdentityBinding` record emission, referencing listing-map and CA-table versions.

**Ownership.** IRR. Identity *resolution against an IRR-curated eligible roster* is IRR logic; IPD's
D05/`companyId` is consumed as a lookup hint only (D05 is 52 real / 2,198 synthetic rows with no
per-row eligibility discriminator, so it cannot be the analysis universe).

**Reuse.** `G2HoldingView` (symbol, isin, exchange, quantity, marketValue, weightPercentage,
`identityStatus`, `resolutionDisposition`) via the existing read-only IPD IPC path; broker-import
preview types; `G2_UNRESOLVED_WRITE_MESSAGE` semantics; `userPortfolioContract.ts` validation style.

**New contracts.** `IssuerId`/`SecurityId`/`ListingId` branding (from IID-0), `CompanyIdentityBinding`,
`CorporateAction`, `eligible-roster.json` + `listing-map.json` schemas.

**Dependencies and order.** Needs IID-0 contracts. Nothing else. Can proceed in parallel with IID-0
task 6 onward once contracts land.

**Data sources and persistence.** Read-only holdings (G3/broker preview); operator-maintained roster,
listing map and CA table as versioned files in the local data domain with digests. No writes to IPD,
no writes to NP-04.

**Tasks.**
1. ISIN validation (format + Luhn) and CIN structural validation; `ISSUER_KEY_CONFLICT` when a CIN and
   an equity-ISIN disagree about the same security.
2. Roster + listing-map loaders with digest verification and `effectiveFrom`/`effectiveTo` windows.
3. Resolver implementing the ladder; pure function of `(observation, listingMapVersion, caTableVersion, asOf)`.
4. Corporate-action application layer (adjustment factors; merger/demerger re-keying).
5. Coverage service: classify every holding/preview/watchlist row; emit counts by state.
6. Read-only coverage endpoint + minimal coverage view (list + counts, no numbers for unresolved rows).

**Tests and acceptance criteria.**

| ID | Criterion |
|---|---|
| AC-1.1 | All sector-reference forms are rejected as identity input. |
| AC-1.2 | ISIN Luhn rejects single-character corruption; no ISIN→symbol fallback on a miss. |
| AC-1.3 | Two active issuers sharing a symbol ⇒ `AMBIGUOUS`, `issuerId: null`, no assessment producible. |
| AC-1.4 | Symbol matched only outside its effective window ⇒ `STALE_REFERENCE`. |
| AC-1.5 | CIN/equity-ISIN disagreement ⇒ `ISSUER_KEY_CONFLICT`, not a silent pick. |
| AC-1.6 | One issuer with equity + preference securities yields two security bindings under one issuer; only equity is assessable. |
| AC-1.7 | Demerger with one unmapped successor leaves that slice `AMBIGUOUS` while mapped slices resolve; measured weight + unmeasured weight reconcile. |
| AC-1.8 | Split adjustment preserves per-share consistency within 0.01 % across the boundary. |
| AC-1.9 | Resolution is byte-deterministic across 100 shuffled input orderings. |
| AC-1.10 | No resolved binding can be produced from a name match (asserted by construction: no name field is read by the resolver). |

**User-visible result.** A **Coverage** view: "12 holdings assessed · 2 unresolved · 1 out-of-scope
security", with each unresolved row showing its state and the raw observation — no invented numbers.
Verified by loading a portfolio containing deliberately-broken rows.

**Independence.** Blocked by IID-0 (contracts only). Blocks IID-2.

---

### IID-2 — Company assessment (IID-01)

**Outcome.** For a resolved issuer, a defensible, evidence-backed assessment with explicit gaps —
fundamentals, valuation range, margin of safety, debt and cash-flow position, dividend sustainability,
moat, risk and confidence — with every missing input named rather than zeroed.

**Functionality delivered.**
1. Period normalisation under the R-2 contract: consolidated/standalone, annual/quarterly/TTM,
   duration vs instant, YTD vs discrete, currency/units/scaling, sign conventions, restatement basis,
   taxonomy and `normalizationVersion`.
2. Derived-metric computation (statement-derivable only) with `SOURCE_CONFLICT_UNRESOLVED` handling.
3. Completeness and quality gates → `adequacy ∈ {SUFFICIENT, PARTIAL, INSUFFICIENT}` with fired-gate list.
4. Sector method matrix (R-5 classification, multi-segment/SOTP rules) with per-method `applicable`
   and mandatory-input declarations; methods with a missing mandatory input withhold (R-3).
5. Valuation contracts per method family (R-4): net debt, leases, minority interest, preference
   capital, diluted share count, per-share conversion, formula/version ids, assumption records.
6. Intrinsic range, margin of safety with price alignment (R-6), sensitivity grid.
7. Dividend sustainability with corporate-actions primary + cash-flow corroboration and reported
   conflicts (R-15).
8. Moat evidence set and classification; risk taxonomy factors; confidence with named caps;
   deterministic explanation templates.

**Ownership.** IRR. Pure analysis over an immutable snapshot — no IPD data is fetched at analysis
time, so no cross-repository change is needed even after ingestion ownership migrates.

**Reuse.** `LiveDataRuntime` snapshot semantics; the 13 sector engines' metric vocabularies and
constraint patterns (`*Input` field names, `CAP_RANK` downward-cap precedence) without modifying any
engine file; `canonical.ts` for payload canonicalization; PIT read port for prices.

**New contracts.** `CompanyAssessmentPayload` (Part I §3.4 as corrected by R-2/R-3/R-4/R-5/R-6/R-15),
`FinancialPeriod`, `OperatingMetricObservation`, `ValuationMethodResult`, `MethodPolicy`.

**Dependencies and order.** Needs IID-1 (issuer identity) and IID-0 (contracts, dataset, port).
G2 sectors unblock first (per §1.2); G3 sectors produce `intrinsic: null` until their operating
metrics exist — which is a correct result, not a failure.

**Data sources and persistence.** Local fundamentals dataset (read-only), PIT or dataset EOD prices
with explicit provenance, operator-entered operating metrics with source refs. No persistence writes
in this phase: the engine returns a payload; serialisation is IID-3.

**Tasks.**
1. `normalize/periods.ts`: period algebra (annual/quarterly/TTM, YTD→discrete with checks, instant vs
   duration, FY labelling, non-March FYE), unit conversion with recorded `scaleApplied`.
2. `normalize/derived.ts`: the derived metrics whose definitions are deterministic from statements.
3. `completeness.ts` / `quality.ts`: adequacy gates and quality flags.
4. `valuation/policy.ts` + `sectorMethodMatrix.ts`: per-sector considered/applicable methods with
   `mandatoryMetrics[]`, per R-5 and §A2 of Part I.
5. `valuation/capitalStructure.ts`: net debt, lease treatment (IND AS 116 with pre-116 flagging),
   minority interest, preference capital, diluted share count and per-share guards.
6. `valuation/methods.ts`: one implementation per method family in §A2, each emitting formula id,
   version, inputs with presence, and its own assumptions.
7. `valuation/intrinsic.ts` + `sensitivity.ts`: declared-weight blend, spread, grid, INV-5 suppression.
8. `dividends/sustainability.ts` with reconciliation block (R-15).
9. `moat/` + `risk/` + `assessment/confidence.ts` + `assessment/explain.ts`.
10. `assessment/CompanyAssessmentEngine.ts`: assembles the payload; validates invariants before returning.
11. Golden assessments for the 3 reference issuers, including the restated and the incomplete one.

**Tests and acceptance criteria.**

| ID | Criterion |
|---|---|
| AC-2.1 | A missing mandatory input yields a withheld method with a named `MissingReason`; no method ever substitutes 0 or a previous period's value. |
| AC-2.2 | Consolidated and standalone series are never mixed in one derived metric; the chosen scope is recorded per period and in the payload. |
| AC-2.3 | YTD→discrete derivation is accepted only when the check passes; otherwise `MISSING: DERIVATION_NOT_SUPPORTED`. |
| AC-2.4 | Every per-share output is withheld when the share-count period mismatches the numerator period. |
| AC-2.5 | A bank assessment contains no `DCF_FCFF` result and states the reason; a technology assessment with missing `NRR` withholds the subsegment method that requires it. |
| AC-2.6 | Net debt excludes restricted cash and includes lease liabilities; the pre-116 comparative flag appears when a comparative predates IND AS 116. |
| AC-2.7 | Sensitivity is monotone: WACC↑ ⇒ value↓, terminal growth↑ ⇒ value↑ within the declared domain. |
| AC-2.8 | Moat `WIDE` requires ≥3 consecutive positive ROIC−WACC years **and** ≥2 independent dimensions. |
| AC-2.9 | Dividend verdict requires the corroboration block; a divergent corporate-action vs cash-flow figure raises `DIVIDEND_SOURCE_CONFLICT` and both values remain visible. |
| AC-2.10 | MoS is withheld when the price is older than the policy window or predates `knownAsOf`; a split-affected price without an applied factor is refused, not adjusted silently. |
| AC-2.11 | Byte-identical payload for identical inputs across 3 dataset orderings and 3 process restarts. |
| AC-2.12 | Every `evidence[]` entry is referenced by ≥1 field path, and that path resolves. |

**User-visible result.** A company assessment page (read-only, may be fixture-backed until IID-3):
identity banner, adequacy badge, 5-year and quarterly tables with explicit gaps, valuation range with
sensitivity, MoS band, dividend sustainability, moat evidence, risk factors, and a sector-reference
disclosure block that is visibly separate. Verified against the 3 golden issuers plus one
intentionally-incomplete issuer.

**Independence.** Blocked by IID-0 and IID-1. Blocks IID-3.

---

### IID-3 — Persistence, read transport, thin slice (★ M-1)

**Outcome.** Assessments are durably versioned through NP-04 and readable through a GET-only surface;
the first complete user-facing capability exists.

**Functionality delivered.**
1. `assessmentComposition.ts`: payload → canonical `ReportContent` via existing `composition.ts`;
   flat `parameters` carrying the discriminating digests (so `reportKey` is input-sensitive).
2. Scope-token validation (IRR-side, since NP-04 accepts anything non-empty) and closed `reportType`
   vocabulary.
3. `generate-investment-artifacts.ts` operator CLI: read snapshot → assess → append/`UNCHANGED`.
4. Composer-enforced idempotency (NP-04 does not suppress no-op appends).
5. `investment-transport.ts`: GET/HEAD only, fail-closed 503, sanitized failures, chain validation on read.
6. `api/investment.ts` read-only client with a closed failure vocabulary.
7. Thin assessment view wired to the transport (no write affordances).

**Ownership.** IRR owns composition, CLI, transport and validation. IPD owns the store — IRR receives a
`ReportsPersistencePort` by injection and constructs nothing.

**Reuse.** `composition.ts`, `artifact.ts` (`validateArtifact`, `validateArtifactChain`), `persistence.ts`
(including `toCanonicalArtifact`, which the probe proved is required), `persistence-port.ts`,
`np04-adapter.ts`, `reports-transport.ts` patterns, `noAuthFetch`, `ReportDetail` version-list pattern.

**New contracts.** `ScopeToken`, `ReportTypeRegistry` (the closed set: `investment.company-assessment`,
`investment.holding-disposition`, `investment.change-report`), `ArtifactEnvelope` read model.

**Dependencies and order.** Needs IID-2 payloads. First phase to touch NP-04 — deliberately as early as
possible so the integration is retired while the codebase is small.

**Data sources and persistence.** NP-04 governed store for artifacts (append-only); local dataset for
inputs. Owner pair from the existing owner-context mechanism; IRR derives nothing.

**Tasks.**
1. `ScopeToken` validation: `^[a-z]{2,4}:[A-Za-z0-9:+._/-]{1,120}$` plus closed prefix set
   (`co:`, `hd:`, `hc:`, `icr:`); reject whitespace-only.
2. `assessmentComposition.ts` reusing `composeReportContent`; parameters carry `issuerId`, `sector`,
   `dataAsOf`, `knownAsOf`, `datasetVersion`, `contentDigest`, `modelVersion`, `policyVersion`,
   `inputDigest`, `adequacy`.
3. `generate-investment-artifacts.ts`: per issuer, compose → validate → compare with head → `UNCHANGED`
   or `createInstance`/`appendVersion` → write a machine-readable run summary.
4. Idempotency rule + `UNCHANGED` result type.
5. `investment-transport.ts`: `GET /api/investment/company/:issuerId`,
   `GET /api/investment/company/:issuerId/versions/:reportId`, `GET /api/investment/coverage`;
   each read runs `validateArtifactChain` before responding.
6. `frontend/src/api/investment.ts` + thin `SecurityIntelligence` view (assessment + version list only).
7. Operator runbook note in `docs/OPERATOR_RUNBOOK.md` style: how to ingest, assess, read.

**Tests and acceptance criteria.**

| ID | Criterion |
|---|---|
| AC-3.1 | Scope tokens: valid forms accepted, whitespace/invalid rejected before any store call. |
| AC-3.2 | Three appended versions form a contiguous chain; `validateArtifactChain` passes; a deliberately drifted chain (scope changed mid-chain) is rejected on **read**. |
| AC-3.3 | Re-running with an unchanged dataset produces zero new versions and returns `UNCHANGED` (AC-P2). |
| AC-3.4 | A stored version's `canonicalPayload` is byte-identical after two further appends. |
| AC-3.5 | No store construction in the module graph; no SQLite import; port is injected (AC-P4). |
| AC-3.6 | With the NP-04 package unresolvable, every investment route answers 503 with a static message and no substitute store. |
| AC-3.7 | No mutating method exists on any investment route (route-table assertion). |
| AC-3.8 | No partition literal, owner pair, path, SQL text or stack trace in any response or DOM node. |

**User-visible result (★ M-1).** Open `/investment/company/IN:CIN:…` (or by ISIN fallback key) and see:
the assessment, its adequacy, its evidence, its gaps, and a version list with `dataAsOf`/`knownAsOf`/
`modelVersion` per version — all read from the durable store. Verified by: assess issuer A, change one
stored input, re-run, observe version 2 while version 1 is unchanged and still readable.

**Independence.** Blocked by IID-2 (needs a payload). Blocks IID-4, IID-5, IID-6.

---

### IID-4 — Holding disposition (IID-02)

**Outcome.** Every assessable position carries a defensible investment assessment — RETAIN /
ACCUMULATE / REDUCE / AVOID for held positions, INITIATE / WATCH / AVOID_CANDIDATE for candidates —
with traceable rationale, explicit falsifiers, limits checked, and no execution path.

**Functionality delivered.**
1. Corrected subject model (R-8): `HELD` (position-backed) vs `CANDIDATE` (no position, no fabricated
   holding), with separate chain scopes `hd:` and `hc:`.
2. Per-verb evidence thresholds (R-9), including the explicit rule that no exposure-increasing verb may
   rest on `PARTIAL` evidence, and that `WATCH` is the designated candidate state for `PARTIAL`.
3. Limits policy (R-11): versioned, dated, single-name and sector caps with recorded basis; projected
   weight/sector exposure checked for ACCUMULATE/INITIATE.
4. Portfolio context: weight, issuer exposure across securities, sector exposure, concentration band,
   correlation flags — with a labelled sector-reference block that cannot drive the verb.
5. Rationale + counter-arguments + falsifiers, each with ≥1 evidence id and ≥1 observation ref.
6. `portfolioImplication` (R-10 rename): evidence-implied target weight band, projected exposures,
   explicit "not an instruction" semantics block.
7. Gate outcomes recorded per disposition; withholding with named reasons.

**Ownership.** IRR.

**Reuse.** `CompanyAssessment` artifacts (read); existing portfolio analytics for weights, sector
exposure, concentration and correlation (`PortfolioIntelligenceService`, `DiversificationAnalyzer`,
`CorrelationEngine`, `AllocationEngine`) — consumed, not re-derived; `NormalizedHolding` as labelled
context only.

**New contracts.** `DispositionSubject`, `DispositionPolicy` (verbs, thresholds, hysteresis),
`LimitsPolicy`, `HoldingDispositionPayload` (Part I §3.5 as corrected by R-8/R-9/R-10/R-11).

**Dependencies and order.** Needs IID-3 (stored assessments; the engine reads artifacts, not live
engine output) and IID-1 (resolved holdings). G1 sectors first.

**Data sources and persistence.** Read-only G3 holdings; read-only assessment artifacts; limits policy
file; NP-04 for disposition artifacts (same mechanism as IID-3).

**Tasks.**
1. `disposition/subject.ts`: `DispositionSubject` union; candidate subjects carry
   `quantities: NOT_APPLICABLE` (not zero, not missing).
2. `disposition/limits.ts`: policy load, effective dating, basis recording, projected-weight checks.
3. `disposition/gates.ts`: G-1 … G-6 with the R-9 per-verb matrix.
4. `disposition/verbs.ts`: verb selection, downward-only caps (conservatism order AVOID < REDUCE <
   RETAIN < ACCUMULATE), hysteresis with hard-trigger exception.
5. `disposition/portfolioContext.ts`: adapter over existing analytics; unresolved holdings contribute
   to *unmeasured* weight, never to zero.
6. `disposition/rationale.ts` + `falsifiers.ts`: deterministic templates bound to evidence.
7. `disposition/portfolioImpact.ts` → `portfolioImplication`.
8. `dispositionComposition.ts` + CLI extension; read routes
   `GET /api/investment/portfolio/:portfolioId/dispositions` and `…/holding/:securityId`.

**Tests and acceptance criteria.**

| ID | Criterion |
|---|---|
| AC-4.1 | The R-9 per-verb matrix is a table-driven test of ≥16 cases; each returns the specified verb or a specified withholding. |
| AC-4.2 | A `PARTIAL`-adequacy assessment can never yield ACCUMULATE or INITIATE; it may yield RETAIN, REDUCE, AVOID, or `WATCH` (candidate only). |
| AC-4.3 | A `CANDIDATE` subject has no position key, no quantity, and appears only on `hc:` chains. |
| AC-4.4 | The same assessment at 2 % and at 35 % weight yields different verbs only via named gates (`CAPACITY_SINGLE_NAME` / concentration), with the difference explained in the rationale. |
| AC-4.5 | ACCUMULATE is capped to RETAIN when the projected band's high breaches the single-name cap; INITIATE is capped to WATCH when it breaches the sector cap. |
| AC-4.6 | Every disposition carries ≥1 rationale with ≥1 evidence id and ≥1 observation ref, and ≥1 falsifier. |
| AC-4.7 | A schema test asserts no order-shaped key (`order|quantity|side|tif|broker|execution|price` outside observed-position fields). |
| AC-4.8 | AVOID's payload states the interpretation explicitly (`INVESTMENT_ASSESSMENT`, `notAnInstruction`), and `impliedTargetWeightBand` is labelled evidence-implied. |
| AC-4.9 | Limits policy version, effective date and the caps actually applied are recorded in every disposition. |
| AC-4.10 | Unresolved holdings are absent from the disposition set and counted as unmeasured weight in the portfolio summary. |

**User-visible result.** On a portfolio, each holding shows a verb, confidence, rationale, falsifiers
and portfolio implication; the header shows limits in force and unmeasured weight. Verified with a
fixture portfolio spanning G1 and G3 sectors, including one unresolved and one out-of-scope security.

**Independence.** Blocked by IID-3. Blocks IID-5 (change comparator needs both payload types).

---

### IID-5 — Change intelligence (IID-03) (★ M-2 with IID-4)

**Outcome.** Every successive version explains what changed, why, and whether it warrants review —
distinguishing fundamentals from price, data correction from performance, and model change from both.

**Functionality delivered.**
1. Eight-category taxonomy including `IDENTITY_MAPPING`; declared dimension map with type
   (`ADDITIVE | ORDINAL | NOMINAL`) and materiality thresholds.
2. `observed` is the real delta between the two stored versions (R-13); attribution is a separate,
   additive-verified block; categories with no meaningful arithmetic are reported categorically.
3. 2×2 attribution with a **reproduction pre-check** (R-12): if the stored version cannot be reproduced
   from its recorded model/build + dataset, attribution is `UNAVAILABLE` and causes are `UNATTRIBUTED`.
4. Reproducibility metadata in every artifact (model version, build digest, platform commit, dependency
   pins, runtime range, config/policy digest, dataset version).
5. Materiality policy, review triggers and priority.
6. Boundary reports at version boundaries **plus** derived gap detection and a reconciliation command
   (R-14) — no assessment can exist without a recoverable explanation, and gaps are visible not silent.
7. Ephemeral comparisons for arbitrary version ranges (never persisted).

**Ownership.** IRR.

**Reuse.** Stored artifacts via the existing port; `validateArtifactChain`; `ReportDetail`'s version
selection pattern; `canonicalizePayload` for reproduction digests.

**New contracts.** `ChangeItem` (numeric) and `CategoricalChangeItem`, `AttributionBlock`,
`MaterialityPolicy`, `ReproductionRecord`, `ChangeReportPayload` (Part I §3.6 as corrected by R-12/R-13/R-14).

**Dependencies and order.** Needs IID-3 (stored versions) and IID-4 (disposition payloads) for the
`DISPOSITION` category. Assessment-only change reports can be built before IID-4 completes — the
`DISPOSITION` category simply has no items until then.

*Prerequisite decided 2026-11-06 (was `L-014`, which stays `OPEN` until implemented).*
`IIPS_V3_IID_L014_SUBSTANTIVE_IDENTITY_DECISION_2026-11-06.md` settles how a version is decided: version identity is a
**`substantiveDigest`** over the canonical payload with a closed set of clock-derivable members removed, `payloadDigest`
keeps its byte-integrity job unchanged, a clock-only re-run returns **`CLOCK_ONLY_UNCHANGED`** and writes nothing, and a
clock advance that crosses the freshness window or admits a newer price observation is substantive and still appends.
IID-5 owns the implementation: obligations `O-1`…`O-9` and acceptance tests `AC-L14.1`…`AC-L14.10` in §8 of that
document. §B.A's four identities are unchanged and none is merged — the decision refines content and input identity, it
does not reopen the chain/version separation.

*Implemented 2026-11-06 (PR #479, `17f9395`; re-audited in a post-publication pass the same day).* `L-014` is now
`RESOLVED`. The implementation record is `IIPS_V3_IID5_HISTORICAL_CHANGE_INTELLIGENCE_2026-11-06.md`; its §13 records
three obligations the first pass under-delivered (`O-5` made mandatory, the `nextReviewOn` conditional exclusion,
AC-L14.4's `FRESHNESS_TRANSITION` classification) and answers the decision's open question `Q-1` — `CLOCK_ONLY_UNCHANGED`
is observable on the run result only, because a run ledger would be a persisted artifact kind the decision does not
authorise. `IID-6` remains **NOT STARTED**.

**Data sources and persistence.** Stored artifacts only, plus the recorded dataset version for the
attribution legs. Boundary reports persisted on `icr:` chains; ephemeral reports never persisted.

**Tasks.**
1. `change/dimensionMap.ts`: dimension paths, types, units, thresholds, equivalence classes.
2. `change/compare.ts`: semantic comparison; categorical handling; presence transitions as first-class items.
3. `change/reproduce.ts`: reproduce `v_old` from its recorded model+build+dataset; digest compare.
4. `change/attribute.ts`: 2×2 with additivity verification and degradation.
5. `change/materiality.ts` + `change/review.ts`.
6. `changeComposition.ts`: boundary reports on append; `EPHEMERAL` projections for ranges.
7. `reconcile-boundaries.ts` CLI: scan chains, find unexplained versions, generate
   `VERSION_BOUNDARY_RECONSTRUCTED` reports where the original model is unavailable.
   *Implemented 2026-12-26* as `frontend/server/investment/cli/reconcile-boundaries.ts`
   (`npm run iid:reconcile`). The change service could already reconcile a chain
   (`createChangeService().reconcile()`); what was missing was the operator entry point that could
   INVOKE it, so every stored chain kept a permanent unexplained boundary gap. The command reports the
   gaps (`--dry-run` writes nothing), fills them through the same service path the read surface uses,
   and creates nothing on a second run because a boundary is a pure function of the two stored payloads.
8. Read routes: `/changes?from=&to=` and `boundaryCoverage` in the assessment read model.

**Tests and acceptance criteria.**

| ID | Criterion |
|---|---|
| AC-5.1 | One fixture per category yields exactly that category's items: `FUNDAMENTAL`, `MARKET_VALUATION`, `RISK_QUALITY`, `DISPOSITION`, `PORTFOLIO`, `DATA_CORRECTION_RESTATEMENT`, `MODEL`, `IDENTITY_MAPPING`. |
| AC-5.2 | `observed` equals `to.value − from.value` for additive dimensions, computed from payloads, independent of attribution. |
| AC-5.3 | When attribution is computable, `dataEffect + modelEffect + interaction = observed` within 1e-9; when not additive, `attribution.additive: false`. |
| AC-5.4 | A model-version bump with identical data ⇒ `MODEL` only; a restated prior period ⇒ `DATA_CORRECTION_RESTATEMENT` only. |
| AC-5.5 | Categorical changes carry no numeric attribution; ordinal ones carry direction from the declared scale, nominal ones report `INDETERMINATE`. |
| AC-5.6 | Reproduction mismatch (`v_old` not reproducible) ⇒ `attribution.status: 'UNAVAILABLE'`, `cause: 'UNATTRIBUTED'`, reason recorded. |
| AC-5.7 | Serialisation-only or key-order-only differences produce zero semantic items. |
| AC-5.8 | Boundary coverage: after N appends, `boundaryCoverage` reports N−1 explained boundaries; after deleting* a boundary from a scratch DB and running reconcile, coverage returns to N−1 — *scratch DB only, since NP-04 forbids delete. In practice: simulate a failed boundary append by injecting a comparator error, then reconcile. |
| AC-5.9 | An assessment is never lost because its boundary failed: the assessment version exists, coverage reports the gap, and reconcile fills it with a `RECONSTRUCTED` boundary. |
| AC-5.10 | Changing the source dataset after versions are stored does not change a reported diff of those versions (AC-H7). |
| AC-5.11 | Ephemeral comparisons are never persisted and carry no `reportId`. |

**User-visible result (★ M-2, with IID-4).** A change timeline per holding/company: version pairs with
their clocks and model versions side by side, items grouped by category, materiality badges, review
flags and focus questions — and a visible "explanation missing for version 3 — run reconcile" state
when applicable.

**Independence.** Partially parallel with IID-4 (assessment-only categories first); the `DISPOSITION`
category and M-2 complete after IID-4.

---

### IID-6 — Product surface

**Outcome.** The three capabilities are usable together, in one coherent, honest interface.

**Functionality delivered.**
1. `/investment/company/:issuerId`: full assessment surface (valuation + sensitivity, dividend,
   moat evidence, risk taxonomy, assumptions, confidence components).
2. Disposition panel with rationale, falsifiers, limits in force, portfolio implication.
3. Change timeline + version comparison (with categorical/numeric rendering differences).
4. Coverage panel: unresolved/ambiguous/ineligible/stale/out-of-scope, dataset freshness, boundary coverage.
5. Candidate flow: assess a non-held security, WATCH/INITIATE, with no fabricated position.
6. Portfolio integration: per-holding disposition entry point from `UserPortfolioDetail`.
7. Sector-reference disclosure block (C-2) linking to the existing `/research/company/:id`.
8. Degraded-state and absent-value affordances throughout; keyboard/a11y pass.

**Ownership.** IRR.

**Reuse.** `AppShell` routing, `ReportsWorkspace`/`ReportDetail` patterns, sanitized shell state
components, existing chart/decision components, `noAuthFetch`.

**New contracts.** None — read models already exist. UI-only view models.

**Dependencies and order.** Needs IID-3 (thin slice, already wired); the rest can be built against
fixtures in parallel with IID-4/IID-5 and connected as their routes land. Do not defer all UI to the end.

**Data sources and persistence.** Read-only transport only.

**Tasks.**
1. Promote the thin slice into the full assessment surface.
2. Disposition panel + candidate panel.
3. Change timeline with category grouping and materiality rendering.
4. Coverage panel + freshness/boundary-coverage display.
5. Portfolio detail integration.
6. Absent-value and degraded-state pass; a11y and keyboard pass.
7. Route table + navigation entry; `/investment/coverage`.

**Tests and acceptance criteria.**

| ID | Criterion |
|---|---|
| AC-6.1 | No write affordance on any investment surface (AC-U1). |
| AC-6.2 | Every degraded state renders a static sanitized message with no fabricated number (AC-U2). |
| AC-6.3 | Absent values render as "not available — <reason>", never `0`, `-`, or an ambiguous dash (AC-U4). |
| AC-6.4 | Sector-reference values appear only in the labelled disclosure block, with no visual hierarchy implying company analysis (AC-U3). |
| AC-6.5 | The change timeline always shows both versions' `dataAsOf` / `knownAsOf` / model version (AC-U5). |
| AC-6.6 | Direction and materiality are not encoded by colour alone (AC-U6). |
| AC-6.7 | A candidate assessment is reachable without a portfolio and never displays a fabricated position. |

**User-visible result (★ M-3).** The complete workflow: portfolio → holding → company →
fundamentals → valuation → risk → disposition → portfolio implication → change history, all read-only.

**Independence.** Blocked by IID-3 for the first slice; remaining panels track IID-4/IID-5.

---

## 3. Cross-phase gates

Applies to every phase; a phase is not accepted while any of these fails.

| ID | Gate |
|---|---|
| AC-X1 | `npm test` (frontend, `iips-platform`) green; `npm run typecheck` clean. |
| AC-X2 | Zero sockets opened during a full ingest-free assess → persist → read cycle. |
| AC-X3 | No new dependency without a recorded pin; no exchange-domain dependency. |
| AC-X4 | No modification to any file under `iips-platform/src/sector-engines/` (diff assertion). |
| AC-X5 | No new persistence store, no SQLite import outside IPD, no second artifact store. |
| AC-X6 | Dataset and artifacts external to git; committed fixtures each <100 KB. |
| AC-X7 | Every artifact written in a phase passes `validateArtifact` + `validateArtifactChain` on write and on read. |

---

## 4. Milestones

### M-1 — "One company, honestly assessed, durably versioned" (end of IID-3)

The earliest genuinely useful end-to-end capability. Delivers **IID-01** for a real issuer, end to end,
with no disposition and no change engine yet.

Demonstrable capability: run one ingestion, one assessment command, open one page; see fundamentals with
their gaps, a valuation range and margin of safety where the evidence supports it, the risk and dividend
picture, the evidence chain, and a durable version list. Then change one stored input, re-run, and see
version 2 with version 1 intact and readable.

Why here: it exercises contracts → identity → analysis → persistence → read for real, which is where the
integration risk lives; and it produces something the user can rely on before the two larger engines exist.

### M-2 — "Every holding has a defensible view, and every version explains itself" (end of IID-5)

Delivers **IID-02** and **IID-03** as backends. Demonstrable via routes/CLI plus the thin UI: each
resolved holding carries a verb with rationale and limits; each version pair carries a categorised change
report with review flags.

### M-3 — "The product" (end of IID-6)

Full surface, coverage panel, candidate flow, portfolio integration.

---

## 5. Delivery mechanics

- One branch (`arena/08238a84-iips-review-recovered` in this session), one phase per commit series;
  each commit states the phase ID and the ACs it satisfies.
- Evidence per phase under `evidence/iid/<phase>/`: test output summary, plus any probe or report JSON.
- The design of record is amended by *appending* a correction section when implementation reveals a
  contract error — never by silently changing a settled contract mid-phase.
- The coverage report (R-16) is refreshed whenever a new sector is enabled, and the per-sector stage in
  §1.2 is updated with it.

---

## 6. Out of scope (unchanged)

No trade execution, order sizing, brokerage integration or execution API. No production deployment,
admission step or enterprise governance layer. No multi-user/auth. No tax/charges/goals-based overlay
(v1). No IPO-screening dependency. No modification of frozen sector engines. No second persistence store.
No vendor dependency required for v1.

---

# PART B — Revision 3 amendments (authoritative)

**Appended 2026-11-05.** Part A above (phases IID-0 … IID-6, gates, milestones) remains the phase map.
Part B corrects it in the nine places raised in review. **Where Part A and Part B differ, Part B wins.**
Nothing in Part B adds a phase, a repository, a service, a dependency or an approval step.

**Status of this roadmap.** IID-0, IID-1, IID-2 and IID-3 are **implemented and evidenced** (§B.J, §B.J2,
§B.J3, §B.J4); IID-4 and IID-5 are implemented and evidenced (§B.J5, §B.N); IID-6 is implemented and evidenced
(§B.O). Part A's phase map is complete; what remains open is R-16 sector coverage (§B.K) and the scheduled-operation
work named in §B.N and §B.O. The R-16 sector-coverage deliverable is **not** part of
IID-0 … IID-3 and remains open (§B.K). Every limitation opened by a delivered phase is carried forward in the
cumulative register `docs/integration/IIPS_V3_IID_LIMITATION_AND_COVERAGE_REGISTER_2026-11-06.md`.

## B.0 Reading order

| If you need… | Read |
|---|---|
| what changed in the phases | §B.A … §B.I (one review finding each) |
| whether IID-0 is done | §B.J (E-0.1 … E-0.11 with evidence) |
| whether IID-1 is done | §B.J2 (AC-1.1 … AC-1.10 with evidence) |
| whether IID-2 is done | §B.J3 (AC-2.1 … AC-2.12, AC-A1/A2, INV-1 … INV-6 with evidence) |
| whether IID-3 is done | §B.J4 (AC-3.1 … AC-3.8, M-1 points 1–10 with evidence) |
| what is limited, and how badly | the limitation and coverage register (`L-001` … `L-016`) |
| what is still outstanding | §B.K (C-16.1 … C-16.5) and §B.L |
| the reasoning behind a correction | design of record, Part III §A … §I |
| who authorizes a local operation | **PART C / PA-01 — the owner, directly; no committee or acceptance authority** |

## B.A Artifact-chain and version identity (corrects the identity mechanics of IID-3 and IID-5)

Four identities are now required and must not collapse into one:

| Identity | What it identifies | Held by | Stable across versions? |
|---|---|---|---|
| chain | one subject under one report type (issuer + report type + scope / portfolio + security) | `reportKey` → NP-04 `chainId` | **yes, invariant** |
| version | one immutable assessment of that chain | NP-04 `reportId`, `artifactVersion`, `supersedesReportId` | no |
| content | the canonical payload | `payloadDigest` | no |
| input | every input that produced it | `inputDigest` | no |

Behaviour is closed:

| Situation | Action |
|---|---|
| recomputation yields an identical `payloadDigest` | `UNCHANGED` — no new version |
| `payloadDigest` differs | `appendVersion`, **carrying the same `reportKey`** |
| `inputDigest` differs but `payloadDigest` is identical | `UNCHANGED` + `INPUT_CHANGED_CONTENT_IDENTICAL` |
| different subject or report type | `createInstance` (a new chain) |

`parameters` is a closed, stable-only set (`subjectKey`, `issuerId`, `sector` / `portfolioId`,
`securityId` / `subjectKind`). Dates, digests, versions, adequacy and the verb are **excluded** — if they
were included, every reassessment would mint a new chain and the chain would stop being a chain.
Idempotency is decided on `payloadDigest`, never on `reportKey` or on a timestamp.

*A roadmap consequence:* IID-3's persistence tasks gain a `reportKey`-stability test and an
`UNCHANGED` short-circuit; IID-5's change intelligence compares payloads within one chain and never
reasons across chains.

## B.B Method-level enablement (corrects the per-sector ladder, §1.2 of Part A)

**Sector staging enables a sector for measurement. It never asserts that every method in that sector is
usable.** Each method carries its own state:

```
methodAvailability[] { methodId, state: AVAILABLE | WITHHELD,
                       reason?: MANDATORY_METRIC_MISSING | METRIC_UNVALIDATED | STATEMENT_INPUT_MISSING
                              | SEGMENT_DATA_INSUFFICIENT | POLICY_NEEDS_OPERATOR_INPUT | SECTOR_PROVISIONAL,
                       missing[] }
```

A sector in which every method is withheld is `PROVISIONAL` with `intrinsic: null` — reported, never
silently omitted. The staged ladder (G1 → G2 → G3) is unchanged as a rollout order; it no longer implies
completeness for any sector.

**Implemented in IID-0** as `coverage/methodMatrix.ts` (38 method declarations across 13 sectors, each
listing its mandatory statement items and mandatory metrics separately) and `coverage/measure.ts`
(per-method availability, closed withheld reasons, `missing[]`).

## B.C Operating-metric ingestion v1 (extends IID-0 item 4 and IID-1)

Operating metrics are supplied as a structured file — `operating-metrics.csv` — with one observation per
row and a fixed column set:

```
issuer_id, metric_id, value, unit, period_end, statement_scope, source_class, source_ref,
observed_at, entered_at, note
```

- `source_class ∈ { COMPUTED_FROM_STATEMENTS, OPERATOR_ENTERED, VENDOR }`; the two non-computed classes
  **require** a `source_ref` (a row without one is rejected).
- `metric_id` is closed (33 ids in IID-0, `contracts/operatingMetrics.ts`); an unknown id is an error,
  not a dropped row.
- Validation: unit match, per-metric range, cross-field consistency (GNPA ≥ NNPA, CAR ≥ CET1,
  RevPAR ≈ ADR × occupancy within 5%). A failing observation becomes `METRIC_UNVALIDATED` with its value
  withheld; **only the metrics implicated in the violation** are withheld, so a clean neighbour is not
  punished for its neighbour's error.
- Two observations of the same metric/period/scope with different values are **both retained**, marked
  `SOURCE_CONFLICT_UNRESOLVED`, and excluded from gating. Nothing is silently overwritten.
- Reproducibility: the metric file's bytes are inside `contentDigest`; the records are inside
  `operatingMetricDigest`; each record carries `observedAt`, `enteredAt` and `sourceRef`.
- **No vendor dependency, no network I/O.** Operator transcription from a filing or a presentation is a
  first-class, attributed source.

## B.D NP-04 runtime injection (constrains IID-3; changes no ownership boundary)

The composition point already exists and is reused rather than rebuilt:

| Concern | Existing artefact | IID obligation |
|---|---|---|
| port contract | `frontend/server/reports/persistence-port.ts` (`ReportsPersistencePort`, five operations) | consume as-is |
| adapter | `frontend/server/reports/np04-adapter.ts` (`adaptNp04Store`, `resolveAuthoritativeNp04Port()`) | resolve, never re-implement |
| composition | `frontend/server/reports/composition.ts` (`loadAuthoritativeNp04Persistence()`) | the single injection point |
| transports | `frontend/server/reports-transport.ts`, CLI `persist-real-reports.ts` pattern | both use the same port |
| failure mode | `{ available: false, reason, boundary }` → HTTP 503 | fail closed; no fallback store |

IRR **must not** construct persistence, open SQLite, or import the NP-04 package directly. If the adapter
cannot load, the degraded state is reported with its reason; the assessment code never degrades to a
weaker store. IID-0 touches none of this.

## B.E Listing identity and corporate actions (extends IID-0 item 1 and IID-1)

Listing identity is a four-part key, never a two-part one:

```
IN:<EXCHANGE>:<SYMBOL>:<SERIES>:<INSTRUMENT>      e.g. IN:NSE:INFY:EQ:EQUITY
```

Two-part forms (`IN:NSE:INFY`) are rejected as `INCOMPLETE_LISTING_ID`, because defaulting series or
instrument class would let an equity and its preference shares resolve to one listing. Overlapping
effective windows for one key raise `AMBIGUOUS_LISTING`.

Corporate actions are a closed set that includes the per-share-affecting events review asked for:
`SPLIT, BONUS, CONSOLIDATION, RIGHTS, BUYBACK_TENDER, BUYBACK_OPEN_MARKET, MERGER, DEMERGER,
SYMBOL_CHANGE, NAME_CHANGE, DELISTING, PREFERENCE_REDEMPTION, CAPITAL_REDUCTION`. Each carries
`perShareComparable` and, where applicable, `adjustmentFactor` + `factorBasis`. A boundary with
`perShareComparable: false` and no factor means per-share series are **not comparable** across it: the
consumer reports `NOT_COMPARABLE`, never a performance change. A missing factor is a reported warning, not
a zero.

## B.F Reproduction across every input (corrects IID-5's reproduction scope)

Reproduction covers inputs, not just code:

| Component | Digest / field |
|---|---|
| identity mappings | `identityMappingDigest` |
| corporate-action table and factors applied | `corporateActionTableDigest` + `appliedActions[]` |
| sector classification and segment allocation | `classificationDigest` |
| price observations and their provenance | dataset `contentDigest` + source refs |
| operating-metric observations | `operatingMetricDigest` |
| normalisation and taxonomy mapping | `taxonomyMapDigest` + `normalizationVersion` |
| valuation, disposition, limits, materiality, freshness policies | `valuationPolicyDigest`, `dispositionPolicyDigest`, `limitsPolicyDigest`, `materialityPolicyDigest`, `freshnessPolicyDigest` |
| engine | `modelVersion`, `modelBuildDigest`, `platformCommit`, `dependencyPins`, `runtime` |

Reproduction result ∈ `EXACT | MISMATCH | UNAVAILABLE`. Only `EXACT` permits attribution in IID-03's
change explanation; `MISMATCH` reports a divergence, and `UNAVAILABLE` reports that it could not be
attempted. Attribution is never inferred from timing or from a partial match.

## B.G Boundary reconciliation states (corrects IID-4 / IID-5 reconciliation)

Four closed states, each with a distinct meaning:

| State | Meaning | Guarantee |
|---|---|---|
| `EXPLAINED` | a corporate action or a recorded event accounts for the change | attributable at ingestion time |
| `RECONSTRUCTED` | the explanation was derived afterwards by `reconcile-boundaries` and is labelled as such | never presented as contemporaneous |
| `UNATTRIBUTED` | only the observed deltas are known | no cause is invented |
| `UNAVAILABLE` | explanation could not be attempted (missing action table, missing price history) | an explicit gap, never an empty timeline |

An assessment is persisted **before** reconciliation runs, so a failed explanation can never lose the
assessment. Gaps stay visible through `boundaryCoverage.missing[]` and can be resolved later without
rewriting history.

## B.H Limits policy and instrument scope (corrects IID-2 / IID-6 presentation)

- Policy defaults are **system defaults**, not the user's investment preferences. Every assessment exposes
  `limitsApplied { policyVersion, basis: SYSTEM_DEFAULT | OPERATOR_CONFIG }`.
- Configuration path (when the operator wants it): `${IIPS_DATA_DIR}/investment/policies/limits-policy.json`.
  Absent file ⇒ system defaults, disclosed as such. No settings UI is required by this roadmap.
- Instrument scope is disclosed per security: listed equity **assessable** (SME listed equity
  assessable-but-thin); preference shares, debentures, ETFs, mutual-fund units, REIT/InvIT units,
  warrants and rights entitlements `OUT_OF_SCOPE_SECURITY`; unlisted `INELIGIBLE (NOT_LISTED)`; foreign
  issuers `NON_INDIAN_ISSUER_OUT_OF_V1`. An out-of-scope instrument is named as such in the dataset
  (`SecurityRecord.status`), never dropped silently and never assessed by proxy.

## B.I Acceptance criteria and test efficiency

**I.1 IID-0 exit criteria are separate from the R-16 coverage deliverable.** E-0.x (§B.J) qualify the
foundations; C-16.x (§B.K) qualify 13-sector coverage. Completing IID-0 does not complete R-16, and the
roadmap no longer implies it does.

**I.2 Local file writes are permitted in IID-0.** The dataset is operator files plus a checksummed
manifest under the gitignored local data domain. Artefact persistence starts at IID-3 with NP-04; no
Reports-local store is created at any point.

**I.3 AC-X2 is "zero external network connections", loopback distinguished.** No outbound connection of any
kind is required by IID-0 (the CLI is file-in/file-out). Loopback to a locally-started process is not an
external connection and is not what AC-X2 forbids; a connection to any non-loopback host is.

**I.4 Three data classes, kept apart.**

| Class | Where | Committed? |
|---|---|---|
| user data and artefacts | `${IIPS_DATA_DIR}/investment/**` | no — gitignored (`.iips-data/`) |
| small synthetic fixtures | `iips-platform/tests/investment/fixtures/` (<100 KB total) | yes |
| sanitized test evidence | `evidence/iid/**` | yes |

**I.5 Targeted per-phase tests; integration at milestones.** Each phase runs its own targeted tests plus
`tsc --noEmit`; broad suites run at M-1 … M-3, not on every change. No phase re-runs another phase's
acceptance suite as a substitute for its own.

**I.6 Insufficient evidence cannot produce an unsupported positive *or negative* conclusion.**
`adequacy = INSUFFICIENT` ⇒ no verb, no `AVOID`, no `AVOID_CANDIDATE`; a withheld valuation forbids any
price-versus-value claim; `AVOID` requires a positively evidenced disqualifier (an as-filed fact), never
mere absence; a `PARTIAL` candidate yields `WATCH`. Enforced by `CONCL-1` / `CONCL-2`
(`contracts/invariants.ts`) and tested.

## B.J IID-0 — revised exit criteria and actual status

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| E-0.1 | Identity contracts: branded ids, sector-reference rejection with a distinct code, ISIN Luhn, CIN structure, four-part listing key | **PASS** | `tests/investment/contracts.test.ts` |
| E-0.2 | Observation contract: missing is `null` + closed reason, never zero; imputation needs method + assumption ref | **PASS** | `contracts.test.ts` |
| E-0.3 | INV-1 … INV-6 and CONCL-1/CONCL-2 validators, gate that withholds and names its unmet inputs | **PASS** | `contracts.test.ts` |
| E-0.4 | Closed line-item table (52 items) + closed derivation set; derived items rejected if filed | **PASS** | `contracts.test.ts`, `ingestion.test.ts` |
| E-0.5 | Period contract: scope, scale (per-share never scaled), YTD → discrete, TTM refusal | **PASS** | `contracts.test.ts` |
| E-0.6 | File-in ingestion v0 (CSV + XBRL): unmapped tags counted, duration discipline, unknown ids rejected, conflicts retained | **PASS** | `ingestion.test.ts` |
| E-0.7 | `FundamentalsReadPort` + fail-closed resolution + read-only local snapshot + tamper detection | **PASS** | `boundary.test.ts` |
| E-0.8 | Deterministic dataset identity: `datasetVersion == contentDigest`, clock- and order-independent | **PASS** | `dataset-identity.test.ts`, `cli.test.ts` |
| E-0.9 | Coverage foundation: 13 sectors reported, completed vs outstanding separated, per-method availability | **PASS** | `coverage.test.ts`, `coverage-report.json` |
| E-0.10 | Constraints as tests: no network, no SQLite, no NP-04/Reports/sector-engine import from `src/investment` | **PASS** | `constraints.test.ts` |
| E-0.11 | No regression in an existing frozen-vocabulary consumer | **PASS** | `np12-sector-reference-population.test.ts` 42/42 |

**Executed:** `tsc --noEmit` exit 0; **91/91** targeted IID-0 tests pass; **42/42** NP-12 regression tests
pass. Evidence: `evidence/iid/IID-0-FOUNDATIONS-2026-11-05/`.

**Delivered code (branch `arena/08238a84-iips-review-recovered`):**

```
iips-platform/src/investment/
  contracts/     ids.ts observation.ts invariants.ts disposition.ts lineItems.ts period.ts
                 operatingMetrics.ts index.ts
  fundamentals/  canonical.ts types.ts manifest.ts derive.ts errors.ts
  ingestion/     csv.ts xml.ts xbrl.ts builder.ts writer.ts
  port/          fundamentalsReadPort.ts localSnapshotStore.ts
  coverage/      methodMatrix.ts measure.ts
  cli/           ingest.ts
```

**Known limits of IID-0, stated rather than implied:** the XBRL tag map covers 20 tags and the derivation
set 8 items — both are deliberately small and closed, and unmapped tags are counted so the gap is visible;
the reference dataset is synthetic; nothing here produces an assessment, a valuation or a disposition.

## B.J2 IID-1 — acceptance criteria and actual status

**Implemented 2026-11-05** on branch `arena/08238a84-iips-review-recovered`, on top of IID-0. Evidence:
`evidence/iid/IID-1-IDENTITY-COVERAGE-2026-11-05/` (report JSON, rendered view, summary, test logs).

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| AC-1.1 | All sector-reference forms rejected as identity input | **PASS** | `identity-resolver.test.ts` (`Banking-H1`, `Technology-H3`, `Capital Markets-R2`, `Utilities-REF12`, sector reference in any position) |
| AC-1.2 | ISIN Luhn rejects single-character corruption; no ISIN→symbol fallback on a miss | **PASS** | `identity-resolver.test.ts` (exhaustive position × substitution sweep, none resolves; structural vs checksum failure distinguished; unknown-but-valid ISIN never falls back to a resolvable symbol) |
| AC-1.3 | Two active issuers sharing a symbol ⇒ `AMBIGUOUS`, `issuerId: null`, no assessment | **PASS** | `identity-resolver.test.ts`; row H-04 |
| AC-1.4 | Symbol matched only outside its effective window ⇒ `STALE_REFERENCE` | **PASS** | `identity-resolver.test.ts`; rows H-06, W-06; date-driven re-resolution |
| AC-1.5 | CIN/equity-ISIN disagreement ⇒ `ISSUER_KEY_CONFLICT`, never a silent pick | **PASS** | `identity-resolver.test.ts`; row H-03 |
| AC-1.6 | One issuer with equity + preference ⇒ two bindings, only equity assessable | **PASS** | `identity-resolver.test.ts`; rows W-01 / W-02 |
| AC-1.7 | Demerger with an unmapped successor: that slice unresolved while mapped slices resolve; measured + unmeasured weight reconcile | **PASS** | `identity-corporate-actions.test.ts`; `CA-BODHI-DEMERGER-2025` (0.6 measured / 0.4 unmeasured) |
| AC-1.8 | Split adjustment preserves per-share consistency within 0.01 % | **PASS** | `identity-corporate-actions.test.ts` (price **and** per-share earnings; an unadjusted split is caught) |
| AC-1.9 | Byte-deterministic across 100 shuffled input orderings | **PASS** | `identity-coverage.test.ts` (100 shuffles byte-identical; reversed roster/listing-map orderings identical) |
| AC-1.10 | No resolved binding from a name match | **PASS** | `identity-resolver.test.ts` (resolver reads no name field; an exact name match with a wrong identifier stays unresolved) |
| Rev-3 §E | `AMBIGUOUS_LISTING` for one listing carrying several securities | **PASS** | `identity-resolver.test.ts`; row B-04 |
| Rev-3 | Corporate-action extensions (symbol change, delisting, rights, buybacks, bonus, consolidation) and versioned CA data | **PASS** | `identity-sources.test.ts`, `identity-corporate-actions.test.ts` |

**Coverage measured on the synthetic reference set at `asOf 2026-11-05`:** 18 observed rows — 4 resolved,
9 unresolved, 6 holdings in scope, 1 out-of-scope security, 4 ineligible; per source HOLDING 6/2/4/2,
BROKER_PREVIEW 4/1/3/1, WATCHLIST 8/1/7/1 (observed/resolved/unresolved/assessable). State sum equals
observed. Every unresolved row carries a state, a reason code and display text, and the raw observation.

**Executed:** `tsc --noEmit` exit 0; **195/195** investment tests (104 IID-1 + 91 IID-0 re-run);
**42/42** NP-12 regression tests.

**Delivered code:**

```
iips-platform/src/investment/identity/
  types.ts sources.ts corporateActions.ts resolver.ts coverage.ts coverageView.ts
  coverageEndpoint.ts index.ts
iips-platform/scripts/iid1-coverage-report.ts
frontend/server/investment/coverage-transport.ts
frontend/server/investment/sources.ts
frontend/src/api/investmentCoverage.ts
frontend/src/features/investment/InvestmentCoveragePage.tsx
```

Routes: `GET /api/investment/coverage`, `GET /investment/coverage` (server-rendered, no JS),
`POST /api/investment/coverage/preview` (evaluates preview rows held by the client; persists nothing).
SPA surface `/identity-coverage`.

**Limits carried, not resolved:** reference data is synthetic (`SYNTHETIC_FIXTURE`); R-16 sector coverage
remains 3 of 13 with ten `outstandingSectors` (C-16.x stays OPEN); the XBRL map stays at 20 tags and the
derivation set at 8 items; broker-preview coverage is request-scoped; the frontend test runner and Vite
build were not executable in the implementation sandbox (`frontend/` has no `node_modules`), so those two
browser modules were type-checked only. Identity coverage is not financial coverage and does not close it.

## B.J3 IID-2 — acceptance criteria and actual status

**Implemented 2026-11-06** on branch `arena/08238a84-iips-review-recovered`, on top of IID-0 and IID-1.
Evidence: `evidence/iid/IID-2-COMPANY-ASSESSMENT-2026-11-06/` (three golden payloads + HTML views, determinism
digests, readiness summary, acceptance matrix, module map).

**Scope executed (roadmap §IID-2, tasks 1–11).** Period algebra and scope selection; completeness/adequacy and
quality gates; the sector method matrix reused unchanged from IID-0's `coverage/methodMatrix.ts`; capital
structure with net debt, lease treatment, minority interest, preference capital and the share-count guard;
one implementation per method family in design §A2 with formula id, version, inputs and assumptions; intrinsic
blend with INV-5 suppression and a 3×3 WACC × growth grid; dividend sustainability with the R-15 reconciliation
block; moat, risk, confidence and deterministic explanations; a payload validator; and golden assessments for the
three synthetic reference issuers. Derived metrics are **reused** from IID-0's `fundamentals/derive.ts` — not
re-implemented. No IPD call, no NP-04 read or write, no persisted artifact, no frozen sector engine touched.

| ID | Criterion | Status | Evidence (all in `ACCEPTANCE-MATRIX.md`) |
|---|---|---|---|
| AC-2.1 | Missing mandatory input ⇒ withheld method with a named `MissingReason`; never a substituted 0 | **PASS** | `assessment-valuation.test.ts`, `assessment-capital.test.ts` |
| AC-2.2 | Consolidated/standalone never mixed; scope recorded per period and in the payload | **PASS** | `assessment-periods.test.ts` (`excludedForScope: ['2026-03-31:STANDALONE']`) |
| AC-2.3 | YTD→discrete only when the arithmetic is sound; else `DERIVATION_NOT_SUPPORTED` | **PASS** | `assessment-periods.test.ts` (Q1 zero-baseline, Q4 refusal, TTM from four discrete quarters) |
| AC-2.4 | Per-share withheld on a share-count period mismatch | **PASS** | `assessment-capital.test.ts` (`SHARE_COUNT_PERIOD_MISMATCH`; enterprise figure retained) |
| AC-2.5 | Bank: no `DCF_FCFF` + stated reason; missing `NRR` withholds the method that requires it | **PASS** | `assessment-valuation.test.ts` |
| AC-2.6 | Net debt excludes restricted cash, includes lease liabilities; pre-116 flag | **PASS** (first clause structural — §B.J3 limits 2) | `assessment-capital.test.ts` (`PRE_116_FLAGGED`) |
| AC-2.7 | Sensitivity monotone in WACC and growth within the declared domain | **PASS** | `assessment-valuation.test.ts` (9 points, both directions) |
| AC-2.8 | `WIDE` moat requires ≥3 consecutive positive spread years **and** ≥2 dimensions | **PASS** | `assessment-moat.test.ts` (each condition removed independently) |
| AC-2.9 | Dividend verdict requires the corroboration block; divergence raises `DIVIDEND_SOURCE_CONFLICT` with both values visible | **PASS** | `assessment-dividends.test.ts` (CONSISTENT / DIVERGENT / NOT_COMPARABLE / sign contradiction) |
| AC-2.10 | MoS withheld on a stale or pre-cutoff price; unadjusted split-affected price refused, not adjusted | **PASS** | `assessment-price.test.ts` (four refusals + accepted cases) |
| AC-2.11 | Byte-identical payload across 3 orderings and 3 restarts | **PASS** | `assessment-engine.test.ts`; `golden-digests.json` |
| AC-2.12 | Every `evidence[]` entry referenced by ≥1 resolving path | **PASS** | `assessment-engine.test.ts` (includes a tampered payload that must be rejected) |
| AC-A1 | Banking assessment contains no `DCF_FCFF` and says why | **PASS** | `methodSelection.considered[DCF_FCFF].role = NOT_APPLICABLE` in `golden-bank.json` |
| AC-A2 | `intrinsic` is `null` unless every weighted method is present and applicable | **PASS** | `assessment-valuation.test.ts`, `assessment-capital.test.ts` |
| INV-1 … INV-6 | Observation, provenance, no-imputation, refusal-reason, aggregate-completeness and composition-time validation invariants | **PASS** | `assessment-engine.test.ts` (enumerating walk over every observation) + the per-block suites |

**Executed:** `tsc --noEmit` exit 0; **275/275** investment tests (80 IID-2 + 195 IID-0/IID-1 re-run);
**42/42** NP-12 regression tests; golden emission for three issuers stable across 3 orderings and 3 process
restarts.

**Delivered code:**

```
iips-platform/src/investment/assessment/
  types.ts policy.ts periods.ts capitalStructure.ts methods.ts intrinsic.ts margin.ts dividends.ts
  moat.ts risk.ts adequacy.ts confidence.ts explain.ts engine.ts view.ts index.ts
iips-platform/tests/investment/
  assessmentFixtures.ts assessment-periods.test.ts assessment-valuation.test.ts assessment-capital.test.ts
  assessment-price.test.ts assessment-dividends.test.ts assessment-moat.test.ts assessment-engine.test.ts
  assessment-view.test.ts helpers/assessmentRestart.ts
iips-platform/scripts/iid2-assessment-golden.ts
```

No frontend file, no route and no persisted artifact was added in this phase: IID-2 ends at a payload.

**Limits carried, not resolved:**

1. Dividend verdict for a bank is withheld (`NET_DEBT_TO_EBITDA_UNAVAILABLE`) because EBITDA is not a reported
   line item for that sector; a sector-specific leverage measure would be a `valuation-policy` revision.
2. Restricted cash is excluded from net debt **by construction** (the formula subtracts cash and cash equivalents
   plus liquid investments only, per R-4.1 / Schedule III), not by an evidenced subtraction: dataset schema v1 has
   no restricted-balance line item, so `components.restrictedCash` is `NOT_COMPUTABLE: NOT_REPORTED`. Adding that
   line item is an IID-0 contract amendment and was deliberately not made in this phase.
3. Dilution is an EPS-implied proxy (`DILUTION_PROXY` cap 0.98 + limitation line); ESOP/convertible dilution is
   not in schema v1.
4. `SOTP` has no implementation: segment data is not in schema v1, so R-5's segment test cannot run. Where a
   sector matrix lists it, it appears as `METHOD_NOT_IMPLEMENTED_IN_ENGINE_V1`.
5. Reference data is synthetic. No real issuer has been assessed, and **IID-2 does not advance R-16 sector
   coverage** (§B.K remains OPEN at 3 of 13 sectors, measured on synthetic fixtures).
6. No persistence, transport or UI: `assessCompany` returns a payload and `view.ts` is an evidence-only renderer.
   IID-3 (persistence / `GET`) and IID-6 (product surface) remain untouched.

## B.J4 IID-3 — acceptance criteria and actual status

**Implemented 2026-11-06** on branch `arena/e56fe593-iips-review-recovered`, on top of IID-0, IID-1 and IID-2.
**Published** as PR [#464](https://github.com/ramkivs/iips-review-recovered/pull/464), **merged** as `f08da40`
(feature commit `e627727`, twice merged with `origin/main`; CI runs `42096525519`, `42097430354` and `42098111372`
all pass) and **independently re-verified from fresh clones of the branch and of the merged `main`** — the same ten
points re-pass and `reportKey` plus both payload/input digests reproduce exactly, with only the store-assigned
`reportId` differing.
Evidence: `evidence/iid/IID-3-PERSISTENCE-READ-TRANSPORT-2026-11-06/` (the M-1 demonstration record with its ten
verification points, the three CLI run summaries, the acceptance matrix, the readiness summary and
`INDEPENDENT-VERIFICATION.md`). Operator procedure: `docs/OPERATOR_RUNBOOK.md` **§14** (the section was renumbered
from §13 when `origin/main` took that number for the owner-evidence-reset procedure; the content is unchanged).
Register: `docs/integration/IIPS_V3_IID_LIMITATION_AND_COVERAGE_REGISTER_2026-11-06.md`.

**Scope executed (roadmap §IID-3, tasks 1–7).** `assessmentComposition.ts` turns an IID-2
`CompanyAssessmentPayload` into canonical `ReportContent` without recomputing anything; `ScopeToken` and the closed
`ReportTypeRegistry` live in the platform; `investmentArtifacts.ts` binds chains to an **injected** NP-04
`ReportsPersistencePort` (no store construction, no SQLite, no filesystem); the operator CLI runs the documented
sequence and emits a machine-readable summary; `investment-transport.ts` serves two `GET`/`HEAD` routes with static
sanitized failures; and the thin assessment view renders identity, adequacy, evidence, missing values with reasons,
valuation/sensitivity, risk/dividend/moat, version history, the three clocks and the limitation disclosures. The
four identities of §B.A are kept distinct: `reportKey` is **stable-only** (the digests live in provenance), a
changed input appends a version to the same chain, and identical content writes nothing.

| ID | Criterion | Status | Evidence (all in `ACCEPTANCE-MATRIX.md`) |
|---|---|---|---|
| AC-3.1 | Scope token validated before any store call (empty / whitespace / malformed / unknown prefix / over-long; report-type binding) | **PASS** | `scope-token.test.ts`; `investment-artifacts.test.ts` (zero port calls); `investment-transport.test.ts` (400 before owner/port) |
| AC-3.2 | Versions contiguous and chain-valid; scope-drifted or corrupted chain rejected **on read** | **PASS** | `investment-artifacts.test.ts` (drift, corruption, duplicate head); M-1 point 8 |
| AC-3.3 | Unchanged re-run writes nothing and reports `UNCHANGED` | **PASS** | `investment-artifacts.test.ts`; CLI test (row count unchanged); M-1 point 4 |
| AC-3.4 | Stored `canonicalPayload` byte-identical after further appends | **PASS** | `investment-artifacts.test.ts` (v1 digest + payload after v2/v3); M-1 point 6 (byte length, separate process) |
| AC-3.5 | No store construction or SQLite import; port injected | **PASS** | `investment-artifacts.test.ts` (module-graph source scan + boundary-shape refusal) |
| AC-3.6 | Unresolvable boundary ⇒ static 503 on every route, no substitute store | **PASS** | `investment-transport.test.ts` (exact body); CLI test (no database created); M-1 point 9 |
| AC-3.7 | No mutating method on any investment route | **PASS** | route-table test; 405 before owner/store; view test (no decision affordance); M-1 point 10 |
| AC-3.8 | No partition literal, owner pair, path, SQL or stack trace in any response or DOM node | **PASS** | `assertSanitized` on every body; client test; view test; M-1 sanitization sweep (0 leaks) |

**M-1.** One **synthetic** issuer (`IN:EQISIN:IN0000000201`, resolved through the real IID-1 resolver) is
assessed, composed, persisted into a **new isolated** scope, read back **in a separate process**, re-run with no
write, versioned when its dataset changed, with version 1 byte-identical afterwards; both versions validate as one
chain; a tampered copy of the store is refused; the boundary-unavailable path answers the documented static 503;
and no mutating route exists. All ten points pass, and `m1-demonstration.test.ts` re-runs the demonstration so the
record cannot drift.

**Limits recorded by this phase (all in the register).** `L-010` chains are located by a bounded head scan (the
boundary exposes no find-by-chain operation); `L-011` two scope namespaces coexist (`co:`/`hd:`/`hc:`/`icr:` chain
scope vs the payload's `subjectScope`); `L-012` the store-internal `chainId` is not surfaced (the chain root
`reportId` stands in); `L-013` idempotency is decided against the chain head only; `L-014` content and input
identity include the assessment timestamp; `L-015` two chain heads for one scope are refused, not merged; `L-016`
the NP-04 pin prose and the manifest pins disagree (reported, not changed). **No IID-0/IID-1/IID-2 limitation was
closed**: `L-001` … `L-009` remain `OPEN` and every response carries them.

**Not done.** No real issuer was assessed — M-1 is a persistence demonstration on synthetic reference data
(`L-004`, `L-009`); no real-issuer leg was attempted because no approved dataset exists in the local ingestion path
and downloading or scraping exchange data is out of scope. IID-4, IID-5 and IID-6 were not started, no frozen
sector engine was touched, no existing NP-04 artifact was modified or recreated, and no pin was changed.

## B.J5 IID-4 — acceptance criteria and actual status

**Implemented 2026-11-06** on top of IID-0 … IID-3, without modifying any of them except by **extension**
(`investment-artifacts.ts` gained a shared write path and a disposition entry point; the scope-token registry gained
an admissible-prefix list for `investment.holding-disposition`; nothing was removed or renumbered).

**Scope executed (roadmap §IID-4, tasks 1–8).** The disposition engine lives in
`iips-platform/src/investment/disposition/` (`types`, `policy`, `limits`, `subject`, `gates`, `verbs`,
`portfolioImplication`, `rationale`, `engine`); composition and records live in
`frontend/server/investment/` (`dispositionComposition`, `dispositionService`, `portfolioContext`,
`disposition-transport`); the operator path is `cli/disposition-demonstration.ts`. Persistence is the **existing**
NP-04 mechanism through the **existing** IPD adapter: no new store, no SQLite in IRR, no bypass. The read surface
adds two routes (a portfolio's dispositions, one holding's disposition) plus a candidate route, all GET/HEAD.

| ID | Criterion | Status | Evidence |
|---|---|---|---|
| AC-4.1 | A verb exists for every assessable subject, with a table-driven evidence matrix | **PASS** — 31 table rows, boundaries at 15 %, −5 %, −10 %, −25 % | `disposition-matrix.test.ts` |
| AC-4.2 | No exposure-increasing verb on PARTIAL evidence; WATCH is the PARTIAL candidate state | **PASS** — asserted over every PARTIAL row, plus a 60 %-discount case | `disposition-matrix.test.ts` |
| AC-4.3 | Corrected subject model: `HELD` has a position key, `CANDIDATE` has none and `quantities: NOT_APPLICABLE`; `hd:`/`hc:` scopes agree with the subject kind | **PASS** | `disposition-subject.test.ts`, `disposition-composition.test.ts` |
| AC-4.4 | Portfolio context reused, not re-derived; unmeasured weight never zero; sector reference labelled and non-governing | **PASS** | `disposition-portfolio.test.ts`, `portfolio-context.test.ts` |
| AC-4.5 | Versioned, effective-dated limits; ACCUMULATE→RETAIN and INITIATE→WATCH caps named; caps downward-only | **PASS** | `disposition-limits.test.ts` |
| AC-4.6 | Rationale with evidence, counter-arguments and falsifiers; every citation resolves | **PASS** — closure enforced in the engine, not only in a test | `disposition-rationale.test.ts` |
| AC-4.7 | No order, quantity, price, timing or brokerage anywhere in the payload | **PASS** — structural key/prose walk, plus a demonstration scan | `disposition-rationale.test.ts`, demonstration point 7 |
| AC-4.8 | `INVESTMENT_ASSESSMENT` semantics, `notAnInstruction`, no band for AVOID/WATCH | **PASS** | `disposition-matrix.test.ts`, `disposition-rationale.test.ts` |
| AC-4.9 | Limits provenance (`SYSTEM_DEFAULT` vs `OPERATOR_CONFIG`), fail-closed on an unreadable policy | **PASS** | `disposition-limits.test.ts`, `disposition-records.test.ts` |
| AC-4.10 | Determinism, stable chain identity, composer-side idempotency | **PASS** | `disposition-rationale.test.ts`, `disposition-records.test.ts`, demonstration points 1–4 |

**The ten additional scenarios.** Multi-security issuer exposure; missing/stale assessment (refusal:
`SUBJECT_ASSESSMENT_MISMATCH`, invariance refusal `ASSESSMENT_INVALID`); unresolved and out-of-scope holdings;
G-1 vs G-3 ordering (first failure decides, later gates `SKIP`); G-1 vs G-3 sector differences via the labelled
sector reference; synthetic evidence labelling end to end; limits-policy version change; idempotency and versioning;
chain integrity including tamper refusal; and the `L-010`/`L-012`/`L-013`/`L-015` constraints with `L-014`
preservation (clock-only re-run appends with an unchanged input digest).

**Independent verification.** The disposition surface was verified from a fresh clone of the branch: platform and
frontend suites green from a clean checkout, the demonstration's eight points pass, and the stored payload digests
reproduce. Details in `evidence/iid/IID-4-HOLDING-DISPOSITION-2026-11-06/INDEPENDENT-VERIFICATION.md`.

**Limitations opened.** Eleven (`L-017` … `L-027`). The ones a reader must know before using the output:
portfolio context is a snapshot and not a risk model (`L-017`); unresolved holdings understate exposures (`L-018`);
the default caps are placeholders, not the operator's policy (`L-019`); partial sector coverage bounds the sector cap
(`L-022`); and `L-014` still applies, so a clock-only refresh is a new version (`L-026`).

**Operator procedure.** `docs/OPERATOR_RUNBOOK.md` **§15**.

---

## B.K R-16 sector coverage — still outstanding

| ID | Criterion | Status |
|---|---|---|
| C-16.1 | All 13 sectors measured against real filings for ≥2 issuers × 5 years | **OPEN** (3 of 13 measured on synthetic fixtures) |
| C-16.2 | Per-sector tag coverage published, with unmapped tags listed | **OPEN** (mechanism exists; only Technology has XBRL-tag evidence) |
| C-16.3 | Per-method availability published per sector with withheld reasons | mechanism **DONE** (IID-0), sector population **OPEN** |
| C-16.4 | Every operating-metric gap that withholds a primary method recorded as an operator task | **OPEN** |
| C-16.5 | Coverage report schema-validated and reproduced byte-identically from the same inputs | mechanism **DONE** (deterministic JSON), full-population run **OPEN** |

`outstandingSectors` in the generated report names the ten sectors with no measurement. That list is the
honest state of R-16, not a failure of IID-0.

## B.L Explicitly not started

**IID-5 (change intelligence / IID-03 / ★M-2) — NOT STARTED.** **IID-6 (product surface / ★M-3) — NOT STARTED.**
Neither has a line of implementation, a stored artifact, a route or a UI. In particular IID-4 did **not** begin
change comparison, did **not** build the product surface, and did **not** create a scheduled refresh: the disposition
surface is engine + persistence integration + read routes only.

IID-4 created **new isolated** NP-04 databases in temporary directories for its tests and its demonstration and
wrote nothing to any pre-existing Portfolio Summary or Executive report; no pre-existing artifact was read,
modified or recreated; the Q-1/NP-04 probes were not repeated; no frozen sector engine file was modified; no
dependency pin was changed; and the IPD persistence implementation was not touched (the disposition surface uses the
existing adapter and adds no store).


### B.M. Cross-workstream dependency reconciliation (`2026-11-06`; documentation only)

This append-only overlay preserves B.J2–B.L and the cumulative L-001–L-016 register. See tracker §16.261 /
CV-CORR-241 and `CONSOLIDATED-GATE4-HOLDINGS-IDENTITY-PA-DECISION-PAPER-2026-11-06.md`, §§5–7.
Remote baseline `80737d0…`: IID-1/#456 `bcc022ed…`, IID-2/#461 `34c8b39e…`, IID-3/#464 `f08da401…`
and independent publication #467 `95b95cfe…` are merged, not merely proposals or unmerged implementations.
The #456 title's older unmerged-foundations phrase is not current status. No open implementation PR at census;
no claim is made about unpublished local drafts. IID-4, IID-5, IID-6 remain **NOT STARTED**, M-2/M-3 not delivered.

Recorded IID tests and synthetic M-1 qualify only their evidenced scope, not a real issuer, real 68-row Dhan
coverage, holdings writes, full product surface or R-16 completion. R-16 remains **3/13 synthetic sectors**,
10 outstanding; the 2 issuers × 5 years real-data leg is outstanding. **No L-001–L-016 closure**, no dependency
pin change, no scraping/data generation, no new IID code or phase implementation authorized by this reconciliation.
L-016's NP-04 prose/pin discrepancy remains explicit pending source/contract reconciliation; Q-1 need not be
repeated without a changed boundary. Accepted design answers remain settled; this overlay invents no new PA gate.

The separate holdings lane still needs genuine Dhan ISIN+Exchange (A-5), explicitly authorized D05 A-6, then A-7;
D01–D06, all four Gate 4 decisions, host qualification and operation-specific admission remain unresolved.
W-1 remains hard-false; IID persistence is not a holdings write credential. Completed evidence retention/clearing
is preserved with verified recovery-copy/restore-resurrection limits. No concurrent IID work is superseded.

**Addendum (2026-11-06, later the same day) — IID-4 implemented; this overlay's status sentence is superseded in
part.** IID-4 (holding disposition / IID-02) is now implemented, tested and published (§B.J5): the disposition engine,
its composition, its `hd:`/`hc:` persistence integration and its GET-only read routes exist. **IID-5 and IID-6 remain
NOT STARTED**, M-2/M-3 are not delivered, and none of this record's other qualifications is lifted: R-16 remains 3/13
synthetic sectors, no real issuer has been assessed or dispositioned, no holdings write credential follows from IID
persistence, the holdings lane (A-5/A-6/A-7, D01–D06, Gate 4) is untouched, `L-001`–`L-016` remain open, no pin was
changed, and `L-016`'s discrepancy is still explicit. The eleven further entries (`L-017`–`L-027`) record what IID-4
cannot do; they add to the register and replace nothing in it.

### B.N. IID-5 — historical change intelligence implemented (`2026-11-06`; implementation record)

This overlay is append-only. §B.L is preserved verbatim; the sentence in it that reads *"IID-5 … NOT STARTED"* is
superseded for **IID-5 only**, and **IID-6 remains NOT STARTED**. The implementation record is
`IIPS_V3_IID5_HISTORICAL_CHANGE_INTELLIGENCE_2026-11-06.md`; the evidence bundle is
`evidence/integration/iid5-historical-change-intelligence-2026-11-06/`.

**Baseline.** `ffb80ce` (PR #478 merge on `main`). The phase was built directly on it; no dependency pin, no IPD
source file, no frozen engine file and no historical artifact was modified.

**What exists now.** A clock-free substantive identity for assessments and dispositions (both closed grammars from
the L-014 decision, plus the O-9 member inventory); versioning decided on that identity, so a clock-only re-run
returns `CLOCK_ONLY_UNCHANGED` and writes nothing while `payloadDigest` keeps its byte-integrity job unchanged; a
declared semantic dimension map with eight categories; `materiality-policy/1.0.0`; a 2×2 attribution that degrades to
`UNAVAILABLE` rather than estimating; read-time reproduction of both digests from stored bytes; a closed review-trigger
set expressed as questions; durable boundary reports on the pre-existing `icr:` scope via the existing record path;
coverage and reconciliation over consecutive pairs; and two GET/HEAD read routes.

**What it does not do.** No IID-6 surface, no new persistence, no rewritten history, no re-executed old model, no
trading or order concept, no invented model build identity for historical versions. `L-001`–`L-013` and
`L-015`–`L-027` are untouched; `L-014` is `RESOLVED`; `L-028` and `L-029` record what change intelligence cannot do.

**Verified.** `tsc -p tsconfig.investment-server.json --noEmit` clean; `vitest run server/investment` **189 passed /
13 files**, of which **77 are new IID-5 tests**. The L-014 reference digests (`08ea8d4a…`, `34240407…`) reproduce
exactly as constants. Two legacy assertions were updated rather than worked around, because the decision changed the
behaviour they pinned: the IID-4 "a re-run at a new clock appends" test now asserts `CLOCK_ONLY_UNCHANGED`, and the
`INPUT_CHANGED_CONTENT_IDENTICAL` fixture now moves the substantive input identity.

**Not delivered, unchanged.** M-2 as a *scheduled* capability is delivered only as an on-demand read plus an
operator-invoked reconciliation; no scheduler exists. R-16 remains 3/13 synthetic sectors; no real issuer has been
assessed, dispositioned or compared. The holdings lane (A-5/A-6/A-7, D01–D06, Gate 4) is untouched, and IID
persistence still confers no holdings-write credential.

### B.O. IID-6 — product surface implemented (`2026-11-06`; implementation record)

This overlay is append-only. §B.L, §B.J5 and §B.N are preserved verbatim; the sentences in them that read
*"IID-6 remains NOT STARTED"* are superseded for **IID-6 only**. The evidence bundle is
`evidence/iid/IID-6-PRODUCT-SURFACE-2026-11-06/`.

**Baseline.** `83f4511e2ebac9d42c7f30f5798e8356c7b23edf` (PR #480, the IID-5 merge on `main`).

**What exists now.** The read-only product surface that joins the three delivered capabilities:
`/investment/company/:issuerId` promoted into the full assessment page (fundamentals with per-value absence reasons,
valuation and sensitivity, confidence components with the caps applied, risk taxonomy, dividends, moat, assumptions
with discount-rate components and method-specific assumptions, evidence/provenance/freshness, version history);
`DispositionPanel` for a held position or a candidate, including the withheld state with its reasons and unmet inputs;
`ChangeTimeline` with both versions' `dataAsOf`/`knownAsOf`/model/policy/dataset side by side, all eight categories,
materiality and direction as words, review triggers and focus questions, attribution as `UNAVAILABLE` where that is
the truth, and boundary coverage with reconciliation named as an **operator** action; `/investment/coverage` (the
IID-1 read model at the IID-6 path, `/identity-coverage` retained as an alias) with dataset freshness and a boundary
explanation; a candidate route reachable without a portfolio; portfolio-detail integration with per-holding
disposition and links; and a sector-reference disclosure block that is structurally separate from the assessment.

**Reuse, and what that means.** No new backend contract, no new engine, no new comparator, no new persistence adapter.
The existing `CompanyAssessmentPage` and `InvestmentCoveragePage` were promoted rather than rebuilt, and the existing
IID-2/IID-3/IID-4/IID-5 transports were consumed as they are. Two GET-only client modules were added
(`src/api/investmentDisposition.ts`, `src/api/investmentChanges.ts`); five components and one copy module were added
under `src/features/investment/`. The single server edit adds four facts to the **existing** portfolio disposition
list projection (`confidence`, `horizon`, `withheld`, `issuerId`), because a portfolio row cannot be rendered without
them and deriving an issuer id from an ISIN in the browser would be an invented mapping.

**What it does not do.** No write, save, generate, record or reconcile control on any surface; no trade, order,
quantity-to-trade or price-to-trade; no new persistence, store, table, journal or cache; no IPD change (and no change
to `UserPortfolioView`); no `iips-platform/` edit of any kind, including `src/sector-engines/`; no new dependency; no
exchange-domain dependency; no production, multi-user or auth scope; no IPO-screening dependency.

**Acceptance.** AC-6.1 … AC-6.7 and AC-X1 … AC-X7 are mapped to implementing files and to the tests that fail on
regression in `evidence/iid/IID-6-PRODUCT-SURFACE-2026-11-06/requirement-matrix.md`. The surface adds **79 frontend
tests** across seven files (546 passed / 1 skipped in `src`), and two server assertions on the extended list
projection (199 passed in `server/investment`); `npm run typecheck` is clean.

**Corrections.** The coverage client's `assertReport` recursion (a real IID-1 defect: a valid report could not
render) is fixed and pinned; two bare-dash placeholders written during this phase were replaced with
`not available — <reason>`; and the IID-3 "no decision affordance" assertion was rewritten rather than weakened,
because the phase exists to render dispositions. Details: `corrections.md` in the bundle, and §10 of the limitation
register.

**Not delivered, unchanged.** M-3 as a *product* is delivered as a read-only surface over synthetic data; R-16 remains
3 of 13 sectors; no real issuer has been assessed, dispositioned or compared; no scheduler exists, so review dates and
boundary reconciliation remain operator concerns; the holdings lane (A-5/A-6/A-7, D01–D06, Gate 4) is untouched.

### B.P. IID formal closure (`2026-11-06`; documentation and evidence reconciliation only)

This overlay is append-only. §B.J … §B.O are preserved verbatim; where they still say a phase was "not started", the
supersession index in the closure record (§10) maps each such sentence to the overlay that supersedes it. No historical
sentence was rewritten.

**Determination.** **IID-0 … IID-6 are implementation-complete**, each merged on `main` with an acceptance matrix and an
evidence bundle. The authoritative reconciliation is
`docs/integration/IIPS_V3_IID_FORMAL_CLOSURE_2026-11-06.md`; its evidence bundle is
`evidence/iid/IID-CLOSURE-2026-11-06/`; the phase index is now `evidence/iid/README.md`.

**AC-X1 (test suites green + typecheck clean) — PASS, satisfied by explicitly referenced prior evidence, qualified.**
`frontend` is direct at the phase's own merge (`14de785`: typecheck clean, 546 passed / 1 skipped in `src`, 199 in
`server/investment`, fresh clone; CI pass on PR #481). `iips-platform` is referenced: `tests/investment` **377/377** and
`tsc --noEmit` **clean** at `bc0de0e` (IID-4 post-merge verification), and the platform tree is **byte-identical** at the
IID-6 head (`git diff --stat bc0de0e..HEAD -- iips-platform/` → empty; IID-5 and IID-6 changed no platform file);
`tests/regression` **651/651** at `f08da40` with the directory unchanged since and no regression test referencing
investment code; in-src tests covered by the **648/648** standard-command record at `7524f18`, files and
non-investment imports unchanged. **No platform suite was re-run during IID-6 or during closure, and none is claimed.**
The literal `npm test` command has never been executed at an IID head — that is qualification Q-1, stated rather than
smoothed.

**AC-X2 (zero sockets opened during a full assess → persist → read cycle) — OPEN.** The gate requires a *test* that
asserts the count. No such test, trace or recorded counter exists anywhere in the repository; the M-1 demonstration's
ten points do not include one. The investment code paths contain no socket construction and no runtime network import,
and IID-6 added no network path — architectural evidence, not a measurement. The criterion was OPEN before IID-6 and
remains OPEN. The exact missing artefact is specified in the closure record §6.3.

**AC-X3 … AC-X7 (roadmap numbering) — PASS**, with AC-X7 by referenced prior evidence (IID-3 §4 / M-1 points 3, 6, 7, 8;
IID-4 post-merge §3); IID-6 writes no artifact. **AC-X6 is a qualified PASS**: no dataset is committed and every input
fixture is small (`iips-platform/tests/investment/fixtures/` = 37,433 B total, largest file 4,100 B), but one committed
**evidence golden** — `evidence/iid/IID-2-COMPANY-ASSESSMENT-2026-11-06/golden-tech.json`, 109,948 B — exceeds the gate's
100 KiB *fixture* bound. Recorded as gap G-8 in the closure record rather than described as compliant. Numbering divergence between the design's §6.8 gate table and this
roadmap's §3 table is reconciled by meaning in closure §4 — neither table is renumbered.

**Limitations.** `L-001` … `L-029` are unchanged: no identifier, meaning, status or number moved. Phase completion
closes no limitation, and this closure closes none. `L-014` remains `RESOLVED` as recorded by §B.N.

**What closure is not.** Not production acceptance, admission or release; not real-issuer validation (`L-009`); not
R-16 sector coverage (still 3/13, `L-001`); no scheduling capability; no Windows host evidence; no trade execution,
brokerage integration or multi-user/auth scope. Nothing in §B.P begins a future workstream.

---

### B.Q. IID remaining acceptance evidence — AC-X2 and AC-X6 (`2026-11-06`; verification and evidence only)

Append-only overlay. §B.P is preserved verbatim; where it still says AC-X2 is `OPEN` and AC-X6 is a *qualified* PASS,
this section supersedes those two sentences and nothing else. Reconciled head: `aaf1f0c` (PR #483 merge). No product
code, contract, pin or test from any IID phase was changed; four files were added, all of them verification
scaffolding.

**AC-X2 (zero sockets opened during a full ingest-free assess → persist → read cycle) — PASS, on runtime evidence.**
The scope is the design's own, not a reading of the one-line gate: §I.2 rule 2 says *"AC-X2 is 'zero external network
connections'. Loopback … is permitted … What is prohibited is any outbound connection to a non-loopback host, and any
exchange-host URL … Verified by a static module-graph scan in IID-0 and by **socket-level assertion once a transport
exists**"*, and §B.I.3 above says the same. The assertion now exists:

- `frontend/server/investment/demo/zeroSocketProbe.ts` — instruments all 22 Node APIs that can start an outbound
  connection (`net`, `net.Socket.prototype`, `tls`, `http(s)`, the `dns` family and `dns.promises`, `dgram`,
  `globalThis.fetch`), classifies each attempt (LOOPBACK / EXTERNAL / LISTEN / IPC / LOCAL_SOCKET / UNRESOLVED),
  **refuses** an external destination instead of connecting, and censuses `/proc/self/fd` socket descriptors before and
  after the cycle as an independent second layer.
- `frontend/server/investment/zero-socket.test.ts` — the gate as a test: analysis → persistence → read through the
  service → read through the HTTP-shape transport handler, asserting four completed steps and zero external attempts.
- `frontend/server/investment/zero-socket-control.test.ts` — the negative control that makes the zero meaningful:
  seven external attempts refused (including one through a reference captured before installation) and a real loopback
  round trip permitted and recorded.
- `frontend/server/investment/cli/zero-socket-cycle.ts` — the same cycle in plain Node, split across two processes.

Result: **0 external attempts, 0 DNS calls, 0 `http(s)` requests, 0 new socket descriptors**, in three executions across
two processes, while the cycle wrote version 1, read the chain back through both read paths, and returned a 66,726 B
payload (transport `HEAD`/`GET` 200, `X-Investment-Artifact-Version: 1`). Whole `frontend` suite at the same head: 142
files passed / 1 skipped, 1813 tests passed / 1 skipped; both typechecks clean. Evidence:
`evidence/iid/IID-AC-X2-ZERO-SOCKET-2026-11-06/` (`AC-X2-RUNTIME-EVIDENCE.md`; four JSON records; verbatim
`commands-and-outputs.txt`). Honest limit recorded there: no syscall trace was possible in this environment
(`strace`, `ltrace`, `bpftrace` absent), so the measurement is Node-level instrumentation plus the descriptor census, and
the log names that rather than implying a kernel trace.

**AC-X6 (dataset and artifacts external to git; committed fixtures each <100 KB) — PASS; G-8 closed as not a breach.**
The bound belongs to a data *class*: design §I.2 rule 3 calls class (b) *"committed fixtures — synthetic or
public-domain extracts, each < 100 KB, no PII"* and class (c) *"test evidence — sanitized summaries …"*, and §B.I.4
assigns them locations — (b) to `iips-platform/tests/investment/fixtures/` ("<100 KB total"), (c) to `evidence/iid/**`
with no size bound. `golden-tech.json` (109,948 B) is class (c), so the fixture bound never applied to it. Re-measured at
`aaf1f0c`: the IID fixture corpus is 37,433 B with the largest file at 7,929 B, the regression fixture corpus is
61,539 B, and **no file under any committed `fixtures/` directory exceeds 100 KB** (largest 42,478 B). The file was not
shrunk or moved. One note for a future revision of the design: class (c) is *described* as "summaries" and a golden
expected-payload dump is broader than that — recorded, not argued away. Evidence:
`evidence/iid/IID-AC-X2-ZERO-SOCKET-2026-11-06/AC-X6-G8-DETERMINATION.md`.

**Everything else stands.** `L-001` … `L-029` are unchanged (identical identifiers, meanings, statuses and order;
`L-014` remains `RESOLVED` by §B.N). AC-X1 stays a qualified PASS with Q-1…Q-4, and AC-2.6, AC-2.9 and AC-4.7 stay
qualified. AC-X3, AC-X4, AC-X5 and AC-X7 are unchanged. No criterion was promoted without evidence in this section, and
no limitation was closed by it.

---

# PART C — Operating authority amendment (authoritative, 2026-11-15)

**Governing document:** `IID-PA-01-PERSONAL-USE-OPERATING-AUTHORITY-2026-11-15.md`.

**PART C wins on any conflict with Part A or Part B about who may authorize a local operation.** Parts A
and B remain the authority for architecture, contracts, method enablement and technical acceptance
criteria; they are not rewritten.

The application is personal, single-user, local Windows and non-production. **The owner is its sole
operational authority.** Dataset installation and replacement, runtime configuration, identity
provisioning, local testing, backup/restore and routine verification are ordinary owner-directed
operations. They require no committee, no acceptance authority, no governance approval and no
owner-adjudication process.

What replaces approval is engineering: preserve data before a destructive change; verify the backup;
verify candidate identity and digests; use supported application mechanisms; verify the result through
the product's own readers; roll back on failure; record the operation concisely. A safeguard is kept
only if it addresses a demonstrable technical risk.

**Phase acceptance is unchanged where it is technical.** AC-X1…AC-X7 (§3) are engineering checks —
tests green, typecheck clean, no sockets, no unpinned dependency, no sector-engine edits, no second
store, artifacts external to git, chain validation on write and read. They stay. What is withdrawn is
any reading of them, or of the B.J* acceptance tables, as requiring a second human authority for a
local act.

**Removed as gates:** O1 (identity population decision), O3 as a recurring admission gate, O5/O10 as
preconditions, R-4 formal adjudication, "installation NOT AUTHORIZED", and the prohibition on
reinstalling a dataset or republishing identity. PA-01 §3 enumerates each with its location.

**Preserved:** IRR/IPD write boundaries, source provenance and missing-value refusal, deterministic
identity and digest integrity, backup/recovery, honest evidence, and the exclusion of production,
SaaS, multi-user and commercial use. No PR is merged without explicit instruction.

**Stage 1–6 is adopted as the working sequence** by this amendment; no separate owner acceptance of the
track is required. Stage 5's IPD binding and IPC peer remain genuine technical dependencies — a missing
dependency is a real blocker, an approval ceremony is not.
## C.1 NP-04 first Infosys persistence — COMPLETE (operator-reported, 2026-11-15)

The owner executed `IID-NP04-PERSISTENCE-PREPARATION-2026-11-15.md` §§4A–4E on the Windows local
environment. All five sections are operator-reported PASS. The first Infosys assessment version is
persisted in `H:\IIPS\runtime\np04\reports.sqlite`, report ID
`6b6e2316-d958-4187-9700-c47984a9a10a`, artifact version 1, payload digest
`f80c25de6025aa6e38f64b6b303d78b4a5657ef39a44c863c625b0041f683084`, input digest
`sha256:b7086ae2695e36ef0ea68a9a1f768a96ee2990ebca14520b0a533795b3508f99`, dataset
`sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b`.
Original records preserved: 2; new Infosys record: 1; final rows/chains: 3/3; final rows SHA-256
`34443b9bdc840531c588fe25270a35f90d51d10e573c3ce26eedcdcbfc629d95`.

Arena did not access the Windows evidence directory or database. Full operator-reported record,
evidence-access boundary and preservation proof:
`IID-NP04-FIRST-INFOSYS-PERSISTENCE-COMPLETION-2026-11-15.md`; tracker §16.284.

This completes NP-04 first Infosys persistence and supplies IID-01 company-assessment persistence
evidence. It does **not** complete IID-03 change comparison, IPD binding/IPC, browser acceptance, or
overall IID readiness. **Overall IID readiness remains NOT READY.** Do not repeat the mint.

## C.2 Next adopted operational activity — Stage 5 end-to-end integration

The next stage remains **Stage 5 — end-to-end integration** (11 November baseline §21, adopted by
PA-01; Stage 4 record §11): holdings → identity → dataset → assessment → disposition, and
watchlist/finance disclosure, as one loop on the host. The hard external prerequisite for the
portfolio loop is **IPD active binding provisioning/verification (D5) plus the IPC peer/live
portfolio read (D6)**. IRR cannot provision or assert the IPD binding; the operator may set
`IIPS_G3_IPC_BINDING_PROVISIONED=true` only after IPD confirms, and must verify an actual portfolio
read. Readiness `--strict` exit 0 is necessary but not sufficient: it does not probe Windows pipe
liveness or browser behaviour.

Remaining non-IPD Stage 5 evidence includes host readiness/served captures, F-3 carrier if watchlists
are exercised, the remaining Marico/KEC v1 mints if the Stage 5 three-issuer scope is pursued, a
second comparable version where change intelligence is exercised, and then P6-B/D10 real browser
acceptance. Exact owners, prerequisites and closure evidence are tabulated in the completion record
§9. No Stage 6 work, IPD implementation, PR merge, or new roadmap activity is authorized by this
amendment.


## C.3 O1 identity governance — DECIDED (2026-11-16)

`O1` is decided and recorded once: `IID-O1-IDENTITY-GOVERNANCE-PA-DECISION-2026-11-16.md`; tracker
§16.287 (§16.285 on the IID branch; renumbered at the reconciliation with `main`, 2026-11-17). The initial governed issuer population is **Infosys Limited, Marico Limited and KEC
International Limited**, supported by the admitted identity records of the three `O3` bundles; inclusion
implies **no financial qualification**; **Ramki** is the sole owner for eligibility and additions; **IRR**
maintains the identity records and **IPD** retains its identity approval enforcement.

Two clarifications so this is not over-read:

- `IID-PA-01` §3 `G-3` had already removed `O1` as a gate. **Nothing here becomes a gate and nothing was
  blocked on it.** The record states the decision; it unblocks no work.
- No downstream status moves. **Overall IID readiness remains NOT READY.** D4/D5/D6, IID-03 change
  comparison, browser acceptance, the Stage 4 data residuals and Stage 5's end-to-end loop are unchanged,
  and the next adopted operational activity is still **Stage 5** (§C.2). No Stage 6 work, no IPD
  implementation, no PR merge and no new roadmap activity is authorized by this amendment.

## C.4 Stage 5 — IRR IPC v2 read channel + R-1 contribution ledger MERGED to `main` (2026-11-21)

The first Stage 5 code change on the IRR side is on authoritative `main`: PR **#606**, merge commit
**`a6df94ff18641789f67de662c6fc72d224479869`** (parents `4c421b8b…` main, `462e3469…` implementation),
merged 2026-11-21T18:42:14Z under the normal PR process with both GitHub workflows green on the PR head
(`Typecheck · Test · Build`, `Windows runner · SQLite lifecycle · local IPC · child-process restart`).

What it is: IRR now speaks the IPD D03 **v2 read channel** (`v = 2`, closed read set
`portfolio.list|get|revisions`, response version must equal request version, v2 writes refused before
encoding) from exactly the Stage 5 read ports — the GET user-portfolio route and the two investment
holdings providers — and carries IPD's validated contribution rows on the additive, read-only
`G2PortfolioView.contributionLedger` (**R-1**, PA/PO approved; row-by-row mirror of IPD
`contributionsValidated`, any non-conforming row refuses the whole view). v1 is unchanged for every other
consumer (personal write routes, broker-import save adapter, W11 capture). IPD, schemas, ownership,
the IPC wire contract, mutation permissions and the dependency pin (`1ce6a829…`) are unchanged.

Why it matters for Stage 5: the approved S1→D02 read-only relationship is dispatched by IPD **only** on
`v = 2` (record `d22f156` F-1); before this change the Stage 5 detail read was refused by IRR's own DR-4r
rule under v2 for every real portfolio (proposal `3719820` B-1). Both are now closed on the IRR side.

Evidence of record: `IID-STAGE-5-IRR-CONSUMER-COMPATIBILITY-VERIFICATION-2026-11-21.md` (979c1c6),
`IID-STAGE-5-IPD-RESPONSE-CONTRACT-VERIFICATION-2026-11-21.md` (d22f156, COMPATIBILITY CONFIRMED),
`IID-STAGE-5-IRR-IPC-V2-ADOPTION-PROPOSAL-2026-11-21.md` (3719820, R-1 approved),
`IID-STAGE-5-IRR-IPC-V2-R1-IMPLEMENTATION-RECORD-2026-11-21.md` (§7 merge receipt). Verification
recorded there: full IRR suite 3295/3295; real IPD `main@4716d0bc` dispatcher+store harness 13/13 in
both IPD env modes plus the v1 control 6/6; tracker §16.308.

**What did not move.** Overall IID readiness remains **NOT READY**. D5 (IPD active binding on the host)
and D6 (live portfolio read on the host) are still the hard external prerequisites and are
operator-owned; nothing here is host evidence. The next operational activity is still Stage 5 (§C.2):
the host prerequisites are enumerated in the implementation record §9. No Stage 6 work, no IPD change,
no pin advance and no Windows host provisioning is authorized by this amendment.

## C.5 Stage 5 — receipt verified; D5/D6 Windows execution handoff prepared (2026-11-21)

The §C.4 receipt is on `main`: PR **#607**, merge commit **`9d7b4a49ff3f843244c5a3cea1b8e758aecbbdb0`**
(parents `a6df94ff…` + `9e24499a…`, 2026-11-21T18:53:09Z), four documentation files and nothing else;
pin `1ce6a829…` unchanged. Records reconciled against the evidence: IPD S1→D02 is merged in IPD
`main@4716d0bc` and dispatched on `v = 2` only (`d22f156` F-1); IRR's v2 consumer and R-1 are merged at
`a6df94ff…`; compatibility (`979c1c6`, `d22f156`, 12 captured frames) and integration evidence (full suite
3295/3295, real-dispatcher harness 13/13 + control 6/6, artifacts under `docs/integration/artifacts/`) are
preserved on `main`; the implementation record §9 item 1 is closed, items 2–6 remain.

The next operational milestone is **D5 + D6 on the Windows host**, and the execution order for it is
`IID-STAGE-5-D5-D6-WINDOWS-EXECUTION-HANDOFF-2026-11-21.md`: IPD confirms the ACTIVE S1 binding (D5,
IPD-owned); the operator then declares `IIPS_G3_IPC_BINDING_PROVISIONED=true` and sets
`IIPS_G2_IPC_ENDPOINT` to the confirmed named pipe; the transport's GET list/detail/revisions, identity
coverage and holdings-identity routes are captured over v2 against IPD's actually persisted holdings
(D6); the existing W11 capture CLI performs the independent second-process read-back; agreement on
`portfolioId`, `revision`, `provenanceDigest` and holdings count across transport, capture and IPD's own
record is the criterion. The handoff reuses the Stage 4 host procedure's conventions, exercises no write
route, creates no script and changes no configuration beyond those two variables.

**What did not move.** Overall IID readiness remains **NOT READY**. D5/D6 are not closed by this
amendment; nothing here is host evidence. Stage 5 acceptance remains subject to the outstanding operational
evidence in NP-04 record §9.3 (F-3 carrier if watchlists, Marico/KEC mints, second comparable version,
P6-B/D10 browser acceptance). No Stage 6 work, no IPD change, no pin advance and no Windows host
provisioning is authorized by this amendment.

## C.6 Stage 5 — D5 CONFIRMED and D6 DEMONSTRATED on the Windows host (operator-reported, 2026-11-22)

The §C.5 handoff was executed by the owner on the Windows host; the evidence and its reconciliation against
the D5/D6 criteria are in `IID-STAGE-5-D5-D6-WINDOWS-EXECUTION-EVIDENCE-2026-11-22.md` (operator-reported;
Arena accessed no host, service, database or evidence directory). Build pair: IRR ≥ `a6df94ff…` (v2 + R-1),
IPD `main@cbb116d2` (descendant of `4716d0bc`; IPC/persistence sources unchanged since). No code,
configuration, pin or data change was made in either repository for this evidence.

**D5 — CONFIRMED.** IPD's own read-only Direct P1 verifier returned `ok: true`, `status: VERIFIED`,
DP-V1..DP-V9 all passed (one ACTIVE unrevoked S1 binding, attached membership, live five-component
resolution, audit chain valid); the named-pipe endpoint was present (exactly one match) and independently
connectable; the resolved owner holds persisted portfolios (nothing was created). The startup script already
carried `IIPS_G3_IPC_BINDING_PROVISIONED=true` and `IIPS_G2_IPC_ENDPOINT`; no environment change was needed.
**Residual, named precisely (record §7.1):** D5-1 build provenance — the running service's compiled-module
hashes (`dist\src\ipc\dispatch.js`, `dist\src\persistence\portfolio_store.js`,
`dist\src\persistence\binding.js`) are not recorded, and IPD has not published the confirmation in its own
records (its roadmap entry still reads OPERATIONAL EVIDENCE PENDING). A process command line does not attest
a build; the v2 S1 read is behavioural evidence of the build, recorded as an inference.

**D6 — DEMONSTRATED.** On the transport, `GET /api/user-portfolios`, both detail, both revisions, both
holdings-identity routes and `/api/investment/coverage` (identity) answered **200** over **v2** — the
detail bodies carry `contributionLedger` (1 entry each) with `contributions: []`, which v1 never produces.
Detail = history on revision (1; 2), provenance digest (`17b2b283…`; `9e5dc076…`) and holdings count
(64; 1). The W11 capture in a second process exited **0 `CONSISTENT_CAPTURE`** (`ALL_GATING_CHECKS_PASSED`,
capture `d1992178-…`, operator-selected `DHAN_PORTFOLIO`, revision 1, 64 holdings, 64 resolved /
`CANONICAL_P04`, 1 security identity present, 63 null). Transport `contributionLedger` (1) = IPD
`contributionsValidated` (1, operator's read-only query); the W11 v1 `contributionsCount: 0` is the v1
projection, **not a mismatch**. **Peer authenticity is NOT ATTESTED** by the v1 consumer — preserved.
**Residual (record §7.2):** the value-level provenance-digest equality capture-vs-transport is not yet
recorded (the sanitized summary carries presence/length only); it is a comparison of data already on the
host, not a rerun.

**Identity coverage 503 resolved.** The `observation-sources-unavailable` 503 left outstanding by
`W05-STEP4-CAPTURE-VALIDATOR-CORRECTION-2026-11-21.md` was an external prerequisite (the
`IIPS_G3_IPC_BINDING_PROVISIONED` declaration plus endpoint, and the F-3 carrier for the watchlist
surface), not an implementation gap; it now answers 200 on the configured transport (record §3.1).

**Status and next step.** D5/D6 — the hard external prerequisite of the Stage 5 portfolio loop (§C.2) —
is met on this build pair, subject to the two recorded residuals. **This is not Stage 5 acceptance and
overall IID readiness remains NOT READY.** Still open: R-1 host readiness capture (`--strict`), D4 F-3
carrier as a separate capture (evidenced only indirectly), Marico/KEC v1 mints (not forced), second
comparable version (not forced), Stage 4 data residuals. **Next roadmap step:** record the two residuals and
the readiness capture from the existing host state (no reruns), then **D10 / P6-B real browser acceptance**
on the same build pair. No Stage 6 work, no IPD change, no pin advance and no host provisioning is
authorized by this amendment.

## C.7 Stage 5 — D5-1 hashes and D6 digest comparison recorded; R-1 readiness captured (operator-reported, 2026-11-22, second pass)

Appended to the §C.6 evidence record as §11 of
`IID-STAGE-5-D5-D6-WINDOWS-EXECUTION-EVIDENCE-2026-11-22.md` (operator-reported; Arena accessed no host,
service, database or evidence directory). Evidence root `C:\iips-evidence\IID-STAGE5-20261122\`.

**D5-1 resolved (IRR-recordable part).** IPD checkout `cbb116d2` clean, `4716d0bc` ancestor (exit 0);
`Get-FileHash` of `dist\src\ipc\dispatch.js`, `dist\src\persistence\portfolio_store.js`,
`dist\src\persistence\binding.js` = `fb4a3abc…`, `76185ec7…`, `551f14b2…` — equal to the prefixes of
record and, in full, to an independent sandbox compile of IPD `main@cbb116d2`. Three statements are kept
apart: checkout ancestry (established), compiled-module identity in the checkout (established), code
resident in the already-running process (**not proven, not claimed** — no attestation exists; recorded as a
standing limitation). **D5 — CONFIRMED** with no IRR-recordable residual. **Open, IPD-owned:** IPD's own
publication of its confirmation under its own process (its roadmap S1→D02 entry still reads OPERATIONAL
EVIDENCE PENDING); IRR's view is that the operator-reported set covers IPD's three remaining items
(running artifacts, peer/source binding, real persisted-holdings v2 read), but the confirmation is IPD's to
make. Nothing is written here on IPD's behalf.

**D6 resolved.** `13-readback-comparison.txt` (2026-11-22T11:35:21Z): W11 first read, W11 second read,
IRR v2 detail and IRR v2 revision history all report `DHAN_PORTFOLIO`, revision 1, digest `17b2b283…`,
64 holdings — portfolio/revision/digest/count **MATCH**, result **PASS**. Contribution reconciliation
unchanged (v2 ledger 1 = IPD `contributionsValidated` 1; v1 `contributionsCount: 0` is the v1 projection).
**D6 — DEMONSTRATED**, no residual. Peer authenticity remains **NOT ATTESTED** (standing). Exact capture
and bodies remain host-local.

**R-1 readiness captured — not green.** `npm run iid:readiness -- --strict --data-dir C:\iips-data`
(`03-readiness.txt`, win32, Node 24.14.0): `identity-files` OK, `fundamentals-dataset` OK
(`DATASET_DIRECTORY_PRESENT_CONTENT_UNVERIFIED`); six TODO — `reports-owner-context`,
`np04-assessment-store`, `owner-context-carrier`, `ipd-binding-precondition`, `ipc-endpoint`,
`local-personal-use-enablement`; **`READ-PATH READY: NO`**. The diagnostic describes only the shell it ran
in (its own statement), contacted no peer, and that shell did not carry the transport's variables; it is
**not** evidence that the D5/D6 read path failed — the same host served every in-scope route 200 over v2.
No setting is to be changed to make it pass. Remaining R-1 step: the same read-only diagnostic in the
transport's process environment (necessary-not-sufficient, NP-04 record §9.3). Ownership: items 3–5, 7
operator/host settings; item 6 IPD fact + operator declaration; item 8 out of scope for reads.

**Status and next step.** D5 CONFIRMED (IPD publication open, IPD-owned); D6 DEMONSTRATED; R-2 closed;
R-1 captured/not green; D4 indirect only; Marico/KEC mints, second comparable version (genuine input
change) and D10/P6-B open; Stage 4 closed with its accepted limitations, not reopened. **Not Stage 5
acceptance; overall IID readiness remains NOT READY.** **Next:** R-1 in the transport environment, then
**D10 / P6-B real browser acceptance** on build pair IRR ≥ `a6df94ff…` / IPD `cbb116d2`. No Stage 6 work,
no IPD change, no pin advance and no host provisioning is authorized by this amendment.

## C.8 Stage 5 — R-1 GREEN in the transport environment; D10 / P6-B prerequisites reconciled and browser procedure published (operator-reported capture, 2026-11-22, third pass)

Appended to the §C.6 evidence record as §12 of
`IID-STAGE-5-D5-D6-WINDOWS-EXECUTION-EVIDENCE-2026-11-22.md` (operator-reported; Arena accessed no host,
process, service, database or evidence directory). New procedure:
`IID-STAGE-5-D10-P6B-BROWSER-ACCEPTANCE-PROCEDURE-2026-11-22.md` (**PREPARED, NOT EXECUTED**).

**R-1 closed — GREEN.** `npm run iid:readiness -- --strict` executed with the environment captured from the
running IRR transport process (PID `18424`, the process that served the D5/D6 reads):
`04-readiness-transport-environment.txt` / `04-readiness-transport-exit.txt` under
`C:\iips-evidence\IID-STAGE5-20261122\`; exit **0**; win32, Node 24.14.0; **`READ-PATH READY: YES`**; all
eight findings `[ok]` — `identity-files`, `reports-owner-context`, `np04-assessment-store`,
`owner-context-carrier`, `ipd-binding-precondition`, `ipc-endpoint`, `fundamentals-dataset`,
`local-personal-use-enablement`. Qualifications preserved as the diagnostic states them: NP-04 database file
present but stored content unverified; dataset directory present, content unverified; a binding declaration is
not proof of IPD retrieval; endpoint resolved, peer liveness not probed; no database change, no peer contact,
no application data written; production NOT ADMITTED. The §C.7 shell-vs-transport discrepancy is resolved
(the six TODO findings were properties of that shell). This capture does **not** independently prove the live
IPC read — D5/D6 do. Necessary, not sufficient. D4 is now captured directly (finding 4 in the serving process).

**Observation recorded, not reinterpreted.** `IIPS_LOCAL_PERSONAL_USE` is set in the transport process (finding
8 `[ok]`), whereas the handoff §3.3 asked that it not be set for the reads-only scope. No D5/D6 evidence is
affected (all captured reads are `GET`s; the switch enables IRR's write routes and grants no authority); it is
a host-scope observation owned by the operator, and the browser procedure forbids every write control.

**D10 / P6-B reconciliation (procedure §2).** P6-A §10 prerequisites 1–6 are **EVIDENCED** by published
records — live binding/peer/real read (D5/D6), identity files valid on real data (Stage 4), both carriers
resolved in the serving process, NP-04 Infosys stored and read back separately, dataset measured for Infosys,
strict exit 0 — none resting solely on the readiness `YES`. Prerequisite 7, the recorded real browser journey,
is **OPEN** and is the remaining step. No existing runbook covers the `/user-portfolios` list → detail →
revision-history journey (Stage 4 §7 covers the company/coverage surfaces and is referenced, not duplicated);
the new procedure derives it from the implemented routes and components (`UserPortfolioList`,
`UserPortfolioDetail`, `PortfolioStatusSummary`), fixes the comparison baseline to the published §3/§5 facts
(`DHAN_PORTFOLIO` rev 1 / 64 / `17b2b283…`; `PERSONAL-fa8ad7bc-…` rev 2 / 1 / `9e5dc076…`), exercises the
404 path read-only, does not provoke a 503, and states in advance that the *Import contributions* section will
read "No import contributions recorded" because `contributionLedger` is passed through unrendered — an
expected, recorded UI capability gap, not a D6 failure. The second comparable assessment version is not a
prerequisite for the base journey (P6-A §10 item 4) and stays open, not forced. `/personal-portfolio` is
excluded (write-capable editor).

**Status and next step.** D5 CONFIRMED (IPD publication open, IPD-owned); D6 DEMONSTRATED; R-1 **CLOSED
GREEN**; R-2 closed; D4 captured directly; Marico/KEC mints and the second comparable version open, not forced;
D10/P6-B: prerequisites met, **journey not executed**; Stage 4 closed with its accepted limitations, not
reopened. **Not Stage 5 acceptance; overall IID readiness remains NOT READY.** **Next:** the operator
executes the D10 / P6-B procedure once in a real browser against the running transport (no restart, no
setting change) and publishes its §9 summary sheet as §13 of the evidence record. No Stage 6 work, no IPD
change, no pin advance, no product code change and no host provisioning is authorized by this amendment.

## C.9 Stage 5 — first D10 / P6-B browser pass: portfolio surfaces verified; two findings investigated, one navigation defect corrected (2026-11-22)

Evidence record §13 of `IID-STAGE-5-D5-D6-WINDOWS-EXECUTION-EVIDENCE-2026-11-22.md` (operator-reported browser
observations; Arena opened no browser and accessed no host); procedure §6.6 amended.

**Verified (operator-reported).** `/user-portfolios` → `DHAN_PORTFOLIO`: 64 holdings, summary, valuation,
weights and latest persisted revision displayed. Not repeated; §9 sheet figures still to be supplied.

**Finding 1 — Company assessment → "No stored assessment exists for this issuer".** Specified fail-closed
`404 not-found` rendering; cause: the NP-04 store holds one chain (Infosys v1) while the identities route
resolves holdings against the installed roster. Disposition by the issuer in the URL (evidence record §13.2):
Infosys → defect, investigate the transport's NP-04 path, no re-mint; Marico/KEC → the open, not-forced v1
mint via the existing `generate-investment-artifacts.ts` CLI is the only authorised remedy; any other issuer →
the 404 state is the correct result (three-issuer dataset and O1 population) and **nothing is minted to make
the page render**. No product change. Procedure §6.6 now selects an Infosys-resolving holding for the bridge.

**Finding 2 — Change history → same page.** Root cause: `changeHistoryHref` anchored
`#change-timeline` on the company page, whose timeline section is mounted only after a successful read, so a
no-chain issuer showed the identical page. Corrected: `UserPortfolioDetail` now links the IID-03 workspace
`/investment/change-intelligence?issuerId=…&portfolioId=…&securityId=…` — the existing capability destination
with an always-present *Version history* section, stored-version table, the existing `ChangeTimeline` for
comparisons, and honest unavailable / no-history states. One link target changed; new test file
`iidStage5D10ChangeHistoryNavigation.test.tsx` (root cause pinned + correction); two expectation updates.
Full frontend suite 224 files / 3321 tests pass; `tsc` clean. Sibling anchor links on the Stage 4 discovery
and identity-coverage surfaces unchanged (follow-up recorded).

**Status and next step.** Portfolio surfaces verified; company bridge and change history **not yet verified
in the browser** (operator checkout must include this change; UI restart). **P6-B NOT ACCEPTED; Stage 5 NOT
ACCEPTED; overall IID readiness NOT READY.** D5/D6/R-1/R-2 and Stage 4 closure unchanged. **Next:** operator
pulls this change, restarts `npm run dev`, executes amended §6.6 (Infosys-resolving row; one non-assessed row)
plus the outstanding §6.4/§6.7/§6.8, and supplies the §9 sheet. No IPD change, no pin advance, no host
provisioning, no mint and no write route is authorized by this amendment.

## C.10 Stage 5 — PR #619 delivered to the host; Change-history navigation browser-verified; both empty-data states recorded (operator-reported, 2026-11-22)

Evidence record §14 of `IID-STAGE-5-D5-D6-WINDOWS-EXECUTION-EVIDENCE-2026-11-22.md` (operator-reported; Arena
opened no browser and accessed no host). Procedure §6.6 execution record and §9 partial sheet updated.

**Delivery.** PR #619 (implementation `b2e7b016…`) merged as `408f3afbb4780fed9f90ff6a3683c464714e57df` and
delivered to the local IRR checkout by the controlled script: fetch TRUE, fast-forward TRUE, frontend build
TRUE, PR inclusion VERIFIED, **delivery HEAD `408f3afb…`**, working tree clean; no service restart by the
script; frontend restarted manually afterwards. **Code delivery COMPLETE.**

**Finding 1 — Company assessment.** Navigation **BROWSER VERIFIED**; content **UNAVAILABLE — no stored
assessment** for the tested issuer (`IN:EQISIN:INE274Y01021`, not one of the three governed issuers → the 404
state is the correct result, §13.2 row 3); operator CLI remains the only generation path; nothing generated,
cached, recomputed or substituted. Fail-closed behaviour **VERIFIED**. Not an assessment-content verification.

**Finding 2 — Change history.** Navigation **BROWSER VERIFIED — PASS**: the link opened the **IID-03 —
Historical Change Intelligence** page (heading, description, read-only disclosure, breadcrumb trail, issuer
controls) with `issuerId` / `portfolioId=DHAN_PORTFOLIO` / `securityId` in the URL; *Version history* stated
honestly that no stored assessment exists for this issuer; **no comparison available, none displayed, none
claimed**. The §C.9 navigation defect is closed in the running UI.

**Status and next step.** PR #619 delivery COMPLETE; both navigations verified; assessment content, version
history and comparison **UNAVAILABLE** for the tested issuer (data-availability condition). **P6-B NOT
ACCEPTED; Stage 5 IN PROGRESS — NOT ACCEPTED; overall IID readiness NOT READY.** R-1/R-2/D5/D6 and Stage 4
closure not reopened. **Next:** procedure §6.6 steps 1–3 on an **Infosys-resolving** holding (the only chain
that can render content; or record that none is held), then §6.4 / §6.7 / §6.8 and the §9 sheet → evidence
record §15. Marico/KEC mints and the second comparable version stay open, not forced; IPD's D02 publication
IPD-owned. No code change, no mint, no IPD change, no pin advance, no host provisioning authorized by this
amendment.

## C.11 Stage 5 — ACCEPTED by the PA/PO; Stage 5 evidence collection CLOSED; current stage is Stage 6 (owner decision, 2026-11-22)

**Decision record:** `IID-STAGE-5-PA-PO-ACCEPTANCE-DECISION-2026-11-22.md`. Evidence record §15; procedure
status line / §6.7 / §9 / §10; tracker §16.315. Documentation only; no code, mint, IPD or host change.

**Decision (owner, sole authority under PA-01).** The owner personally completed the Stage 5 browser
verification, is satisfied with the evidence recorded (evidence record §§1–15), and decided: **Stage 5
evidence collection is CLOSED; the owner's personal verification is the PA/PO acceptance decision for the
Stage 5 checks covered by the existing evidence.** The owner's final verification — portfolio `TEST`:
revision 2, 1 constituent (0 active, 1 inactive), `UPDATED` (stored `REPLACE` at revision 2), digest
`9e5dc076ebcc…`, persisted commit-time valuation, identity unresolved because the row has neither ISIN nor
exchange symbol (specified result, not a defect), no import contributions — is recorded in evidence record
§15.1. This is a governance act, recorded apart from the technical observations.

**What stands unchanged.** The §C.9/§C.10 observations are preserved: Company-assessment navigation
verified with content **UNAVAILABLE**; Change-history navigation verified with version history
**UNAVAILABLE** and comparison **NOT AVAILABLE**; fail-closed behaviour verified; nothing fabricated;
assessment content never rendered in a browser pass; procedure rows B2/B3, §6.4, §6.8 and the HTTP-status
transcriptions **CLOSED — NOT COLLECTED** (neither passed nor failed). The §C.9 issuer dispositions stand.

**Status after this amendment.**

| Item | Status |
|---|---|
| D5 / D6 / R-1 / R-2 / Stage 4 closure | unchanged, not reopened |
| P6-B / D10 | **ACCEPTED BY PA/PO for the covered checks; remaining rows CLOSED — NOT COLLECTED** |
| **Stage 5** | **ACCEPTED (PA/PO, 2026-11-22)** with the recorded limitations |
| Stage 5 evidence collection | **CLOSED** — no further Stage 5 evidence is requested by any IRR record |
| Marico / KEC v1 mints; second comparable version; first persisted comparison | carried into Stage 6 (baseline §21 Stage 6 "remaining"); not forced |
| IPD D02 publication | IPD-owned; unchanged |
| **Current stage** | **Stage 6 — investment intelligence: IN PROGRESS, not complete** |
| Production / hosting / multi-user / commercial | NOT ADMITTED; unchanged |

**Stage 6 — definition adopted (baseline 2026-11-11 §21, by reference; decision record §4.1).** Objective:
routine use — weekly review loop, change detection, dispositions on real holdings, persisted comparable
reports. Prerequisites: Stage 5; operator limits policy (placeholders until authored); review cadence;
staleness / operating-metric entry habit. Remaining: operator limits policy (L-019); mint two versions per
covered issuer per quarter; compare via ChangeTimeline / persisted reports; operating-metric entry per
sector extension. Acceptance: a quarter of review notes referencing ≥ 2 assessment versions per holding;
disposition rationale citations resolve (L-023); "what changed since last review and what do we do about
it" answerable from the surfaces alone. Evidence: persisted report comparison outputs; disposition records
with resolved citations. PA-01 G-7: the limits policy is ordinary owner configuration, not a gate.

**Stage 6 work items (baseline order; each an owner election; none forced).** S6-1 operator limits policy
(L-019) → S6-2 review cadence recorded → S6-3 Marico / KEC v1 mints → S6-4 second genuine assessment
version + first persisted comparison → S6-5 operating-metric entry per sector (S4-R6 / G-4 stays an open
maintenance choice).

**First actionable step — S6-1, awaiting the owner's instruction.** Owner: Ramki (the caps encode the
owner's own risk appetite; no agent authors them). Documented mechanism: `${IIPS_DATA_DIR}/investment/policies/limits-policy.json`
(B.H; runbook §15.3; fail-closed on an invalid file; `limits.basis` `SYSTEM_DEFAULT` → `OPERATOR_CONFIG`).
**Prerequisite check (repository only, decision record §4.3) — OPEN, IRR-owned:** `resolveDispositionLimits`
exists and parses operator text fail-closed, but a static search of IRR `main@03daa982` finds **no runtime
reader bound to the documented path** and no caller of that function outside its module; the served
application may therefore keep reporting `SYSTEM_DEFAULT` regardless of the file. Wiring it is an
application change requiring **separate implementation authority — not carried by this amendment**. The
owner chooses: (a) authorise the IRR implementation item, then author the policy; (b) proceed in Stage 6 on
disclosed `SYSTEM_DEFAULT` caps and defer L-019; (c) another path. Nothing is pre-selected; no Stage 6
scope is widened; no Windows-host action is performed or scheduled by this amendment. Stage 6 is **not**
complete by virtue of this transition.

## C.12 Stage 6 — S6-1 operator limits policy runtime integration IMPLEMENTED (sandbox-verified); S6-1 not complete; S6-1b identified (2026-11-22)

**Authority:** owner instruction 2026-11-22 authorising the narrowly scoped S6-1 prerequisite (implementation,
targeted tests, documentation, PR). Implementation record:
`IID-STAGE-6-S6-1-LIMITS-POLICY-RUNTIME-INTEGRATION-2026-11-22.md`; tracker §16.316.

**Re-verified first.** The §C.11 blocker held on `main@58270c82`: no reader of
`${IIPS_DATA_DIR}/investment/policies/limits-policy.json`, no caller of `resolveDispositionLimits`. The actual
disposition-generation path is `buildDispositionPayload` → `createDispositionRecordsService().record()`, whose
**only** caller is the synthetic demonstration CLI (`disposition-demonstration.ts`), which passed a literal
"no policy".

**Implemented (IRR only; no IPD change; no scoring/assessment/portfolio/verb logic touched).**
`frontend/server/investment/limitsPolicySource.ts`: `loadOperatorLimitsPolicy` resolves the documented path under
the existing data-root precedence (explicit > `IIPS_DATA_DIR` > `<cwd>/.iips-data`; file name fixed), reads it and
hands the bytes to the **existing** `resolveDispositionLimits` → `parseLimitsPolicyText` → `resolveLimits` — no
parallel parser. Outcomes: absent → labelled `SYSTEM_DEFAULT`, `source.kind = ABSENT`; valid in force →
`OPERATOR_CONFIG` with the file's `policyVersion`, `source.kind = OPERATOR_FILE`; future-dated → defaults with
note (unchanged `resolveLimits` rule); empty / directory / unreadable / not JSON / unknown key / invalid value →
`LimitsPolicyError`, **defaults never substituted**. `isLimitsDisclosureConsistent` states the invariant that
`OPERATOR_CONFIG` can only be reported when the file was read. The demonstration CLI now loads its caps through
the loader (before any store opens), gains `--limits-policy-root <dir>` for host verification, evidence
`limits{…}`, verification point 9, and exit `2` on a rejected policy.

**Verified (sandbox).** 24 + 3 new tests and 17 existing disposition-records tests pass; `tsc --noEmit` clean;
operator-style runs: absent → `ABSENT`/`SYSTEM_DEFAULT` exit 0; valid root → `OPERATOR_FILE`/`OPERATOR_CONFIG`/
exact `policyVersion` on loaded limits and on both recorded payloads, exit 0; unknown-key file → `UNKNOWN_KEY`,
exit 2, nothing written. Verbs identical with and without a policy. Throwaway test values only; **no owner
values authored, no owner file created.**

**Gap recorded, not closed (§3 of the record).** IRR has **no operator CLI that mints a disposition for a real
holding** against the live NP-04 store; `OPERATOR_CONFIG` is therefore provable today only on the demonstration
path. **S6-1b — real-holding disposition mint CLI: OPEN, IRR-owned, awaiting separate authority.** Not started.

**Status.** S6-1: **IMPLEMENTED, NOT COMPLETE** — completion requires host verification with the owner's own
policy file (`disposition-demonstration.ts --out <scratch> --limits-policy-root %IIPS_DATA_DIR%`, point 9 showing
`OPERATOR_CONFIG` and the owner's `policyVersion`), which needs the PR delivered by the owner's manual
synchronisation and the owner's values. Stage 6: **IN PROGRESS**; S6-2…S6-5 untouched. **Next action (owner):**
decide the limits values and author `limits-policy.json` at the documented path on the host (runbook §15.3), then
run the verification command; separately, decide whether to authorise S6-1b. No Windows-host action performed
or scheduled by this amendment.

## C.13 Stage 6 — S6-1b real-holding disposition generation IMPLEMENTED (fixture-verified in the sandbox); S6-1/S6-1b not complete; finding F-1 opened (2026-11-22)

**Authority:** owner instruction 2026-11-22 authorising S6-1b narrowly, on PR #622's head branch (no separate PR;
#622 not merged; CI guard/visibility resolution owned by the owner). Record: §8 of
`IID-STAGE-6-S6-1-LIMITS-POLICY-RUNTIME-INTEGRATION-2026-11-22.md`; tracker §16.317; runbook §15.1/§15.3/§15.6.

**Inspected before coding (not assumed from the synthetic demonstration).** Real holdings reach IRR only through the
same-host IPC read channel (`IpcUserPortfolioPort.getPortfolio`, binding precondition, empty scope); identity is
`resolveHoldingIdentities` over `loadRuntimeIdentitySources`; assessments are the persisted
`investment.company-assessment` chain heads in NP-04 (`READ` intent = existing store only); the engine needs the whole
portfolio view plus `heldSubject`; `record()` already carries substantive idempotency (same meaning ⇒ no write; changed
meaning ⇒ `APPENDED` on the same chain). **No writer for a real holding existed.**

**Implemented (IRR only).** `holdingDisposition.ts` (`generateHoldingDisposition`: policy → identity sources → real
view → one active holding → resolved assessable listed EQUITY (`securityState ACTIVE` only from a listing window in
force) → latest persisted assessment (issuer and substantive digest cross-checked; never created) → portfolio context
over the real view → subject from the row → previous head for hysteresis + observable hard triggers → unchanged
`buildDispositionPayload` → payload must carry the given limits and identity → `record()`); the operator CLI
`cli/generate-holding-disposition.ts` (`--portfolio --holding [--db --owner-carrier --data-root --as-of --dry-run
--out]`, exit 0 / 2 stopped-nothing-written / 1); additive `createPortfolioViewProvider` in `sources.ts`; a test-only
in-memory NP-04 stand-in port; 21 fixture tests. Fail-closed stops: `PORTFOLIO_UNAVAILABLE`, `HOLDING_NOT_FOUND /
_INACTIVE / _AMBIGUOUS`, `IDENTITY_SOURCES_UNAVAILABLE`, `IDENTITY_UNRESOLVED`, `ASSESSMENT_UNAVAILABLE /
_INCONSISTENT`, `POLICY_INVALID`, `DISPOSITION_INCONSISTENT`, `CHAIN_PARAMETERS_DRIFT`, `PERSISTENCE_FAILED`. Nothing
synthesised, no assessment minted, no scoring/verb rule touched, no IPD file touched.

**Finding F-1 (pre-existing IID-4 rule, now visible).** `limitsPolicyVersion` / `limitsBasis` are stable chain
parameters (part of `reportKey`), so a holding chain recorded on `SYSTEM_DEFAULT` cannot be superseded in place by a
disposition under an operator policy. S6-1b detects this before any write and stops. **Owner decision required**
(new chain identity per policy vs. limits as provenance). Recording real-holding dispositions only after the policy
exists avoids the situation.

**Verified (sandbox).** 21/21 on the stand-in port; 111/111 across the seven focused files; `tsc --noEmit` on the
S6-1b files clean. **Limitation:** the pinned IPD packages could not be installed in this sandbox session (private
repository; token not scoped), so the real-store branch of the suite, the existing disposition suites and the
investment-server typecheck run in CI, not here. Tests are fixtures; **no verification against the owner's persisted
holdings was performed.**

**Status.** S6-1: implemented, NOT COMPLETE (host verification with the owner's file). S6-1b: implemented and
fixture-verified, NOT COMPLETE (CI real-store run; host `--dry-run` then recording run against a real portfolio;
owner's policy values still not supplied — not invented). Stage 6 IN PROGRESS; S6-2…S6-5 untouched. Next action
(owner): resolve the CI guard/visibility issue and read #622's checks; deliver #622 by manual synchronisation; run
runbook §15.6 `--dry-run` on the host; decide F-1; author the limits values.

## C.14 Stage 6 — F-1 decided FAIL CLOSED; owner's limits policy values recorded; host-verification protocol published; S6-1/S6-1b still NOT COMPLETE (2026-11-22, later pass)

**Decision F-1 (owner, 2026-11-22): FAIL CLOSED.** A disposition for a holding whose existing `hd:` chain carries a
different `limitsBasis` or `limitsPolicyVersion` stops with `CHAIN_PARAMETERS_DRIFT`; the chain is not overwritten or
reused and no replacement chain is created automatically. This is the behaviour already implemented on PR #622
(`holdingDisposition.ts` pre-write check, test `[3′]`); **no code change**. The alternatives named in §C.13 (new chain
identity per policy; limits as provenance) are rejected for now. Record: S6-1 record §9.1; runbook §15.6; tracker §16.318.

**Owner's policy values recorded** (S6-1 record §9.2, verbatim): `policyVersion limits-policy/2026-11`,
`effectiveFrom 2026-11-01`, `singleNameMaxPct 8`, `sectorMaxPct { DEFAULT 25, Technology 20 }`; host location
`C:\iips-data\investment\policies\limits-policy.json` (data root `C:\iips-data`). Not committed to the repository.
Sandbox parse check of the exact text against the committed loader: `OPERATOR_FILE` / `OPERATOR_CONFIG` /
`limits-policy/2026-11`, digest `bf8dd114…`; `Technology` cap 20, every other sector 25. A UTF-8 BOM makes the loader
fail closed (`POLICY_INVALID`) — the record says how to write the file without one.

**Host-verification protocol published** (S6-1 record §9.3; runbook §15.6 unchanged in substance): inspect any
existing policy file before writing and do not overwrite a differing one; install; §15.3 demonstration with
`--limits-policy-root C:\iips-data`; §15.6 `--dry-run` on one real holding; recording run (`RECORDED`, `CREATED`,
`versionCount 1`); identical repeat (`UNCHANGED`, `wrote false`, `versionCount 1`). Any `CHAIN_PARAMETERS_DRIFT` ⇒ stop.

**Also on PR #622 since §C.13:** the read-only Stage 6 Investment Controls and Architecture Gap Assessment
(`docs/integration/IID-STAGE-6-INVESTMENT-CONTROLS-GAP-ASSESSMENT-2026-11-22.md`, commit `297b8b4`; eleven owner
decisions D-1…D-11 of which D-1 = F-1 is now decided as above, D-2…D-11 remain open).

**Not done (sandbox has no host access):** none of the host steps was executed; no policy installed; no holding tested;
no disposition recorded. **Status:** S6-1 implemented, **NOT COMPLETE**; S6-1b implemented, **NOT COMPLETE**; Stage 6
IN PROGRESS; S6-2…S6-5 untouched; PR #622 open, not merged. **Next action (owner):** run §9.3 steps 0–5 on the host and
return the three JSON reports.

## C.15 Stage 6 — S6-1 COMPLETE on the host (operator-reported readback); S6-1b recording verified, `UNCHANGED` repeat outstanding; next item S6-2 review cadence (owner decision) (2026-11-22)

**Delivery.** PR #622 merged to `main` as `e5245b28e94636efbaa6807f26140ad7622a75f8` (CI green: CI, Windows focused,
CAP-03 static). Delivered to the owner's Windows checkout by the owner's own controlled procedure; no agent
synchronisation.

**Host evidence (operator-reported; S6-1 record §10).** Policy `limits-policy/2026-11` already present at
`C:\iips-data\investment\policies\limits-policy.json` (unchanged). `generate-holding-disposition` on
`DHAN_PORTFOLIO` / `INFY` (`INE009A01021`, 1 of 65 active holdings, weight 2.29 %): dry run, then an owner-authorised
recording run — `RECORDED`, `CREATED`, head `58f669f8-6027-43ec-89f8-2aa6ce8994b7` v1 on
`hd:DHAN_PORTFOLIO/IN:ISIN:INE009A01021`, `versionCount 1`. Independent read-only readback via
`GET /api/investment/portfolio/DHAN_PORTFOLIO/dispositions`: `limits.basis OPERATOR_CONFIG`, `policyVersion
limits-policy/2026-11`, digest `bf8dd114…` (matches §C.14), `limits.applied` single-name 8 % and `Technology` 20 %
(neither breached), verb `AVOID` (confidence 0.321, caps none, G-4 SKIP), `noExecutionPath true`.

**Reconciliation.** **S6-1 COMPLETE**: the acceptance in the Stage 5 decision record §4.2 (`OPERATOR_CONFIG` + owner's
`policyVersion` + owner's caps in `limits.applied`; invalid-file fail-closed covered by CI tests) is met by a host
artefact. **S6-1b: recording verified; NOT COMPLETE** — the record's own completion standard (§8.5/§9.3/§15.6) asks for
a third report, the identical repeat showing `UNCHANGED` / `wrote false` / `versionCount 1`, which has not been
reported. L-019 status change to `RESOLVED` proposed in register §17.32.

**Limitations kept visible.** One holding of 65; sector references cover 2.29 % of weight (the `Technology` cap was
measured against INFY alone; `DEFAULT` never exercised); the cited assessment is `OPERATOR_SUPPLIED` with
`dataAsOf 2024-03-31`, `MATERIAL_CONCERNS`; `AVOID` is decision support, not an instruction; Stage 6 acceptance items
(review notes over ≥ 2 versions per holding; persisted comparison with content; L-023 citation check on this record)
not yet evidenced.

**Next item (baseline order).** **S6-2 — review cadence chosen and recorded.** This is an **owner decision**, not an
implementation item: the owner states how often the review loop runs (the baseline says "weekly review loop"), what a
review consists of (which commands / surfaces: holdings → latest disposition → change timeline), and where review
notes are kept, so that the Stage 6 acceptance "a quarter of review notes referencing ≥ 2 assessment versions per
holding" has a start date and a definition. IRR records the choice (runbook + this roadmap + tracker); no code is
required for the choice itself. Any *runner* / alert / breach ledger (gap assessment §1-E, D-10) would be separate
implementation authority and is not implied by recording a cadence. S6-3 (Marico / KEC v1 mints) and S6-4 (second
genuine version + first persisted comparison) follow and are what make the cadence produce content.

**Status.** S6-1 **COMPLETE**; S6-1b **recording verified, NOT COMPLETE** (one host step); Stage 6 IN PROGRESS; production
NOT ADMITTED. **Next action (owner):** (1) run §9.3 step 5 once and report the `UNCHANGED` line; (2) decide S6-2 —
cadence, review definition, note location.

## C.16 Stage 6 — S6-1b COMPLETE (identical repeat `UNCHANGED`, no duplicate version); S6-2 review cadence DECIDED by the owner: WEEKLY / FRIDAY, procedure recorded; next item S6-3 (2026-11-22)

**S6-1b closing evidence (operator-reported; S6-1 record §10.6).** Identical re-run of the INFY command, unchanged
inputs, no `--dry-run`: `UNCHANGED … disposition verb=AVOID caps=0 previous=AVOID hardTrigger=false … persistence
CLOCK_ONLY_UNCHANGED wrote=false head=58f669f8-6027-43ec-89f8-2aa6ce8994b7 v1 chain=hd:DHAN_PORTFOLIO/IN:ISIN:INE009A01021
versions=1`; limits still `OPERATOR_CONFIG` / `limits-policy/2026-11`. With the dry run, the recording run (`CREATED` v1)
and the independent readback already in §C.15, every limb of the S6-1b completion standard (S6-1 record §8.5 / §9.3
steps 3–5 / runbook §15.6) is met: **S6-1b COMPLETE**. S6-1 was already COMPLETE (§C.15); the two remain distinct.
Nothing on the host was altered to reach this determination.

**S6-2 — review cadence (owner decision, 2026-11-22): WEEKLY, FRIDAY.** Recorded verbatim in
`docs/integration/IID-STAGE-6-S6-2-REVIEW-CADENCE-OWNER-DECISION-2026-11-22.md` §1. That record also sets out, from
existing capabilities only: the nine-step weekly procedure (readiness → holdings → coverage → latest dispositions →
re-run covered holdings → changes since last review → evidence → limits block → note); the **location of record for
review notes** — `evidence/iid/STAGE-6-WEEKLY-REVIEW-<quarter>/REVIEW-<YYYY-MM-DD>.md` under the existing
`evidence/iid/` bundle convention (Collaboration threads were examined and found unusable for IID issuers: their anchor
set resolves against the certified CSIP universe, not IID issuer ids — an application change would be required and is
not authorised); and the acceptance plan — a quarter = 13 Fridays (projection: 2026-11-27 → 2027-02-19), "≥ 2 versions
per holding" depends on S6-4, L-023 is checked at the first review, each note answers "what changed / what do we do
about it" from the surfaces. Runbook §15.7 is the checklist. **S6-2 RECORDED.** No runner, scheduler, alert or breach
ledger is authorised (gap assessment D-10 stays open).

**Status.** S6-1 COMPLETE · S6-1b COMPLETE · S6-2 RECORDED (loop starts Friday 2026-11-27) · S6-3 Marico / KEC v1 mints
— next, owner election · S6-4 second genuine version + first persisted comparison · S6-5 operating-metric entry. Stage
6 **OPEN**; production NOT ADMITTED. Limitations carried: 1 of 65 holdings dispositioned; sector references 2.29 % of
weight; FY2024 data; `AVOID` is not an instruction. **Next action (owner):** perform the first Friday review
(2026-11-27) per runbook §15.7, including the L-023 citation check on `58f669f8…`; elect S6-3 when ready.

## C.17 L-031 candidate Windows build path — PUBLISHED (2026-11-20; ported to `main` 2026-12-15)

*Selectively ported from `arena/fe76d26e-iips-review-recovered` commit `4a73d29` (originally numbered `§C.4` on that branch; renumbered to `§C.17` because `main` already recorded Stage 5/6 in `§C.4–§C.16`).*

The register §17.40 candidate `sha256:d2b65bcc…` now has a separate repository-owned Windows PowerShell build/verification path (`IID-L031-WINDOWS-POWERSHELL-LOCAL-BUILD-2026-11-20.md`; wrapper `build-l031-candidate.ts`; driver `IID-L031-CANDIDATE-LOCAL-BUILD.ps1`), independently pinned and leaving the `bdfb2527…` builder intact. Windows host execution is **not** claimed; `D8`/`G-2` remain open pending operator installation and independent host read-back. No readiness status moves (and Stage 6 status in `§C.16` is unchanged).
