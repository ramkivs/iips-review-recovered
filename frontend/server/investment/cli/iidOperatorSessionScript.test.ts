/**
 * Contract tests for `tools/windows/Invoke-IidOperatorSession.ps1`.
 *
 * WHY A TEST ON A POWERSHELL FILE
 *   The script is the operator's single entry point for the IID read/mint/disposition session.
 *   Its guarantees are load-bearing and can be checked from its source: it sets every setting the
 *   IID CLIs read, it distinguishes the two owner carriers that are easy to confuse, it verifies
 *   each setting before running anything, it reads no env file, and it writes no file.
 *
 * WHY THE TWO CARRIERS MATTER
 *   `IIPS_REPORTS_OWNER_PATH` and `IIPS_OWNER_CONTEXT_PATH` name DIFFERENT carriers with different
 *   digests. The assessment engine resolves the former and ignores the latter. A session that sets
 *   only the latter fails with OWNER_CONTEXT_UNAVAILABLE, which names the wrong missing thing.
 *   The operator hit exactly that, so the script must set BOTH and verify BOTH.
 *
 * SIMULATION BOUNDARY
 *   These are STATIC checks of the script text. PowerShell is not executed here, no Windows host is
 *   involved, and nothing below is IID evidence.
 *
 * @vitest-environment node
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPOSITORY_ROOT = path.resolve(HERE, '../../../..');
const SCRIPT_PATH = path.join(REPOSITORY_ROOT, 'tools/windows/Invoke-IidOperatorSession.ps1');

/** Read once. A missing script is a hard failure, not a skipped test. */
const SCRIPT = readFileSync(SCRIPT_PATH, 'utf8');
/** Statement lines: the comment-based help and `#` comments removed. */
const CODE_LINES = SCRIPT.replace(/<#[\s\S]*?#>/, '')
  .split(/\r?\n/)
  .filter((line) => !/^\s*#/.test(line));
const CODE = CODE_LINES.join('\n');
/** Statement lines with every string literal emptied, for operator-level checks. */
const BARE_LINES = CODE_LINES.map((line) => line.replace(/'(?:[^']|'')*'/g, "''").replace(/"[^"]*"/g, '""'));
const BARE = BARE_LINES.join('\n');

describe('Invoke-IidOperatorSession.ps1 — the operator session script', () => {
  it('exists where the operator expects it', () => {
    expect(existsSync(SCRIPT_PATH)).toBe(true);
  });

  it('sets every setting the IID CLIs read, including BOTH owner carriers', () => {
    // Every one of these names a setting an IID CLI reads from the process environment.
    for (const setting of [
      'IIPS_DATA_DIR',
      'IIPS_REPORTS_OWNER_PATH',
      'IIPS_OWNER_CONTEXT_PATH',
      'IIPS_NP04_DATABASE_PATH',
      'IIPS_LOCAL_PERSONAL_USE',
      'IIPS_G2_IPC_ENDPOINT',
      'IIPS_G3_IPC_BINDING_PROVISIONED',
    ]) {
      expect(CODE).toContain(setting);
    }
  });

  it('points the two owner carriers at DIFFERENT files', () => {
    // The Reports carrier and the owner-context carrier are different files with different
    // digests. Aliasing one to the other fails closed by design, so the script must name both
    // files explicitly rather than deriving one from the other.
    expect(CODE).toContain('reports-owner-context.json');
    expect(CODE).toContain('owner-context.json');
    // And it must not point one carrier setting at the other's file.
    const reportsCarrier = /'IIPS_REPORTS_OWNER_PATH'\s*=\s*Join-Path \$CarrierDir '([^']+)'/.exec(CODE);
    const ownerCarrier = /'IIPS_OWNER_CONTEXT_PATH'\s*=\s*Join-Path \$CarrierDir '([^']+)'/.exec(CODE);
    expect(reportsCarrier).not.toBeNull();
    expect(ownerCarrier).not.toBeNull();
    expect(reportsCarrier?.[1]).not.toBe(ownerCarrier?.[1]);
  });

  it('verifies each carrier file exists before running any command', () => {
    // The failure this prevents: a setting that names a file that is not there, which produces a
    // downstream refusal that names something else entirely.
    expect(CODE).toMatch(/Test-Path\s+-LiteralPath\s+\$path\s+-PathType\s+Leaf/);
    expect(CODE).toContain('IIPS_REPORTS_OWNER_PATH');
    expect(CODE).toContain('IIPS_OWNER_CONTEXT_PATH');
    // It reports the problems it found and refuses to run when there are any.
    expect(CODE).toContain('$problems');
    expect(CODE).toMatch(/if \(\$problems\.Count -gt 0\)/);
  });

  it('verifies the three identity sources and the dataset manifest', () => {
    for (const name of ['eligible-roster.json', 'listing-map.json', 'corporate-actions.json']) {
      expect(CODE).toContain(name);
    }
    expect(CODE).toContain('manifest.json');
  });

  it('reads NO env file and writes NO file', () => {
    // `.env.local` is not the configuration source on the operator host. The script must not read
    // any env file, and it must not write the dataset, the identity directory or the carriers.
    expect(BARE).not.toMatch(/--env-file/);
    expect(BARE).not.toMatch(/\.env\.local/);
    expect(BARE).not.toMatch(/Get-Content[^\n]*\.env/);
    for (const writer of ['Set-Content', 'Out-File', 'Add-Content', 'WriteAllText', 'Export-', 'Copy-Item', 'Move-Item', 'Remove-Item']) {
      expect(BARE).not.toContain(writer);
    }
  });

  it('requires an explicit portfolio id for held dispositions instead of assuming Dhan', () => {
    expect(CODE).toContain("[string]$PortfolioId = '',");
    expect(CODE).not.toContain("$PortfolioId = 'DHAN_PORTFOLIO'");
    expect(CODE).toMatch(/if \(\$Command -eq 'holding' -and \[string\]::IsNullOrWhiteSpace\(\$PortfolioId\)\)/);
    expect(CODE).toContain("'--portfolio', $PortfolioId");
  });

  it('runs only the four documented IID commands', () => {
    expect(CODE).toMatch(/ValidateSet\('readiness', 'mint', 'chain', 'holding'\)/);
    expect(CODE).toContain('iid-readiness.ts');
    expect(CODE).toContain('generate-investment-artifacts.ts');
    expect(CODE).toContain('show-investment-chain.ts');
    expect(CODE).toContain('generate-holding-disposition.ts');
  });

  it('passes the store and the Reports carrier as FLAGS, so a lost variable cannot break a run', () => {
    // The operator lost IIPS_NP04_DATABASE_PATH between setting it and running the mint, and the
    // mint failed with PERSISTENCE_UNAVAILABLE naming only the setting. The flags win over the
    // environment inside these CLIs, so the same command resolves the same store either way.
    expect(CODE).toContain("'--db'");
    expect(CODE).toContain("'--owner-carrier'");
    // Each of the three commands that accept them gets both flags.
    expect(CODE.match(/'--db'/g)?.length).toBe(3);
    expect(CODE.match(/'--owner-carrier'/g)?.length).toBe(3);
  });

  it('distinguishes the command that CREATES the store from the ones that only READ one', () => {
    // 'mint' is the one caller that may bring a store into existence. 'chain' and 'holding' read
    // an existing store with READ intent, which never creates one -- so an absent store there is a
    // precondition failure, and the script must say so before running.
    expect(CODE).toContain("$Command -eq 'mint'");
    expect(CODE).toMatch(/\$Command -eq 'chain' -or \$Command -eq 'holding'/);
    expect(CODE).toMatch(/only READS an existing store/);
  });

  it('passes --dry-run only to the commands that accept it', () => {
    // `iid-readiness.ts` does not take --dry-run; the other three do.
    expect(CODE).toMatch(/if \(\$DryRun -and \$Command -ne 'readiness'\)/);
  });

  it('stays parseable by Windows PowerShell 5.1', () => {
    // No `else`/`elseif`/`finally`, matching the house rule for tools/windows scripts: the
    // 5.1 parser mishandles them in the forms these scripts use.
    expect(BARE).not.toMatch(/(^|[^a-z])elseif([^a-z]|$)/i);
    expect(BARE).not.toMatch(/(^|[^a-z])else\s*\{/i);
    expect(BARE).not.toMatch(/(^|[^a-z])finally\s*\{/i);
  });

  it('is pure ASCII with balanced braces and parentheses', () => {
    for (let index = 0; index < SCRIPT.length; index += 1) {
      expect(SCRIPT.charCodeAt(index)).toBeLessThan(128);
    }
    const countOf = (text: string, character: string): number => text.split(character).length - 1;
    expect(countOf(CODE, '{')).toBe(countOf(CODE, '}'));
    expect(countOf(CODE, '(')).toBe(countOf(CODE, ')'));
  });

  it('runs node through the repository runner and exits with its exit code', () => {
    // The same runner the capture script uses: the repository's own tsx, not whatever npx would
    // resolve. The script exits with the command's exit code so a caller can branch on it.
    expect(CODE).toContain('node_modules\\tsx\\dist\\cli.mjs');
    expect(CODE).toContain('$LASTEXITCODE');
    expect(CODE).toMatch(/exit \$exit/);
  });

  it('does not start, stop or alter IPD', () => {
    // The session script only reads. It never launches, signals or configures the IPD service.
    expect(BARE).not.toMatch(/Start-Process/);
    expect(BARE).not.toMatch(/Stop-Process/);
    expect(BARE).not.toMatch(/\bnet\s+(start|stop)\b/i);
  });
});
