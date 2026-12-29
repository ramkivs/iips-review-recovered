# Isolated Banking research sidecar v0.2

`compiler_v02.py` is a research-only, fail-closed extension around the existing **research prototype** `compiler.py` v0.1; it does not invoke a Banking V1 engine or fallback. Existing v0.1, V1 engines, scoring, calibration, registry and routes are unchanged. A result is `WITHHELD`, `CONDITIONAL_RESEARCH_ONLY`, or `RETROSPECTIVE_RESEARCH_ONLY`; it is never certified, automatically scoreable or live-qualified. `phase1_admission_ready` and `valuation_eligible` are always false in this prototype.

The input is an explicit local compiler-shaped JSON configuration with v0.1 `requests`, `feeds`, `security_master`, `calendar`, `corporate_actions` and `bvps` descriptors. Each request additionally supplies:

- ISO-8601 `as_of_timestamp` with explicit UTC offset; `session_close_date` as a date; explicit `session_policy` (`EXPLICIT_OPEN_SESSION` or `OPERATOR_ATTESTED_PRIOR_OPEN_SESSION`); `scope=STANDALONE`; `evidence_mode` (`STRICT_POINT_IN_TIME` or `RETROSPECTIVE_RESEARCH`); and `purpose` (`SESSION_REFERENCE` or `VALUATION`).
- `financial_publication_timestamp` with explicit offset, and a `financial_capture` object with the capture fields below. No timestamp is inferred, filled from dates or backdated.
- All feed and four dataset descriptors carry `capture_provenance=OPERATOR_ATTESTED`, boolean `retrieved_later`, and either `capture_precision=TIMESTAMP` with offset-bearing `capture_timestamp`, or `capture_precision=DATE` with `capture_timestamp=null` and actual `capture_date`. Timestamp dates are derived only for legacy validation; the original supplied timestamp is retained in output. Date-only capture cannot satisfy strict point-in-time mode. Any supplied `capture_date` alongside a timestamp must match its local date.
- A strict-mode feed also requires an offset-bearing `publication_timestamp` on the selected market session and no later than as-of; an offset-bearing capture earlier than it is rejected. Retrospective mode may use the v0.1 market `publication_date` with appropriate date-only caveats. All date comparisons for BSE session and as-of use India Standard Time; source timestamp offsets remain preserved.

The v0.1 source, identity, unique close, RAW_UNADJUSTED, BVPS, metadata and calendar checks continue, except the explicitly checked session/as-of difference and tagged late captures. A session before period end requires a unique action coverage record spanning **both** dates; existing v0.1 action policy remains no-action-only. Retrospective late BVPS observation may pass only after independently revalidating the full declared BVPS join, source claim and dates, and matching observation date to the tagged dataset capture date. This is structural checking of claims, not independent source authentication.

Financial publication later than as-of is withheld. For `VALUATION`, a close before publication is withheld and same-day publication order is withheld because this prototype lacks an explicit close timestamp. A pre-period Q4 session may therefore be represented as a `SESSION_REFERENCE`, **not** silently valued using later-published results. No price-to-book or score is calculated.

`adapters_v02.py` copies an already compiler-shaped bundle and its explicitly named local files byte-for-byte into a new directory outside the source root. It never searches, fetches, infers values or validates source authenticity. It returns `ADAPTED_NOT_AUTHENTICATED`; the copied bundle must still be run through the compiler. Use:

```sh
python3 adapters_v02.py --input /path/to/source/bundle.json --output-dir /path/to/new-adapter-output
python3 compiler_v02.py --input /path/to/new-adapter-output/bundle.json --output-dir /path/to/new-compiler-output
```

Call from this directory or supply the complete script paths. Outputs must not already exist and must not overwrite inputs. The v0.2 suite uses synthetic data only:

```sh
python3 -m unittest discover -s handoff/banking-v3-blueprint/local-sidecar -p 'test_*v02.py' -v
```

The user's four session attestations and late-capture policy are research inputs, not evidence that every filing, metric basis, action or historical possession is authenticated. Candidate scoring and the three-archetype/four-comparable-quarter gate are not implemented or waived here.
