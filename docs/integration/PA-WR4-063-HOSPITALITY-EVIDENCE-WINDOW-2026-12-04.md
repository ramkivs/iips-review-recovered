# PA-WR4-063 — Hospitality `E-06` Historical Evidence Window and Freshness Separation

**Status: DETERMINATION RECORDED — `E-06` STILL NOT ENTERED. 0 of 3 engines entered, 0 verified, 0 registry-eligible, 0 routable. Nothing is certified, registered, qualified or released. Recording this determination satisfies no evidence requirement and admits no observation.**

| Field | Value |
| :--- | :--- |
| Instrument | **`PA-WR4-063`**, Revision **1** — determined and recorded **2026-12-04** |
| PA number | **063** — the next free number after `062`; verified by enumeration of every `PA 0xx` reference in `docs/` |
| Work item | `W-R4` / `E-06` — historical evidence window |
| Applies to | `sector.hospitality` acquisition only. Consumer and Healthcare windows are untouched |
| Ratifier | **`Principal / Program Authority (Ramki)`** — the same authority named in `PA-W11-SCORE-01`, `PA-W11-VER-01` (`R-GATE`) and `PA-W11-VER-02` |
| Carries the authority | The owner's **explicit written direction for this task**, stating both decisions by name and value and confirming that the owner is the **sole PA/PO/AO** for this single-user local personal application. Per the `W11-DD` §1 authority trail this is an **attributed written instruction plus a deterministic machine-checkable restatement of it**. **No signature image, wet signature or cryptographic attestation is held, and none is claimed.** |
| Supersedes | nothing |
| Amends | `src/qualification/observations/periodAlignment.ts` `DEFAULT_WINDOW`; `qualification/hospitality-batch-1/intake-candidates.json` window block; `docs/integration/W11-DF-…-BATCH-1-2026-12-04.md` window prose |
| Enforced by | `tests/regression/w11-e06-evidence-window.test.ts` (new), `tests/regression/w11-df-observation-acquisition.test.ts` (boundary updated), `iips-platform/scripts/w11-df-check.ts` (regenerated artifacts) |

---

## 0. What this instrument is, and what it is not

Two determinations were put to the owner for the Hospitality `E-06` historical evidence window:

1. **the admissibility window** — how old a completed fiscal year may be and still serve as qualification evidence, and
2. **the relationship between historical evidence and live valuation freshness** — whether the two are one requirement or two.

Both were approved and are recorded here exactly as directed.

**This instrument records those decisions.** It does not claim that any observation exists, that any issuer has been surveyed, or that `E-06` has been satisfied. **The gate remains `NOT ENTERED`.** No evidence requirement is relaxed: the twelve-observation floor, the two-fiscal-year span, the eight band families, the ≥ 2 business models and the ≥ 1 genuine-`NA` rules are all untouched and remain authoritative.

**Authority basis.** The owner directed both decisions in writing, named the values, and confirmed sole authority as PA/PO/AO for this single-user local application. That confirmation is recorded because it is the reason no further approval, signature, governance review or ratification cycle is sought. It is **not** a claim of external or institutional certification, and `AC-08` still forbids treating any ratification as certification.

### 0.1 The defect this instrument corrects

The 30-month bound being replaced had **no authority of any kind**. It entered at commit `449334f5` (2026-12-06) as an implementation constant:

| Instrument | Position on the window before this instrument |
| :--- | :--- |
| `PA-W11-VER-01` | Silent — no occurrence of "staleness" or "window" |
| `verification-gate.json` (`1ecdf983…`) | No window fields; 11 observation rules, none of them period-span or staleness |
| `PA-W11-VER-02` §5 | Silent |
| `hospitality-calibration-3.1.0.json` | Period-agnostic — "period", "fiscal", "window", "stale" all absent |
| `A13` rev11, acceptance rev6, ladder rev6, validation rev6 | No window terms in any of the four |

The value was not merely wrong; **it had never been decided**. This instrument supplies the decision that was missing, and does so prospectively from the date of record.

---

## 1. Determination 1 — Historical evidence admissibility window

### 1.1 What was decided

**`maxStalenessMonths` is set to `48`.** The window admits **four completed Indian financial years**:

| Fiscal year | Period end | Age at `asOf` 2026-12-04 | Verdict |
| :--- | :--- | :--- | :--- |
| FY2025–26 | 2026-03-31 | 8 months | **admitted** |
| FY2024–25 | 2025-03-31 | 20 months | **admitted** |
| FY2023–24 | 2024-03-31 | 32 months | **admitted** |
| FY2022–23 | 2023-03-31 | 44 months | **admitted** |
| FY2021–22 | 2022-03-31 | 56 months | **refused** — outside the rolling boundary |
| FY2020–21 and earlier | — | ≥ 68 months | **refused** |

Measured through `alignPeriod()` against `{asOf: '2026-12-04', windowStart: '2022-04-01', maxStalenessMonths: 48}`, not quoted from prose.

### 1.2 Recording rules, as directed

- **`maxStalenessMonths` is 48.**
- **Annual-only governed observations are retained.** A quarter, interim, TTM or mixed-period figure is **never substituted** for an annual observation. This restates existing ratified authority (`W10-ISSUER-TO-ENGINE-MAPPING`, 163 rows: *"Latest annual period (`periodType=ANNUAL`) at the pinned period end; no quarter, TTM or mixed-period figure is substituted"*) and changes nothing about it.
- **No separate COVID exclusion is imposed, and no special COVID treatment is created.** The rolling 48-month boundary already excludes FY2021–22 and earlier, so a second bar would be redundant machinery duplicating an arithmetic consequence.
- **No minimum distinct-issuer count is introduced.** The `E-06` observation and coverage requirements remain authoritative exactly as ratified: **12 governed observations, 2 fiscal years, 8 band families, ≥ 2 business models, ≥ 1 genuine `NA`**. `OBSERVATION_RULES` and `e06Shortfalls()` continue to impose no issuer floor, and none is added here.

### 1.3 `windowStart` is retained at `2022-04-01`

The owner directed that `windowStart` not be moved backwards unnecessarily. Repository evidence confirms it **does not need to move**: at 48 months the staleness bound evaluates to `2022-12-04`, which is *later* than `2022-04-01`. The staleness bound is therefore the binding constraint for every one of the four target years, and `2022-04-01` binds nothing.

Measured: with `windowStart` at `2020-04-01` and staleness at 48, the admissible set would include FY2022-23 through FY2026-03 on the same staleness arithmetic — the two years of slack are real but unused. **`windowStart` is retained unchanged.**

### 1.4 Why 48, and not another value

48 months is the smallest value that admits FY2022–23 (44 months), and it is also effectively the **terminal** value: raising it further would admit FY2021–22 (56 months), a pre-recovery period whose comparability is not established and which no decision has authorised. Values between 44 and 55 all produce the same four-year set; 48 is chosen because it is the round value inside that interval.

### 1.5 What this decision does not do

It does **not** widen `windowStart`, **not** admit any non-annual period, **not** lower any floor, **not** create an issuer requirement, and **not** make any period admissible that lacks an archived source document meeting the applicable document-kind and provenance rules.

---

## 2. Determination 2 — Historical evidence versus live valuation freshness

### 2.1 What was decided

**Historical qualification evidence and live valuation freshness are separate requirements serving different purposes.** Neither may be used to defeat the other.

| | Historical qualification evidence (`E-06`) | Live valuation |
| :--- | :--- | :--- |
| **Governed by** | This instrument's 48-month window, plus the source, provenance and evidence rules | `freshness-policy/1.0.0` — P&L within **200 days** of period end, balance sheet within 250 days |
| **Purpose** | Establish historical issuer performance for qualification scoring | Bound the staleness of an input to a *current* investment valuation |
| **Age test** | Within the 48-month window **and** admissible document kind | Within 200 / 250 days of period end |
| **Interaction** | — | **Neither substitutes for the other** |

### 2.2 The three explicit rules

1. **Age alone does not disqualify historical evidence.** A historical annual report or other admissible source document may establish historical issuer performance and `E-06` qualification when it falls within the 48-month window and satisfies the applicable source and evidence requirements. Its age is **not** a ground of refusal inside that window.
2. **The live valuation limit is unchanged.** `freshness-policy/1.0.0` continues to apply to financial inputs used for live valuation, **wherever it currently applies**. This instrument changes no freshness threshold and no valuation behaviour.
3. **Neither limit crosses over.** Historical qualification evidence must **not** be treated as automatically fresh for a current investment valuation; and the live valuation freshness limit must **not** be used to reject otherwise admissible historical evidence for `E-06`.

### 2.3 The rule recorded in the negative

> **Historical admissibility does not grant permission to use stale information as a current valuation input.**

A period admitted under the 48-month window is admissible *as qualification evidence only*. It conveys **no** freshness, **no** currency and **no** valuation authority. A 44-month-old period end that is fully admissible for `E-06` remains far outside the 200-day P&L window and **must still be refused** as a live valuation basis.

### 2.4 Why this distinction needed writing down

No recorded answer existed. The acquisition layer admits period ends up to 48 months old; the valuation layer refuses beyond 200 days — a factor of roughly 7.3×. Before this instrument, a reader could not tell whether that gap was a defect, an oversight, or deliberate. It is now deliberate, recorded, and bounded on both sides.

---

## 3. Implementation changes required by this instrument

| Artefact | Change |
| :--- | :--- |
| `src/qualification/observations/periodAlignment.ts` | `DEFAULT_WINDOW.maxStalenessMonths` `30` → `48`; doc comment states the PA 063 authority |
| `qualification/hospitality-batch-1/intake-candidates.json` | `window.maxStalenessMonths` → `48`; `admissiblePeriodEnds` → the four years; window gains an `authority` field; `requiredDocuments` no longer says "two most recent fiscal years" |
| `docs/integration/W11-DF-HOSPITALITY-OBSERVATION-ACQUISITION-BATCH-1-2026-12-04.md` | Window-behaviour prose corrected; PA 063 cited |
| `docs/integration/artifacts/w11-df-2026-12-04/*.json` | **Regenerated** by `scripts/w11-df-acquire.ts` — a measurement, so the generator is the only correct way to change it |
| `docs/integration/artifacts/w11-dh-2026-12-04/intake-register.json` | **Regenerated** by `scripts/w11-dh-intake.ts` (window copied from the roster) |
| Tracker | New section `§16.532` records this determination |
| Tests | New `w11-e06-evidence-window.test.ts`; `w11-df-observation-acquisition.test.ts` boundary updated |

### 3.1 Deliberately unchanged

| Artefact | Why untouched |
| :--- | :--- |
| `hospitality-calibration-3.1.0.json` | The calibration is period-agnostic; no band, weight or version depends on the window |
| `verification-gate.json` (`1ecdf983…`) | Carries no window fields; all floors (12 / 2 / 8) and all 11 observation rules unchanged |
| Acceptance rev6, ladder rev6, validation rev6, `A13` rev11 | No window terms in any of them; no pinned path changes |
| `e06Shortfalls()`, `OBSERVATION_FLOORS`, `OBSERVATION_RULES` | Floors and rules are not window-dependent |
| Frozen Revisions 5, 9, 10 and their validation evidence | Protected artifacts; byte-for-byte untouched |
| Consumer and Healthcare windows | Out of scope |

**No dependency forced a calibration, floor, band-family or acceptance change.** None was made.

---

## 4. Standing restatements

- **Recording is not entering.** `E-06` remains `NOT ENTERED`. No engine is verified, registered, routed, qualified or released.
- **A wider window is not more evidence.** It admits four fiscal years in principle; the repository holds **two IHCL annual reports and no others**. The evidence gap is untouched and remains the binding constraint.
- **The observation floor is a count of observations, not issuers.** 12 observations, never 12 issuers.
- **Floors are unchanged:** 12 observations / 2 fiscal years / 8 band families / ≥ 2 business models / ≥ 1 genuine `NA` for Hospitality.
- **No issuer identity is established.** All twelve roster candidates remain `identityVerified: false` with no LEI.
- **Ratification is not certification.** `AC-08` still refuses any calibration that is not `PENDING_VERIFICATION` with `liveQualificationAllowed: false`.

---

## 5. What this instrument does not decide

- It does not admit any observation, issuer or document.
- It does not adjudicate any `V-01`…`V-13` criterion.
- It does not alter the `E-06` observation floor, band-family count, business-model rule or `NA` rule.
- It does not change `freshness-policy/1.0.0` in any respect.
- It does not widen `windowStart`, and creates no COVID exclusion.
- It does not create an issuer-count requirement.
- It does not reopen the settled `PA-W11-VER-02` determinations.

---

## 6. Record

| Determination | Decision | Recorded |
| :--- | :--- | :--- |
| 1 — Historical admissibility window | **`maxStalenessMonths` 48**; admits FY2022–23 through FY2025–26; `windowStart` retained at `2022-04-01`; annual-only retained, no quarter/interim/TTM/mixed substitution; no COVID exclusion; no minimum issuer count | 2026-12-04 |
| 2 — Evidence versus valuation freshness | **Separate requirements.** Age alone does not disqualify historical evidence inside the window; `freshness-policy/1.0.0` unchanged and still governs live valuation; neither limit crosses over; historical admissibility grants no valuation permission | 2026-12-04 |

Ratifier of record: **`Principal / Program Authority (Ramki)`**, sole PA/PO/AO for this single-user local personal application.

**Authority statement.** Both determinations were directed in writing by the owner with the values named. No further approval, signature, governance review or ratification cycle was sought for these two matters, as directed. No signature image, wet signature or cryptographic attestation is held, and none is claimed.

**Effect on `E-06` status: none.** The gate is not entered, no observation is admitted, and the evidence requirement is exactly what it was before this instrument.
