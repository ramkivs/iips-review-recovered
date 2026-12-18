/**
 * IID Stage 6 S6-3 — pin the Windows read-only dataset/identity diagnosis wrapper.
 *
 * The PowerShell script runs on the operator's host, so this suite checks its source contract in the
 * platform test environment. It must call only the two read-only product CLIs, assert the admitted
 * three-issuer population and the target identity mappings, and never install, publish, mint, persist,
 * or claim that a shell environment proves what a separate running service uses.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(process.cwd(), '..');
const SCRIPT = join(ROOT, 'tools', 'windows', 'IID-STAGE6-S6-3-READONLY-DIAGNOSIS.ps1');
const source = readFileSync(SCRIPT, 'utf8');
assert.ok(source.startsWith('<#'), 'the .ps1 path must contain the PowerShell script, not the TypeScript contract test');
const lines = source.split('\n');
const helpEnd = lines.findIndex((line, index) => index > 0 && line.trim() === '#>');
assert.ok(helpEnd > 0, 'the PowerShell file starts with comment-based help');
const codeLines = lines.slice(helpEnd + 1);
const codeWithoutLineComments = codeLines
  .map((line) => {
    const index = line.indexOf('#');
    return index < 0 ? line : line.slice(0, index);
  })
  .join('\n');
const lowerCode = codeWithoutLineComments.toLowerCase();

describe('S6-3 local diagnosis script — expected dataset and target identities are pinned', () => {
  test('the expected digest and complete admitted issuer set are present', () => {
    assert.ok(codeWithoutLineComments.includes(
      'sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b',
    ));
    for (const issuerId of [
      'IN:CIN:L85110KA1981PLC013115',
      'IN:CIN:L15140MH1988PLC049208',
      'IN:CIN:L45200MH2005PLC152061',
    ]) {
      assert.ok(codeWithoutLineComments.includes(issuerId), `missing expected issuer ${issuerId}`);
    }
    assert.ok(codeWithoutLineComments.includes("'--expect-issuer'"));
  });

  test('the identity probe checks the target ISINs, NSE symbols and expected issuer mappings', () => {
    for (const target of [
      ['INE009A01021', 'INFY', 'IN:CIN:L85110KA1981PLC013115'],
      ['INE196A01026', 'MARICO', 'IN:CIN:L15140MH1988PLC049208'],
      ['INE389H01022', 'KEC', 'IN:CIN:L45200MH2005PLC152061'],
    ]) {
      for (const value of target) assert.ok(codeWithoutLineComments.includes(value), `missing target value ${value}`);
    }
    assert.ok(codeWithoutLineComments.includes('IsinResolvesAsExpected'));
    assert.ok(codeWithoutLineComments.includes('NseListingResolvesAsExpected'));
    assert.ok(codeWithoutLineComments.includes("$identityDataClass -ceq 'OPERATOR_SUPPLIED'"));
    assert.ok(codeWithoutLineComments.includes("'--verify-only'"));
    assert.ok(codeWithoutLineComments.includes("'--probe'"));
  });

  test('dataset expectations include periods, sectors, provenance and OPERATOR_SUPPLIED class', () => {
    for (const token of [
      "'--expect-class', 'OPERATOR_SUPPLIED'",
      "'--expect-annual-periods', '11'",
      "'--expect-quarterly-periods', '2'",
      "'--expect-inputs', '3'",
      "'--expect-sectors', '3'",
      "'--as-of', $AsOfValue",
      "'--json'",
    ]) {
      assert.ok(codeWithoutLineComments.includes(token), `missing verifier argument ${token}`);
    }
  });

  test('a product refusal on the protected IIPS path is reported as a guard refusal, not an unreadable dataset', () => {
    assert.ok(codeWithoutLineComments.includes("'REFUSED_BY_TARGET_GUARD'"));
    assert.ok(codeWithoutLineComments.includes('TargetGuardRefusal = $targetGuardRefusal'));
    assert.ok(codeWithoutLineComments.includes('refusing a target inside the portfolio store domain'));
  });

  test('the PowerShell, user and machine roots are reported without changing IIPS_DATA_DIR', () => {
    assert.ok(codeWithoutLineComments.includes("GetEnvironmentVariable('IIPS_DATA_DIR', 'Process')"));
    assert.ok(codeWithoutLineComments.includes("GetEnvironmentVariable('IIPS_DATA_DIR', 'User')"));
    assert.ok(codeWithoutLineComments.includes("GetEnvironmentVariable('IIPS_DATA_DIR', 'Machine')"));
    assert.ok(codeWithoutLineComments.includes('RunningServiceRootVerified = $false'));
    assert.equal(/\$env:IIPS_DATA_DIR\s*=/.test(codeWithoutLineComments), false);
  });
});

describe('S6-3 local diagnosis script — read-only boundary', () => {
  test('no publish, mint, persistence, report-file or generator invocation is present in executable code', () => {
    for (const forbidden of [
      '--execute',
      '--report',
      'generate-investment-artifacts',
      'INITIALISE',
      'NP-04',
      'sqlite',
    ]) {
      assert.equal(lowerCode.includes(forbidden.toLowerCase()), false, `${forbidden} must not be invoked`);
    }
    assert.ok(codeWithoutLineComments.includes("'--data-dir'"));
    assert.ok(codeWithoutLineComments.includes("'--data-root'"));
  });

  test('no filesystem mutation command or file-write API is present', () => {
    const mutation = /\b(new-item|remove-item|move-item|rename-item|copy-item|set-content|out-file|add-content|clear-content|export-csv|export-clixml|set-item|set-itemproperty|remove-itemproperty|new-itemproperty|mkdir|rmdir|del|rm|mv|cp)\b/i;
    assert.equal(mutation.test(codeWithoutLineComments), false, 'the wrapper must not mutate the filesystem');
    assert.equal(
      /\[System\.IO\.(File|Directory)\]::(Write|Delete|Move|Copy|Create|Append)/i.test(codeWithoutLineComments),
      false,
      'the wrapper must not use .NET file-write APIs',
    );
    assert.equal(/^\s*exit\b/im.test(codeWithoutLineComments), false, 'the script must return control to PowerShell');
  });
});
