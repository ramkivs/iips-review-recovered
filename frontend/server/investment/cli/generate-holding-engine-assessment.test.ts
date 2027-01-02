// @vitest-environment node
/**
 * Phase 2 vertical slice — the holding → observation → resolution → evidence → execution chain.
 *
 * Two dataset fixtures are used, for two different claims:
 *   1. The committed P2 Infosys ingest bundle + PHASE1 technology identity pack prove the admitted
 *      identity path on real bytes. That bundle's sparse 2026-09-30 quarter cannot qualify at any
 *      probed `asOf` (dense v1/v3 sweep: zero PREPARED windows), so the honest outcome there is a
 *      named `QUALIFICATION_NOT_QUALIFIED` refusal — never a weakened gate.
 *   2. A synthetic qualifying Technology dataset (mirroring the platform's own by-nature-refusal
 *      fixture shape, written through `writeDataset` and read back by the CLI) proves the EXECUTED
 *      wiring for the default `1.0.0` route and for explicit `3.0.0`. It is test wiring only and is
 *      never presented as Infosys evidence.
 *
 * No runtime data dir is touched; both roots are temporary directories staged in `beforeAll`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { run as ingest } from '../../../../iips-platform/src/investment/cli/ingest';
import { run as provision } from '../../../../iips-platform/src/investment/cli/provision-identity';
import { resolveDatasetDir } from '../../../../iips-platform/src/investment/port/localSnapshotStore';
import { writeDataset } from '../../../../iips-platform/src/investment/ingestion/writer';
import type { DatasetContent } from '../../../../iips-platform/src/investment/fundamentals/types';
import {
  FY25,
  FY26,
  filed,
  issuer,
  metricRecord,
  period,
  tradingPeriodValues,
} from '../../../../iips-platform/tests/investment/w10Fixtures';
import type { IdentityObservation, IdentityResolution } from '../../../../iips-platform/src/investment/identity/types';
import type { G2HoldingView } from '../../user-portfolio/userPortfolioContract.js';
import { toHoldingObservation } from '../sources.js';
import { toPortfolioHoldingEvidence } from '../portfolioEngineEvidence.js';
import {
  parseHoldingEngineArgs,
  runHoldingEngineAssessmentCli,
  type HoldingEngineArgs,
} from './generate-holding-engine-assessment';

const ROOT = join(__dirname, '..', '..', '..', '..');
const INFOSYS_BUNDLE = join(
  ROOT,
  'evidence', 'real-issuer', 'P2-THREE-ISSUER-REFRESH-2026-12-25', 'ingest-input', 'infosys',
);
const TECHNOLOGY_PACK = join(ROOT, 'evidence', 'real-issuer', 'PHASE1-IDENTITY-2026-12-31', 'technology');
const AS_OF = '2026-12-24';
const SYNTHETIC_AS_OF = '2026-09-30';
const INFOSYS_ISIN = 'INE009A01021';
const INFOSYS_ISSUER = 'IN:CIN:L85110KA1981PLC013115';
const INFOSYS_SECURITY = `IN:ISIN:${INFOSYS_ISIN}`;

/**
 * A complete, resolvable Technology statement set bound to the admitted Infosys identity ids.
 * Deliberately synthetic: the shape follows `technology-v1-by-nature-refusal.test.ts` (the platform
 * fixture that executes as v1.0.0 when the gross margin is disclosed), extended so v3.0.0 also
 * qualifies. It exists solely to prove the CLI wiring reaches the executor.
 */
function syntheticQualifyingTechnologyDataset(): DatasetContent {
  const year = (fiscal: typeof FY26, revenue: number) => {
    const base = tradingPeriodValues({
      fiscal,
      revenue,
      ebitda: revenue * 0.18,
      netProfit: revenue * 0.11,
      capex: revenue * 0.03,
      grossDebt: { shortTerm: 0, currentMaturities: 0, longTerm: 20, leases: 0 },
    });
    const f = (value: number) => filed(value, fiscal.periodEnd);
    return period({
      issuerId: INFOSYS_ISSUER,
      fiscal,
      derived: base.derived,
      values: {
        ...base.values,
        OPERATING_CASH_FLOW: f(revenue * 0.14),
        RD_EXPENSE_RECOGNISED: f(revenue * 0.01),
        RD_DEVELOPMENT_CAPITALISED: f(0),
        SHARES_OUTSTANDING: f(100),
        NON_CONTROLLING_INTEREST: f(0),
        CURRENT_INVESTMENTS: f(0),
        PREFERENCE_CAPITAL: f(0),
        TOTAL_INCOME: f(revenue),
        OTHER_INCOME: f(0),
      },
    });
  };
  return {
    datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V6',
    issuers: [{
      ...issuer({
        issuerId: INFOSYS_ISSUER,
        legalName: 'Phase 2 synthetic Technology issuer (test fixture)',
        sector: 'Technology',
        subSegment: 'it-services',
      }),
      archetype: 'services-project',
    }],
    securities: [{
      securityId: INFOSYS_SECURITY,
      issuerId: INFOSYS_ISSUER,
      instrumentType: 'EQUITY',
      status: 'ASSESSABLE',
      statusReason: null,
    }],
    listings: [{
      listingId: 'IN:NSE:INFY:EQ:EQUITY',
      securityId: INFOSYS_SECURITY,
      issuerId: INFOSYS_ISSUER,
      exchange: 'NSE',
      symbol: 'INFY',
      series: 'EQ',
      instrumentType: 'EQUITY',
      effectiveFrom: '2000-01-01',
      effectiveTo: null,
    }],
    periods: [year(FY25, 900), year(FY26, 1_000)],
    prices: [{
      securityId: INFOSYS_SECURITY,
      value: 25,
      currency: 'INR',
      asOf: '2026-09-29',
      kind: 'CLOSE',
      source: 'DATASET_EOD',
      sourceRef: 'phase2-synthetic-close',
      adjustment: null,
    }],
    corporateActions: [],
    operatingMetrics: [
      metricRecord({ issuerId: INFOSYS_ISSUER, metricId: 'TM_TOP10_CUSTOMER_PCT', value: 30, periodEnd: FY26.periodEnd }),
      metricRecord({ issuerId: INFOSYS_ISSUER, metricId: 'TM_GROSS_MARGIN_PCT', value: 30.18, periodEnd: FY26.periodEnd }),
    ],
    issues: [],
  };
}

describe('parseHoldingEngineArgs', () => {
  const base = ['--data-root', '/data', '--as-of', AS_OF, '--isin', INFOSYS_ISIN];

  it('defaults to no engine-version selection (route default 1.0.0)', () => {
    const args = parseHoldingEngineArgs(base);
    expect(args.engineVersion).toBeNull();
    expect(args.revision).toBe(1);
    expect(args.observedAt).toBe(`${AS_OF}T00:00:00.000Z`);
  });

  it('accepts an explicit 3.0.0 request', () => {
    expect(parseHoldingEngineArgs([...base, '--engine-version', '3.0.0']).engineVersion).toBe('3.0.0');
  });

  it('refuses unknown flags, missing values and bad selections by name', () => {
    expect(() => parseHoldingEngineArgs([...base, '--engines', '3.0.0'])).toThrow(/unknown argument/);
    expect(() => parseHoldingEngineArgs(['--data-root'])).toThrow(/requires a value/);
    expect(() => parseHoldingEngineArgs(['--data-root', '/data', '--isin', INFOSYS_ISIN])).toThrow(/--as-of is required/);
    expect(() => parseHoldingEngineArgs([...base, '--engine-version', '2.0.0'])).toThrow(/must be 1\.0\.0 or 3\.0\.0/);
    expect(() => parseHoldingEngineArgs(['--data-root', '/data', '--as-of', AS_OF])).toThrow(/--isin and\/or --symbol/);
    expect(() => parseHoldingEngineArgs([...base, '--exchange', 'NYSE'])).toThrow(/must be NSE or BSE/);
  });
});

describe('toPortfolioHoldingEvidence (mapping layer b)', () => {
  const holding: G2HoldingView = {
    symbol: 'INFY',
    companyId: 'phase2-slice',
    isin: INFOSYS_ISIN,
    exchange: 'NSE',
    quantity: 1,
    averageBuyPrice: 0,
    currentPrice: 0,
    marketValue: 0,
    weightPercentage: 42.5,
    active: true,
    sourceBroker: 'phase2-slice-cli',
    lineageDigest: 'phase2-slice',
  };
  const observation: IdentityObservation = toHoldingObservation('p1', holding, 0);

  it('carries a resolved identity through with assessable true', () => {
    const resolution: IdentityResolution = {
      observationId: observation.observationId,
      state: 'RESOLVED',
      issuerId: INFOSYS_ISSUER,
      securityId: `IN:ISIN:${INFOSYS_ISIN}`,
      listingId: 'IN:NSE:INFY:EQ:EQUITY',
      resolutionBasis: 'ISIN',
      seriesVariantUsed: null,
      symbolVariantUsed: null,
      failure: null,
    };
    const evidence = toPortfolioHoldingEvidence({ holdingIndex: 0, holding, observation, resolution });
    expect(evidence).toMatchObject({
      holdingIndex: 0,
      issuerId: INFOSYS_ISSUER,
      securityId: `IN:ISIN:${INFOSYS_ISIN}`,
      isin: INFOSYS_ISIN,
      identityState: 'RESOLVED',
      resolutionBasis: 'ISIN',
      assessable: true,
      reason: null,
      weightPercentage: 42.5,
    });
  });

  it('never repairs a refused resolution: assessable stays false and the reason survives', () => {
    const resolution: IdentityResolution = {
      observationId: observation.observationId,
      state: 'INELIGIBLE',
      issuerId: INFOSYS_ISSUER,
      securityId: `IN:ISIN:${INFOSYS_ISIN}`,
      listingId: null,
      resolutionBasis: 'ISIN',
      seriesVariantUsed: null,
      symbolVariantUsed: null,
      failure: { state: 'INELIGIBLE', reason: 'INDUSTRY_CLASSIFICATION_UNVERIFIED', detail: 'fixture', candidates: [] },
    };
    const evidence = toPortfolioHoldingEvidence({ holdingIndex: 3, holding, observation, resolution });
    expect(evidence.assessable).toBe(false);
    expect(evidence.identityState).toBe('INELIGIBLE');
    expect(evidence.reason).toBe('INDUSTRY_CLASSIFICATION_UNVERIFIED');
  });
});

describe('Phase 2 slice over the committed Infosys fixture (identity admitted; sparse bundle refuses by name)', () => {
  let root = '';
  let dataRoot = '';

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'phase2-slice-'));
    dataRoot = join(root, 'data');
    const datasetDir = resolveDatasetDir({ dataRoot });
    expect(
      ingest([
        '--input', INFOSYS_BUNDLE,
        '--dataset-dir', datasetDir,
        '--now', '2026-12-24T00:00:00.000Z',
        // The P2 refresh bundle carries V4/V5 line items and metrics; the default V1 grammar refuses it.
        '--dataset-schema', 'IIPS_INVESTMENT_FUNDAMENTALS_V5',
      ]),
      'the real ingestion CLI must install the Infosys bundle',
    ).toBe(0);
    expect(
      provision(['--source', TECHNOLOGY_PACK, '--data-root', dataRoot, '--execute']),
      'the real provisioner must publish the technology pack',
    ).toBe(0);
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const run = (extra: readonly string[]) =>
    runHoldingEngineAssessmentCli(['--data-root', dataRoot, '--as-of', AS_OF, ...extra]);

  it('resolves the admitted Infosys identity but refuses the sparse P2 quarter by named qualification', () => {
    const { exitCode, report } = run(['--isin', INFOSYS_ISIN, '--symbol', 'INFY', '--exchange', 'NSE']);
    expect(exitCode).toBe(1);
    expect(report.status).toBe('REFUSED');
    expect(report.execution).toBeNull();
    expect(report.identity).toMatchObject({
      state: 'RESOLVED',
      resolutionBasis: 'ISIN',
      issuerId: INFOSYS_ISSUER,
      assessable: true,
    });
    // The P2 bundle's latest period is a sparse 2026-09-30 quarter: its derived Technology inputs
    // cannot resolve, and deep probes found no qualifying `asOf` for this committed bundle. The
    // slice must surface that W10 refusal verbatim — never a score, never a weakened gate.
    // Variant B (2027-01-02) mixed-period qualification resolves `revenueGrowth` and
    // `capexIntensity` from earlier periods of this bundle and refuses `rdIntensity` instead;
    // the exact refused set below is the post-Variant-B refusal, asserted verbatim.
    expect(report.refusal).toMatchObject({
      code: 'QUALIFICATION_NOT_QUALIFIED',
      engineId: 'sector.technology',
      qualificationState: 'NOT_QUALIFIED',
    });
    expect(report.refusal?.fieldRefusals.map((field) => field.field)).toEqual(
      ['ebitdaMargin', 'debtEbitda', 'evRevenue', 'fcfYield', 'rdIntensity'],
    );
    expect(report.engineVersionRequested).toContain('1.0.0');
  });

  it('keeps an explicit 3.0.0 request refused on the unqualified bundle — never answered by 1.0.0', () => {
    const { exitCode, report } = run([
      '--isin', INFOSYS_ISIN, '--symbol', 'INFY', '--exchange', 'NSE', '--engine-version', '3.0.0',
    ]);
    expect(exitCode).toBe(1);
    expect(report.status).toBe('REFUSED');
    expect(report.execution).toBeNull();
    expect(report.engineVersionRequested).toBe('3.0.0');
    expect(report.refusal).toMatchObject({
      code: 'QUALIFICATION_NOT_QUALIFIED',
      engineId: 'sector.technology',
      qualificationState: 'NOT_QUALIFIED',
    });
    // The v3.0.0 profile drops `rdIntensity`; its absence here proves the v3.0.0 qualification was
    // the one attempted, not a silent 1.0.0 fallback (which would also refuse, on the extra field).
    expect(report.refusal?.fieldRefusals.map((field) => field.field)).not.toContain('rdIntensity');
  });

  it('resolves a symbol-only holding through the EXCHANGE_SYMBOL path (same named qualification refusal)', () => {
    const { exitCode, report } = run(['--symbol', 'INFY', '--exchange', 'NSE', '--engine-version', '3.0.0']);
    expect(exitCode).toBe(1);
    expect(report.status).toBe('REFUSED');
    expect(report.execution).toBeNull();
    expect(report.identity).toMatchObject({ state: 'RESOLVED', resolutionBasis: 'EXCHANGE_SYMBOL', assessable: true });
    expect(report.refusal?.code).toBe('QUALIFICATION_NOT_QUALIFIED');
  });

  it('refuses by name, with no execution, when identity does not resolve', () => {
    const { exitCode, report } = run(['--isin', 'INE0000000001', '--symbol', 'NOSUCH', '--exchange', 'NSE']);
    expect(exitCode).toBe(1);
    expect(report.status).toBe('REFUSED');
    expect(report.execution).toBeNull();
    expect(report.refusal?.code).toMatch(/^HOLDING_IDENTITY_/);
    expect(report.identity?.assessable).toBe(false);
  });

  it('fails closed (exit 1, FAILED) when the dataset is absent', () => {
    const emptyRoot = mkdtempSync(join(tmpdir(), 'phase2-slice-empty-'));
    try {
      const { exitCode, report } = runHoldingEngineAssessmentCli([
        '--data-root', emptyRoot, '--as-of', AS_OF, '--isin', INFOSYS_ISIN,
      ]);
      expect(exitCode).toBe(1);
      expect(report.status).toBe('FAILED');
      expect(['IDENTITY_SOURCES_UNAVAILABLE', 'DATASET_UNAVAILABLE']).toContain(report.failure?.code);
    } finally {
      rmSync(emptyRoot, { recursive: true, force: true });
    }
  });
});

describe('Phase 2 slice over a synthetic qualifying Technology dataset (wiring proof only)', () => {
  let root = '';
  let dataRoot = '';

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'phase2-slice-synthetic-'));
    dataRoot = join(root, 'data');
    expect(
      provision(['--source', TECHNOLOGY_PACK, '--data-root', dataRoot, '--execute']),
      'the real provisioner must publish the technology pack identity',
    ).toBe(0);
    writeDataset({
      dir: resolveDatasetDir({ dataRoot }),
      content: syntheticQualifyingTechnologyDataset(),
      provider: 'phase2-synthetic-fixture',
      licence: 'synthetic test fixture; not issuer evidence',
      now: '2026-09-30T00:00:00.000Z',
      importRunId: 'phase2-holding-engine-synthetic',
      sourceRights: {
        state: 'SYNTHETIC',
        basis: '',
        note: 'Synthetic qualifying Technology dataset used only to prove the Phase 2 wiring; not Infosys evidence.',
      },
    });
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const runSynthetic = (extra: readonly string[]) =>
    runHoldingEngineAssessmentCli(['--data-root', dataRoot, '--as-of', SYNTHETIC_AS_OF, ...extra]);

  it('executes on the route default 1.0.0 when no engine version is requested', () => {
    const { exitCode, report } = runSynthetic(['--isin', INFOSYS_ISIN, '--symbol', 'INFY', '--exchange', 'NSE']);
    expect(exitCode, JSON.stringify(report.failure ?? report.refusal)).toBe(0);
    expect(report.status).toBe('EXECUTED');
    expect(report.identity).toMatchObject({
      state: 'RESOLVED',
      resolutionBasis: 'ISIN',
      issuerId: INFOSYS_ISSUER,
      assessable: true,
    });
    expect(report.execution).toMatchObject({
      engineId: 'sector.technology',
      engineVersion: '1.0.0',
      outputState: 'COMPLETED',
      securityId: INFOSYS_SECURITY,
    });
    expect(report.execution?.verdict).not.toBeNull();
    expect(report.execution?.composite).not.toBeNull();
    expect(report.engineVersionRequested).toContain('1.0.0');
  });

  it('dispatches 3.0.0 only when explicitly requested', () => {
    const { exitCode, report } = runSynthetic([
      '--isin', INFOSYS_ISIN, '--symbol', 'INFY', '--exchange', 'NSE', '--engine-version', '3.0.0',
    ]);
    expect(exitCode, JSON.stringify(report.failure ?? report.refusal)).toBe(0);
    expect(report.status).toBe('EXECUTED');
    expect(report.execution).toMatchObject({
      engineId: 'sector.technology',
      engineVersion: '3.0.0',
      outputState: 'COMPLETED',
    });
    expect(report.execution!.verdict).not.toBeNull();
    expect(report.execution!.composite).not.toBeNull();
    expect(report.engineVersionRequested).toBe('3.0.0');
  });

  it('resolves a symbol-only holding through the EXCHANGE_SYMBOL path and executes', () => {
    const { exitCode, report } = runSynthetic(['--symbol', 'INFY', '--exchange', 'NSE', '--engine-version', '3.0.0']);
    expect(exitCode, JSON.stringify(report.failure ?? report.refusal)).toBe(0);
    expect(report.identity).toMatchObject({ state: 'RESOLVED', resolutionBasis: 'EXCHANGE_SYMBOL', assessable: true });
    expect(report.execution?.engineVersion).toBe('3.0.0');
  });
});

// Referenced so tree-shaken type imports cannot drift: the args type is part of the CLI surface.
export type { HoldingEngineArgs };
