/**
 * Pin the service-root helper to a process-only, read-only contract.
 *
 * The Windows script may inspect the listener's process metadata/context, but it must not call an
 * API endpoint: GET /api/investment/coverage can enumerate holdings/watchlists via the protected
 * portfolio store. Keep that boundary testable on non-Windows CI as well.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(process.cwd(), '..');
const SCRIPT = join(ROOT, 'tools', 'windows', 'IID-SERVICE-ROOT-DIAGNOSE.ps1');
const source = readFileSync(SCRIPT, 'utf8');
assert.ok(source.startsWith('[CmdletBinding()]'), 'the expected PowerShell script must be present');
const code = source.replace(/^<#([\s\S]*?)#>\s*/m, '');
const lowerCode = code.toLowerCase();

describe('service-root diagnosis script — process-only boundary', () => {
  test('does not invoke HTTP, API, or network clients', () => {
    for (const token of [
      'Invoke-RestMethod',
      'Invoke-WebRequest',
      'HttpClient',
      'WebClient',
      'TcpClient',
      'Start-BitsTransfer',
    ]) {
      assert.equal(lowerCode.includes(token.toLowerCase()), false, `${token} must not be used`);
    }
    assert.ok(code.includes("Get-NetTCPConnection -State Listen -LocalPort $ApiPort"),
      'listener discovery is local process metadata, not an HTTP request');
    assert.ok(code.includes('networkRequests = 0'));
  });

  test('reads only the listener process context and grants no process write/operation rights', () => {
    assert.ok(code.includes('PROCESS_QUERY_INFORMATION | PROCESS_VM_READ'));
    assert.equal(/PROCESS_(?:VM_OPERATION|VM_WRITE|SUSPEND_RESUME|TERMINATE|CREATE_THREAD)/i.test(code), false);
    assert.equal(lowerCode.includes('getenvironmentvariable'), false,
      'only the listener process environment can be used as service-root evidence');
    assert.ok(code.includes('IipsDataDirPresent'));
    assert.ok(code.includes('CurrentDirectory'));
    assert.equal(/\$env:IIPS_DATA_DIR\s*=/.test(code), false, 'the script must not change its own data-root variable');
  });

  test('never reads identity, dataset, holdings, or protected-store files', () => {
    for (const forbidden of [
      'Get-Content',
      'Get-FileHash',
      'user-portfolio.sqlite',
      'sqlite3',
      'Invoke-Sqlcmd',
      'coverage?asOf=',
      'identity-coverage',
    ]) {
      assert.equal(lowerCode.includes(forbidden.toLowerCase()), false, `${forbidden} must not be used`);
    }
    assert.ok(code.includes('No HTTP/API requests'));
    assert.ok(code.includes('portfolio-store access were performed'));
  });

  test('has no filesystem mutation, service control, or session termination', () => {
    const mutation = /\b(new-item|remove-item|move-item|rename-item|copy-item|set-content|out-file|add-content|clear-content|export-csv|export-clixml|set-item|set-itemproperty|remove-itemproperty|new-itemproperty|start-service|stop-service|restart-service|set-service|stop-process|restart-computer|mkdir|rmdir|del|rm|mv|cp)\b/i;
    assert.equal(mutation.test(code), false, 'the diagnostic must not mutate files or control services');
    assert.equal(/^\s*exit\b/im.test(code), false, 'the diagnostic returns control to PowerShell');
  });
});
