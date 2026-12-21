# W10 scope and Banking basis implementation spike

## Current constraint on proposed return ratios

The current `BANKING_FIELDS` mapping has **no canonical ROA or ROE operating metric**. It derives both from annual net profit and closing balances, with `allowClosingBalanceRatioDerivations` off by default. Consequently, selecting standalone and supplying issuer-reported quarterly ROA/ROE is not supported by W10 today. The proposed issuer-reported-basis route requires a separately governed mapping and definition, not a config flag or a direct raw-engine call. A source observation must retain issuer, scope, source/reference and integrity, actual publication time, period, average-denominator convention, annualisation, precision, unit and basis evidence. Qualification must refuse unknown or inconsistent attributes, and the calibration owner must determine whether the comparable values are suitable for the frozen thresholds. None of this test declares a methodology or authorizes rollout.

## Synthetic scope isolation

`test_w10_scope_isolation.ts` exercises the real W10 qualifier with the existing fictional bank. It shows the existing mixed-scope request refuses, while a **test-only filtered copy** can select and qualify the fictional standalone annual period, including a pinned date; missing standalone still refuses. It checks the original dataset is not mutated. This is diagnostic evidence for a possible design, **not a safe drop-in production workaround**: prefiltering does not solve time-of-availability, versions, source rights, canonical metrics, quarter selection or cross-sector effects. Test-only opt-in for closing ratios does not approve that basis.

## Why return definitions matter

`test_banking_return_basis_sensitivity.ts` runs the actual frozen score engine with deliberately fictional individual inputs to isolate the band behavior. A synthetic ROA of 0.45 maps to profitability 35; 1.8 maps to 75; 1.8001 maps to 90. In isolation, NIM 2.9999 maps to 55 and 3.0 to 70; ROE 12.9999 maps to 60 and 13 to 75. These are component tests with other profitability inputs deliberately omitted, not complete qualified assessments, not HDFC scores, not annualisation guidance, and not evidence that any specific ratio is suitable for these bands. They illustrate why precision, numerator duration, annualisation, denominator and source basis cannot be guessed. The raw engine also gives missing profitability a neutral 50, which must not substitute for the qualifier's required-input refusal.

From `iips-platform`, run `./node_modules/.bin/tsx --test ../handoff/hdfc-bank-pilot-2026-12-13/test_w10_scope_isolation.ts ../handoff/hdfc-bank-pilot-2026-12-13/test_banking_return_basis_sensitivity.ts`: **7/7 passed**. No production files changed.

## Next implementation boundaries

1. Specify independently versioned quarterly per-field evidence contract and governed reported-ratio mappings, with provenance and precise units/conventions.
2. Implement scope-aware selection including actual `context.period` / `prior` lookup, without replacing another sector's selection; reject conflicting versions and future/non-public information.
3. Enforce the provisional 135-day quarterly window only in design/testing until all live gates are approved. Refuse annual-only or missing fields rather than neutral-fill.
4. Test complete flow across issuer binding, source rights, corporate-action treatment, publication times, all eight fields, end-to-end execution, storage and display before any activation. A privacy-safe real holding and licensed dataset remain unverified.
