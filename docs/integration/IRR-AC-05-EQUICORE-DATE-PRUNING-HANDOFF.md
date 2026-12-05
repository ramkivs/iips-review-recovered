# IRR-AC-05 — EquiCore date-pruning candidate

**Status:** prepared and tested against synthetic data; not applied to, committed in, or published from the EquiCore repository. Not a Windows physical-M2 or live E2E result; IRR-AC-05 remains NOT SATISFIED.

## Location and review

This working branch belongs to `ramkivs/iips-review-recovered`, not `ramkivs/equity-market-data-engine`. The portable patch is `tools/windows/irr-ac-05/equicore/date-pruning.patch`. It changes EquiCore `src/serving/iips_serve.py` and adds `tests/test_iips_date_pruning.py`; it does not copy or modify the M2 package, its state or evidence. It applies cleanly to EquiCore commit `01271347715a4fd78e4408b88571f7334d77107a`; the target `iips_serve.py` at EquiCore main `dc904e7a3672a5916c3cbf6204913c654cd9a059` has the same SHA-256 `1e2919778cd71ab84d22894dbbf78368129e4455d81d4537336a0992092853e8`. Verify all other touched paths and local changes before applying to any different checkout; do not overwrite owner changes. The observed EquiCore worktree was dirty: a hash of the serving file alone does not establish the running process or all imported modules.

Candidate behavior: `ServerState`'s existing `load_index` checks index format, sidecar digest and package identity at startup. The patch retains manifest row-file order, and skips a manifest row file only when both metadata bounds are well-formed real ISO dates, ordered, and provably disjoint from the request's inclusive date interval. It scans files when metadata, dates or query are absent, malformed or uncertain. ISIN, symbol, series and date filtering still operate on original rows. No ISIN correlation index is used for observation filtering; validity remains agnostic. Sorting, total, completeness, pagination, response and digest code remain unchanged.

Important trust boundary: the existing index loader verifies a self-consistent sidecar and package identity, **not** that every bound is semantically correct or that the sidecar is authenticated. Safe exclusion relies on a trusted index produced by the governed full-row `build_index` for the unchanged verified M2, its complete per-file min/max values and the unchanged package. A malicious or incorrectly constructed index with valid-looking false bounds and a recomputed sidecar could omit data. The M2 profiling evidence's index digest identifies the state but does not independently rederive every bound. Preserve and review index provenance; do not weaken baseline/index verification or change the M2. Broad windows can still scan many files, and requests can still exceed the IRR transport's 5-second default / 30-second maximum.

The old profiler `profile-equicore-m2.py` is pinned to the original `iips_serve.py` hash and its iterator signature. It intentionally refuses the corrected source; it is not a verification tool for this patch without a separately reviewed update. The existing live capture procedure should be used only after the candidate is applied, reviewed and deployed in EquiCore. It must still obtain and review actual direct and IRR response evidence; don't claim acceptance from fixture tests.

## Validation

In an isolated temporary copy made from the specified EquiCore commit, `git apply --check` passed. Focused tests cover inclusive boundaries, disjoint and uncertain/missing/malformed/reversed bounds, all six validity classes, ISIN and symbol selection, source ordering, pagination, response digest and byte parity, and stale/corrupt index refusal. Fixture HTTP tests compare bars and EOD response bytes/digests against a forced full-scan oracle. Command:

```text
PYTHONPATH=src python -m unittest tests.test_iips_date_pruning tests.test_serving_iips_serve tests.test_serving_baseline tests.test_serving_query tests.test_serving_history tests.test_serving_calendar
```

Result: **178 tests passed in 25.216 seconds**, Linux synthetic fixtures. An additional 200,000-row/100-file synthetic warm-cache experiment scanned 1 selected file and found full-scan vs candidate `0.327 s` vs `0.004 s`, with identical rows/metadata/response bytes/digest and an invalid-classification row retained. These timings do not establish physical-M2 performance. One initial test invocation included nonexistent `tests.test_serving_index`, producing an import error; the corrected command above passed.

## `stateLoadSeconds` is not request collection

The offline profiler times `serve.load_state(package, state, ...)` before `collect_bars`. The unmodified serving entrypoint calls the same loader **once at process startup**, not for each request. It includes `open_baseline(..., verify_files=True)` full package validation: manifest parsing, verify-02 file hashing, directory enumeration and classification, marker/manifest checks, verify-05 partition-manifest checks (which can hash referenced files again), package size and identity checks; then `ServerState` loads/parses the serving and ISIN indexes, checks each digest sidecar and package identity. The measured 970.636 seconds covers this combined work plus runtime overhead; without finer timing the relative contribution of each substage is unknown. It is distinct from the instrumented 1,774.664-second collection and is not a 970-second per-request step. Startup/index load memory use and latency remain out of scope of this narrowly targeted correction.
