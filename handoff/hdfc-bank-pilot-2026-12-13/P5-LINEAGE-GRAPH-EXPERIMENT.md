# Source-cell and dependency lineage experiment

## Why

The earlier W11 fixture exposed a future-dated source leaf hidden beneath an apparently eligible parent period. The new isolated `lineage_graph_candidate.py` follows each requested output through **all declared ancestors**, rather than trusting the container date. For a fictional single-quarter, standalone graph it records source IDs, local file digests, claimed public dates, cell locators, units, calculation nodes and their dependencies. It refuses future/unknown publication, changed file bytes, missing or duplicate identities, conflicting use of the same cell locator, wrong scope/period, bad units, invalid numbers, zero denominators, cycles and inconsistent arithmetic. Same-day dates mean end-of-day only.

The supported fictional operations are a source-cell value, two-input sum/difference, and a percentage ratio. Derived values are checked with `Decimal` precision 50 and **exact equality**; real-world disclosed rounding and averaging methods require an explicit independently reviewed policy and are not inferred or implemented here. The single-period restriction intentionally cannot validate multi-period trailing returns. No ROA/ROE or NIM formula for HDFC is chosen or computed.

## Joined eight-field structural flow

`banking_eod_graph_flow_candidate.py` connects the graph to the prior eight-field EOD contract for a fictional issuer. It requires a distinct reported-cell root for each field and checks that the graph's claimed value, unit, source and publication date agree with the corresponding metric. The numerical computation graph above is exercised separately: the joined flow intentionally refuses derived roots until return methodology and source lineage are governed. Five fictional tests exercise this joined flow. It does not invoke W11 or the scoring engine, and its issuer-name guard does not authenticate input values as fictional.

## What it does not prove

A matching digest proves consistency with the caller's local bytes, not the origin, publication, entitlement or what those bytes say. The cell value, page/table locator, publication and permission references are assertions; the helper does not extract or visually verify a PDF cell, authenticate a source, verify a digital signature, enforce an immutable archive, guarantee graph completeness, or prove economic methodology. It only checks requested roots and their ancestors; unreachable nodes are not admitted or validated. It has no hardened filesystem/TOCTOU or resource limits. It is not connected to W10/W11, a provider, a database, a user interface or any HDFC input; `SYNTHETIC_GRAPH_ONLY` is not qualification or permission to score.

For production, a governed process must bind each validated source cell and version to an authenticated publication record and the actual normalized metric; document and approve permissible transforms, precision and multi-period basis; verify the dependency graph covers every input used by execution; enforce identity and data rights; and test failures and cross-sector regressions. The user-supplied page images already resolved the specific manual PAT and NIM-column checks; this experiment does not reopen those findings.

## Verification

`PYTHONDONTWRITEBYTECODE=1 python -m unittest -v test_lineage_graph_candidate` → **11/11** passing using temporary fictional files and values. Tests cover file tampering, later source, dependency cycle, wrong scope, conflicting cell binding, inconsistent arithmetic, zero denominator and independent source/permission references. No PDF or production artifact changed.
