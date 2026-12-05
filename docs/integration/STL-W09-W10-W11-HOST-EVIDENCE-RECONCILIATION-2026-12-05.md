# STL W09 / W10 / W11 — host evidence-record reconciliation for the 2026-12-03 runs

- **Record date:** 2026-12-05
- **Record type:** repository-side evidence reconciliation; **not** a host execution, independent manifest verification, qualification decision, acceptance, or publication receipt.
- **IRR baseline:** `ramkivs/iips-review-recovered` `main@8db9e40edb99efb0727a1cea1e6935fbe59870bb`.
- **IPD reviewed head:** `ramkivs/iips-production-market-data` `main@9f69e7b9b100e139a9b73fdcaf0531fedb540fcb`.
- **Operator-supplied source record:** [IRR issue #690](https://github.com/ramkivs/iips-review-recovered/issues/690) and the W09/W10/W11 results supplied with this reconciliation request. Arena has no access to the Windows host or `G:` evidence and did not re-read the packages.

## 1. Reconciled result and binding

The three runs form one capture-bound chain:

**W09 PASS / `CONSISTENT_CAPTURE` → W10 `NOT SUFFICIENT` → W11 `REFUSAL_RECORDED`.**

| Execution ID | Preserved result | Shared binding | Manifest status |
|---|---|---|---|
| `STL-06-W09-20261203T200358Z` | **PASS**; `CONSISTENT_CAPTURE` | capture `28298bb7-49df-4247-9eab-b5991216a75d`; portfolio revision **5** | **14/14**, operator-reported |
| `STL-07-W10-20261203T200755Z` | **53/115 authorized, 62 unauthorized, `NOT SUFFICIENT`** | same capture and revision | package PASS and manifest verification operator-reported; count and hashes not supplied |
| `STL-09-W11-20261203T201021Z` | `REFUSAL_RECORDED`; `QUALIFICATION_NOT_QUALIFIED`; `executions: []` | same capture and revision | package PASS and manifest verification operator-reported; count and hashes not supplied |

**Meaning of the results.** The existing IRR preparation record reports package PASS and verified manifests for all three runs. That package-level status does **not** alter the preserved W10 `NOT SUFFICIENT` or W11 `REFUSAL_RECORDED` outcomes. W11's refusal record does **not** mean an engine executed, that W11 actual mode ran, or that W11 was accepted. W10 remains `NOT SUFFICIENT`, so W11 actual execution remains blocked.

## 2. Publication finding

### 2.1 Exact execution/capture search

No repository-side publication of these three execution packages was found in IPD.

The review searched the accessible IPD `main`, all **198** non-PR remote branch heads (plus `origin/HEAD`) and **258** PR-head refs, including commit history, for:

- `STL-06-W09-20261203T200358Z`;
- `STL-07-W10-20261203T200755Z`;
- `STL-09-W11-20261203T201021Z`;
- `28298bb7-49df-4247-9eab-b5991216a75d`.

Exact-string history pickaxe over all fetched refs, tree-path scans over named-branch trees and every PR-head filename, current-content grep over named branches and PR #240–#263, and GitHub code and issue/PR metadata searches returned **zero matching IPD commits or artifacts**. IPD releases and Actions artifacts also exposed no matching evidence package. The existing IRR evidence ref `evidence/stl-w02-w12-publication` ends at `cb3ea28576afbd0fe9e95d26fdeda0cadce80bcf` (2026-12-02, W16 publication) and does not contain these runs. On IRR `main`, the execution IDs and capture ID appear in narrative records such as [`W10-62-INPUT-GAP-DECISION-PREPARATION.md`](W10-62-INPUT-GAP-DECISION-PREPARATION.md), not in published package directories.

**Conclusion:** IPD does **not** contain the complete sanitized W09, W10, or W11 packages, their manifests, their `manifest-verify.json` files, or package hashes for these executions. The packages are host-only per the operator report. No duplicate evidence source has been created in IRR.

### 2.2 IPD supporting records that do exist

These are canonical IPD publications, but none is bound to capture `28298bb7-49df-4247-9eab-b5991216a75d` / revision 5. They are supporting context, not substitutes for the missing execution packages.

| IPD publication | Commit / PR | What is actually available | Relationship to this chain |
|---|---|---|---|
| [`docs/integration/IIPS-W11-DEP1-ACTUAL-OWNER-BOUND-PORTFOLIO-EVIDENCE-2026-11-13.md`](https://github.com/ramkivs/iips-production-market-data/blob/45472ade60218b29ac9a7e61ec714548bc82605e/docs/integration/IIPS-W11-DEP1-ACTUAL-OWNER-BOUND-PORTFOLIO-EVIDENCE-2026-11-13.md) and [`docs/integration/IIPS-W11-DEP1-CAPTURE-EVIDENCE-DISPOSITION-2026-11-13.md`](https://github.com/ramkivs/iips-production-market-data/blob/45472ade60218b29ac9a7e61ec714548bc82605e/docs/integration/IIPS-W11-DEP1-CAPTURE-EVIDENCE-DISPOSITION-2026-11-13.md) | [PR #157](https://github.com/ramkivs/iips-production-market-data/pull/157), **MERGED** `45472ade60218b29ac9a7e61ec714548bc82605e` (2026-11-15T06:57:07Z) | Historical W11 Dependency 1 review: operator-reported revision-1, 64-holding capture; limitations and acceptance boundary | Supports the W11 evidence model only. It is a different capture/revision and cannot attest to the 2026-12-03 revision-5 run. |
| [`docs/integration/IPD-LIMITATION-B-C-CLOSURE-CONTRACT-2026-12-03.md`](https://github.com/ramkivs/iips-production-market-data/blob/e7f2794262e66b8575a5e9549b783aececbecd81/docs/integration/IPD-LIMITATION-B-C-CLOSURE-CONTRACT-2026-12-03.md), [`docs/integration/IPD-LIMITATION-B-C-PRINCIPAL-RISK-ACCEPTANCE-AND-CLOSURE-2026-12-04.md`](https://github.com/ramkivs/iips-production-market-data/blob/e7f2794262e66b8575a5e9549b783aececbecd81/docs/integration/IPD-LIMITATION-B-C-PRINCIPAL-RISK-ACCEPTANCE-AND-CLOSURE-2026-12-04.md), and [`evidence/limitation-b-c/README.md`](https://github.com/ramkivs/iips-production-market-data/blob/e7f2794262e66b8575a5e9549b783aececbecd81/evidence/limitation-b-c/README.md) | [PR #261](https://github.com/ramkivs/iips-production-market-data/pull/261), **MERGED** `e7f2794262e66b8575a5e9549b783aececbecd81` (2026-12-04T20:47:03Z); [issue #254](https://github.com/ramkivs/iips-production-market-data/issues/254) closed | Sanitized findings and Principal dispositions for captures `fad04d28-59e6-4997-9cfc-da24790c04f6` and `42166240-1fbc-4719-beed-4e170ac6a8a6`; B accepted/closed with technical `NOT_CLOSED`; C accepted/closed as interim artifact provenance | Supports IPD Limitation B/C governance only. Different captures; `bindsRunningProcess: false`; not `ipdBuildOnWire`; explicitly does **not** authorize W11 actual execution. |

The earlier IPD implementation PRs [#255](https://github.com/ramkivs/iips-production-market-data/pull/255) (`cf19041bc440610f1e7b4100daea929206632248`) and [#259](https://github.com/ramkivs/iips-production-market-data/pull/259) (`3a8fb107da5753ec8f5e933372a593ef28290554`) are also merged, but they are implementation/collector records, not publications of the W09/W10/W11 packages.

## 3. Execution-by-execution traceability

### 3.1 W09 — `STL-06-W09-20261203T200358Z`

- **Result:** PASS; `CONSISTENT_CAPTURE`; manifest **14/14** (operator-reported).
- **Binding:** capture `28298bb7-49df-4247-9eab-b5991216a75d`; portfolio revision **5**.
- **Host package:** host-only per operator report. Runbook-convention location: `G:\IIPS-Evidence\snapshot-to-live\06-W09\STL-06-W09-20261203T200358Z\` (not accessed by Arena).
- **IPD publication:** none for this execution. IPD PR #157 is historical W11-DEP1 context only; PR #261 is B/C governance for other captures.
- **IRR references:** [`07-W09.md` §16](../snapshot-to-live-runbooks/07-W09.md#16-completed-host-run--2026-12-03), tracker §16.389, and this record.
- **Hash verification:** no package bytes, `manifest.json`, or `manifest-verify.json` are published for this run; the 14/14 result is preserved as operator-reported, not independently recomputed.

### 3.2 W10 — `STL-07-W10-20261203T200755Z`

- **Result:** **53/115 authorized, 62 unauthorized, `NOT SUFFICIENT`**.
- **Binding:** same capture `28298bb7-49df-4247-9eab-b5991216a75d` and revision **5**.
- **Host package:** host-only per operator report. Runbook-convention location: `G:\IIPS-Evidence\snapshot-to-live\07-W10\STL-07-W10-20261203T200755Z\` (not accessed by Arena).
- **IPD publication:** none for this execution. No IPD artifact contains its `w10-qualification-summary.json`, route captures, qualify response, checks, or manifest.
- **IRR references:** [`08-W10.md` §16](../snapshot-to-live-runbooks/08-W10.md#16-completed-host-run--2026-12-03), tracker §16.389, and this record.
- **Hash verification:** manifest verification is operator-reported; the verified-file count and all package hashes are unavailable repository-side.

### 3.3 W11 refusal — `STL-09-W11-20261203T201021Z`

- **Result:** `REFUSAL_RECORDED`; `QUALIFICATION_NOT_QUALIFIED`; `executions: []`.
- **Binding:** same capture `28298bb7-49df-4247-9eab-b5991216a75d` and revision **5**.
- **Host package:** host-only per operator report. Runbook-convention location: `G:\IIPS-Evidence\snapshot-to-live\09-W11\STL-09-W11-20261203T201021Z\` (not accessed by Arena).
- **IPD publication:** none for this execution. IPD PR #261's B/C closure is supporting governance for different captures and explicitly does not authorize W11 execution.
- **IRR references:** [`10-W11.md` §20](../snapshot-to-live-runbooks/10-W11.md#20-completed-host-refusal-run--2026-12-03), tracker §16.389, and this record.
- **Hash verification:** manifest verification is operator-reported; the verified-file count and all package hashes are unavailable repository-side.

## 4. Explicit W09 → W10 → W11 chain

1. **W09 establishes the read-path and capture basis.** Its PASS and `CONSISTENT_CAPTURE` result bind the two read cycles and fresh capture to capture `28298bb7-49df-4247-9eab-b5991216a75d`, revision 5. The exact capture remains `LOCAL-ONLY-DO-NOT-PUBLISH`; only a sanitized companion summary may be published.
2. **W10 consumes that basis.** The supplied W10 result retains the same capture/revision binding and records the authoritative census of record: 53 authorized, 62 unauthorized, 115 required. Its negative sufficiency verdict is the expected input to default W11 refusal mode.
3. **W11 consumes W09 + W10 and records refusal.** The supplied report outcome is the expected `QUALIFICATION_NOT_QUALIFIED` refusal with zero executions, bound to the same capture/revision. This is a valid refusal record, not an actual engine execution.
4. **No status upgrade.** The chain does not resolve the 62-input authorization gap, establish W10 sufficiency, authorize W11 actual mode, grant W11 acceptance, or unblock the W14 W11 leg.

## 5. Remaining evidence-record gaps

The IRR narrative record is now reconciled, but the underlying package publication remains incomplete:

1. **Publish the sanitized W09, W10 and W11 packages** (never the exact owner-bound capture) to a designated canonical evidence publication, including `execution.json`, `checks.json`, `result.json`, `manifest.json`, `manifest-verify.json`, and the sanitized outputs required by each runbook.
2. **Supply package hashes and verified-file counts.** W09's 14/14 is recorded; W10/W11 counts and all three packages' SHA-256 values are not available repository-side.
3. **Publish the W10 qualification summary** showing `captureId`, `portfolioRevision`, the exact Infosys subject binding, and the 53/62/115 census, so the W09 → W10 binding is independently readable.
4. **Publish the W11 execution report** showing the outer/inner capture and revision binding, `REFUSAL_RECORDED`, `QUALIFICATION_NOT_QUALIFIED`, and `executions: []`.
5. **Do not reuse IPD PR #157 or #261 as direct evidence for this capture.** They concern different captures. If B/C evidence is intended to support this chain, publish sanitized records explicitly bound to `28298bb7-49df-4247-9eab-b5991216a75d` with hashes and a canonical IPD path.

Until those items are supplied, the accurate status is: **host executions completed and operator-reported; IRR evidence record reconciled; repository package publication and independent hash verification outstanding.**
