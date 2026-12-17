# HDFC Bank holdings-screen pilot — roadmap and status

**Updated:** 2026-12-13
**Goal:** establish a trustworthy, repeatable path from an HDFC Bank holding to an explained Banking assessment with clearly dated inputs. Work backwards from that outcome; do not complete unrelated sector engines as a prerequisite. This is a pilot plan, not a claim that a live service or provider exists.

**Status key:** NOT STARTED / IN PROGRESS / BLOCKED / COMPLETE. A milestone is complete only when its acceptance evidence is linked here. Each update records date, evidence, remaining blockers and next milestone; a code change or a green unit test alone does not imply end-to-end completion.

## Milestones

| ID | Milestone | Status | Completion evidence / exit condition |
|---|---|---|---|
| P0 | Define pilot, roadmap and baseline | COMPLETE | This document establishes scope and preliminary source-code findings. It does not validate the user's earlier status-table snapshot or assert live operation. |
| P1 | Trace the current HDFC holding-to-screen path | NOT STARTED | Reproducible trace of portfolio/security identity, Banking dispatch, qualification, data storage and frontend/API, identifying real versus fixture/mock data and precise gaps. Include an actual executed trace where possible; refusal is a valid finding, not success. |
| P2 | Define exact data and source feasibility | NOT STARTED | Field-by-field inventory, approved definitions and period/scope, available filing/market sources, publication and retrieval timestamps, refresh expectations, provider terms/licensing and cost unknowns. Document hard blockers; do not promise a provider or real-time access before verified. |
| P3 | Establish security identity and holding linkage | NOT STARTED | Verified issuer/security/exchange mapping including source and effective dates, exercised through the actual holding path; ambiguous or unmapped security refuses rather than guessing. No portfolio quantity is needed to assess the company. |
| P4 | Build a source-backed, time-pinned financial assessment | NOT STARTED | Retrieve permitted source material independently where possible, preserve provenance and timing, map and validate the required Banking inputs, demonstrate qualifying resolver/executor or record explicit refusal, and compare rules to an independent calculation. No fabricated defaults, no silent approval of deviations. |
| P5 | Connect repeatable financial ingestion and update handling | NOT STARTED | Selected permitted source/connector, fresh/stale checks, retries and errors, corrections/restatements, repeatable ingestion, and operational tests. A manual or batch source must be labelled as such; it is not live automation. |
| P6 | Connect market data if needed for the user-facing experience | NOT STARTED | Confirm actual product need, licensed feed, market hours, price timestamp and delay, corporate actions, stale/unavailable behavior and tests. This is a separate track: current Banking v1 score does not consume live price. |
| P7 | Integrate holding, qualified assessment and explanatory UI | NOT STARTED | Actual portfolio-to-result integration shows issuer, as-of/source times, pillar values and score, limitations and clear refusal states; does not label neutral placeholders as measured indicators. Include accessibility and integration tests. |
| P8 | End-to-end pilot acceptance | NOT STARTED | Reproducible HDFC holding-to-screen run, independent arithmetic/source review, stale/missing/wrong-issuer/correction cases, authorization and operational monitoring demonstrated. Record exactly whether data is manual, delayed, batch or live. No recommendation, production routing or certification change follows automatically. |
| P9 | Rollout decision | NOT STARTED | Document owner-approved decision, total operating/licensing needs, readiness and limits; separate decisions for live deployment, additional banks and additional sectors. |

## Preliminary baseline — code inspection, not an end-to-end verification

- `iips-platform/src/sector-engines/banking/BankingEngine.ts` implements `sector.banking` version 1.0.0. `metrics/BankingMetrics.ts` defines ROA, ROE, net interest margin, CASA, gross and net NPA, CET1 and capital adequacy, plus a governance flag. The issuer qualification declarations are in `iips-platform/src/investment/qualification/mapping.ts` (`BANKING_FIELDS`).
- Qualification marks the eight numeric fields REQUIRED despite optional engine input types. ROA/ROE use closing-balance derivations gated by an explicit policy deviation; whether the pilot can lawfully use the issuer's published alternatives or that deviation must be investigated, not assumed. Other fields have source and cross-field rules. Execution (`investment/execution/execute.ts`) refuses unqualified issuers and does not infer identity from a name or ticker.
- **Correction to earlier generic explanation:** `scoring/BankingScoreEngine.ts` currently fixes the growth, operating-efficiency and valuation pillars at **50**. The v1 Banking score does **not** use share price or update valuation when price changes. Its direct raw scoring code also has neutral behavior for absent inputs; the qualification path is intended to refuse required missing inputs before execution. Do not describe fixed 50s as verified measures, or circumvent qualification. Whether that design is suitable for a holdings product needs explicit review; no change to frozen engine rules is authorized by this plan.
- `investment/ingestion/multiInput.ts` describes explicit file-input ingestion and states it makes no network calls. `investment/sources/retrievalEvidence.ts` validates evidence but does not itself fetch or parse PDFs. These observations do not prove that no other feed exists elsewhere in the repository; P1 must trace the complete path.
- Frontend Banking references located so far include tests with fixtures; a test fixture is not proof that HDFC Bank, actual holdings, or a live source is connected. No end-to-end HDFC run has been asserted.

## Operating rules

1. As-of means publication/availability time, not merely fiscal period end or file creation time. Display freshness and source for each material input; reject future, unknown or stale data under the applicable policy.
2. Price is optional to the current v1 scoring path; if later shown, identify live/delayed/close and do not imply it changes a fixed valuation pillar.
3. Validate standalone versus consolidated basis, units, annual versus quarterly periods, ratio definitions, corporate actions when relevant, and changes/restatements. Missing data is not zero; upstream source provenance must not be invented.
4. No security identifier, provider connection, license, live feed, user holding quantity, passing result, certification or investment recommendation is assumed.
5. External provider selection may require user/owner decisions, terms or paid access. Identify these concretely before asking. Initial discovery and local tracing proceed independently.
6. Preserve existing frozen Consumer and Hospitality artifacts; separate pilot evidence from the frozen dataset. Do not change engine or routing governance without authorization.

## Status log

| Date | Update | Evidence | Next |
|---|---|---|---|
| 2026-12-13 | P0 complete. Chose HDFC Bank pilot; inspected Banking engine, qualification declarations, execution contract and file-ingestion comments. Found fixed neutral growth, operating-efficiency and valuation pillars; price does not feed v1 score. No live pipeline has been proven. | Paths in baseline above; this roadmap. | P1: trace holding-to-screen and test actual path. |
