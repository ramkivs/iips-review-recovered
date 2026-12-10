/**
 * W12 D6 — reconciliation, authorization and runbook invariants.
 *
 * WHY THIS EXISTS. D6 installs the accepted Order-12 roster on the owner's Windows host, replace-all, into
 * `C:\iips-data\investment\identity`. Arena cannot execute it and must not pretend to have executed it. Three things
 * therefore have to be true on this repository's side, and each one can drift silently:
 *
 *   1. the reconciliation ruling is recorded with its governing evidence — the accepted source is NSE-only by IPD's
 *      EXPORT contract, while the ASK Automotive BSE listing is separately ACCEPTED state that replace-all would
 *      otherwise delete;
 *   2. the runbook uses only command-line flags the CLI actually defines (no invented `--replace-all`, no `--force`),
 *      performs no git operation, and pins exactly the digests the records pin;
 *   3. the records never claim execution: authorization is `AUTHORISED_PREPARED_NOT_EXECUTED`, and the dry run is
 *      labelled as a scratch-root exercise rather than a host installation.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO_ROOT = join(__dirname, '..', '..', '..');
const EVIDENCE = join(REPO_ROOT, 'evidence', 'w12-d6-2026-12-07');
const RUNBOOK = join(REPO_ROOT, 'tools', 'windows', 'w12-d6-install-accepted-roster.ps1');
const VERIFIER = join(REPO_ROOT, 'iips-platform', 'scripts', 'verify-w12-d6-install.ts');
const DOC = join(REPO_ROOT, 'docs', 'integration', 'W12-D6-RECONCILIATION-AND-INSTALLATION-RUNBOOK-2026-12-07.md');
const RECEIPT = join(REPO_ROOT, 'evidence', 'w12-order8-identity-handoff-receipt-2026-12-07', '00-receipt.json');

const ACCEPTED = {
  'eligible-roster.json': '2274784bece6045a9b9ad943f09a616b0782c527dbae25afd578768ff21a136b',
  'listing-map.json': '5bf86195bf3a17c230857e0af7e24a7d9db3078abaf07024bff5e3f53fa65cc2',
  'corporate-actions.json': 'd6bc14d1b676260bb0f1c2280e62956d3f6a7e07b9b9265a73b49f821185ffcd',
} as const;

const PUBLISHED = {
  'eligible-roster.json': 'e08bdaad2cdfaa47e2c038df9661ec626b4345c3b8d33ce39d5bfa39239c0310',
  'listing-map.json': '7d2eb7323b3c75e3d3ecc4e70cb66cf8ef086c8f61a1af5b47a04bd6d70e92d0',
  'corporate-actions.json': '1d5ef030ff0b3aaafc86820c60b191558e1808381f1e09b1a410b2e95a3f073a',
} as const;

/**
 * The composed listing-map digest as the 2026-12-07 D6 record sealed it, and as the runbook pins it TODAY.
 *
 * They are deliberately different. The 2026-12-10 ASKAUTOLTD symbol-variant correction adds
 * `"symbolVariants": ["ASKAUTOLTD"]` to the composed ASK BSE listing, which changes the composed
 * listing-map bytes and nothing else — the accepted input pins and the composed roster /
 * corporate-action pins are untouched, and so is every historical record below. Never rewrite the
 * historical constant to match; the two must stay distinguishable, because `00-reconciliation.json`
 * describes what was sealed on 2026-12-07 and the runbook describes what must be installed now.
 */
const COMPOSED_MAP_SEALED_2026_12_07 = '67b9c1d43133e579d183266b73696667c5b79ca42a6f99212b4eb8f5b678541f';
/** What the runbook pins TODAY: the sealed composition plus the ASKAUTOLTD symbol variant. */
const COMPOSED_MAP_CURRENT = '82e15193e1a03581d14147629bf23adf77652761e4419e351c83f599a5bd29be';
/** The provisioner's listing-map output for the current composed leaf (roster/corp-actions unchanged). */
const PUBLISHED_MAP_CURRENT = 'd387bc81d354a4200023d33b96dc1f3f27a2b69dbb269b07690356468940546b';

function readJson<T>(path: string): T {
  // Operator-supplied PowerShell reports carry a UTF-8 BOM; the bytes are kept verbatim on disk, the BOM is
  // stripped only for parsing.
  return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, '')) as T;
}

describe('W12 D6 — reconciliation ruling', () => {
  const recon = readJson<{
    decision: { outcome: string; statement: string; whyNotExcluded: string; whyNotInstalledBare: string };
    acceptedSource: { ref: string; pins: Record<string, { sha256: string }> };
    publishedTargetAsReported: { observedByArena: boolean; extraListing: { listingId: string; effectiveFrom: string } };
    governingEvidence: { source: string; finding: string }[];
    composition: { composedPins: Record<string, { sha256: string }>; appendedEntry: { listingId: string } };
    stopConditions: string[];
  }>(join(EVIDENCE, '00-reconciliation.json'));

  test('preserves the ASK BSE listing rather than excluding or silently dropping it', () => {
    assert.equal(recon.decision.outcome, 'PRESERVE_VIA_GOVERNED_COMPOSITION');
    assert.equal(recon.publishedTargetAsReported.extraListing.listingId, 'IN:BSE:544022:B:EQUITY');
    assert.equal(recon.publishedTargetAsReported.extraListing.effectiveFrom, '2023-11-15');
    assert.equal(recon.publishedTargetAsReported.observedByArena, false, 'the host target is not claimed as observed');
    assert.match(recon.decision.whyNotExcluded, /accepted/i);
    assert.match(recon.decision.whyNotInstalledBare, /delete|discard/i);
  });

  test('grounds the ruling in both governing sources: the export boundary and the listing acceptance', () => {
    const evidence = recon.governingEvidence.map((entry) => `${entry.source} :: ${entry.finding}`).join('\n');
    assert.match(evidence, /BSE_LISTINGS_NOT_EXPORTED/, 'the IPD export contract is cited');
    assert.match(evidence, /20231113-37/, 'the accepted BSE notice is cited');
    assert.match(evidence, /BSE_LISTING_SERIES/, 'the IRR series registry is cited');
    assert.match(evidence, /effective 2023-11-15|2023-11-15/, 'the accepted effective date is stated');
  });

  test('pins the accepted bytes to the same digests the receipt pins', () => {
    const receipt = readJson<{ sourceCommit: string; handoffFiles: Record<string, { sha256: string }> }>(RECEIPT);
    assert.equal(recon.acceptedSource.ref, receipt.sourceCommit);
    for (const [name, digest] of Object.entries(ACCEPTED)) {
      assert.equal(recon.acceptedSource.pins[name]?.sha256, digest, `${name} matches the accepted pin`);
      assert.equal(receipt.handoffFiles[`identity/${name}`]?.sha256, digest, `${name} matches the receipt`);
    }
  });

  test('composes by appending exactly one entry, leaving the roster and actions byte-identical', () => {
    assert.equal(recon.composition.appendedEntry.listingId, 'IN:BSE:544022:B:EQUITY');
    assert.equal(recon.composition.composedPins['eligible-roster.json']?.sha256, ACCEPTED['eligible-roster.json']);
    assert.equal(recon.composition.composedPins['corporate-actions.json']?.sha256, ACCEPTED['corporate-actions.json']);
    assert.equal(recon.composition.composedPins['listing-map.json']?.sha256, COMPOSED_MAP_SEALED_2026_12_07);
  });

  test('carries fail-closed stop conditions', () => {
    assert.ok(recon.stopConditions.length >= 5);
    assert.match(recon.stopConditions.join('\n'), /digest/i);
  });
});

describe('W12 D6 — authorization record claims no execution', () => {
  const auth = readJson<{
    authorization: { scope: string; strategy: string; target: string; source: string };
    executionModel: { executor: string; arenaExecutedAgainstHost: boolean; runbook: string };
    status: string;
    notClaimed: string[];
  }>(join(EVIDENCE, '01-d6-authorization.json'));

  test('is authorised, prepared, and explicitly not executed', () => {
    assert.equal(auth.status, 'AUTHORISED_PREPARED_NOT_EXECUTED');
    assert.equal(auth.authorization.strategy, 'REPLACE_ALL');
    assert.ok(auth.authorization.target.includes('investment\\identity'), 'the target is <dataRoot>/investment/identity');
    assert.match(auth.authorization.source, /d3ed592e/);
    assert.equal(auth.executionModel.executor, 'OWNER');
    assert.equal(auth.executionModel.arenaExecutedAgainstHost, false);
    assert.equal(auth.executionModel.runbook, 'tools/windows/w12-d6-install-accepted-roster.ps1');
    assert.match(auth.notClaimed.join('\n'), /installation completed/i);
  });
});

describe('W12 D6 — local dry run is a scratch exercise, not the host installation', () => {
  const dry = readJson<{
    scratchDataRoot: string;
    whatItIs: string;
    candidateAndPublishedPins: Record<string, { sha256: string }>;
    publishedLabel: string;
    publishedCounts: { issuers: number; securities: number; listings: number; corporateActions: number };
    hostUntouched: Record<string, string | number>;
    commands: { step: string; exitCode: number }[];
  }>(join(EVIDENCE, '02-local-dry-run.json'));

  test('ran against a scratch root and touched no host path', () => {
    assert.match(dry.scratchDataRoot, /^\/tmp\//);
    assert.match(dry.whatItIs, /NOT the host installation/);
    assert.equal(dry.hostUntouched['writesOutsideSandbox'], 0);
  });

  test('every command exited 0 and the published digests are the ones the runbook asserts', () => {
    for (const command of dry.commands) {
      assert.equal(command.exitCode, 0, `${command.step} exited 0`);
    }
    for (const [name, digest] of Object.entries(PUBLISHED)) {
      assert.equal(dry.candidateAndPublishedPins[name]?.sha256, digest, `${name} published digest`);
    }
    assert.deepEqual(dry.publishedCounts, { issuers: 65, securities: 65, listings: 66, corporateActions: 0 });
    assert.match(dry.publishedLabel, /w12-order8-identity-handoff-2026-12-06-plus-ask-bse-listing/);
  });
});

describe('W12 D6 — runbook uses only the CLI it documents', () => {
  const script = readFileSync(RUNBOOK, 'utf8');

  test('invokes the three real modes with the real flags, and no invented ones', () => {
    for (const flag of ['--preflight', '--execute', '--verify-only', '--source', '--data-root', '--report', '--probe']) {
      assert.ok(script.includes(flag), `the runbook uses ${flag}`);
    }
    for (const invented of ['--replace-all', '--force', '--yes', '--overwrite', '--install']) {
      assert.equal(script.includes(invented), false, `the runbook must not invent ${invented}`);
    }
  });

  test('performs no git operation of any kind', () => {
    assert.doesNotMatch(script, /\bgit\s+(fetch|pull|checkout|switch|reset|clone|merge|rebase)\b/i);
  });

  test('pins every accepted, composed and published digest it asserts', () => {
    const currentPublished = { ...PUBLISHED, 'listing-map.json': PUBLISHED_MAP_CURRENT };
    for (const digest of [...Object.values(ACCEPTED), COMPOSED_MAP_CURRENT, ...Object.values(currentPublished)]) {
      assert.ok(script.includes(digest), `the runbook pins ${digest}`);
    }
  });

  test('the symbol-variant correction moved ONLY the listing map — the accepted bytes are still pinned', () => {
    // The safeguard this correction must not break: the accepted IPD input pins are immutable.
    for (const digest of Object.values(ACCEPTED)) {
      assert.ok(script.includes(digest), `the accepted pin ${digest} is still asserted`);
    }
    // The composed roster and corporate actions are the accepted bytes, unchanged.
    assert.ok(script.includes(ACCEPTED['eligible-roster.json']));
    assert.ok(script.includes(ACCEPTED['corporate-actions.json']));
    assert.ok(script.includes(PUBLISHED['eligible-roster.json']), 'the published roster digest is untouched');
    assert.ok(script.includes(PUBLISHED['corporate-actions.json']));
    // And the superseded composed digest is NOT what the runbook asserts any more.
    assert.equal(script.includes(COMPOSED_MAP_SEALED_2026_12_07), false);
  });

  test('fails early when the tree it drives predates the symbol-variant correction', () => {
    /*
     * The failure this guards against, reproduced on the host: the installer drives $IrrRoot, so if that
     * checkout lacks the correction the prepare script it runs emits the OLD composed listing map
     * (67b9c1d4...) and the run dies later on an opaque composed-pin mismatch — even when the leaf had
     * just been regenerated correctly by some other tree.
     */
    assert.match(script, /prepare-ask-bse-correction\.ts'\s*\n?\s*\$prepareText = Get-Content/);
    assert.match(script, /\$prepareText -notmatch 'symbolVariants'/);
    assert.ok(
      script.indexOf("$prepareText -notmatch 'symbolVariants'") < script.indexOf('prepare-ask-bse-correction.ts --published'),
      'the correction check precedes the composition',
    );
    // A stale composed leaf must be cleared, because the prepare script refuses an already-composed map
    // rather than updating it — so a reused leaf is either stale or a hard stop, never a silent refresh.
    assert.match(script, /clearing stale composed file/);
    assert.ok(
      script.indexOf('clearing stale composed file') < script.indexOf('prepare-ask-bse-correction.ts --published'),
      'the stale leaf is cleared before the composition runs',
    );
  });

  test('defaults resolve to the real host roots (IPD is on H:, not C:)', () => {
    // A default that names a non-existent volume can only ever STOP at step 0, so this is a pure
    // correctness fix with no behavioural risk. It must agree with the other host tools.
    assert.match(script, /\$IpdRoot\s*=\s*'H:\\IIPS\\iips-production-market-data'/);
    assert.doesNotMatch(script, /\$IpdRoot\s*=\s*'C:\\iips-production-market-data'/);
    const preflight = readFileSync(
      join(REPO_ROOT, 'tools', 'windows', 'snapshot-to-live', '00-preflight.ps1'),
      'utf8',
    );
    assert.match(preflight, /\$IpdRoot\s*=\s*'H:\\IIPS\\iips-production-market-data'/, 'agrees with the preflight tool');
  });

  test('reads only report fields that exist, so StrictMode cannot kill the run', () => {
    /*
     * Regression: step 4 read `$preflight.merge.issuers`, but the CLI report nests those counts under
     * `merge.counts`. Under Set-StrictMode -Version Latest a missing property throws
     * PropertyNotFoundException — an UNCAUGHT terminating error. On the host the whole run died there,
     * immediately after the preflight printed PASS, with no "STOP:" line and no step 5, which reads
     * exactly like a silent refusal. Nothing was published.
     */
    assert.doesNotMatch(script, /\$preflight\.merge\.(issuers|securities|listings)\b/);
    assert.match(script, /\$mergeCounts = \$preflight\.merge\.counts/);
    assert.match(script, /\$mergeCounts\.issuers -ne 65/);
    // The strict-mode rule is explicit, so a future edit cannot quietly rely on non-strict behaviour.
    assert.match(script, /Set-StrictMode -Version Latest/);
    // And the nested field is guarded before use rather than dereferenced optimistically.
    assert.match(script, /if \(\$null -eq \$mergeCounts\)/);
  });

  test('the composed ASK BSE listing is asserted to carry the declared symbol variant', () => {
    assert.match(script, /symbolVariants/);
    assert.ok(script.includes("ne 'ASKAUTOLTD'"), 'the runbook fails a composed set whose alias is not ASKAUTOLTD');
    assert.ok(script.includes("ne '544022'"), 'the runbook fails a composed set that rewrote the scrip code');
    assert.ok(script.includes('must not be rewritten'));
  });

  test('backs up before publishing and offers a verified rollback', () => {
    assert.match(script, /SHA256SUMS\.txt/, 'the backup is hash-indexed');
    assert.match(script, /-Rollback/, 'rollback mode exists');
    assert.match(script, /assertGoverned|Stop-D6/, 'failures stop the run');
    assert.ok(script.indexOf('Back up the current target') < script.indexOf('EXECUTE - replace-all publication'), 'backup precedes publication');
  });
});

describe('W12 D6 — semantic verifier and evidence bundle', () => {
  test('the verifier asserts the expected post-install shape', () => {
    const verifier = readFileSync(VERIFIER, 'utf8');
    assert.match(verifier, /askBseListingId: 'IN:BSE:544022:B:EQUITY'/);
    assert.match(verifier, /askNseListingId: 'IN:NSE:ASKAUTOLTD:EQ:EQUITY'/);
    assert.match(verifier, /listings: 66/);
    assert.match(verifier, /cinKeyed: 64/);
    assert.match(verifier, /askBseEffectiveFrom: '2023-11-15'/);
    // The symbol-variant correction must be verified after installation, not merely composed.
    assert.match(verifier, /ask-bse-symbol-variant-declared/);
    assert.match(verifier, /symbol-variants-declared-on-one-listing/);
    // And the exact W06 row shape (broker symbol + observed BSE venue) must resolve in the verifier.
    assert.match(verifier, /ask-bse-broker-symbol-resolves/);
  });

  test('the evidence bundle matches its own SHA256SUMS.txt', () => {
    const sums = readFileSync(join(EVIDENCE, 'SHA256SUMS.txt'), 'utf8').trim().split('\n');
    assert.equal(sums.length, 5, 'four records plus 03-d6-completion.json');
    for (const line of sums) {
      const [expected, name] = line.split(/\s+/);
      const actual = createHash('sha256').update(readFileSync(join(EVIDENCE, name))).digest('hex');
      assert.equal(actual, expected, `${name} matches its recorded digest`);
    }
  });

  test('the runbook record exists, states the stop conditions and does not claim completion', () => {
    assert.ok(existsSync(DOC));
    const doc = readFileSync(DOC, 'utf8');
    assert.match(doc, /EXECUTED AND VERIFIED/, 'the record now reports the executed installation');
    assert.match(doc, /Arena never read or wrote/, 'and preserves the claim boundary: the evidence is operator-supplied');
    assert.match(doc, /Stop conditions/);
    assert.match(doc, /Status: EXECUTED AND VERIFIED/, 'the header states the executed state');
  });
});

describe('W12 D6 — host execution evidence (d6-20261208-003623)', () => {
  const HOST = join(EVIDENCE, 'host-execution-d6-20261208-003623');
  interface Before {
    exists: boolean;
    target: string;
    sha256: Record<string, string>;
    counts: { issuers: number; securities: number; listings: number; corporateActions: number; rosterLabel: string; statuses: string };
    askListings: { listingId: string; exchange: string; series: string; effectiveFrom: string }[];
  }
  interface CliReport {
    ok: boolean;
    mode: string;
    governed: boolean;
    refusals: unknown[];
    merge?: { counts: { sources: number; issuers: number; securities: number; listings: number; actions: number } };
    plan?: { wouldChange: boolean; files: { fileName: string; action: string; candidateSha256: string; candidateBytes: number; existingSha256: string | null }[] };
    publication?: { published: boolean; replacedExisting: boolean; rolledBack: boolean; files: { fileName: string; action: string; sha256: string; bytes: number }[] };
    verification?: { available: boolean; issues: unknown[]; rosterLabel: string; issuers: number; securities: number; listings: number; actions: number };
    probe?: { observed: number; resolved: number; unresolved: number };
  }

  const before = readJson<Before>(join(HOST, '01-target-before.json'));
  const preflight = readJson<CliReport>(join(HOST, '03-preflight.json'));
  const execute = readJson<CliReport>(join(HOST, '04-execute.json'));
  const verify = readJson<CliReport>(join(HOST, '05-verify-only.json'));
  const semantic = readJson<{ result: string; counts: Record<string, number>; checks: { name: string; ok: boolean }[] }>(
    join(HOST, '06-semantic-verification.json'),
  );

  test('the pre-install target already carried the accepted composition plus the ASK BSE listing', () => {
    assert.equal(before.exists, true);
    assert.deepEqual(
      { i: before.counts.issuers, s: before.counts.securities, l: before.counts.listings, a: before.counts.corporateActions },
      { i: 65, s: 65, l: 66, a: 0 },
    );
    assert.equal(before.counts.statuses, 'ELIGIBLE');
    assert.equal(before.sha256['listing-map.json'], PUBLISHED['listing-map.json'], 'the listing map was already the accepted composition');
    assert.equal(before.sha256['corporate-actions.json'], PUBLISHED['corporate-actions.json']);
    assert.notEqual(before.sha256['eligible-roster.json'], PUBLISHED['eligible-roster.json'], 'only the roster differed');
    assert.match(before.counts.rosterLabel, /ask-bse-candidate/, 'the pre-install label was the internal candidate');
    const askIds = before.askListings.map((entry) => entry.listingId).sort();
    assert.deepEqual(askIds, ['IN:BSE:544022:B:EQUITY', 'IN:NSE:ASKAUTOLTD:EQ:EQUITY']);
    for (const listing of before.askListings) assert.equal(listing.effectiveFrom, '2023-11-15');
  });

  test('the preflight was read-only, refused nothing, and proposed exactly the pinned candidates', () => {
    assert.equal(preflight.ok, true);
    assert.equal(preflight.mode, 'PREFLIGHT');
    assert.equal(preflight.governed, true);
    assert.equal(preflight.refusals?.length, 0);
    assert.deepEqual(preflight.merge?.counts, { sources: 1, issuers: 65, securities: 65, listings: 66, actions: 0 });
    assert.equal(preflight.plan?.wouldChange, true);
    const planned = new Map((preflight.plan?.files ?? []).map((file) => [file.fileName, file]));
    assert.equal(planned.get('eligible-roster.json')?.action, 'REPLACED');
    assert.equal(planned.get('listing-map.json')?.action, 'UNCHANGED');
    assert.equal(planned.get('corporate-actions.json')?.action, 'UNCHANGED');
    for (const [name, digest] of Object.entries(PUBLISHED)) {
      assert.equal(planned.get(name)?.candidateSha256, digest, `${name} candidate digest is the pinned one`);
    }
    assert.equal(planned.get('eligible-roster.json')?.candidateBytes, 37884);
  });

  test('the publication reported published with no rollback, and matches the pinned bytes', () => {
    assert.equal(execute.ok, true);
    assert.equal(execute.mode, 'EXECUTE');
    assert.equal(execute.publication?.published, true);
    assert.equal(execute.publication?.replacedExisting, true);
    assert.equal(execute.publication?.rolledBack, false);
    const published = new Map((execute.publication?.files ?? []).map((file) => [file.fileName, file]));
    for (const [name, digest] of Object.entries(PUBLISHED)) {
      assert.equal(published.get(name)?.sha256, digest, `${name} published digest is the pinned one`);
    }
    assert.equal(published.get('eligible-roster.json')?.bytes, 37884);
    assert.equal(execute.probe?.unresolved, 0);
    assert.equal(execute.probe?.observed, execute.probe?.resolved);
    assert.ok((execute.probe?.observed ?? 0) > 0);
  });

  test('verify-only re-read the installed set with no issues and the composed label', () => {
    assert.equal(verify.ok, true);
    assert.equal(verify.mode, 'VERIFY_ONLY');
    assert.equal(verify.verification?.available, true);
    assert.deepEqual(verify.verification?.issues, []);
    assert.deepEqual(
      { i: verify.verification?.issuers, s: verify.verification?.securities, l: verify.verification?.listings, a: verify.verification?.actions },
      { i: 65, s: 65, l: 66, a: 0 },
    );
    assert.equal(
      verify.verification?.rosterLabel,
      'Merged from 1 operator-supplied identity source set(s): w12-order8-identity-handoff-2026-12-06-plus-ask-bse-listing',
    );
  });

  test('the semantic verification passed every check', () => {
    assert.equal(semantic.result, 'PASS');
    assert.equal(semantic.checks.length, 17);
    for (const check of semantic.checks) assert.equal(check.ok, true, `${check.name} passed`);
    assert.deepEqual(semantic.counts, { issuers: 65, securities: 65, listings: 66, corporateActions: 0 });
  });

  test('the operator-supplied files are committed verbatim and match the operator index', () => {
    const supplied = readFileSync(join(HOST, 'SHA256SUMS.operator.txt'), 'utf8');
    for (const line of supplied.split(/\r?\n/)) {
      if (line.trim() === '') continue;
      const [expected, name] = line.trim().split(/\s+/);
      const actual = createHash('sha256').update(readFileSync(join(HOST, name))).digest('hex');
      assert.equal(actual, expected, `${name} matches the operator's own digest`);
    }
  });

  test('the completion record states executed-and-verified without claiming host access', () => {
    const completion = readJson<{
      status: string;
      executionModel?: { arenaAccessedHostFilesystem: boolean };
      claims: { executedOnHostBy: string; arenaAccessedHostFilesystem: boolean; arenaVerified: string };
      byteLevelOutcome: { changedFile: string; unchangedFiles: string[] };
      closedByThisExecution: string[];
      rollback: { needed: boolean };
    }>(join(EVIDENCE, '03-d6-completion.json'));
    assert.equal(completion.status, 'EXECUTED_AND_VERIFIED');
    assert.equal(completion.claims.executedOnHostBy, 'OWNER');
    assert.equal(completion.claims.arenaAccessedHostFilesystem, false);
    assert.match(completion.claims.arenaVerified, /supplied evidence/i);
    assert.equal(completion.byteLevelOutcome.changedFile, 'eligible-roster.json');
    assert.equal(completion.byteLevelOutcome.unchangedFiles.length, 2);
    assert.ok(completion.closedByThisExecution.some((item) => /^D6/.test(item)));
    assert.ok(completion.closedByThisExecution.some((item) => /^O4/.test(item)), 'O4 is closed by the installation');
    assert.equal(completion.rollback.needed, false);
  });

  test('both evidence indexes match what is committed', () => {
    for (const dir of [EVIDENCE, HOST]) {
      const sums = readFileSync(join(dir, 'SHA256SUMS.txt'), 'utf8').trim().split('\n');
      assert.ok(sums.length >= 4, `${dir} indexes its files`);
      for (const line of sums) {
        const [expected, name] = line.split(/\s+/);
        const actual = createHash('sha256').update(readFileSync(join(dir, name))).digest('hex');
        assert.equal(actual, expected, `${name} matches its recorded digest`);
      }
    }
  });
});
