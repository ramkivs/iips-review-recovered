# CM-006 Screen-Capture Worksheet — W11-EV-CAPITAL-MARKETS-CM006-SCREEN

Operator worksheet for the screen-first capture leg (spec: `cm006-screen-intake-spec.json`).
Run AFTER the PA basis ruling (P1). Two phases: (1) download + screen, (2) pin + push PASS slots only.

## Slots (12)

| Slot | Issuer | Vintage | Web-screen verdict | AR source |
|---|---|---|---|---|
| NIPPONINDIA-FY24 | Nippon Life India AMC | FY24 | PASS proven (FY25 book comparative 7.97%) | mf.nipponindiaim.com FinancialReports listing (confirm URL) |
| NIPPONINDIA-FY25 | Nippon Life India AMC | FY25 | PASS proven (8.26% QAAUM total) | Direct PDF known — see spec |
| NIPPONINDIA-FY26 | Nippon Life India AMC | FY26 | Verify at screen | Same listing |
| ABSLAMC-FY24 | Aditya Birla Sun Life AMC | FY24 | Verify at screen | mutualfund.adityabirlacapital.com/shareholders/annual-reports |
| ABSLAMC-FY25 | Aditya Birla Sun Life AMC | FY25 | PASS proven (6.30% ex-ETF) | Same listing |
| ABSLAMC-FY26 | Aditya Birla Sun Life AMC | FY26 | PASS proven (6.02% ex-ETF) | Same listing |
| ICICIPRUAMC-FY24 | ICICI Prudential AMC | FY24 | PROBABLE — verify | icicipruamc.com/investor-relations/annual-reports |
| ICICIPRUAMC-FY25 | ICICI Prudential AMC | FY25 | PROBABLE — verify | Same listing |
| ICICIPRUAMC-FY26 | ICICI Prudential AMC | FY26 | PROBABLE — verify | Same listing |
| UTIAMC-FY24 | UTI Asset Management | FY24 | PROBABLE-WEAK — verify | UTI AMC IR / BSE (confirm) |
| UTIAMC-FY25 | UTI Asset Management | FY25 | PROBABLE-WEAK — verify | UTI AMC IR / BSE (confirm) |
| UTIAMC-FY26 | UTI Asset Management | FY26 | PROBABLE-WEAK — verify | UTI AMC IR / BSE (confirm) |

Reserve logic: need >= 5 scored records total across this leg (base admissible = 3). Nippon + ABSL
are primary (6 slots); ICICI Pru / UTI slots enter custody only if a primary slot fails at screen.

## Phase 1 — download + screen (per slot)

1. Download the AR PDF to `cm006screen-downloads\` (script does this; fill `$null` URLs first).
2. Screen the PDF text (script python step if available; else open PDF and Ctrl-F):
   - `market share` — capture EVERY hit with % nearby: exact quote, pdfPage, basis words
     (QAAUM / quarterly average / MAAUM / monthly average / closing / end of period).
   - `closing` / `end of period` near AUM — closing-level pair printable? (current + prior year levels)
   - Standalone P&L present? (fee income line + employee benefits + other expenses lines)
3. Record verdict per slot in `cm006-screen-verdicts.json` (upload back to arena):
   PASS = entity total-MF share % printed (any stated basis, recorded) + closing pair Y/N + P&L Y/N.
   FAIL = segment-only / investor-count / SIP shares, qualitative-only, or scan/no text layer.
   Scan PDFs: mark FAIL_TEXT_LAYER (do not OCR-guess; visual reads only if arena directs).

## Phase 2 — custody (PASS slots only, script -Commit)

1. Edit `$PassSlots` in `scripts/push-cm006-screen.ps1` to the PASS list from verdicts.
2. Run `powershell -File scripts\push-cm006-screen.ps1 -Commit` from repo root (arena branch checked out).
3. Script copies PASS PDFs to `evidence\real-issuer\W11-EV-CAPITAL-MARKETS-CM006-SCREEN-INTAKE\raw\`,
   prints SHA-256 pins (paste into reply), commits and pushes branch
   `evidence/capital-markets-cm006screen-raw`.
4. Reply with: branch tip, pins, and path to `cm006-screen-verdicts.json`.

## Notes

- Do NOT push FAIL slots or screen downloads folder (only PASS PDFs enter custody).
- Keep filenames: `<ISSUERID>_FY<YY>.pdf` (e.g. `NIPPONINDIA_FY25.pdf`).
- If a listing-page URL moved, correct the `$Urls` table in the script header and note it in verdicts.

## Addendum 2026-12-22 (SS16.607) — ABSL FY26 custody

PA rulings: CM-002 stated-basis extension (computed-from-levels) + this addendum.
Operator: download ABSLAMC FY26 annual report (ABSL annual-reports listing) to
`ABSLAMC_FY26.pdf`, note the HOLD reason from the first screen round, append the file +
manifest entry (slotId/file/bytes/sha256/basis/cm002 check) to branch
`evidence/capital-markets-ev3-raw`, and push. Arena extracts on receipt (expected:
Directors' Report share print + QAAUM levels with FY25 comparative in-book).

## Addendum SS16.608 - ABSLAMC FY26 custody landed and extracted

- Evidence tip `771f14e8` (successor to `b9053e5a`): `ABSLAMC_FY26.pdf` (8,053,616 B, sha256 `0d2b8c28…298`) + `absl_fy26_custody_addendum.json` (HOLD reason: Phase-1 screen closing=0 on CM-002). Arena rehash MATCH.
- Extracted from custodied PDF: CM-001 435,866 (Board Report pdfp52); CM-002 +14.1835% computed from printed QAAUM levels (extension act SS16.607); CM-004 39.0735 standalone P&L pdfp151; CM-005 100.0 Note 17 total; CM-006 6.02% excl-ETF pdfp52 (MD&A 5.3% context).
- Reseal fp `59581396…`; replay: ABSL FY26 PASS 78.6 → admissible 8/8. P5 arc next (generator/dataset/CMK-R1/rev-8/gate/record/registry).
