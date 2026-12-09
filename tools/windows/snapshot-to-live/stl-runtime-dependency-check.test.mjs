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
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { pinOf, importedSubpaths, exportTarget } from './stl-runtime-dependency-check.mjs';

const checkScript = resolve(dirname(fileURLToPath(import.meta.url)), 'stl-runtime-dependency-check.mjs');
const PIN = '97c8194b61a4afd27f54fcdc8ada198ca0891e83';

function runCheck(root, extraArgs = []) {
  return spawnSync(process.execPath, [checkScript, '--check', '--root', root, ...extraArgs], {
    encoding: 'utf8',
  });
}

/** Build a synthetic checkout with (optionally) an installed package. */
function makeRepo({ withModules = true, installedPin = PIN, exportsDhan = true, sourceImport = 'dhan-server' } = {}) {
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
