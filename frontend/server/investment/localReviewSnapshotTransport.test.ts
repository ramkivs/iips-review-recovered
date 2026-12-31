/**
 * Opt-in transport check for the personal non-production review snapshot.
 * @vitest-environment node
 */
import { afterEach, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

import {
  createLocalReviewSnapshot,
  LOCAL_REVIEW_FIELD_DISPOSITIONS,
  LOCAL_REVIEW_SCRATCH_DIR,
} from '../../../iips-platform/src/investment/testing/localReviewSnapshot';
import {
  coverageDependencies,
  handleInvestmentCoverageRequest,
  type CoverageTransportProviders,
} from './coverage-transport';

const artifactsPresent = existsSync(LOCAL_REVIEW_SCRATCH_DIR) && existsSync(LOCAL_REVIEW_FIELD_DISPOSITIONS);
const snapshot = artifactsPresent ? createLocalReviewSnapshot({ now: '2026-12-26T00:00:00.000Z' }) : null;
const servers: http.Server[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

async function startServer(providers: CoverageTransportProviders): Promise<string> {
  const server = http.createServer((request, response) => {
    void handleInvestmentCoverageRequest(request, response, providers);
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

describe('local review snapshot transport', () => {
  it('serves an explicitly injected read port without changing the default provider', async () => {
    if (snapshot === null) return;
    const providers: CoverageTransportProviders = {
      holdings: async () => [],
      watchlist: async () => [],
      fundamentalsPort: snapshot.port,
      today: () => '2026-12-26',
    };
    const dependencies = coverageDependencies(providers);
    const financial = await dependencies.financialCoverage?.();
    expect(financial?.datasetClass).toBe('UNKNOWN');

    const url = await startServer(providers);
    const response = await fetch(`${url}/api/investment/coverage/investment?asOf=2026-12-26`);
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      dataset: { issuers: number; quality: string; datasetClass: string };
      identitySourcesAvailable: boolean;
      counts: { observed: number };
    };
    expect(body.dataset.issuers).toBe(54);
    expect(body.dataset.quality).toBe('partial');
    expect(body.dataset.datasetClass).toBe('UNKNOWN');
    expect(body.identitySourcesAvailable).toBe(false);
    expect(body.counts.observed).toBe(54);
  });
});
