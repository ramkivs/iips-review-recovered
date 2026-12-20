# P4 — independent arithmetic control (fictional annual W11 fixture)

**This is not an HDFC assessment.** It is an annual/consolidated fictional bank, not the proposed standalone quarterly model. The closing-balance derivation was enabled explicitly **in this test only**; that deviation is disabled under the default qualification policy and has not been approved as the pilot's return methodology. The synthetic holding, binding, numbers, and timestamp are not a user's portfolio, real source evidence or source admission.

`test_p4_w11_synthetic_arithmetic.ts` calls the existing W11 portfolio execution and verifies its eight resolved inputs and scope/period against the fictional W10 fixture. It independently checks the frozen scoring tables and weighted arithmetic:

| Fictional input | Value (%) | Frozen band score |
|---|---:|---:|
| ROA (120 / 12,000 × 100; closing assets) | 1 | 55 |
| ROE (120 / 1,000 × 100; closing equity) | 12 | 60 |
| NIM | 3.2 | 70 |
| CASA | 40 | 75 |
| GNPA | 2.5 | 65 |
| NNPA | 0.8 | 75 |
| CET1 | 12 | 70 |
| CAR | 16 | 85 |

Independent pillar arithmetic: profitability `55×0.4 + 60×0.3 + 70×0.3 = 61`; asset quality `(65+75)/2 = 70`; funding `75`; capital `(70+85)/2 = 77.5`. The remaining growth, operating-efficiency and valuation components are fixed neutral 50, not measured facts. Composite before one-decimal rounding is `70×.25 + 61×.20 + 75×.15 + 77.5×.15 + 50×.10 + 50×.10 + 50×.05 = 65.075`, which matches W11's **65.1 for this fictional fixture only**. Governance flag is unsupported, not evidence of clean governance. This verifies arithmetic for one fixture, not calibration validity, real-source correctness or a full methodology approval.

Other assertions show default closing-ratio policy and missing NIM both refuse execution, unresolved identity does not score, and a security explicitly bound to another issuer refuses. The fixture has no dataset security rows: current W11 therefore accepts the caller's asserted resolved identity and outputs no corroborating listing ID. The synthetic owner-binding reference is also merely caller-supplied, not authenticated here. These are why this exercise cannot establish actual holding identity or ownership; a real integration must prove those at the upstream boundary. `cd iips-platform && ./node_modules/.bin/tsx --test ../handoff/hdfc-bank-pilot-2026-12-13/test_p4_w11_synthetic_arithmetic.ts`: **4/4 passed**.

## Real P4 remains blocked

Need permitted and timestamp-verified source files, governed identity and actual holding binding, explicitly approved standalone/ratio/calibration methodology, and a versioned quarterly qualifier/engine integration before any source-backed HDFC calculation. Existing W11 picks annual and this test deliberately does not change it. Independent review of the actual source cells and output must be repeated when those prerequisites exist.
