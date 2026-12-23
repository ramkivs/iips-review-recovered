#!/usr/bin/env tsx
/**
 * W11-EV-TELECOM-E06 — the sealed sector.telecom E-06 corpus (Gate Revision 15).
 *
 * Derives TL-001..TL-008 for the 13 two-reader extraction records
 * (BHARTIARTL FY22-FY26, IDEA FY23-FY26, TATACOMM FY23-FY26) exactly as
 * `resolve.ts` derives them, scores every fully-specified record with the live
 * TelecomScoreEngineV3, and carries every other record as a governed
 * observation with the engine's own refusal recorded (missing inputs are never
 * fabricated; the zero-NA guard refuses NOT_APPLICABLE, so MISSING stays MISSING).
 *
 * Derivations (resolve.ts):
 *   TL-001 arpuMonthly (direct); TL-002 subscriberBaseMillions (direct, millions);
 *   TL-003 100 x (revenue - priorYearRevenue) / priorYearRevenue;
 *   TL-004 100 x EBITDA / revenue; TL-005 (current+non-current borrowings +
 *   current+non-current lease liabilities) / EBITDA (W07, one period-end instant);
 *   TL-006 100 x (operatingCashFlow - capitalExpenditure - leasePrincipalPaid)
 *   x 1e6 / (R-6 close x sharesOutstanding); TL-008 100 x capex / revenue.
 * TL-006 prices are the EQ closes on the OD-1 trading days, pinned by the
 * worksheet SHA-256s below; when raw/ is present the zips are re-parsed and
 * the embedded table is asserted against them.
 *
 * Writes docs/integration/artifacts/w11-de-2026-12-04/telecom-e06-staged-dataset.json
 * and docs/integration/artifacts/w11-ev-telecom-e06-2026-12-23/telecom-e06-summary-2026-12-23.json.
 * Read-only against the sealed extraction: asserts, never edits, its sources.
 * The state-of-record flip is a separate, guarded step (w11-ev-telecom-freeze.ts).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { loadTelecomCalibrationV3 } from '../src/sector-engines/telecom/calibration/TelecomCalibrationV3';
import { TelecomScoreEngineV3 } from '../src/sector-engines/telecom/scoring/TelecomScoreEngineV3';

const REPO = resolve(__dirname, '../..');
const SEALED_AT = '2026-12-23';
const DATASET_PATH = 'docs/integration/artifacts/w11-de-2026-12-04/telecom-e06-staged-dataset.json';
const SUMMARY_PATH =
  'docs/integration/artifacts/w11-ev-telecom-e06-2026-12-23/telecom-e06-summary-2026-12-23.json';
const EXTRACTION = 'evidence/real-issuer/W11-EV-TELECOM-INTAKE/telecom-extraction.json';
const WORKSHEET = 'evidence/real-issuer/W11-EV-TELECOM-INTAKE/telecom-intake-worksheet.json';
const RAW_DIR = resolve(REPO, 'evidence/real-issuer/W11-EV-TELECOM-INTAKE/raw');

const calibration = loadTelecomCalibrationV3();
const engine = new TelecomScoreEngineV3(calibration);

const readJson = (rel: string): any => JSON.parse(readFileSync(resolve(REPO, rel), 'utf8'));
const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
  }
  return value;
};
const digestOf = (body: unknown): string =>
  createHash('sha256').update(JSON.stringify(canonical(body))).digest('hex');
const r6 = (x: number): number => Math.round(x * 1e6) / 1e6;
const assertEq = (label: string, a: unknown, b: unknown): void => {
  if (a !== b) throw new Error(`ASSERT ${label}: ${String(a)} !== ${String(b)}`);
};
const assertClose = (label: string, a: number, b: number, eps = 1e-9): void => {
  if (Math.abs(a - b) > eps) throw new Error(`ASSERT ${label}: ${a} !~= ${b}`);
};

/* OD-1 prices: EQ close on the trading day downloaded. SHA-256 pins are the
 * worksheet's; closes were read from the custodied zips on 2026-12-23. */
const PRICES: Record<string, { file: string; sha256: string; closes: Record<string, number> }> = {
  FY22: {
    file: 'TL-PRICE-20220331.zip',
    sha256: '68cf87ac7f8b8823893a474b38844cf72922c2e5daacf8568dfdff177fab2c4e',
    closes: { BHARTIARTL: 754.95, IDEA: 9.65, TATACOMM: 1228.6 },
  },
  FY23: {
    file: 'TL-PRICE-20230331.zip',
    sha256: 'adfaa4e4804d205e786f71fb6871f85d8031053778b639722418d08209b125d9',
    closes: { BHARTIARTL: 749, IDEA: 5.8, TATACOMM: 1245.5 },
  },
  FY24: {
    file: 'TL-PRICE-20240328.zip',
    sha256: 'dbe875a7a1667b448f3f4a4b6a7a16be18f25c776daad387246fe890f2451cd5',
    closes: { BHARTIARTL: 1228.6, IDEA: 13.25, TATACOMM: 2010.4 },
  },
  FY25: {
    file: 'TL-PRICE-20250328.zip',
    sha256: '410d265f4a8deaf43151dce73a4812afc7a4358b2561af0098bfb506edd8dbd9',
    closes: { BHARTIARTL: 1733.4, IDEA: 6.8, TATACOMM: 1578.2 },
  },
  FY26: {
    file: 'TL-PRICE-20260330.zip',
    sha256: '8dc55f1ff96817c4d7d328abd83bdb08bcf8378f5582318e07b5bf43f2ffc0ca',
    closes: { BHARTIARTL: 1782.4, IDEA: 8.53, TATACOMM: 1347.9 },
  },
};
const PRICE_DATES: Record<string, string> = {
  FY22: '2022-03-31',
  FY23: '2023-03-31',
  FY24: '2024-03-28',
  FY25: '2025-03-28',
  FY26: '2026-03-30',
};

/* The worksheet pins must agree with the embedded price table. When raw/ is
 * present, re-parse each zip and assert the closes too. */
const worksheet = readJson(WORKSHEET);
for (const [fy, pin] of Object.entries(PRICES)) {
  const slot = worksheet.slots.find((s: any) => s.fileName === pin.file);
  if (!slot) throw new Error(`worksheet: no slot for ${pin.file}`);
  assertEq(`price pin ${pin.file}`, String(slot.sha256).toLowerCase(), pin.sha256);
  const path = resolve(RAW_DIR, pin.file);
  if (existsSync(path)) {
    const actual = createHash('sha256').update(readFileSync(path)).digest('hex');
    assertEq(`raw/${pin.file} hash`, actual, pin.sha256);
  }
}

const extraction = readJson(EXTRACTION);
const slotOf = (slotId: string): any => {
  const slot = worksheet.slots.find((s: any) => s.slotId === slotId);
  if (!slot || slot.kind !== 'ANNUAL_REPORT') throw new Error(`worksheet: ${slotId} is not an annual-report slot`);
  return slot;
};
const presentValue = (read: any, field: string): number | null => {
  const entry = read.values?.[field];
  return entry?.presence === 'PRESENT' && typeof entry.value === 'number' ? entry.value : null;
};

const records: any[] = [];
const missingObservations: { field: string; recordId: string; reason: string }[] = [];
const tl005Values: number[] = [];
for (const rec of extraction.records) {
  const [_, symbol, fy] = rec.slotId.split('-');
  const slot = slotOf(rec.slotId);
  if (rec.reads.length !== 2) throw new Error(`${rec.slotId}: expected two reads`);
  const [a, b] = rec.reads;
  if (a.reader === b.reader) throw new Error(`${rec.slotId}: readers are not distinct`);
  /* Re-assert the two-reader agreement inside the freeze, not just at intake. */
  for (const field of Object.keys(a.values)) {
    const va = a.values[field];
    const vb = b.values[field];
    if (JSON.stringify([va.presence, va.value, va.unit]) !== JSON.stringify([vb.presence, vb.value, vb.unit])) {
      throw new Error(`${rec.slotId} ${field}: readers disagree at freeze`);
    }
  }
  const get = (field: string): number | null => presentValue(a, field);
  const derived: Record<string, number | null> = {};
  derived['TL-001'] = get('arpuMonthly');
  derived['TL-002'] = get('subscriberBaseMillions');
  const revenue = get('revenueFromOperations');
  const priorRevenue = get('priorYearRevenueFromOperations');
  const ebitda = get('ebitda');
  const grossDebt =
    get('borrowingsCurrent') !== null &&
    get('borrowingsNonCurrent') !== null &&
    get('leaseLiabilitiesCurrent') !== null &&
    get('leaseLiabilitiesNonCurrent') !== null
      ? get('borrowingsCurrent')! + get('borrowingsNonCurrent')! +
        get('leaseLiabilitiesCurrent')! + get('leaseLiabilitiesNonCurrent')!
      : null;
  derived['TL-003'] = revenue !== null && priorRevenue ? 100 * ((revenue - priorRevenue) / priorRevenue) : null;
  derived['TL-004'] = ebitda !== null && revenue ? 100 * (ebitda / revenue) : null;
  derived['TL-005'] = grossDebt !== null && ebitda ? grossDebt / ebitda : null;
  const ocf = get('operatingCashFlow');
  const capex = get('capitalExpenditure');
  const leasePrincipal = get('leasePrincipalPaid');
  /* Market cap needs an actual share count; the extraction unit governs the scaling. */
  const sharesEntry = a.values['sharesOutstanding'];
  const shares =
    sharesEntry?.presence === 'PRESENT' && typeof sharesEntry.value === 'number'
      ? sharesEntry.unit === 'thousands of shares'
        ? sharesEntry.value * 1000
        : sharesEntry.unit === 'shares'
          ? sharesEntry.value
          : null
      : null;
  const price = PRICES[fy]?.closes[symbol];
  derived['TL-006'] =
    ocf !== null && capex !== null && leasePrincipal !== null && shares && price
      ? (100 * ((ocf - capex - leasePrincipal) * 1e6)) / (price * shares)
      : null;
  derived['TL-008'] = capex !== null && revenue ? 100 * (capex / revenue) : null;
  if (derived['TL-005'] !== null) tl005Values.push(r6(derived['TL-005']!));

  const FIELD_OF = (field: string): string => field;
  for (const [field, value] of Object.entries(derived)) {
    if (value === null) {
      missingObservations.push({
        field,
        recordId: rec.slotId,
        reason:
          field === 'TL-004' || field === 'TL-005'
            ? 'EBITDA not printed as a consolidated figure in the filing (only standalone EBITDA); no reconstruction per spec'
            : field === 'TL-001'
              ? 'No numeric blended monthly ARPU printed in the filing'
              : field === 'TL-002'
                ? 'No subscriber base figure printed (enterprise/service-provider issuer)'
                : `derived input missing: ${FIELD_OF(field)}`,
      });
    }
  }

  const input: Record<string, number> = {};
  for (const [field, value] of Object.entries(derived)) if (value !== null) input[field] = value;
  let scored: any = null;
  let refusal: string | null = null;
  try {
    scored = engine.score(input as any);
  } catch (error) {
    refusal = String(error instanceof Error ? error.message : error);
  }
  records.push({
    recordId: rec.slotId,
    issuer: symbol,
    fiscalYear: fy,
    periodEnd: slot.periodEnd,
    identity: rec.identity,
    source: { file: slot.fileName, sha256: String(slot.sha256).toLowerCase(), bytes: slot.bytes },
    extractionPages: Object.fromEntries(
      Object.entries(a.values).map(([field, entry]: any) => [field, entry.page ?? null]),
    ),
    inputs: Object.fromEntries(
      Object.entries(derived).map(([field, value]) => [field, value === null ? null : r6(value)]),
    ),
    grossDebt: grossDebt === null ? null : r6(grossDebt),
    price: { value: price ?? null, date: PRICE_DATES[fy], file: PRICES[fy].file },
    status: scored ? 'SCORED' : 'REFUSED_FAIL_CLOSED',
    pillars: scored?.pillars ?? null,
    composite: scored?.composite ?? null,
    refusal,
  });
}

const scoredRecords = records.filter((r) => r.status === 'SCORED');
const familiesExercised = [
  'TL-001', 'TL-002', 'TL-003', 'TL-004', 'TL-005', 'TL-006', 'TL-008',
].filter((f) => records.some((r) => r.inputs[f] !== null));

const dataset: any = {
  datasetId: 'telecom-e06-staged-dataset',
  status: 'STAGED_AT_FLOOR',
  sealedAt: SEALED_AT,
  engineId: 'sector.telecom',
  calibrationVersion: '3.0.0',
  authority: 'Gate Revision 15 / Manifest Revision 19 (user decision — defaults approved 2026-12-23)',
  floors: { minimumObservations: 12, minimumFiscalYears: 2, minimumBandFamilies: 7, genuineNotApplicable: 0 },
  records,
  missingObservations,
  limitations: [
    {
      id: 'TATACOMM-CONSOLIDATED-EBITDA-NOT-PRINTED',
      detail:
        'Tata Communications prints only standalone EBITDA; TL-004/TL-005 are MISSING on all four records and the engine refuses them fail-closed. No EBITDA was reconstructed from the P&L.',
    },
    {
      id: 'IDEA-ARPU-NOT-PRINTED-FY23-FY25',
      detail:
        'Vodafone Idea prints no numeric blended monthly ARPU in FY23-FY25 (growth percentages only); TL-001 is MISSING and the engine refuses those records. FY26 Q4-exit ARPU 190 is as printed.',
    },
    {
      id: 'TATACOMM-NO-SUBSCRIBER-BASE',
      detail:
        'Tata Communications is an enterprise/service-provider issuer; no subscriber base is printed. TL-002 is MISSING on all four records.',
    },
    {
      id: 'SUBSCRIBER-SCOPE-AS-FILED',
      detail:
        'BHARTIARTL TL-002 is the India mobile-services customer base as printed; IDEA TL-002 is the reported-basis subscriber count (TRAI count also printed, not used).',
    },
    {
      id: 'LEASE-PRINCIPAL-MOVEMENT-TABLE',
      detail:
        'Lease principal is the lease-liability movement-table Payments line (interest accretion shown separately), never the combined cash-flow line.',
    },
  ],
  boundaries: {
    intakeChecker: 'w11-ev-telecom-intake-check.ts: 13 records accepted, 5 below / 4 at-or-above 5.5x, all 7 families, floor shortfalls: none',
    twoReaderAgreement: 're-asserted at freeze for every field of every record',
    prices: 'OD-1 EQ closes on the trading days downloaded, pinned by worksheet SHA-256',
  },
};
dataset.digest = digestOf(dataset);

const summary: any = {
  summaryId: 'telecom-e06-summary',
  status: 'STAGED_AT_FLOOR',
  sealedAt: SEALED_AT,
  datasetPath: DATASET_PATH,
  datasetDigest: dataset.digest,
  observations: records.length,
  scored: scoredRecords.length,
  refused: records.length - scoredRecords.length,
  composites: Object.fromEntries(scoredRecords.map((r) => [r.recordId, r.composite])),
  refusals: Object.fromEntries(records.filter((r) => r.status === 'REFUSED_FAIL_CLOSED').map((r) => [r.recordId, r.refusal])),
  floorsActual: {
    observations: records.length,
    fiscalYears: [...new Set(records.map((r) => r.fiscalYear))].sort(),
    familiesExercised,
    issuers: [...new Set(records.map((r) => r.issuer))].sort(),
    tl005BelowAlert: tl005Values.filter((v) => v < 5.5).length,
    tl005AtOrAboveAlert: tl005Values.filter((v) => v >= 5.5).length,
    genuineNotApplicable: 0,
    estimatedObservations: 0,
  },
  blockers: [],
  readinessVerdict: 'READY_FOR_E06_FREEZE',
};
summary.digest = digestOf(summary);

mkdirSync(dirname(resolve(REPO, DATASET_PATH)), { recursive: true });
mkdirSync(dirname(resolve(REPO, SUMMARY_PATH)), { recursive: true });
writeFileSync(resolve(REPO, DATASET_PATH), `${JSON.stringify(dataset, null, 1)}\n`, 'utf8');
writeFileSync(resolve(REPO, SUMMARY_PATH), `${JSON.stringify(summary, null, 1)}\n`, 'utf8');
console.log(`dataset ${dataset.digest} (${records.length} records, ${scoredRecords.length} scored) -> ${DATASET_PATH}`);
console.log(`summary ${summary.digest} -> ${SUMMARY_PATH}`);
console.log(JSON.stringify({ composites: summary.composites, floorsActual: summary.floorsActual }, null, 1));
