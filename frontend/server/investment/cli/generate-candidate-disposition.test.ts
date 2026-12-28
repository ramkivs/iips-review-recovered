/**
 * IID — operator CLI tests for `generate-candidate-disposition.ts`.
 *
 * The command is the producer the IID-02 candidate path was missing: a candidate has no position, so it does
 * not need the IPD IPC channel that a HELD position needs. These tests assert the properties an operator
 * depends on:
 *
 *   1 a candidate is decided from the STORED assessment and the GOVERNED roster, never from operator input;
 *   2 the recorded subject carries NO position facts — no quantity, no weight, no portfolio;
 *   3 a re-run writes NOTHING (idempotent), and `--dry-run` writes nothing at all;
 *   4 a security that is not in the governed roster is REFUSED, not guessed.
 *
 * @vitest-environment node
 */
import { join } from 'node:path';
import { readFileSync } from 'node:fs';

import { afterAll, describe, expect, it } from 'vitest';
import { openDatabase, GovernedArtifactStore } from 'iips-np04-governed-persistence/persistence';

import { adaptNp04Store } from '../../reports/np04-adapter';
import { createInvestmentArtifactService } from '../investmentArtifacts';
import { createDispositionRecordsService } from '../dispositionService';
import { M1_NOW, assembleAssessment, prepareM1Environment } from '../demo/m1Pipeline';
import { M1_ISSUER_ID, M1_SECURITY_ID } from '../demo/m1Data';
import { runGenerateCandidateDisposition } from './generate-candidate-disposition';
import { IDENTITY_FILE_NAMES, loadIdentitySources, loadIdentitySourcesFromDir } from '../../../../iips-platform/src/investment/identity/sources';

const OWNER = { tenantId: 'irr-reports-personal', userId: 'owner-irr-reports-personal' } as const;

const env = prepareM1Environment();
afterAll(() => env.cleanup());

const v1 = assembleAssessment({ identityDir: env.identityDir, datasetDir: env.datasetV1Dir, generatedAt: M1_NOW });

type Harness = { readonly port: unknown };

/** A store holding one real assessment, which is the candidate decision's only input. */
async function withAssessmentStore<T>(run: (harness: Harness) => T | Promise<T>): Promise<T> {
  const dbPath = join(env.root, `candidate-${Math.random().toString(36).slice(2)}.db`);
  const database = openDatabase({ path: dbPath, createDirectory: true, migrate: true });
  try {
    const port = adaptNp04Store(new GovernedArtifactStore(database));
    const artifacts = createInvestmentArtifactService({ port, owner: OWNER });
    artifacts.recordAssessment(v1.composed);
    return await run({ port });
  } finally {
    (database as { close?: () => void }).close?.();
  }
}

const ownerResolver = (): { tenantId: string; ownerUserId: string } | null => ({
  tenantId: OWNER.tenantId,
  ownerUserId: OWNER.userId,
});

/** The governed identity sources the M1 environment wrote, loaded from its own directory. */
const loadSources = (): ReturnType<typeof loadIdentitySourcesFromDir> =>
  loadIdentitySourcesFromDir(env.identityDir);

/**
 * The governed identity sources re-declared with the subject's instrument class changed, and with the
 * listing map moved into agreement so the pair stays internally consistent. The REAL loader validates
 * the result, so each variant either loads or is rejected on its own merits — nothing here bypasses a
 * governance rule to manufacture a case.
 */
const sourcesWithInstrumentType = (
  instrumentType: string,
  status: string,
): ReturnType<typeof loadIdentitySources> => {
  const texts = {
    roster: readFileSync(join(env.identityDir, IDENTITY_FILE_NAMES.roster), 'utf8'),
    listingMap: readFileSync(join(env.identityDir, IDENTITY_FILE_NAMES.listingMap), 'utf8'),
    corporateActions: readFileSync(join(env.identityDir, IDENTITY_FILE_NAMES.corporateActions), 'utf8'),
  };
  const roster = JSON.parse(texts.roster) as {
    readonly securities: Array<{ securityId: string; instrumentType: string; status: string }>;
  };
  for (const security of roster.securities) {
    if (security.securityId !== M1_SECURITY_ID) continue;
    security.instrumentType = instrumentType;
    security.status = status;
  }
  const listingMap = JSON.parse(texts.listingMap) as {
    readonly entries: Array<{ securityId: string; instrumentType: string; listingId: string }>;
  };
  for (const entry of listingMap.entries) {
    if (entry.securityId !== M1_SECURITY_ID) continue;
    entry.instrumentType = instrumentType;
    entry.listingId = entry.listingId.replace(/EQUITY$/, instrumentType);
  }
  return loadIdentitySources({
    roster: JSON.stringify(roster),
    listingMap: JSON.stringify(listingMap),
    corporateActions: texts.corporateActions,
  });
};

const baseArgs = ['--issuer', M1_ISSUER_ID, '--security', M1_SECURITY_ID, '--data-root', env.root];

describe('generate-candidate-disposition — the producer the candidate path was missing', () => {
  it('decides a candidate from the stored assessment and the governed roster', async () => {
    await withAssessmentStore(async ({ port }) => {
      const { exitCode, output } = await runGenerateCandidateDisposition(baseArgs, {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
        loadSources,
      });

      expect(output.status).toBe('OK');
      expect(exitCode).toBe(0);
      expect(output.issuerId).toBe(M1_ISSUER_ID);
      expect(output.securityId).toBe(M1_SECURITY_ID);
      // The identity facts are the server's, resolved through the governed roster.
      expect(output.identity?.state).toBe('RESOLVED');
      expect(output.identity?.resolutionBasis).toBe('ISIN');
      expect(output.identity?.symbol).toBeTruthy();
      expect(output.identity?.securityClass).toBe('EQUITY');
      // A candidate lives on its own `hc:` chain, never on a portfolio's `hd:` chain.
      expect(output.scopeToken).toBe(`hc:none/${M1_SECURITY_ID}`);
      expect(output.verb).not.toBeNull();
      expect(output.outcome).toBe('CREATED');
      expect(output.wrote).toBe(true);
    });
  });

  it('records a subject with NO position facts', async () => {
    await withAssessmentStore(async ({ port }) => {
      await runGenerateCandidateDisposition(baseArgs, {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
        loadSources,
      });

      const dispositions = createDispositionRecordsService({ port, owner: OWNER });
      const read = dispositions.readCandidate(null, M1_SECURITY_ID);
      expect(read.chain.versionCount).toBe(1);

      const subject = read.payload.subject as unknown as Record<string, unknown>;
      expect(subject.kind).toBe('CANDIDATE');
      // The literal, not a zero: a candidate with a number would be a holding.
      expect(subject.quantities).toBe('NOT_APPLICABLE');
      expect(subject.contextPortfolioId).toBeNull();
      expect(subject.positionKey).toBeUndefined();

      // The candidate's own sector reference does NOT become a holding either. The portfolio context is
      // built from an empty portfolio view, so there is nothing measured, no weight and no sector exposure.
      const block = read.payload.portfolioContext;
      expect(block?.holdingsMeasured).toBe(0);
      expect(block?.weightPct.presence).toBe('MISSING');
      expect(block?.weightPct.value).toBeNull();
      expect(block?.countBasedSectorExposure).toEqual({});
      expect(block?.countBasedConcentrationPct).toBe(0);
    });
  });

  it('writes NOTHING on a dry run', async () => {
    await withAssessmentStore(async ({ port }) => {
      const { exitCode, output } = await runGenerateCandidateDisposition([...baseArgs, '--dry-run'], {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
        loadSources,
      });

      expect(output.status).toBe('OK');
      expect(output.dryRun).toBe(true);
      expect(output.wrote).toBe(false);
      expect(output.outcome).toBe('DRY_RUN');
      expect(output.verb).not.toBeNull();
      expect(exitCode).toBe(0);

      // Nothing was recorded.
      const dispositions = createDispositionRecordsService({ port, owner: OWNER });
      expect(dispositions.listPortfolio('pf-any').filter((entry) => entry.securityId === M1_SECURITY_ID)).toHaveLength(0);
    });
  });

  it('writes NOTHING on a second run with unchanged inputs', async () => {
    await withAssessmentStore(async ({ port }) => {
      const first = await runGenerateCandidateDisposition(baseArgs, {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
        loadSources,
      });
      expect(first.output.outcome).toBe('CREATED');

      const second = await runGenerateCandidateDisposition(baseArgs, {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
        loadSources,
      });
      expect(second.output.outcome).toBe('UNCHANGED');
      expect(second.output.wrote).toBe(false);
      expect(second.output.versionCount).toBe(1);
    });
  });

  it('REFUSES a security that is not in the governed roster', async () => {
    await withAssessmentStore(async ({ port }) => {
      const { exitCode, output } = await runGenerateCandidateDisposition(
        // A well-formed ISIN with a valid check digit that the governed roster does not carry.
        ['--issuer', M1_ISSUER_ID, '--security', 'IN:ISIN:IN0000000300', '--data-root', env.root],
        { loadPort: async () => port, resolveOwner: ownerResolver, loadSources },
      );

      expect(exitCode).toBe(1);
      expect(output.status).toBe('FAILED');
      expect(output.failure?.code).toBe('SECURITY_NOT_IN_ROSTER');
      expect(output.wrote).toBe(false);
    });
  });

  it('stops with a named reason when no owner context is established, and writes nothing', async () => {
    await withAssessmentStore(async ({ port }) => {
      const { exitCode, output } = await runGenerateCandidateDisposition(baseArgs, {
        loadPort: async () => port,
        resolveOwner: () => null,
      });

      expect(exitCode).toBe(1);
      expect(output.failure?.code).toBe('OWNER_CONTEXT_UNAVAILABLE');
      expect(output.wrote).toBe(false);
    });
  });

  it('stops with a named reason when the governed store is unavailable', async () => {
    const { exitCode, output } = await runGenerateCandidateDisposition(baseArgs, {
      loadPort: async () => null,
      resolveOwner: ownerResolver,
    });

    expect(exitCode).toBe(1);
    expect(output.failure?.code).toBe('PERSISTENCE_UNAVAILABLE');
  });

  it('never claims EQUITY for a security that is not a listed equity', async () => {
    // The candidate subject's class is recorded as EQUITY. That is only honest for a LISTED EQUITY, and
    // the two ways a non-equity security can reach this command are both closed here:
    //
    //   1 the governed loader refuses to publish a non-equity security as ASSESSABLE (ASSESSABLE_NON_EQUITY),
    //     so the whole identity source set is rejected before this command sees it;
    //   2 a non-equity security that IS published is OUT_OF_SCOPE, which the resolver does not resolve,
    //     so the command refuses it.
    //
    // Either way no disposition is written, and no subject ever carries a class it does not have.
    const assessableNonEquity = sourcesWithInstrumentType('MF_UNIT', 'ASSESSABLE');
    expect(assessableNonEquity.available).toBe(false);

    await withAssessmentStore(async ({ port }) => {
      const rejected = await runGenerateCandidateDisposition(baseArgs, {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
        loadSources: () => assessableNonEquity,
      });
      expect(rejected.exitCode).toBe(1);
      expect(rejected.output.failure?.code).toBe('IDENTITY_SOURCES_UNAVAILABLE');
      expect(rejected.output.identity?.securityClass ?? null).toBeNull();
      expect(rejected.output.wrote).toBe(false);
    });

    const outOfScopeNonEquity = sourcesWithInstrumentType('MF_UNIT', 'OUT_OF_SCOPE');
    expect(outOfScopeNonEquity.available).toBe(true);

    await withAssessmentStore(async ({ port }) => {
      const refused = await runGenerateCandidateDisposition(baseArgs, {
        loadPort: async () => port,
        resolveOwner: ownerResolver,
        loadSources: () => outOfScopeNonEquity,
      });
      expect(refused.exitCode).toBe(1);
      expect(refused.output.failure?.code).toBe('IDENTITY_UNRESOLVED');
      expect(refused.output.identity?.securityClass ?? null).toBeNull();
      expect(refused.output.verb ?? null).toBeNull();
      expect(refused.output.wrote).toBe(false);

      // Nothing was recorded for the refused subject: there is no candidate chain at all.
      const dispositions = createDispositionRecordsService({ port, owner: OWNER });
      expect(() => dispositions.readCandidate(null, M1_SECURITY_ID)).toThrow(/CHAIN_NOT_FOUND|no artifact chain/i);
    });
  });

  it('refuses an invalid invocation rather than guessing a subject', async () => {
    const missing = await runGenerateCandidateDisposition(['--issuer', M1_ISSUER_ID], { resolveOwner: ownerResolver });
    expect(missing.exitCode).toBe(2);
    expect(missing.output.failure?.code).toBe('USAGE');

    const badOrigin = await runGenerateCandidateDisposition(
      ['--issuer', M1_ISSUER_ID, '--security', M1_SECURITY_ID, '--origin', 'GUESS'],
      { resolveOwner: ownerResolver },
    );
    expect(badOrigin.exitCode).toBe(2);
    expect(badOrigin.output.failure?.code).toBe('USAGE');
  });
});
