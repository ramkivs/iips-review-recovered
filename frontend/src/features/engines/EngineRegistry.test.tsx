/**
 * IIPS v3.0 — E2E-026 Engine UI Integration — Engine Registry tests
 * Verifies: loading → success (governed registry) → error, never fabricates
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EngineRegistry } from './EngineRegistry';
import type { EngineListData } from '../../api/engines';

const REGISTRY: EngineListData = {
  apiVersion: '1.0',
  engines: [
    { engineId: 'sector.banking', ies: 'IES-006', iesTitle: 'Banking Sector Engine', sectorFamily: 'Banking', engineVersion: '1.0.0', secVersion: '1.0', semcVersion: '1.0', calibrationProfile: 'banking-calibration-1.0.0', calibrationVersion: '1.0.0', capabilities: ['metrics','scoring','calibration','decision','evidence'] },
    { engineId: 'sector.technology', ies: 'IES-015', iesTitle: 'Technology Sector Engine', sectorFamily: 'Technology', engineVersion: '1.0.0', secVersion: '1.0', semcVersion: '1.0', calibrationProfile: 'technology-calibration-1.0.0', calibrationVersion: '1.0.0', capabilities: ['metrics','scoring','calibration','decision','evidence','ontology'] },
  ],
  provenance: { certifiedCount: 2, source: 'Program v1.1 LTS — 2 frozen sector engines', freshness: 'FROZEN', runtimeConfig: { clock: 'fixed', idProvider: 'deterministic' } },
};

beforeEach(() => { globalThis.fetch = vi.fn() as never; });

describe('Engine Registry (E2E-026)', () => {
  it('renders governed engine registry (no fabrication)', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => REGISTRY }) as never;
    render(<MemoryRouter><EngineRegistry /></MemoryRouter>);
    expect(await screen.findByText('Certified Engine Registry')).toBeInTheDocument();
    expect(screen.getByText('sector.banking')).toBeInTheDocument();
    expect(screen.getByText('IES-006')).toBeInTheDocument();
    expect(screen.getByText('Technology')).toBeInTheDocument();
    expect(screen.getByTestId('badge-certified')).toHaveTextContent('CERTIFIED RESULT');
    expect(screen.getByTestId('freshness-snapshot')).toHaveTextContent('SNAPSHOT');
    expect(screen.getByTestId('engine-registry-provenance')).toHaveTextContent('deterministic');
  });

  it('renders provenance + API version', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => REGISTRY }) as never;
    render(<MemoryRouter><EngineRegistry /></MemoryRouter>);
    await screen.findByText('Certified Engine Registry');
    expect(screen.getByText(/API 1\.0/)).toBeInTheDocument();
    expect(screen.getByText(/2 engines/)).toBeInTheDocument();
  });

  it('renders links to certified company intelligence', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => REGISTRY }) as never;
    render(<MemoryRouter><EngineRegistry /></MemoryRouter>);
    await screen.findByText('Certified Engine Registry');
    expect(screen.getByRole('link', { name: /Banking →/ })).toHaveAttribute('href', '/research/company/Banking');
  });

  it('labels v1.0.0 engines as not V3-verified', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => REGISTRY }) as never;
    render(<MemoryRouter><EngineRegistry /></MemoryRouter>);
    expect(await screen.findAllByText('Not V3-verified (1.0.0)')).toHaveLength(2);
    expect(screen.getByTestId('badge-certified')).toHaveTextContent('not V3-verified');
  });

  it('3.0 listing shows the registry status, no v1 certified badge, and labels result links as v1.0.0', async () => {
    const v3: EngineListData = {
      ...REGISTRY,
      apiVersion: '3.0',
      engines: [{ ...REGISTRY.engines[0], engineId: 'sector.auto', sectorFamily: 'Automobile', engineVersion: '3.0.0', verificationStatus: 'VERIFIED' }],
    };
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => ({
      ok: true, json: async () => (String(url).includes('apiVersion=3.0') ? v3 : REGISTRY),
    })) as never;
    render(<MemoryRouter><EngineRegistry /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'API version 3.0' }));
    expect(await screen.findByText('VERIFIED')).toBeInTheDocument();
    expect(screen.queryByTestId('badge-certified')).not.toBeInTheDocument();
    expect(screen.queryByText('sector.technology')).not.toBeInTheDocument();
    expect(screen.getByText('Explore a v1.0.0 reference result:')).toBeInTheDocument();
  });

  it('renders error state on failure', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('down')) as never;
    render(<MemoryRouter><EngineRegistry /></MemoryRouter>);
    expect(await screen.findByTestId('state-error')).toHaveTextContent('Unable to load engine registry');
  });
});
