/**
 * The canonical sector classification rule — the ONE rule the portfolio context and the held disposition
 * both use to answer "which sector is this issuer in?".
 *
 * What it protects:
 *   · the DATASET answers first (it is validated at ingestion; the identity roster's sector is not),
 *   · the ROSTER is the fallback, for an issuer the dataset does not carry or has no decision for,
 *   · a POSITIVE sector must pass the canonical `isSectorName` check,
 *   · the two GOVERNED ABSENCE states (`null`, `'UNCLASSIFIED'`) are never sectors.
 *
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';

import type { IssuerSector } from '../../../iips-platform/src/investment/fundamentals/types';
import {
  classifySectorValue,
  createIssuerSectorResolver,
  describeSectorResolution,
  resolveIssuerSector,
  rosterSectorIndex,
} from './sectorClassification';
import type { IdentitySources } from '../../../iips-platform/src/investment/identity/types';

const ISSUER = 'IN:CIN:L72900DL2012PLC244966';

function sourcesOf(sectors: Readonly<Record<string, string>>): IdentitySources {
  return {
    roster: {
      schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1',
      rosterLabel: 'fixture',
      issuers: Object.entries(sectors).map(([issuerId, sector]) => ({
        issuerId,
        legalName: issuerId,
        cin: null,
        equityIsin: null,
        issuerKeyBasis: 'EQUITY_ISIN' as const,
        sector,
        subSegment: null,
        status: 'ELIGIBLE' as const,
        statusReason: null,
        foreignIssuer: false,
      })),
      securities: [],
    },
    listingMap: { schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1', entries: [] },
    corporateActionTable: { schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1', actions: [] },
    versions: {
      rosterVersion: 'r1',
      listingMapVersion: 'l1',
      corporateActionTableVersion: 'c1',
      rosterDigest: 'r1',
      listingMapDigest: 'l1',
      corporateActionTableDigest: 'c1',
    },
    rosterDataClass: 'OPERATOR_SUPPLIED',
  };
}

function datasetOf(sectors: Readonly<Record<string, IssuerSector>>): ReadonlyMap<string, IssuerSector> {
  return new Map(Object.entries(sectors));
}

describe('the dataset answers first', () => {
  it('prefers the dataset’s canonical sector over the roster’s', () => {
    const resolution = resolveIssuerSector(ISSUER, {
      dataset: datasetOf({ [ISSUER]: 'Technology' }),
      roster: new Map([[ISSUER, 'Consumer']]),
    });
    expect(resolution).toEqual({ sector: 'Technology', source: 'DATASET', absence: null });
  });

  it('falls back to the roster for an issuer the dataset does not carry', () => {
    const resolution = resolveIssuerSector(ISSUER, {
      dataset: datasetOf({ 'IN:CIN:OTHER': 'Banking' }),
      roster: new Map([[ISSUER, 'Consumer']]),
    });
    expect(resolution).toEqual({ sector: 'Consumer', source: 'ROSTER', absence: null });
  });

  it('falls back to the roster when the dataset records no decision (null)', () => {
    const resolution = resolveIssuerSector(ISSUER, {
      dataset: datasetOf({ [ISSUER]: null }),
      roster: new Map([[ISSUER, 'Consumer']]),
    });
    expect(resolution).toEqual({ sector: 'Consumer', source: 'ROSTER', absence: null });
  });

  it('does NOT let the roster overrule a dataset that records the issuer as UNCLASSIFIED', () => {
    // The dataset's 'unclassified' is a decision not to classify. The roster's opinion must not replace it,
    // or the same issuer would be classified in the context and unclassified in the coverage report.
    const resolution = resolveIssuerSector(ISSUER, {
      dataset: datasetOf({ [ISSUER]: 'UNCLASSIFIED' }),
      roster: new Map([[ISSUER, 'Consumer']]),
    });
    expect(resolution).toEqual({ sector: null, source: 'DATASET', absence: 'UNCLASSIFIED' });
  });
});

describe('an absence is never a sector', () => {
  it('reads the roster’s literal UNCLASSIFIED as an absence', () => {
    const resolution = resolveIssuerSector(ISSUER, { roster: new Map([[ISSUER, 'UNCLASSIFIED']]) });
    expect(resolution).toEqual({ sector: null, source: 'ROSTER', absence: 'UNCLASSIFIED' });
  });

  it('reads a null as an absence', () => {
    expect(classifySectorValue(null, 'DATASET')).toEqual({ sector: null, source: 'DATASET', absence: 'NULL' });
  });

  it('reads an off-vocabulary value as an absence, never as a sector', () => {
    const resolution = classifySectorValue('IT services', 'ROSTER');
    expect(resolution.sector).toBeNull();
    expect(resolution.absence).toBe('OFF_VOCABULARY');
  });

  it('answers NO_RECORD for an issuer no source carries', () => {
    expect(resolveIssuerSector(ISSUER, {})).toEqual({ sector: null, source: 'NONE', absence: 'NO_RECORD' });
    expect(resolveIssuerSector(null, {})).toEqual({ sector: null, source: 'NONE', absence: 'NO_RECORD' });
  });

  it('admits a canonical sector unchanged', () => {
    expect(classifySectorValue('Technology', 'DATASET')).toEqual({
      sector: 'Technology',
      source: 'DATASET',
      absence: null,
    });
  });
});

describe('the resolver is bound to indexed sources', () => {
  it('indexes the roster by issuer id and resolves through it', () => {
    const index = rosterSectorIndex(sourcesOf({ [ISSUER]: 'Consumer' }));
    const resolve = createIssuerSectorResolver({ roster: index });
    expect(resolve(ISSUER)).toEqual({ sector: 'Consumer', source: 'ROSTER', absence: null });
    expect(resolve('IN:CIN:UNKNOWN')).toEqual({ sector: null, source: 'NONE', absence: 'NO_RECORD' });
  });

  it('describes a resolution in one line, for a note', () => {
    expect(describeSectorResolution({ sector: 'Technology', source: 'DATASET', absence: null })).toMatch(/Technology/);
    expect(describeSectorResolution({ sector: null, source: 'ROSTER', absence: 'UNCLASSIFIED' })).toMatch(/UNCLASSIFIED/);
    expect(describeSectorResolution({ sector: null, source: 'DATASET', absence: 'OFF_VOCABULARY' })).toMatch(
      /canonical sector vocabulary/,
    );
  });
});
