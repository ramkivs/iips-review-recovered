import { afterAll, describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openDatabase, GovernedArtifactStore } from 'iips-np04-governed-persistence/persistence';

import { IDENTITY_FILE_NAMES, loadIdentitySourcesFromDir } from '../../../../iips-platform/src/investment/identity/sources';
import { SYNTHETIC_AS_OF, syntheticFreshnessStatus, syntheticQuoteEnvelope } from '../../market-data/dhanSyntheticFixtures';
import { ASSESSMENT_REPORT_TYPE } from '../assessmentComposition';
import { createInvestmentArtifactService } from '../investmentArtifacts';
import { prepareM1Environment } from '../demo/m1Pipeline';
import { M1_ISSUER_ID, M1_SECURITY_ID } from '../demo/m1Data';
import { readDataset } from '../../../../iips-platform/src/investment/ingestion/writer';
import { parseArgs, runCli } from './generate-investment-artifacts';

const env = prepareM1Environment();
afterAll(() => env.cleanup());

function addSyntheticCoverageAttestation(): void {
  const path = join(env.identityDir, IDENTITY_FILE_NAMES.corporateActions);
  const table = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
  table.coverage = [{
    issuerId: M1_ISSUER_ID,
    securityId: M1_SECURITY_ID,
    coveredFrom: '1900-01-01',
    coveredThrough: '2026-11-06',
    checkedAt: '2026-11-06T10:18:00.000Z',
    sourceRef: 'synthetic-m1-corporate-action-coverage',
    status: 'COMPLETE',
  }];
  writeFileSync(path, `${JSON.stringify(table, null, 2)}\n`, 'utf8');
}

function serviceAt(dbPath: string) {
  const database = openDatabase({ path: dbPath, createDirectory: false, migrate: false });
  const store = new GovernedArtifactStore(database);
  const service = createInvestmentArtifactService({
    port: {
      createInstance: store.createInstance.bind(store),
      appendVersion: store.appendVersion.bind(store),
      resolveById: store.resolveById.bind(store),
      queryByOwner: store.queryByOwner.bind(store),
      listSupersededBy: store.listSupersededBy.bind(store),
    },
    owner: { tenantId: 'irr-reports-personal', userId: 'owner-irr-reports-personal' },
  });
  return { service, close: () => (database as { close?: () => void }).close?.() };
}

function priceContext(asOf: string, ltp: number) {
  const companyId = 'EQ_W33_SYNTHETIC';
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith('/freshness')) {
      return new Response(JSON.stringify(syntheticFreshnessStatus({
        asOf, receivedAt: new Date(Date.parse(asOf) + 100).toISOString(),
        evaluatedAt: new Date(Date.parse(asOf) + 1000).toISOString(), ageSeconds: 1,
        cacheState: 'CURRENT', verdict: 'GOOD', eligibleForUse: true,
        staleConcessionActive: false, suppressExecution: false,
        calendarMode: 'SESSION_CALENDAR_CONFIGURED', calendarAssessment: 'COVERED',
        sessionState: 'OPEN', calendarVersion: 'synthetic-session-calendar-v1',
        sessionOpenAt: '2026-11-06T00:00:00.000Z', sessionCloseAt: '2026-11-06T23:59:59.000Z',
      })), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    const request = JSON.parse(String(init?.body ?? '{}')) as { exchangeSegment?: string };
    const exchange = request.exchangeSegment === 'BSE_EQ' ? 'BSE' : 'NSE';
    const raw = syntheticQuoteEnvelope({ asOf, companyId });
    const rawProvenance = raw.provenance as Record<string, unknown>;
    raw.provenance = { ...rawProvenance, receivedAt: new Date(Date.parse(asOf) + 100).toISOString(), evaluatedAt: new Date(Date.parse(asOf) + 200).toISOString() };
    const payload = raw.payload as Record<string, unknown>;
    return new Response(JSON.stringify({
      ok: true,
      envelope: { ...raw, payload: { ...payload, companyId, exchange, ltp, symbol: exchange === 'BSE' ? '500209' : 'INFY' } },
      freshness: 'CURRENT',
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  return {
    quoteDeps: {
      transport: { ok: true as const, config: { baseUrl: 'http://127.0.0.1:8791', token: 'synthetic-only', timeoutMs: 1000, configured: true as const } },
      fetchImpl,
    },
    qualifyIpd: async (isin: string, exchange: 'NSE' | 'BSE') => ({
      ok: true as const,
      data: {
        status: 'QUALIFIED', companyId, exchange, isinAuthority: 'NON_AUTHORITATIVE',
        securityIdentity: { securityId: `ISIN:${isin}:${exchange === 'BSE' ? 'A' : 'EQ'}`, isin, series: exchange === 'BSE' ? 'A' : 'EQ', isinAuthority: 'NON_AUTHORITATIVE' },
      },
    }),
    resolveIpdIdentity: async (resolvedCompanyId: string, exchange: 'NSE' | 'BSE', securityId: string) => {
      const isin = securityId.split(':')[1] ?? '';
      const series = exchange === 'BSE' ? 'A' : 'EQ';
      return {
        ok: true as const,
        data: {
          status: 'QUALIFIED', companyId: resolvedCompanyId, exchange, isinAuthority: 'NON_AUTHORITATIVE',
          securityIdentity: { securityId: `ISIN:${isin}:${series}`, isin, series, isinAuthority: 'NON_AUTHORITATIVE' },
        },
      };
    },
    today: () => '2026-11-06',
  };
}

describe('W-33 quote-backed assessment persistence', () => {
  it('rejects quote mode unless exactly one listing and exchange are explicit', () => {
    const base = ['--issuer', M1_ISSUER_ID, '--data-dir', env.datasetV1Dir];
    expect(() => parseArgs([...base, '--quote-valuation'])).toThrow(/explicit --listing-id and --exchange/);
    expect(() => parseArgs([...base, '--quote-valuation', '--listing-id', 'IN:NSE:X:EQ:EQUITY', '--exchange', 'NSE', '--exchange', 'BSE']))
      .toThrow(/explicit --listing-id and --exchange/);
  });

  it('sets the default assessment clock after quote retrieval and freshness evaluation', async () => {
    addSyntheticCoverageAttestation();
    const loaded = loadIdentitySourcesFromDir(env.identityDir);
    expect(loaded.available).toBe(true);
    if (!loaded.available) return;
    const listing = loaded.sources.listingMap.entries.find((entry) => entry.issuerId === M1_ISSUER_ID)!;
    const times = ['2026-11-06T10:15:59.000Z', '2026-11-06T10:16:02.000Z'];
    let clockCalls = 0;
    const summary = await runCli([
      '--issuer', M1_ISSUER_ID, '--data-dir', env.datasetV1Dir, '--identity-dir', env.identityDir,
      '--dry-run', '--quote-valuation', '--listing-id', listing.listingId, '--exchange', listing.exchange,
    ], {
      now: () => new Date(times[Math.min(clockCalls++, times.length - 1)]!),
      priceContext: priceContext('2026-11-06T10:15:00.000Z', 1180.65),
    });
    expect(summary.summary.generatedAt).toBe('2026-11-06T10:16:02.000Z');
    expect(summary.summary.steps.find((step) => step.step === 'quote')?.status).toBe('OK');
  });

  it('requires an explicit listing, stores quote evidence in a new version, and leaves the old version verbatim', async () => {
    addSyntheticCoverageAttestation();
    const loaded = loadIdentitySourcesFromDir(env.identityDir);
    expect(loaded.available).toBe(true);
    if (!loaded.available) return;
    const listing = loaded.sources.listingMap.entries.find((entry) => entry.issuerId === M1_ISSUER_ID)!;
    expect(listing).toBeDefined();
    const exchange = listing.exchange as 'NSE' | 'BSE';
    const dbPath = `${env.root}/w33-quote-assessments.db`;
    const args = [
      '--issuer', M1_ISSUER_ID, '--data-dir', env.datasetV1Dir, '--identity-dir', env.identityDir,
      '--db', dbPath, '--owner-carrier', env.carrierPath, '--generated-at', '2026-11-06T10:20:00.000Z',
      '--quote-valuation', '--listing-id', listing.listingId, '--exchange', exchange,
    ];
    const first = await runCli(args, { priceContext: priceContext(SYNTHETIC_AS_OF, 1180.65) });
    expect(first.exitCode, JSON.stringify(first.summary.failure)).toBe(0);
    expect(first.summary.steps.find((step) => step.step === 'quote')?.status).toBe('OK');
    expect(first.summary.artifact).toMatchObject({ outcome: 'CREATED', artifactVersion: 1, wrote: true });

    const opened = serviceAt(dbPath);
    const firstReportId = first.summary.artifact!.reportId!;
    const firstRead = opened.service.readVersionWithPayload(`co:${M1_ISSUER_ID}`, firstReportId, ASSESSMENT_REPORT_TYPE);
    const firstPayload = JSON.parse(firstRead.payload) as {
      valuation: { runLabel: string; marginOfSafety: { price: { value: number }; priceBasis: string; quoteEvidence: { asOf: string; value: number; listingId: string; corporateActionCoverage: { coveredFrom: string; requiredFrom: string }; eligibility: { eligible: boolean } } } };
    };
    expect(firstPayload.valuation.runLabel).toBe('PERSONAL_QUOTE_BACKED_NON_PRODUCTION');
    const financialStart = readDataset(env.datasetV1Dir).content.periods
      .filter((period) => period.issuerId === M1_ISSUER_ID)
      .map((period) => period.period.periodEnd)
      .sort()[0]!;
    expect(firstPayload.valuation.marginOfSafety.quoteEvidence.corporateActionCoverage.requiredFrom).toBe(financialStart);
    // The pinned freshness transport does not provide session interval bounds. W-33 therefore
    // keeps this otherwise-current quote withheld and records the reason with its source evidence.
    expect(firstPayload.valuation.marginOfSafety).toMatchObject({
      price: { value: null }, priceBasis: 'PERSONAL_W29_QUOTE',
      refusal: 'QUOTE_SESSION_NOT_OPEN_OR_COVERED',
      quoteEvidence: {
        asOf: SYNTHETIC_AS_OF, value: 1180.65, listingId: listing.listingId,
        freshnessStatus: {
          calendarMode: 'SESSION_CALENDAR_CONFIGURED', calendarAssessment: 'COVERED',
          sessionState: 'OPEN', calendarVersion: 'synthetic-session-calendar-v1',
          sessionOpenAt: null, sessionCloseAt: null,
        },
        corporateActionCoverage: {
          issuerId: M1_ISSUER_ID, securityId: loaded.sources.roster.securities.find((security) => security.issuerId === M1_ISSUER_ID)!.securityId,
          status: 'COMPLETE', sourceRef: 'synthetic-m1-corporate-action-coverage',
        },
        eligibility: { eligible: false, refusal: 'QUOTE_SESSION_NOT_OPEN_OR_COVERED' },
      },
    });

    const second = await runCli(args, { priceContext: priceContext('2026-11-06T10:16:00.000Z', 1181.25) });
    expect(second.exitCode).toBe(0);
    expect(second.summary.artifact).toMatchObject({ outcome: 'APPENDED', artifactVersion: 2, wrote: true });
    expect(second.summary.artifact?.inputDigest).not.toBe(first.summary.artifact?.inputDigest);

    const rereadOld = opened.service.readVersionWithPayload(`co:${M1_ISSUER_ID}`, firstReportId, ASSESSMENT_REPORT_TYPE);
    expect(rereadOld.payload).toBe(firstRead.payload);
    expect(JSON.parse(rereadOld.payload).valuation.marginOfSafety.quoteEvidence.asOf).toBe(SYNTHETIC_AS_OF);
    const chain = opened.service.readChain(`co:${M1_ISSUER_ID}`, ASSESSMENT_REPORT_TYPE);
    expect(chain.versionCount).toBe(2);
    opened.close();
  });
});
