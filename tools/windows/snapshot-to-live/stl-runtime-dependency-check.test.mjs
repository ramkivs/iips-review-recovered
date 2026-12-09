#!/usr/bin/env node
/**
 * Tests for the IRR runtime dependency preflight (stl-runtime-dependency-check.mjs).
 *
 * Run: node --test tools/windows/snapshot-to-live/stl-runtime-dependency-check.test.mjs
 *
 * These are dependency-RESOLUTION tests: they prove the preflight detects an un-provisioned
 * checkout, a stale pin, a package that publishes no `dhan-server`, and a bad runtime - and that it
 * passes a correctly provisioned one. They do NOT claim that W13 passed: W13 valuation is exercised
 * on the host.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  pinOf, importedSubpaths, exportTarget, stripComments, isNonProductionSource, productionSources,
} from './stl-runtime-dependency-check.mjs';

const checkScript = resolve(dirname(fileURLToPath(import.meta.url)), 'stl-runtime-dependency-check.mjs');
const PIN = '97c8194b61a4afd27f54fcdc8ada198ca0891e83';

function runCheck(root, extraArgs = []) {
  return spawnSync(process.execPath, [checkScript, '--check', '--root', root, ...extraArgs], {
    encoding: 'utf8',
  });
}

/** Build a synthetic checkout with (optionally) an installed package. */
function makeRepo({ withModules = true, installedPin = PIN, exportsDhan = true, sourceImport = 'dhan-server', extraSources = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'irr-depcheck-'));
  mkdirSync(join(root, 'frontend', 'server', 'market-data'), { recursive: true });
  writeFileSync(join(root, 'frontend', 'package.json'), JSON.stringify({
    name: 'x',
    dependencies: { 'iips-production-market-data': `github:ramkivs/iips-production-market-data#${PIN}` },
  }));
  writeFileSync(
    join(root, 'frontend', 'server', 'market-data', 'consumer.ts'),
    `import { a } from 'iips-production-market-data/${sourceImport}';\n`,
  );
  for (const [rel, text] of Object.entries(extraSources)) {
    const full = join(root, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  if (withModules) {
    const pkgDir = join(root, 'frontend', 'node_modules', 'iips-production-market-data');
    mkdirSync(join(pkgDir, 'dist', 'package', 'src', 'providers', 'dhan'), { recursive: true });
    const exportsField = {};
    if (exportsDhan) {
      exportsField['./dhan-server'] = {
        types: './dist/package/src/providers/dhan/package.d.ts',
        import: './dist/package/src/providers/dhan/package.js',
      };
      writeFileSync(join(pkgDir, 'dist', 'package', 'src', 'providers', 'dhan', 'package.js'), 'export {};\n');
    }
    writeFileSync(join(pkgDir, 'package.json'), JSON.stringify({
      name: 'iips-production-market-data', version: installedPin, exports: exportsField,
    }));
  }
  return root;
}

test('pinOf extracts the commit pin from a github: specifier', () => {
  assert.equal(pinOf(`github:ramkivs/iips-production-market-data#${PIN}`), PIN);
  assert.equal(pinOf('^1.2.3'), '');
  assert.equal(pinOf(''), '');
  assert.equal(pinOf(undefined), '');
});

test('importedSubpaths finds subpaths and strips a trailing .js', () => {
  const src = [
    "import { a } from 'iips-production-market-data/dhan-server';",
    'import type { B } from "iips-production-market-data/pit";',
    "const lazy = await import('iips-production-market-data/portfolio-ui.js');",
    "import { x } from 'some-other-package/thing';",
  ].join('\n');
  assert.deepEqual(importedSubpaths(src), ['dhan-server', 'pit', 'portfolio-ui']);
});

test('exportTarget resolves string, conditional and missing entries', () => {
  assert.equal(exportTarget({ './pit': './dist/pit.js' }, 'pit'), './dist/pit.js');
  assert.equal(exportTarget({ './pit': { import: './dist/pit.js' } }, 'pit'), './dist/pit.js');
  assert.equal(exportTarget({ './pit': { types: './dist/pit.d.ts' } }, 'pit'), './dist/pit.d.ts');
  assert.equal(exportTarget({ './other': './x.js' }, 'pit'), '');
  assert.equal(exportTarget(null, 'pit'), '');
});

test('a correctly provisioned checkout passes', () => {
  const root = makeRepo();
  try {
    const r = runCheck(root);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /PASS {2}exports:dhan-server/);
    assert.match(r.stdout, /runtime-dependency preflight PASSED/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('an un-provisioned checkout fails and names npm ci as the remedy', () => {
  const root = makeRepo({ withModules: false });
  try {
    const r = runCheck(root);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL {2}frontend-node-modules/);
    assert.match(r.stdout, /npm ci/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a stale install from a previous pin is reported, not silently used', () => {
  const root = makeRepo({ installedPin: '0071980f00000000000000000000000000000000' });
  try {
    const r = runCheck(root);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL {2}dependency-pin-matches/);
    assert.match(r.stdout, /STALE install/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a package that publishes no dhan-server export is caught before W13 runs', () => {
  const root = makeRepo({ exportsDhan: false });
  try {
    const r = runCheck(root);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL {2}exports:dhan-server/);
    assert.match(r.stdout, /exports no "\.\/dhan-server"/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('the preflight is read-only: it creates and deletes nothing in the checkout', () => {
  const root = makeRepo({ withModules: false });
  try {
    const before = runCheck(root).stdout;
    const after = runCheck(root).stdout;
    assert.equal(before.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, ''), after.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, ''));
    // no node_modules was created by the preflight
    assert.equal(existsSync(join(root, 'frontend', 'node_modules')), false);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// ---------------------------------------------------------------------------------------------
// False positives. The first version of the scanner matched ANY string literal that looked like
// `iips-production-market-data/<something>`, anywhere in any .ts/.tsx file. On the real repository
// that reported `dist/package/src/ui/portfolio_ui_package.d.ts@1.0.0` as a required export - taken
// from a tsc transcript inside a block comment - and failed a correctly provisioned checkout.
// A check that fails for the wrong reason is worse than no check: it gets ignored.
// ---------------------------------------------------------------------------------------------

test('stripComments removes block and line comments but keeps code and strings', () => {
  const src = [
    'const a = 1; // trailing comment',
    '/* block',
    "   'iips-production-market-data/dist/package/src/ui/x.d.ts@1.0.0'",
    '*/',
    "const url = 'http://example.com/a'; // slashes inside a string are not a comment",
    "import { q } from 'iips-production-market-data/pit';",
  ].join('\n');
  const out = stripComments(src);
  assert.doesNotMatch(out, /dist\/package/);
  assert.doesNotMatch(out, /trailing comment/);
  assert.match(out, /http:\/\/example\.com\/a/, 'a // inside a string literal must survive');
  assert.match(out, /import \{ q \} from 'iips-production-market-data\/pit'/);
  assert.equal(out.split('\n').length, src.split('\n').length, 'line numbering is preserved');
});

test('a specifier inside a comment is NOT an import (the real regression)', () => {
  // verbatim shape of brokerPartialAcceptanceContract.ts, which broke the earlier scanner
  const src = [
    '/**',
    ' * `tsc --traceResolution` reports:',
    ' *   with Package ID \'iips-production-market-data/dist/package/src/ui/portfolio_ui_package.d.ts@1.0.0\'',
    ' * and a program that also imports `iips-production-market-data/portfolio-ui` ...',
    ' */',
    'export const nothing = 1;',
  ].join('\n');
  assert.deepEqual(importedSubpaths(src), []);
});

test('a bare string literal is NOT an import', () => {
  const src = [
    "const label = 'iips-production-market-data/dhan-server';",
    'const tpl = `iips-production-market-data/pit`;',
    "const inArray = ['iips-production-market-data/portfolio-ui'];",
    'const fromArg = pick("iips-production-market-data/d114-non-production");',
  ].join('\n');
  assert.deepEqual(importedSubpaths(src), []);
});

test('real import forms ARE detected: static, type-only, re-export, side-effect, dynamic', () => {
  const src = [
    "import { a } from 'iips-production-market-data/dhan-server';",
    "import type { B } from 'iips-production-market-data/pit';",
    "export { c } from 'iips-production-market-data/portfolio-ui';",
    "import 'iips-production-market-data/d114-non-production';",
    "const lazy = await import('iips-production-market-data/pit');",
  ].join('\n');
  assert.deepEqual(importedSubpaths(src), ['d114-non-production', 'dhan-server', 'pit', 'portfolio-ui']);
});

test('a multi-line import keeps working (the majority of real call sites)', () => {
  const src = [
    'import {',
    '  one,',
    '  two,',
    "} from 'iips-production-market-data/dhan-server';",
  ].join('\n');
  assert.deepEqual(importedSubpaths(src), ['dhan-server']);
});

test('test and fixture files are excluded, production files are not', () => {
  for (const p of [
    'frontend/server/pit/x.test.ts',
    'frontend/server/pit/x.test.tsx',
    'frontend/server/pit/x.spec.ts',
    'frontend/server/__tests__/x.ts',
    'frontend/server/__fixtures__/x.ts',
    'frontend/server/testing/x.ts',
    'frontend/server/fixtures/x.ts',
    'frontend/server/market-data/dhanSyntheticFixtures.ts',
  ]) assert.equal(isNonProductionSource(p), true, p);

  for (const p of [
    'frontend/server/pit/ipdPitReadAdapter.ts',
    'frontend/server/market-data/dhanHealthState.ts',
    'frontend/server/broker-import/brokerImportStage4.ts',
    'tools/windows/snapshot-to-live/stl-host-verify.ts',
  ]) assert.equal(isNonProductionSource(p), false, p);
});

test('a test file importing the package does not make its subpath required', () => {
  const root = makeRepo({
    extraSources: {
      // a test file that imports a subpath the package does not export
      'frontend/server/market-data/thing.test.ts':
        "import { z } from 'iips-production-market-data/not-a-real-export';\n",
      // a comment claiming an absurd subpath
      'frontend/server/market-data/documented.ts':
        "/** see 'iips-production-market-data/dist/package/src/ui/x.d.ts@1.0.0' */\nexport const a = 1;\n",
    },
  });
  try {
    const r = runCheck(root);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.doesNotMatch(r.stdout, /exports:not-a-real-export/, 'a test-file import is not a requirement');
    assert.doesNotMatch(r.stdout, /exports:dist\//, 'a comment is not a requirement');
    assert.match(r.stdout, /PASS {2}exports:dhan-server/);
    assert.match(r.stdout, /test\/fixture file\(s\) excluded/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('the real repository resolves to exactly the four genuine subpaths', () => {
  // Guards the actual checkout, not a synthetic one: if the scanner regresses, this fails here
  // rather than on the host in the middle of a stage.
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  const serverDir = join(repoRoot, 'frontend', 'server');
  if (!existsSync(serverDir)) return; // not an IRR checkout; nothing to assert
  const found = new Set();
  for (const dir of [serverDir, join(repoRoot, 'tools', 'windows', 'snapshot-to-live')]) {
    for (const file of productionSources(dir)) {
      for (const sub of importedSubpaths(readFileSync(file, 'utf8'))) found.add(sub);
    }
  }
  assert.deepEqual([...found].sort(), ['d114-non-production', 'dhan-server', 'pit', 'portfolio-ui']);
  assert.equal(found.has('dist/package/src/ui/portfolio_ui_package.d.ts@1.0.0'), false,
    'the tsc transcript inside a block comment must never be read as an import');
});
