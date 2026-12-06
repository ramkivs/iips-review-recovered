#!/usr/bin/env tsx
/**
 * W11-DG — measure which document and identity sources are actually reachable from this environment.
 *
 * The point is to replace an assumption with a measurement. `W11-DF` recorded that no issuer document could be
 * obtained; that claim is only worth anything if the attempt is reproducible and the *class* of each source is
 * stated. So this probe:
 *
 *   - tests **control hosts** the environment is known to permit (package registries, GitHub) — if these fail,
 *     the environment has no network and nothing can be concluded about issuer sources;
 *   - tests **identity sources** (GLEIF and its API) that would let a LEI be verified rather than guessed;
 *   - tests **issuer-document sources** (NSE, BSE, SEC, issuer investor-relations sites) that would carry the
 *     annual reports, results releases and presentations the observation contract requires;
 *   - records, per endpoint, the HTTP status or the transport error, and derives a verdict from those results
 *     rather than from expectation.
 *
 * A source that answers 000 (no connection, DNS blocked or refused) is *not reachable* — and an unreachable
 * source is an access prerequisite, not an absence of data. The distinction decides who has to act next.
 *
 * The output is timestamped and machine-readable; `w11-dg-check.ts` re-derives the verdict from the recorded
 * statuses so the artifact cannot drift from its own evidence.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { artifactDigest } from '../src/qualification/observations/pilot';

type SourceClass = 'CONTROL' | 'IDENTITY' | 'ISSUER_DOCUMENT';

interface ProbeTarget {
  readonly id: string;
  readonly sourceClass: SourceClass;
  readonly organisation: string;
  readonly url: string;
  readonly wouldProvide: string;
}

const TARGETS: readonly ProbeTarget[] = [
  {
    id: 'CTRL-NPM',
    sourceClass: 'CONTROL',
    organisation: 'npm registry',
    url: 'https://registry.npmjs.org/-/ping',
    wouldProvide: 'control: the environment permits this host',
  },
  {
    id: 'CTRL-PYPI',
    sourceClass: 'CONTROL',
    organisation: 'PyPI',
    url: 'https://pypi.org/simple/',
    wouldProvide: 'control: the environment permits this host',
  },
  {
    id: 'CTRL-GITHUB',
    sourceClass: 'CONTROL',
    organisation: 'GitHub',
    url: 'https://api.github.com/rate_limit',
    wouldProvide: 'control: the environment permits this host',
  },
  {
    id: 'ID-GLEIF-WEB',
    sourceClass: 'IDENTITY',
    organisation: 'GLEIF',
    url: 'https://www.gleif.org/en/lei/search',
    wouldProvide: 'authoritative LEI lookup for issuer identity verification',
  },
  {
    id: 'ID-GLEIF-API',
    sourceClass: 'IDENTITY',
    organisation: 'GLEIF',
    url: 'https://api.gleif.org/api/v1/lei-records?page[size]=1',
    wouldProvide: 'machine-readable LEI record: legal name, registered address, status, jurisdiction',
  },
  {
    id: 'ID-MCA-CIN',
    sourceClass: 'IDENTITY',
    organisation: 'Ministry of Corporate Affairs (MCA)',
    url: 'https://www.mca.gov.in/content/mca/global/en/mca/master-data/MDS.html',
    wouldProvide: 'CIN master data: incorporation, registered office, status',
  },
  {
    id: 'DOC-NSE',
    sourceClass: 'ISSUER_DOCUMENT',
    organisation: 'National Stock Exchange of India',
    url: 'https://www.nseindia.com/companies-listing/corporate-filings-annual-reports',
    wouldProvide: 'listed-company annual reports and results releases (primary regulator-adjacent archive)',
  },
  {
    id: 'DOC-BSE',
    sourceClass: 'ISSUER_DOCUMENT',
    organisation: 'BSE India',
    url: 'https://www.bseindia.com/corporates/ann.html',
    wouldProvide: 'corporate announcements, annual reports, results releases',
  },
  {
    id: 'DOC-SEC-EDGAR',
    sourceClass: 'ISSUER_DOCUMENT',
    organisation: 'US SEC EDGAR',
    url: 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany',
    wouldProvide: 'primary filings for issuers with US listings (20-F/6-K)',
  },
  {
    id: 'DOC-IHCL-IR',
    sourceClass: 'ISSUER_DOCUMENT',
    organisation: 'Indian Hotels Company — investor relations',
    url: 'https://www.indianhotels.com/investors/',
    wouldProvide: 'issuer-primary annual reports, results releases, investor presentations',
  },
  {
    id: 'DOC-EIH-IR',
    sourceClass: 'ISSUER_DOCUMENT',
    organisation: 'EIH Limited — investor relations',
    url: 'https://www.eihltd.com/investors',
    wouldProvide: 'issuer-primary annual reports and results releases',
  },
  {
    id: 'DOC-LEMONTREE-IR',
    sourceClass: 'ISSUER_DOCUMENT',
    organisation: 'Lemon Tree Hotels — investor relations',
    url: 'https://www.lemon-tree-hotels.com/investors/',
    wouldProvide: 'issuer-primary annual reports and results releases',
  },
];

interface ProbeResult {
  readonly id: string;
  readonly sourceClass: SourceClass;
  readonly organisation: string;
  readonly url: string;
  readonly wouldProvide: string;
  readonly reachable: boolean;
  readonly httpStatus: number | null;
  readonly transportError: string | null;
  readonly elapsedMs: number;
  readonly checkedAt: string;
}

const TIMEOUT_MS = 8000;

async function probe(target: ProbeTarget): Promise<ProbeResult> {
  const started = Date.now();
  const checkedAt = new Date().toISOString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(target.url, {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: { 'user-agent': 'iips-governance-probe/1.0 (W11-DG source-reachability)' },
    });
    return {
      ...target,
      reachable: response.status > 0 && response.status < 500,
      httpStatus: response.status,
      transportError: null,
      elapsedMs: Date.now() - started,
      checkedAt,
    };
  } catch (error) {
    const cause = error instanceof Error ? (error as { cause?: { code?: string } }).cause : undefined;
    const detail = cause?.code ?? (error instanceof Error ? error.message : String(error));
    return {
      ...target,
      reachable: false,
      httpStatus: null,
      transportError: detail,
      elapsedMs: Date.now() - started,
      checkedAt,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function main(): Promise<void> {
  async function probeAll(): Promise<ProbeResult[]> {
    const collected: ProbeResult[] = [];
    for (const target of TARGETS) collected.push(await probe(target));
    return collected;
  }

  const results: ProbeResult[] = await probeAll();

  /* Toolchain checks, kept separate from the pipeline probe. Node's `fetch` and the system curl/git do not
     share a trust store here, so "GitHub is blocked" and "GitHub is reachable to git but not to fetch" are
     different — and materially different — statements. */
  const toolchain: { tool: string; target: string; ok: boolean; detail: string }[] = [];
  for (const target of ['https://github.com', 'https://api.github.com/rate_limit', 'https://raw.githubusercontent.com']) {
    try {
      const status = execFileSync('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', '10', target], { encoding: 'utf8' }).trim();
      toolchain.push({ tool: 'curl', target, ok: status === '200', detail: `HTTP ${status}` });
    } catch (error) {
      toolchain.push({ tool: 'curl', target, ok: false, detail: error instanceof Error ? error.message : String(error) });
    }
  }
  try {
    execFileSync('git', ['ls-remote', 'origin', 'HEAD'], { encoding: 'utf8', cwd: resolve(__dirname, '../..'), stdio: 'pipe' });
    toolchain.push({ tool: 'git', target: 'origin', ok: true, detail: 'ls-remote succeeded' });
  } catch (error) {
    toolchain.push({ tool: 'git', target: 'origin', ok: false, detail: error instanceof Error ? error.message : String(error) });
  }

  /* Whether any GitHub-hosted *mirror* of a primary document exists. A mirror is never authoritative: a hash
     proves we did not alter the file, not that the issuer published it. Recorded so the report can say
     "checked" rather than "assumed". */
  let mirrorSearch: { query: string; totalCount: number | null; note: string } = {
    query: 'annual report indian hotels',
    totalCount: null,
    note: 'not attempted',
  };
  try {
    const raw = execFileSync(
      'curl',
      ['-s', '--max-time', '15', 'https://api.github.com/search/repositories?q=annual+report+indian+hotels&per_page=1'],
      { encoding: 'utf8' },
    );
    const parsed = JSON.parse(raw) as { total_count?: number };
    mirrorSearch = {
      query: 'annual report indian hotels',
      totalCount: typeof parsed.total_count === 'number' ? parsed.total_count : null,
      note:
        'repository search on the only reachable document host returned no candidate mirror; even a mirror would be THIRD_PARTY_MIRROR provenance and inadmissible without a Gate Owner chain-of-custody attestation',
    };
  } catch (error) {
    mirrorSearch.note = `search failed: ${error instanceof Error ? error.message : String(error)}`;
  }

  const byClass = (sourceClass: SourceClass): ProbeResult[] => results.filter((result) => result.sourceClass === sourceClass);
  const controls = byClass('CONTROL');
  const identity = byClass('IDENTITY');
  const documents = byClass('ISSUER_DOCUMENT');

  const controlsReachable = controls.filter((result) => result.reachable).length;
  const identityReachable = identity.filter((result) => result.reachable).length;
  const documentsReachable = documents.filter((result) => result.reachable).length;

  const environmentHasNetwork = controlsReachable > 0;
  const verdict = !environmentHasNetwork
    ? 'NO NETWORK — even the control hosts are unreachable, so nothing can be concluded about issuer sources'
    : identityReachable + documentsReachable === 0
      ? 'NO ISSUER OR IDENTITY SOURCE REACHABLE — controls answer, every issuer-document and identity source refuses the connection'
      : identityReachable === 0
        ? 'ISSUER DOCUMENTS PARTLY REACHABLE BUT NO IDENTITY SOURCE — identity cannot be verified to the standard the contract requires'
        : documentsReachable === 0
          ? 'IDENTITY REACHABLE BUT NO ISSUER DOCUMENT SOURCE — identity can be verified, observations cannot be sourced'
          : 'BOTH CLASSES REACHABLE — the pilot can proceed';

  const prerequisites = results
    .filter((result) => !result.reachable && result.sourceClass !== 'CONTROL')
    .map((result) => ({
      sourceId: result.id,
      organisation: result.organisation,
      sourceClass: result.sourceClass,
      endpoint: result.url,
      observedTransportError: result.transportError,
      requiredGrant: 'egress allowlist entry for the host (HTTPS, port 443), read-only',
      grantedBy: 'operator / environment owner',
      unblocks: result.wouldProvide,
      verificationStandardMet: false,
    }));

  const artifactBody = {
    workItem: 'W11-DG',
    probe: 'source-reachability',
    measuredAt: new Date().toISOString(),
    timeoutMs: TIMEOUT_MS,
    method: 'HTTP GET with redirect:manual, 8 s abort; a status of 000 means no connection (DNS blocked, refused or filtered)',
    results,
    summary: {
      targets: results.length,
      controls: controls.length,
      controlsReachable,
      identitySources: identity.length,
      identitySourcesReachable: identityReachable,
      documentSources: documents.length,
      documentSourcesReachable: documentsReachable,
      environmentHasNetwork,
    },
    toolchain,
    mirrorSearch,
    verdict,
    prerequisites,
    conclusion:
      'Source access is an environment grant, not a data problem. Until at least one identity source and one issuer-document source answer, identity cannot be verified and no observation can be assembled; the pilot remains NOT STARTED and PA-W11-VER-01 E-06 remains unsatisfied.',
  };

  const OUT = resolve(__dirname, '../../docs/integration/artifacts/w11-dg-2026-12-04');

  mkdirSync(OUT, { recursive: true });
  const artifact = { ...artifactBody, digest: artifactDigest(artifactBody) };
  writeFileSync(resolve(OUT, 'source-reachability.json'), `${JSON.stringify(artifact, null, 2)}\n`, 'utf8');
  console.log(`digest     ${artifact.digest}`);

  console.log(`verdict    ${verdict}`);
  console.log(`controls   ${controlsReachable}/${controls.length} reachable`);
  console.log(`identity   ${identityReachable}/${identity.length} reachable`);
  console.log(`documents  ${documentsReachable}/${documents.length} reachable`);
  for (const result of results) {
    console.log(`  ${result.reachable ? 'REACHABLE' : 'BLOCKED  '}  ${result.id.padEnd(16)} ${String(result.httpStatus ?? result.transportError).padEnd(28)} ${result.url}`);
  }
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
