# W10 Phase A — EV-1 Telecom Subscriber Evidence Collection Package

**Status: PREPARATION ONLY. NO EVIDENCE COLLECTED. NO VALUE RECORDED. EV-1 NOT ASSEMBLED.**

This package prepares the manual collection of the nine issuer-year subscriber observations that `EV-1`
requires. It contains a blank collection sheet, a manifest skeleton, a checker, field definitions,
verification checklists, a capture procedure, and a policy-gap register. It contains **no subscriber
count**, no filing, no page extract and no digest of a document this repository does not hold.

Prepared 2026-12-04 · baseline `b4031d72bbff450c9eee112614369c98737de648` · branch
`arena/04f25b84-iips-review-recovered` · PR #699 (open, unmerged) · governing decision `PA-PH-A-12`,
**unchanged by this package**.

---

## 0. Result

| # | Question | Answer |
| :-- | :--- | :--- |
| 1 | Is a collection package complete enough for the owner to execute? | **Yes** — sheet, manifest, checker, checklists and procedure are in place (§3–§6) |
| 2 | Does EV-1 exist? | **Yes.** 9 of 9 observations `FOUND` and admitted 2026-12-24 (§11) |
| 3 | Can this environment collect the evidence? | Capture is manual, on the owner's host, by hand from NSE; no scripted retrieval (`W05` §6.1) — executed by the owner, digests verified against the evidence branch |
| 4 | Does the approved decision set close every collection question? | **No** — three policy gaps remain (§8: `G6`, `G7`, `G9`); `G1`–`G5` and `G8` were settled 2026-12-24 |
| 5 | Does this package authorise calibration or `G-3`? | **No.** `calibrationAuthorised` is fixed `false` in the manifest and checked (§9) |
| 6 | What is the next owner action? | Issuer qualification on the admitted corpus (§11) — only the owner starts it; capture (§6) is done |

---

## 1. Authority and the nine owner decisions

The work is bounded by the approved methodology and by the owner's decisions of 2026-12-04. Nothing in
this package amends `PA-PH-A-12`, the calibration files, the sector engines, the registry pins or any
certification state. The `TL-002` readiness row moved `CONFLICT → MAPPED` only by the owner's separate
EV-1 admission decision of 2026-12-24, recorded in the G-A-R reconciliation.

| Source | What it fixes |
| :--- | :--- |
| `PA-PH-A-12 §18.1` | Method: issuer Regulation 30 filings; `trai.gov.in` not used; absolute counts reported, millions only for calculation/display |
| Impl authority packet §6.3 | `EV-1` = subscriber counts per issuer and financial year |
| `operatingMetrics.ts:213` | `TL_SUBSCRIBERS` — Telecom, `COUNT`, range `0+`, floor `OPERATOR_ENTERED`, "Active subscriber base" |
| `mapping.ts:2770` | `TL-002` — `MAPPED` (EV-1 admitted 2026-12-24; was `CONFLICT` on the A-12 subscriber scale); engine unit "COUNT"; certified v1/v2 bands frozen in `scale`; other-issuer substitution forbidden |
| `qualification/types.ts:320` | `requiredStatementScope: 'CONSOLIDATED'` |
| `W05` §6.1–6.4 | Capture by hand for personal use on the local host; the repository receives the locator and digests, not the text; NSE acknowledgement sentence in the manifest |

**Owner decisions recorded verbatim in the manifest (`ownerDecisions`), not reinterpreted:**

| id | Decision |
| :-- | :--- |
| `D1` | Include only Bharti Airtel, Reliance Jio and Vodafone Idea |
| `D2` | Cover FY2023-24, FY2024-25 and FY2025-26 |
| `D3` | Use India-only active subscribers (VLR) |
| `D4` | Accept Regulation 30 filings only |
| `D5` | Jio figures must explicitly identify Jio's India subscriber base |
| `D6` | Preserve original and officially revised figures separately |
| `D7` | All nine issuer-year observations are required for EV-1 admission |
| `D8` | Record actual whole subscriber counts; convert to millions only for calculations/display |
| `D9` | Preserve conflicting figures; accept a later figure as a correction only when the filing says so |

`D1`–`D9` are the owner's; `PA-PH-A-12` remains the governing approval. Where a decision and a contract
term disagree, this package records the disagreement rather than resolving it — see `G5`.

---

## 2. The nine observations

| # | Observation id | Issuer | Listing entity that files | Financial year | Period end |
| :-- | :--- | :--- | :--- | :--- | :--- |
| 1 | `EV1-TL002-AIRTEL-FY202324` | Bharti Airtel Ltd | Bharti Airtel Ltd | FY2023-24 | 2024-03-31 |
| 2 | `EV1-TL002-AIRTEL-FY202425` | Bharti Airtel Ltd | Bharti Airtel Ltd | FY2024-25 | 2025-03-31 |
| 3 | `EV1-TL002-AIRTEL-FY202526` | Bharti Airtel Ltd | Bharti Airtel Ltd | FY2025-26 | 2026-03-31 |
| 4 | `EV1-TL002-JIO-FY202324` | Reliance Jio (Jio Platforms Ltd) | Reliance Industries Ltd | FY2023-24 | 2024-03-31 |
| 5 | `EV1-TL002-JIO-FY202425` | Reliance Jio (Jio Platforms Ltd) | Reliance Industries Ltd | FY2024-25 | 2025-03-31 |
| 6 | `EV1-TL002-JIO-FY202526` | Reliance Jio (Jio Platforms Ltd) | Reliance Industries Ltd | FY2025-26 | 2026-03-31 |
| 7 | `EV1-TL002-VI-FY202324` | Vodafone Idea Ltd | Vodafone Idea Ltd | FY2023-24 | 2024-03-31 |
| 8 | `EV1-TL002-VI-FY202425` | Vodafone Idea Ltd | Vodafone Idea Ltd | FY2024-25 | 2025-03-31 |
| 9 | `EV1-TL002-VI-FY202526` | Vodafone Idea Ltd | Vodafone Idea Ltd | FY2025-26 | 2026-03-31 |

Indian financial year `FY2023-24` ends `2024-03-31`; the measure is a point-in-time count **as of** the
period end, taken from the Regulation 30 filing that reports that period (`G2`).

**Artefacts.** `docs/integration/artifacts/ev-1-telecom/collection-template.csv` (the sheet) and
`manifest-template.json` (the policy and gate record). Both ship blank; every row is
`MISSING EVIDENCE`.

---

## 3. Collection template — field dictionary

Twenty-nine columns. `Req` is `R` when the value is mandatory for a `FOUND` row, `-` otherwise.

| # | Column | Req | Format / permitted values | Meaning |
| :-- | :--- | :-- | :--- | :--- |
| 1 | `observation_id` | R | fixed, §2 | Primary key; matches the manifest |
| 2 | `issuer_name` | R | fixed, §2 | The corpus entity |
| 3 | `listing_entity` | R | fixed, §2 | The legal entity whose filing carries the figure |
| 4 | `issuer_identifier_cin` | R | 21-character CIN | Copied from the filing's cover, not from memory |
| 5 | `financial_year` | R | `FY2023-24` … `FY2025-26` | Fixed by `D2` |
| 6 | `period_end` | R | `YYYY-MM-DD` | Fixed mapping, §2 |
| 7 | `reporting_date` | R | `YYYY-MM-DD` | Date the count is stated for; must equal `period_end` unless the filing states otherwise, and any difference is explained in `notes` |
| 8 | `measure` | R | fixed string | `India-only active subscribers (VLR), whole count` |
| 9 | `vlr_count` | R | digits only, no separators, no decimals | The whole count (`D8`); unit conversion is carried in `conversion_applied`, not by editing this field |
| 10 | `reported_unit` | R | as printed (`count`, `million`, `crore`, `lakh`) | Exactly what the filing prints |
| 11 | `conversion_applied` | R | `NONE` \| `MILLIONS_x1E6` | What was done to reach a whole count; `NONE` when the filing prints individuals |
| 12 | `figure_status` | R | `ORIGINAL` \| `REVISED_OFFICIAL` | `REVISED_OFFICIAL` requires column 13 |
| 13 | `correction_statement` | when `REVISED_OFFICIAL` | quoted wording + page | The filing's own statement that it corrects/revises (`D9`) |
| 14 | `filing_title` | R | as filed | e.g. the announcement subject line |
| 15 | `filing_date` | R | `YYYY-MM-DD` | Date filed with the exchange |
| 16 | `filing_reference` | R | exchange announcement id / subject | Locator at the exchange |
| 17 | `source_locator` | R | URL | Where the document was obtained; the file itself stays on the local host |
| 18 | `page_table_reference` | R | `p. 42, table "Key operating metrics", row "India"` | Precise enough for a reviewer to land on the cell |
| 19 | `document_sha256` | R | 64 lowercase hex | Digest of the retained document |
| 20 | `page_text_sha256` | R | 64 lowercase hex | Digest of the page text as transcribed |
| 21 | `document_bytes` | R | digits | Retained document length |
| 22 | `capture_date` | R | `YYYY-MM-DD` | When the owner captured it |
| 23 | `captured_by` | R | name/handle | Who captured it |
| 24 | `check_india_scope` | R | `PASS` \| `FAIL` \| `PENDING` | Checklist A |
| 25 | `check_vlr_basis` | R | `PASS` \| `FAIL` \| `PENDING` | Checklist B |
| 26 | `check_jio_attribution` | R | `PASS` for Jio rows, `NA` otherwise | Checklist C |
| 27 | `verification_status` | R | `FOUND` \| `MISSING EVIDENCE` \| `CONFLICT` \| `PENDING REVIEW` | §4 |
| 28 | `conflict_group` | when `CONFLICT` | shared id, e.g. `CG-VI-FY202425` | Links the preserved conflicting entries |
| 29 | `notes` | when `PENDING REVIEW` or any ambiguity | free text | What is unresolved, in the reviewer's words |

**Entry rules.** One row per observation per figure. A revised figure is a **new row keyed to the same
observation** (the sheet is extended, not overwritten) so that `D6` is satisfied structurally; the
observation is `FOUND` only when exactly one figure survives as the current one and every other entry is
linked through `conflict_group` or carries `REVISED_OFFICIAL` with its correction wording.

---

## 4. Status vocabulary

| Status | Meaning | What must be present | What it blocks |
| :--- | :--- | :--- | :--- |
| `FOUND` | A permitted filing states the figure, and A–C pass | every `R` field, both digests, `PASS` on A and B, `PASS`/`NA` on C | — |
| `MISSING EVIDENCE` | No permitted document located, or the document does not state the measure | nothing (row stays blank) | EV-1 admission (`D7`) |
| `CONFLICT` | Two or more figures for the same observation, and no filing declares one a correction | both entries preserved, `conflict_group` set | EV-1 admission until an owner ruling (`G6`) |
| `PENDING REVIEW` | Captured but not yet verified: missing digest, ambiguous caption, unclear basis, second check outstanding | whatever is known, plus `notes` explaining the outstanding review | EV-1 admission |

Transitions are one-way on evidence and two-way only on review: `PENDING REVIEW` may become `FOUND`,
`CONFLICT` or `MISSING EVIDENCE`; `FOUND` may not become `MISSING EVIDENCE` without the owner recording
why the evidence was rejected — that record goes in `notes` and the register, never by silent deletion.

---

## 5. Verification checklists

### A — India-only scope (per observation)

- **A1** The caption names India (or the India column of a table that also carries Africa/other geography). Quote it in `notes`.
- **A2** No Africa, SAARC, subsea, enterprise-global or other non-India component is included.
- **A3** A consolidated global total is **not** used. Deriving India by subtracting a printed "other" figure is a derived number: record it as `PENDING REVIEW` with the arithmetic in `notes`, never as `FOUND`.
- **A4** The entity is the Indian carrier — Airtel: Bharti Airtel Ltd; Vi: Vodafone Idea Ltd; Jio: RIL's India digital services.
- **A5** Where the filing prints both India and consolidated, only the India figure is captured, and the consolidated one is recorded in `notes` for the reviewer.

### B — Active / VLR basis (per observation)

- **B1** The filing itself must say *active*, *VLR*, *active on the network*, or define the base as active. A bare "total subscribers" or "customer base" is **not** a VLR count.
- **B2** Where the filing prints both total and active, capture the active figure and note the total.
- **B3** Where the filing prints neither, do not infer, scale or borrow from another issuer or year: the row is `MISSING EVIDENCE` (`G1`).
- **B4** Where the base is stated after SIM consolidation, disconnection drives or a like adjustment, quote the adjustment wording.
- **B5** Do not combine a quarter-end active figure from one filing with an annual figure from another document; a mixed-basis row is `PENDING REVIEW`.

### C — Jio attribution (per Jio row)

- **C1** The figure is attributed to Jio's **India** subscriber base, not to RIL's consolidated digital revenue base or to any non-India operation.
- **C2** The segment/caption is quoted verbatim.
- **C3** The filing is by Reliance Industries Ltd, because Jio Platforms Ltd is unlisted and files nothing under Regulation 30; the attribution basis is recorded in `notes` (`G3`).
- **C4** If the figure is "Jio subscribers" with no India qualifier, the row is `PENDING REVIEW` until the owner rules whether the qualifier is implied.
- **C5** Confirm the count is not a group total that also includes the other two carriers' subscribers (obvious, but recorded).

### D — Evidence integrity (per observation)

- **D1** The document was downloaded **by hand, one at a time**, from NSE's corporate-filings pages (or the issuer's own copy where NSE does not carry it), for personal use. No script, runner or assistant fetch touched the exchange.
- **D2** `source_locator` records the address; `filing_reference` records the exchange announcement; the retrieval date and the NSE acknowledgement sentence are recorded (`W05` §6.4).
- **D3** Both digests and the byte length are recorded; the document is retained on the local host, outside the working tree.
- **D4** `page_table_reference` is specific enough that a reviewer re-obtaining the document lands on the same cell.
- **D5** Nothing from the document is copied into this repository except a short quoted caption where a checklist requires it.
- **D6** A second read — by the owner or a second person — confirms the digits, the caption and the page.

### E — Revision and conflict (per observation)

- **E1** Originals and revisions coexist; nothing is overwritten (`D6`).
- **E2** A later figure replaces an earlier one **only** where the filing says it corrects or revises it; that wording is quoted in `correction_statement`.
- **E3** A difference without such wording is a `CONFLICT` with a shared `conflict_group`; both figures stay.
- **E4** Which figure governs is an owner decision recorded in the register — not a reviewer's judgement.

---

## 6. Capture procedure (owner, on the host)

1. Open `collection-template.csv`; pick the row for the issuer and financial year.
2. Locate the Regulation 30 filing that reports the period end — the issuer's Q4/annual results announcement and its accompanying release. Do not open the annual report: `D4` admits Regulation 30 filings only (`G9`).
3. Download by hand, one at a time. Keep the file on the local host.
4. Hash it (`sha256sum`), note the byte length and the retrieval date.
5. Find the subscriber figure; record the caption, the page and the table.
6. Run checklists A, B and (for Jio) C. Any `FAIL` or unanswered item fixes the status: `PENDING REVIEW` or `MISSING EVIDENCE`, never a guess.
7. Fill the row. Whole count only; where the filing prints millions, set `reported_unit` to what is printed and `conversion_applied` to the multiplication actually applied (`G4`).
8. Second read (D6). Correct the row, not the document.
9. Update `manifest-template.json`: the observation's `verificationStatus`, the `filing` and `capture` blocks, and `admissionGate.observationsPresent`.
10. Run the checker in filled mode:

```
cd iips-platform && npx tsx scripts/ev1-telecom-package-check.ts --mode=filled
```

It will refuse a sheet that contradicts itself. It cannot tell you whether the page says what the row
claims — that is checklist D.

**Suggested order** (an efficiency note, not evidence): Airtel FY2025-26, then Vi FY2025-26, then Jio
FY2025-26, so that the most explicit disclosure proves the procedure; then backfill FY24 and FY25. Jio
last, because `G3` is the attribution that most needs a settled rule.

---

## 7. Repository handling and rights

- The document, its text and any extract stay on the owner's host, outside the working tree (`W05` §6.2).
- The repository receives the locator, the page reference, the byte length and the two digests (`W05` §6.3).
- A reviewer re-obtains the document and compares digests; that is the only reproducibility this corpus claims.
- The manifest carries the acknowledgement sentence: *"Issuer filing downloaded by hand from NSE on
  &lt;date&gt; for personal use; NSE Copyright policy as updated 21/10/2025; Copyright Act s. 52(1)(a)(i)."*
- No TRAI page, vendor benchmark or third-party dataset is used (`PA-PH-A-12 §18.1(3)`; `CR-3`).

---

## 8. Policy gaps

As prepared, none of these was resolved here; `G1`–`G5` and `G8` were subsequently ruled (lock note
below, 2026-12-24 — `G2`/`G3`/`G4` at the spot-check that accepted the nine extracted figures).
Each remaining gap needs an owner ruling before or during capture; capture is complete, so `G6`, `G7`
and `G9` are the only gaps still open.

| id | Gap | Why it matters | Owner options |
| :-- | :--- | :--- | :--- |
| **G1** · **DECIDED 2026-12-24** | **VLR is a regulator-published metric, not an issuer-reported one.** Carriers' Regulation 30 releases typically disclose *total* subscribers or a defined "customer base"; VLR (visitors on the register) is a TRAI performance-indicator series. `D3` asks for VLR; `D4` bars the only source that publishes it. | If no permitted filing states a VLR count, **all nine observations are `MISSING EVIDENCE`** and `D7` makes EV-1 permanently unassemblable. This is the one gap that can stop the work outright. | Ruled 2026-12-24 (single user): the issuer filing's own VLR/active disclosure is the accepted measure for EV-1 — no regulator or third-party source (manifest `G1` basis). |
| **G2** · **DECIDED 2026-12-24** | **Annual period versus quarterly disclosure.** Regulation 30 KPI disclosure is quarterly; `TL-002` requires an annual period. The year-end figure sits in the Q4 announcement, which reports both the quarter and the year. | Determines whether a 31-March point-in-time count satisfies "annual", and starts the 200-day freshness clock (FY2025-26 → 2026-10-17). | Ruled 2026-12-24 (spot-check): the Q4/annual announcement's period-end count is the annual observation; the elapsed FY2025-26 freshness date was accepted with the figures as extracted (manifest `G2` basis) |
| **G3** · **DECIDED 2026-12-24** | **Jio attribution.** Jio Platforms Ltd is unlisted and files nothing under Regulation 30; the figure appears inside Reliance Industries Ltd's filing. The corpus therefore keys a brand, not a listed issuer. | `D5` settles *what* must be identified, not *whose* filing and identifier carry it; the `issuer_identifier_cin` field would hold RIL's CIN for a Jio observation. | Ruled 2026-12-24 (spot-check): RIL is the listing entity, its CIN as printed carries the Jio observations, the Jio-India segment qualifier is recorded per row; Airtel/Vi CINs are not printed on their releases and are waived (manifest `G3` basis) |
| **G4** · **DECIDED 2026-12-24** | **Whole-count precision.** `D8` asks for actual whole counts, but releases often print one decimal in millions. A multiplied figure is derived, not filed. | Decides whether `MILLIONS_x1E6` rows can be `FOUND`, and how much precision the calibration can honestly claim. | Ruled 2026-12-24 (spot-check): conversions are admissible with `conversion_applied` recorded — `MILLIONS_x1E6` (Jio, Vi) and `THOUSANDS_x1E3` (Airtel; enum added with this approval) (manifest `G4` basis) |
| **G5** · **DECIDED 2026-12-24** | **India-only versus `CONSOLIDATED`.** `qualification/types.ts:320` fixes `requiredStatementScope: 'CONSOLIDATED'`; `D3` selects India-only. For Airtel the two differ by the Africa business; for RIL by everything outside Jio. | The corpus would not be directly usable under the qualification policy as written; a declared deviation is needed or the rows will silently mis-scope a later `TL_SUBSCRIBERS` binding. | Locked 2026-12-24 (single user): admit the India-only VLR scope of D3 as a declared deviation from `requiredStatementScope: 'CONSOLIDATED'`, recorded per observation in `checks.indiaOnlyScope`; the statement policy itself is not restated (manifest `G5` basis). |
| **G6** | **`CONFLICT` versus the all-nine gate.** `D7` requires all nine; `D6`/`D9` require conflicting figures to be preserved. | If a `CONFLICT` row cannot be `FOUND`, one unlabelled restatement blocks the whole corpus. | Rule that a preserved conflict with an owner-chosen governing figure counts as `FOUND`, or that it blocks |
| **G7** | **Capture is manual and local by policy.** No script, runner or assistant may fetch from NSE; this environment holds no filing and cannot verify a digest. | Admission depends entirely on the owner's host record; the checker only reads what the owner writes. | Accept the manual route (already the policy), or revisit `W05` §6 |
| **G8** · **DECIDED 2026-12-24** | **No admission schema exists for EV-1.** The packet defines `EV-1` by description only. | Without an adopted shape, "admitted" has no meaning and a later reviewer cannot test the corpus. | Locked 2026-12-24 (single user): adopt `iips-ev-1-telecom-subscriber-manifest/1` as prepared here; `admissionGate` is its required field set (manifest `G8` basis). |
| **G9** | **`D4` narrows the W05 route.** `W05` §6.1 permits regulations 33/34 filings (results with XBRL, annual report); `D4` admits Regulation 30 only. | The annual report — the most likely place for a clean year-end subscriber table — is excluded, and second-document verification must come from another Regulation 30 filing. | Confirm the narrowing is intended; if not, widen `D4` |

**Lock note — 2026-12-24 (single-user default; Ramki is owner, PA and implementer):** `G1`, `G5` and
`G8` are **DECIDED** — bases recorded verbatim in `manifest-template.json`. The spot-check of
2026-12-24 then ruled `G2`, `G3` and `G4` **DECIDED** on the same record as the nine extracted figures.
`G6`, `G7` and `G9` remain open.

**Nothing above is a recommendation to change `PA-PH-A-12`.** These are the questions the approved
decision set leaves open — now three of them — recorded so that capture does not silently answer them
by accident.

---

## 9. The machine-readable package and the checker

`docs/integration/artifacts/ev-1-telecom/manifest-template.json` — schema
`iips-ev-1-telecom-subscriber-manifest/1`; records the authority chain, `D1`–`D9`, the gate
(`observationsRequired: 9`, `observationsPresent: 9`, `admissionState: ADMITTED`, `ev1Admitted:
true`, `calibrationAuthorised: false`), the vocabulary, the nine `FOUND` observations and `G1`–`G8`
(`G1`–`G5` and `G8` DECIDED, `G6`/`G7` open).

`iips-platform/scripts/ev1-telecom-package-check.ts` — validates the sheet and the manifest against each
other and against the decisions.

| Mode | Accepts | Refuses |
| :--- | :--- | :--- |
| `--mode=template` (default) | blank rows, all `MISSING EVIDENCE`, manifest `TEMPLATE_ONLY_NOT_ASSEMBLED` | any value field filled; any `FOUND` row |
| `--mode=filled` | `FOUND` rows with value, unit, conversion, filing block, both digests, `PASS` on A and B | missing digest or page reference; non-numeric count; malformed digest; `REVISED_OFFICIAL` without correction wording; `PASS` on Jio attribution for a non-Jio row |

Both modes refuse: a sheet that is not exactly nine rows; a duplicated, missing or unknown observation
id; a period end or issuer that does not match §2; a status outside the four; `MISSING EVIDENCE` with
values attached; `CONFLICT` without a conflict group; an admission claim below nine rows; and any
`calibrationAuthorised: true`.

---

## 10. Validation executed

| # | Check | Command | Result |
| :-- | :--- | :--- | :--- |
| 1 | Package structure, template mode | `npx tsx scripts/ev1-telecom-package-check.ts` | **PASS** — 9 rows, blank, 0 `FOUND`, gate 0/9, `admitted=false` |
| 2 | Acceptance path, filled mode, on a **synthetic `/tmp` fixture that is not committed** | `--mode=filled --csv=/tmp/filled.csv` | **PASS** — 9/9, `admitted=true`, `calibration=false` |
| 3 | Negative — a value present in template mode | `--csv=/tmp/neg1.csv` | **FAIL as intended**, exit 1 (8 problems) |
| 4 | Negative — an eight-row sheet | `--csv=/tmp/neg2.csv` | **FAIL as intended**, exit 1 (row count + missing observation) |
| 5 | TypeScript | `npm run typecheck` | clean |
| 6 | Roster lint | `npm run lint:rosters` | **PASS** — 19 rosters, 0 failed, none modified |
| 7 | Suite | `npm test` | **684 / 684 pass**, 0 fail |
| 8 | Whitespace | `git diff --check` | clean |
| 9 | Admission re-validation (2026-12-24) | `npx tsx scripts/ev1-telecom-package-check.ts --mode=filled` | **PASS** — 9/9 `FOUND`, gate 9/9 `ADMITTED`, `ev1Admitted=true`, `calibrationAuthorised=false`; suite green (`npm test` 996 pass / 39 env-set fail, `test:iid` 2758 pass / 0 fail / 1 skip, `test:integration` 140 pass, typecheck clean) |

No test, pin, engine, calibration file or certification state was touched by this package. The
admission step of 2026-12-24 moved only the `TL-002` readiness row (`CONFLICT → MAPPED`, owner-approved
and recorded in the G-A-R reconciliation). The synthetic fixtures used in rows 2–4 live in `/tmp` and
are deliberately not committed: a synthetic subscriber count in this repository would be exactly the
fabricated evidence this package forbids.

---

## 11. Readiness statement

**EV-1 IS ADMITTED (2026-12-24).** 9 of 9 observations are `FOUND` — extracted directly from the
evidence-branch filings (`origin/evidence/telecom-ev1-intake` @ `65e1b97`, 9/9 document digests
verified), spot-checked by the owner as a single table and accepted as extracted (printed subscriber
bases under `G1`; `×1,000` conversion approved for Airtel; Airtel/Vi CINs waived). The manifest gate
reads `observationsPresent: 9`, `admissionState: ADMITTED`, `ev1Admitted: true`,
`calibrationAuthorised: false`, and the checker passes in filled mode (§10 row 9).

`ADMITTED — 9/9 FOUND; CALIBRATION NOT AUTHORISED.`

`SD-3` telecom band work now has a corpus; only the owner starts it. The three gaps that remain open
(`G6`, `G7`, `G9`) are outside the admission gate and are recorded in §8.

---

## 12. What this package does not authorise

- No calibration, no band value, no `TL-002` boundary — `PA-PH-A-12` approved the method, not the numbers.
- No `G-3` implementation, no v3 engine, no certification, no live qualification, no release; the only
  registry movement is the owner-approved `TL-002` `CONFLICT → MAPPED` recorded in the G-A-R reconciliation.
- No change to `PA-PH-A-12`, the calibration files or any pin; no other readiness row moved.
- No filing download, no automated retrieval, no TRAI or vendor access, no estimated or imputed value.

---

## 13. Working tree, PR and recording

- Baseline `b4031d72`; branch `arena/04f25b84-iips-review-recovered`; PR #699 open, unmerged, no new PR.
- New in this step: this document, `artifacts/ev-1-telecom/collection-template.csv`,
  `artifacts/ev-1-telecom/manifest-template.json`, `iips-platform/scripts/ev1-telecom-package-check.ts`.
- Register/tracker recording is **not** made here: the admission is recorded in the manifest gate (§9),
  this document's readiness statement (§11) and the G-A-R reconciliation. A tracker append for the EV-1
  admission remains a separate act if the owner wants one.
