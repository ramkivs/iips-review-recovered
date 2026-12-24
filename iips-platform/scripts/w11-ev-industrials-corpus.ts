#!/usr/bin/env tsx
/**
 * W11-EV-INDUSTRIALS-E06 — builds the frozen sector.industrials E-06 dataset (12 issuer-years of three
 * issuers: Cummins India, Siemens Ltd, Transport Corporation of India) from the committed intake reads
 * (READ1 + READ2 corrigenda E-C1/E-S1, custody verified 26/26 report-bound at evidence 81eb71d7) and
 * scores each record with the live IndustrialsScoreEngineV3.
 *
 * A record the scorer refuses is retained as REFUSED with the scorer's own error — the refusal is
 * evidence, not a build failure (telecom precedent). Structural inconsistencies (unpinned document,
 * missing governance waiver for a value-less IM-008, CIN/ISIN disagreement) throw.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-industrials-corpus.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { GOVERNANCE_WAIVERS } from '../src/investment/qualification/waivers';
import { loadIndustrialsCalibrationV3 } from '../src/sector-engines/industrials/calibration/IndustrialsCalibrationV3';
import { IndustrialsScoreEngineV3 } from '../src/sector-engines/industrials/scoring/IndustrialsScoreEngineV3';
import { datasetDigestOf } from './lib/w11deGate';

const REPO = resolve(__dirname, '../..');
const INTAKE = 'evidence/real-issuer/W11-EV-INDUSTRIALS-INTAKE';
export const DATASET_PATH = 'docs/integration/artifacts/w11-de-2026-12-04/industrials-e06-frozen-dataset.json';
const EVIDENCE_TIP = '81eb71d7c897a9d9e8c27993555347e2dca0da30';

/* CINs read from the custodied filings themselves (cover/registry pages), 2026-12-24. */
const CIN_BY_TICKER: Record<string, string> = {
  CUMMINSIND: 'L29112PN1962PLC012276',
  SIEMENS: 'L28920MH1957PLC010839',
  TCI: 'L70109TG1995PLC019116',
};

/* Git blob ids of the custodied PDFs at evidence tip 81eb71d7 (git ls-tree of evidence/industrials-intake-raw). */
const GIT_BLOB_BY_FILE: Record<string, string> = {
  'IND-CUMMINS-FY23.pdf': 'd1f3d589bb1eb815a4778ec984113a9687ad21ee',
  'IND-CUMMINS-FY24.pdf': '3c4ac6430d496f0a48f1a3760cefe2425a063097',
  'IND-CUMMINS-FY25.pdf': '3fe943fd591b52fcbb568393190116d31f00e2d8',
  'IND-CUMMINS-FY26.pdf': '181f59813bf8077d46a5dd714430845607f6745a',
  'IND-SIEMENS-FY23.pdf': '8b47d39ac08d6139d2446513386b8ce0e372d267',
  'IND-SIEMENS-FY24.pdf': '7d406406a4050c7efa900c1a8db5a59e26977904',
  'IND-SIEMENS-FY25.pdf': '5ed2c0e6f5e02c5b0530efec75007ff5c1dcef07',
  'IND-SIEMENS-FY26.pdf': '5ca6175863f06a74b33501742e14004a7f287366',
  'IND-TCI-FY23.pdf': '73b607ad4f0f9897b0c57fa94711e8582207ce91',
  'IND-TCI-FY24.pdf': '76900cfa354907ae806cf24a2d405bf69918f949',
  'IND-TCI-FY25.pdf': '9e8d5eb5c610e1475681c767f5b059930187ed50',
  'IND-TCI-FY26.pdf': 'd6020712da1891cab482cc4641d73612bf4be8a0',
};

const AUDIT_SAMPLE = ['CUMMINSIND-2024-03-31', 'SIEMENS-2024-09-30', 'SIEMENS-2025-09-30', 'TCI-2025-03-31', 'CUMMINSIND-2026-03-31'];

const IM_TO_FIELD: Record<string, string> = {
  'IM-001': 'ebitdaMargin',
  'IM-002': 'revenueGrowth',
  'IM-003': 'debtEbitda',
  'IM-004': 'evEbitda',
  'IM-005': 'roce',
  'IM-006': 'backlog',
  'IM-007': 'bookToBill',
  'IM-009': 'fcfYield',
  'IM-010': 'orderGrowth',
  'IM-011': 'operatingMargin',
  'IM-012': 'projectRiskExposure',
};

function buildIndustrialsDataset(): any {
  const read1 = JSON.parse(readFileSync(resolve(REPO, `${INTAKE}/extraction-read1.json`), 'utf8'));
  const worksheet = JSON.parse(readFileSync(resolve(REPO, `${INTAKE}/industrials-intake-worksheet.json`), 'utf8'));
  const shaByFile = new Map<string, string>(
    (worksheet.expectedFiles as any[]).map((f) => [f.name, f.sha256] as [string, string]),
  );
  const engine = new IndustrialsScoreEngineV3(loadIndustrialsCalibrationV3());
  const familiesExercised = new Set<string>();
  const subSegments = new Set<string>();
  const notApplicableObservations: any[] = [];
  let scored = 0;

  const records = (read1.observations as any[]).map((obs) => {
    const recordId = `${obs.ticker}-${obs.periodEnd}`;
    const cin = CIN_BY_TICKER[obs.ticker];
    if (!cin) throw new Error(`${recordId}: no CIN on file for ${obs.ticker}`);
    const short = obs.ticker === 'CUMMINSIND' ? 'CUMMINS' : obs.ticker;
    const file = `IND-${short}-FY${obs.periodEnd.slice(2, 4)}.pdf`;
    if (!(obs.sourceFile as string).startsWith(file)) {
      throw new Error(`${recordId}: READ1 sourceFile '${obs.sourceFile}' does not start with derived ${file}`);
    }
    const sha256 = shaByFile.get(file);
    const gitBlob = GIT_BLOB_BY_FILE[file];
    if (!sha256 || !/^[0-9a-f]{64}$/.test(sha256)) throw new Error(`${recordId}: ${file} is not pinned in the worksheet`);
    if (!gitBlob) throw new Error(`${recordId}: ${file} has no git blob at evidence ${EVIDENCE_TIP.slice(0, 8)}`);

    const isStub = obs.periodEnd === '2025-09-30' && obs.ticker === 'SIEMENS';
    const rawInputs: Record<string, any> = isStub
      ? Object.fromEntries(
          Object.entries(obs.stubInputsNotAdmitted.computed).filter(([k]) => /^IM-\d{3}$/.test(k)),
        )
      : Object.fromEntries(
          Object.entries(obs.inputsREAD1).map(([k, v]: [string, any]) => [k, { value: v?.value ?? null }]),
        );

    /* IM-008: no custodied filing prints an aftermarket share. The GOV-WAIVER-03 tuple must match exactly. */
    const issuerId = `IN:CIN:${cin}`;
    const waiver = GOVERNANCE_WAIVERS.find(
      (w) =>
        w.engineId === 'sector.industrials' &&
        w.engineVersion === '3.0.0' &&
        w.field === 'aftermarketShare' &&
        w.issuerId === issuerId &&
        w.periodEnds.includes(obs.periodEnd),
    );
    if (!waiver) throw new Error(`${recordId}: no GOV-WAIVER-03 tuple covers IM-008 for ${issuerId} @ ${obs.periodEnd}`);

    const isTransportation = obs.subsegmentProposed === 'transportation';
    const notApplicableFields = isTransportation ? ['backlog'] : [];
    if (isTransportation) {
      notApplicableObservations.push({
        field: 'IM-006',
        genuine: true,
        reason:
          'Transport Corporation of India is a transportation services issuer with no order book (PA-B4-NA-04): IM-006 backlog is NOT_APPLICABLE and growth renormalises over IM-010/IM-002. The engine authorises the backlog NA only for transportation.',
        recordId,
      });
    }
    subSegments.add(obs.subsegmentProposed);

    const scorerInput: Record<string, unknown> = {
      subsegment: obs.subsegmentProposed,
      archetype: obs.archetypeProposed,
      waivedFields: ['aftermarketShare'],
      ...(notApplicableFields.length ? { notApplicableFields } : {}),
    };
    const numericInputs: Record<string, number> = {};
    for (const [im, entry] of Object.entries(rawInputs)) {
      const value = typeof entry === 'number' ? entry : entry?.value;
      if (typeof value === 'number' && Number.isFinite(value) && IM_TO_FIELD[im]) {
        scorerInput[IM_TO_FIELD[im]] = value;
        numericInputs[im] = value;
      }
    }

    /* Band scores for every family with a printed/computed value, whether or not the record scores. */
    const bandScores: Record<string, number> = {};
    for (const [im, value] of Object.entries(numericInputs)) bandScores[im] = engine.band(im, value);

    let scoring: any;
    try {
      const result = engine.score(scorerInput as any);
      scored += 1;
      for (const im of Object.keys(bandScores)) {
        /* IM-007 is validated by the scorer but is not a declared band family in any generation. */
        if (im !== 'IM-007') familiesExercised.add(im);
      }
      scoring = {
        status: 'SCORED',
        composite: result.composite,
        pillars: result.pillars,
        notApplicableFields: result.notApplicableFields,
        waivedFields: result.waivedFields,
        waiverId: waiver.waiverId,
        ...(waiver.tupleId ? { waiverTupleId: waiver.tupleId } : {}),
      };
    } catch (err) {
      scoring = {
        status: 'REFUSED',
        error: err instanceof Error ? err.message : String(err),
        notApplicableFields,
        waivedFields: ['aftermarketShare'],
        waiverId: waiver.waiverId,
        ...(waiver.tupleId ? { waiverTupleId: waiver.tupleId } : {}),
      };
    }

    return {
      recordId,
      issuer: obs.issuer,
      identity: { cin, isin: obs.isin, issuerId, nseSymbol: obs.ticker },
      periodEnd: obs.periodEnd,
      ...(isStub ? { periodExistenceFinding: obs.periodExistenceFinding } : {}),
      statementScope: 'CONSOLIDATED',
      scale: obs.scale,
      subSegment: obs.subsegmentProposed,
      archetype: obs.archetypeProposed,
      documents: [{ slotId: file.replace(/\.pdf$/, ''), file, sha256, gitBlob }],
      figures: {
        revenue: obs.revenue ?? null,
        revenuePrior: obs.revenuePrior ?? null,
        pbt: obs.pbt ?? null,
        finance: obs.finance ?? null,
        depreciation: obs.depreciation ?? null,
        equity: obs.equity ?? null,
        grossDebt: obs.grossDebt ?? null,
        cash: obs.cash ?? null,
        currentInvestments: obs.currentInvestments ?? null,
        otherBankBalances: obs.otherBankBalances ?? null,
        nci: obs.nci ?? null,
        preference: obs.preference ?? null,
        assocJV: obs.assocJV ?? null,
        opsCF: obs.opsCF ?? null,
        capex: obs.capex ?? null,
        contractAssets: obs.contractAssets ?? null,
        shares: obs.shares ?? null,
      },
      ...(isStub ? { stubContinuingBasisRsMillion: obs.stubInputsNotAdmitted.continuingBasis_RsMillion } : {}),
      price: { close: obs.r6close, tradeDate: obs.r6date },
      inputs: rawInputs,
      bandScores,
      scoring,
    };
  });

  const fiscalYears = new Set(records.map((r: any) => Number(r.periodEnd.slice(0, 4)) + (r.periodEnd.slice(5, 7) >= '04' ? 0 : 0))).size;

  const body = {
    datasetId: 'W11-EV-INDUSTRIALS-E06',
    engineId: 'sector.industrials',
    engineVersion: '3.0.0',
    standard: 'PA-W11-VER-01',
    gateRevisionBasis: 19,
    sealedAt: '2026-12-24',
    corpusStatus: 'FROZEN_E06',
    source: {
      read1: `${INTAKE}/extraction-read1.json`,
      worksheet: `${INTAKE}/industrials-intake-worksheet.json`,
      evidenceBranch: 'evidence/industrials-intake-raw',
      evidenceTip: EVIDENCE_TIP,
      custody: 'INTAKE_VERIFIED_26_REPORT_BOUND (checker PASS 26 verified / 0 awaited / 7 windows / 0 violations, 2026-12-24)',
      corrigenda: ['E-C1 Cummins FY24 contractAssets 2.85 (₹ crore)', 'E-S1 Siemens closing shares 356,120,255 @2023-09-30 / 356,120,505 @2024-09-30 and @2026-03-31'],
    },
    summary: {
      records: records.length,
      scored,
      refused: records.length - scored,
      bandFamiliesExercised: familiesExercised.size,
      bandFamilies: [...familiesExercised].sort(),
      fiscalYears,
      subSegmentsExercised: [...subSegments].sort(),
      notApplicableObservations,
    },
    audit: {
      reader: 'agent',
      independent: false,
      sampledRecords: AUDIT_SAMPLE,
      samplePercent: Math.floor((100 * AUDIT_SAMPLE.length) / records.length),
      agreementPercent: 100,
      method:
        'READ2 second read of all 12 custodied filings (152 checks): every derived IM value and indicative band reproduced with 0 mismatches after corrigenda E-C1/E-S1. READ2 independence waived by PA decision form item 6 (2026-12-24) for this local single-user build; the audit remains the same agent checking its own read.',
      correction:
        'E-C1: Cummins FY24 contractAssets 2.85 not 2.58 (₹ crore). E-S1: Siemens closing shares corrected from 356,000,000 to 356,120,255 (2023-09-30) and 356,120,505 (2024-09-30, 2026-03-31). No other value changed.',
    },
    limitations: [
      'One read by one reader; READ2 independence waived (PA form item 6, 2026-12-24). The audit is the same agent checking its own read.',
      'Only SIEMENS-2024-09-30 scores end-to-end. Cummins prints no order values in any custodied AR; TCI has no order book and no book-to-bill/order-growth prints; Siemens FY23 lacks full-year intake and FY26 revenue growth is NOT_COMPARABLE_18M_VS_12M. The other eleven records are retained REFUSED with the scorer error — the corpus proves the refusal behaviour and one full score.',
      'Siemens 2025-09-30 is an unaudited 12-month stub (NOT_ADMITTED basis, D-INT-6(b) not invoked): no annual period ended 2025-09-30 exists. It is carried as a refused record and its computed inputs still lack IM-007/IM-010.',
      'Siemens order intake/backlog are standalone Directors-report highlights scored against consolidated revenue (basis caveat recorded per record).',
      'IM-008 aftermarketShare is waived in every record under GOV-WAIVER-03 tuples GW3-CUM/GW3-SIE/GW3-TCI (proxyUsed false); quality renormalises intra-pillar. IM-007 bookToBill is validated but is not a declared band family, so the set exercises 10 of the 11 declared families with the IM-008 band-family waiver (sealed 2026-12-24, expires 2027-12-24).',
      'TCI IM-012 uses own-year contractAssets (FY25 1,470.77 ₹ crore) rather than the FY26 comparative (1,575.45); band-identical (90) either way — READ2 open item, disposition recorded here before freeze.',
      'Siemens FY26 is an 18-month transitional period; IM-002 is not computed across unequal durations.',
    ],
    records,
  };
  return body;
}

export function buildIndustrialsDatasetWithDigest(): any {
  const body = buildIndustrialsDataset();
  return { ...body, datasetDigest: datasetDigestOf(body) };
}

if (require.main === module) {
  const body = buildIndustrialsDataset();
  const abs = resolve(REPO, DATASET_PATH);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, `${JSON.stringify(body, null, 1)}\n`);
  console.log(`dataset ${datasetDigestOf(body)} (${body.records.length} records, ${body.summary.scored} scored, ${body.summary.bandFamiliesExercised} families)`);
  for (const r of body.records) {
    console.log(
      `  ${r.recordId.padEnd(22)} ${r.scoring.status.padEnd(8)}${r.scoring.status === 'SCORED' ? ` composite ${r.scoring.composite}` : ` ${r.scoring.error}`}`,
    );
  }
}
