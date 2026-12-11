#!/usr/bin/env node
/**
 * IRR runtime dependency preflight (read-only).
 *
 * WHY THIS EXISTS
 *   The 2026-12-09 host run (RUN-20261209-132835-7197e6e5) had W09 PASS and W06 PASS, and then W13
 *   failed inside the runner with:
 *
 *     Error: Cannot find module 'iips-production-market-data/dhan-server'
 *     Require stack: frontend/server/market-data/dhanMarketDataTransport.ts, ...
 *
 *   The specifier is legitimate: `iips-production-market-data` is a pinned GitHub dependency of
 *   frontend/package.json (`github:ramkivs/iips-production-market-data#97c8194b...`) and that
 *   commit's package.json exports `./dhan-server`. What was missing was the INSTALL: `tsx` loads
 *   frontend/server/**\/*.ts as ESM, so `iips-production-market-data/dhan-server` is resolved as a
 *   real bare package specifier by Node's resolver (not by a TypeScript path alias - IRR declares
 *   none, and IRR deliberately does not reach into a developer's IPD checkout). In an isolated
 *   worktree that has never run `npm ci`, `frontend/node_modules` does not exist and every such
 *   import fails at load time.
 *
 * WHAT IT CHECKS (all read-only; nothing is installed, written, or repaired)
 *   1. frontend/node_modules exists (else the checkout is un-provisioned);
 *   2. the installed package's package.json `version` equals the pin in frontend/package.json
 *      (version === the 40-hex commit for a github: specifier) - so a stale install from a previous
 *      pin is reported instead of silently used;
 *   3. the installed commit matches frontend/package-lock.json if the lockfile records one;
 *   4. every export subpath the IRR server code actually imports resolves to a file on disk
 *      (./dhan-server, ./portfolio-ui, ./pit, ./d114-non-production), so a package that publishes
 *      no `dhan-server` is caught here instead of in the middle of W13;
 *      ONLY genuine production imports count: comments are stripped, and test files, fixtures and
 *      mock directories are excluded, because a string literal or a test assertion is not a load
 *      that production code performs (see stripComments / isNonProductionSource for why);
 *   5. the Node runtime is the governed major (>=22.13.0 <23 unless OVERRIDE is explicit).
 *
 * USAGE
 *   node tools/windows/snapshot-to-live/stl-runtime-dependency-check.mjs --check
 *   node tools/windows/snapshot-to-live/stl-runtime-dependency-check.mjs --check --root <repo>
 *   node tools/windows/snapshot-to-live/stl-runtime-dependency-check.mjs --runtime-only
 *
 * EXIT CODES
 *   0  every checked condition holds
 *   1  a dependency condition failed (remedy printed; nothing was modified)
 *   2  the Node runtime is outside the governed range (or --platform is wrong)
 *
 * This is a PREFLIGHT, not acceptance: it proves the imports can be resolved, not that W13 passed.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));

/** Governed runtime: Node major 22 at or above 22.13.0 (IPD/IRR host rule). */
const NODE_MIN = [22, 13, 0];
const NODE_MAX_MAJOR = 22;

/** The package whose presence the W13 runner depends on at load time. */
const REQUIRED_PACKAGE = 'iips-production-market-data';

function parseArgs(argv) {
  const opts = { root: '', check: false, runtimeOnly: false, json: false, allowGovernedOverride: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--check') opts.check = true;
    else if (a === '--runtime-only') opts.runtimeOnly = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--allow-governed-override') opts.allowGovernedOverride = true;
    else if (a === '--root') { opts.root = argv[i + 1] || ''; i += 1; }
  }
  return opts;
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

/**
 * A `github:owner/repo#<sha>` specifier is pinned by commit; npm records that commit as the
 * installed package's `version` in package.json for such dependencies. Returns the pin or ''.
 */
export function pinOf(specifier) {
  if (typeof specifier !== 'string') return '';
  const hash = specifier.indexOf('#');
  if (hash < 0) return '';
  const pin = specifier.slice(hash + 1).trim();
  return /^[0-9a-f]{7,40}$/i.test(pin) ? pin : '';
}

/**
 * Strip comments from a TS/JS source so that prose can never be mistaken for an import.
 *
 * A comment body is not code. `brokerPartialAcceptanceContract.ts` documents a `tsc
 * --traceResolution` transcript inside a block comment, and that transcript contains
 *
 *     'iips-production-market-data/dist/package/src/ui/portfolio_ui_package.d.ts@1.0.0'
 *
 * Matching string literals anywhere in the file - as the previous version did - reported
 * `dist/package/src/ui/portfolio_ui_package.d.ts@1.0.0` as a required export subpath, which no
 * package can satisfy. That is a FALSE FAILURE: the preflight failed a perfectly provisioned
 * checkout, and a check that fails for the wrong reason gets ignored, which is worse than none.
 *
 * String-aware (so a `//` inside a string is not treated as a comment), and it preserves newlines
 * so line numbers in any later diagnostic stay meaningful.
 */
export function stripComments(source) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];
    if (quote !== null) {
      out += c;
      if (c === '\\') { out += next === undefined ? '' : next; i += 2; continue; }
      if (c === quote) quote = null;
      i += 1;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; out += c; i += 1; continue; }
    if (c === '/' && next === '/') { while (i < source.length && source[i] !== '\n') { out += ' '; i += 1; } continue; }
    if (c === '/' && next === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        out += source[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      i += 2;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/**
 * Is this a TEST or FIXTURE file, i.e. not production runtime source?
 *
 * The W13 failure is about modules that production code loads at run time. Test files import the
 * same subpaths for their own reasons and are never loaded by the stage, so counting them makes
 * the preflight report failures that cannot occur during a run. `dhanSyntheticFixtures.ts` is
 * explicitly documented as "a TEST FIXTURE ... used only by the server-side tests" and is imported
 * only from `*.test.ts` files, so it is excluded on that declared basis - not silently dropped.
 */
export function isNonProductionSource(filePath) {
  const p = String(filePath).replace(/\\/g, '/');
  if (/(^|\/)(__tests__|__mocks__|__fixtures__|test|tests|testing|fixtures)\/[^/]*$/.test(p)) return true;
  if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(p)) return true;
  if (/(^|\/)[^/]*\.(test|spec)\.[cm]?[jt]sx?$/.test(p)) return true;
  if (/\.(fixture|fixtures)\.[cm]?[jt]sx?$/.test(p)) return true;
  // declared purpose: synthetic test fixtures (see the file's own header comment)
  if (/(^|\/)[^/]*[Ff]ixtures?\.[cm]?[jt]sx?$/.test(p)) return true;
  return false;
}

/**
 * Collect the subpaths of the pinned package that PRODUCTION source genuinely imports.
 *
 * Only these forms count, and only the specifier position is read:
 *   import  ... from 'pkg/sub'
 *   import type ... from 'pkg/sub'
 *   export  ... from 'pkg/sub'
 *   import('pkg/sub')                     (a real dynamic load)
 * Deliberately NOT counted: a bare string literal, a JSDoc/comment mention, a `require` of an
 * arbitrary path, or any template expression. A string is not an import, and treating it as one is
 * what produced the false failures.
 */
export function importedSubpaths(source, packageName = REQUIRED_PACKAGE) {
  const code = stripComments(String(source));
  const found = new Set();
  const pkg = packageName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const spec = `(['"])${pkg}/([^'"\n]+?)\\1`;
  const patterns = [
    // import ... from 'pkg/sub'   |   import type ... from 'pkg/sub'   |   export ... from 'pkg/sub'
    new RegExp(`(?:^|[\\s;}])(?:import|export)\\s+(?:type\\s+)?[^;'"]*?\\bfrom\\s*${spec}`, 'gm'),
    // import 'pkg/sub'
    new RegExp(`(?:^|[\\s;}])(?:import|export)\\s*${spec}`, 'gm'),
    // await import('pkg/sub')
    new RegExp(`\\bimport\\s*\\(\\s*${spec}\\s*\\)`, 'g'),
  ];
  for (const re of patterns) {
    let m = re.exec(code);
    while (m !== null) {
      let sub = m[2];
      // strip a trailing '.js' so a TS source that writes the emitted specifier also matches
      sub = sub.replace(/\.js$/, '');
      if (sub !== '') found.add(sub);
      m = re.exec(code);
    }
  }
  return [...found].sort();
}

/** Files under `dir` that are production source, honouring the exclusions above. */
export function productionSources(dir, readdir = readdirSync, stat = statSync, exists = existsSync) {
  const out = [];
  const walk = (d) => {
    if (!exists(d)) return;
    if (!stat(d).isDirectory()) return;
    for (const entry of readdir(d, { withFileTypes: true })) {
      const full = join(d, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
        walk(full);
        continue;
      }
      if (!/\.(ts|mts|tsx)$/.test(entry.name)) continue;
      if (isNonProductionSource(full)) continue;
      out.push(full);
    }
  };
  walk(dir);
  return out;
}

/** Compare a semver-ish "22.13.0" against [major, minor, patch]. */
function semverAtLeast(version, minimum) {
  const parts = String(version).replace(/^v/, '').split('.').map((p) => parseInt(p, 10) || 0);
  for (let i = 0; i < minimum.length; i += 1) {
    const have = parts[i] || 0;
    if (have > minimum[i]) return true;
    if (have < minimum[i]) return false;
  }
  return true;
}

/** Resolve one export target for a subpath from a package.json `exports` map. */
export function exportTarget(exportsField, subpath) {
  if (!exportsField || typeof exportsField !== 'object') return '';
  const key = `./${subpath}`;
  const entry = exportsField[key];
  if (!entry) return '';
  if (typeof entry === 'string') return entry;
  for (const condition of ['import', 'default', 'require', 'types']) {
    if (typeof entry[condition] === 'string') return entry[condition];
  }
  return '';
}

function fail(code, reason, detail) {
  process.stderr.write(`runtime-dependency preflight FAILED: ${reason}${detail ? ` (${detail})` : ''}\n`);
  process.exit(code);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const root = opts.root ? resolve(opts.root) : resolve(scriptDir, '..', '..', '..');
  const results = [];
  const record = (name, ok, detail) => { results.push({ name, ok, detail }); };

  // ---- 1. runtime identity -------------------------------------------------------------------
  const nodeVersion = process.version;
  const major = parseInt(nodeVersion.replace(/^v/, '').split('.')[0], 10) || 0;
  const runtimeOk = opts.allowGovernedOverride
    ? true
    : (major === NODE_MAX_MAJOR && semverAtLeast(nodeVersion, NODE_MIN));
  record('node-runtime', runtimeOk,
    `${nodeVersion} at ${process.execPath} (governed: >=22.13.0 <23${opts.allowGovernedOverride ? '; override allowed' : ''})`);
  if (!runtimeOk) {
    for (const r of results) process.stdout.write(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} - ${r.detail}\n`);
    process.stdout.write(
      `\nRemedy: run with the governed Node 22.13.0+ runtime (e.g. C:\\Node22\\node-v22.16.0-win-x64\\node.exe).\n` +
      `Nothing was installed or modified.\n`,
    );
    process.exit(2);
  }
  if (opts.runtimeOnly) {
    for (const r of results) process.stdout.write(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} - ${r.detail}\n`);
    process.exit(0);
  }

  // ---- 2. frontend install + pinned package --------------------------------------------------
  const frontendDir = join(root, 'frontend');
  const frontendManifest = join(frontendDir, 'package.json');
  if (!existsSync(frontendManifest)) fail(1, `frontend/package.json not found under ${root}`);
  const manifest = readJson(frontendManifest);
  const declared = (manifest.dependencies || {})[REQUIRED_PACKAGE] || '';
  const declaredPin = pinOf(declared);
  record('dependency-declared', declared !== '',
    declared !== '' ? `${REQUIRED_PACKAGE} = ${declared}` : `${REQUIRED_PACKAGE} is not a frontend dependency`);

  const modulesDir = join(frontendDir, 'node_modules');
  const modulesPresent = existsSync(modulesDir);
  record('frontend-node-modules', modulesPresent,
    modulesPresent ? modulesDir : `${modulesDir} is absent - the checkout has not been provisioned (npm ci in frontend/)`);
  if (!modulesPresent) {
    for (const r of results) process.stdout.write(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} - ${r.detail}\n`);
    process.stdout.write(
      `\nRemedy (deterministic, local-only, IPD stays read-only):\n` +
      `  cd frontend && npm ci\n` +
      `npm ci installs the pinned tarballs of ${REQUIRED_PACKAGE} from GitHub; it never reads or writes\n` +
      `an IPD checkout. Nothing was installed by this preflight.\n`,
    );
    process.exit(1);
  }

  const installedDir = join(modulesDir, REQUIRED_PACKAGE);
  const installedManifest = join(installedDir, 'package.json');
  const installedPresent = existsSync(installedManifest);
  record('dependency-installed', installedPresent,
    installedPresent ? installedManifest : `${installedDir} not installed`);
  if (!installedPresent) {
    for (const r of results) process.stdout.write(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} - ${r.detail}\n`);
    process.stdout.write('\nRemedy: cd frontend && npm ci\nNothing was installed by this preflight.\n');
    process.exit(1);
  }

  const installed = readJson(installedManifest);
  const installedPin = /^[0-9a-f]{7,40}$/i.test(String(installed.version || '')) ? String(installed.version) : '';
  const pinOk = declaredPin === '' || installedPin === '' || installedPin === declaredPin;
  record('dependency-pin-matches', pinOk,
    `installed ${REQUIRED_PACKAGE}@${installed.version}; declared pin ${declaredPin || '(none)'}` +
    (pinOk ? '' : ' - a STALE install from a previous pin is present'));

  // lockfile cross-check, when it records the commit
  const lockPath = join(frontendDir, 'package-lock.json');
  if (existsSync(lockPath)) {
    let lockPin = '';
    try {
      const lock = readJson(lockPath);
      const entry = (lock.packages || {})[`node_modules/${REQUIRED_PACKAGE}`] || {};
      const resolved = String(entry.resolved || '');
      const hash = resolved.indexOf('#');
      if (hash >= 0) {
        const candidate = resolved.slice(hash + 1);
        if (/^[0-9a-f]{7,40}$/i.test(candidate)) lockPin = candidate;
      }
    } catch (e) {
      lockPin = '';
    }
    if (lockPin !== '') {
      record('lockfile-pin-matches', lockPin === declaredPin,
        `package-lock.json records ${lockPin}; frontend/package.json declares ${declaredPin}`);
    }
  }

  // ---- 3. the exports the IRR server code actually imports ------------------------------------
  const sourceRoots = [join(frontendDir, 'server'), join(root, 'tools', 'windows', 'snapshot-to-live')];
  const subpaths = new Set();
  let scannedFiles = 0;
  let skippedFiles = 0;
  for (const r of sourceRoots) {
    for (const full of productionSources(r)) {
      scannedFiles += 1;
      for (const s of importedSubpaths(readFileSync(full, 'utf8'))) subpaths.add(s);
    }
  }
  // count what was excluded, so a reader can see the scan was narrowed deliberately
  const countNonProduction = (dir) => {
    let n = 0;
    const walk = (d) => {
      if (!existsSync(d) || !statSync(d).isDirectory()) return;
      for (const entry of readdirSync(d, { withFileTypes: true })) {
        const full = join(d, entry.name);
        if (entry.isDirectory()) { if (entry.name !== 'node_modules' && !entry.name.startsWith('.')) walk(full); continue; }
        if (/\.(ts|mts|tsx)$/.test(entry.name) && isNonProductionSource(full)) n += 1;
      }
    };
    walk(dir);
    return n;
  };
  for (const r of sourceRoots) skippedFiles += countNonProduction(r);

  const usedSubpaths = [...subpaths].sort();
  record('imported-subpaths-detected', usedSubpaths.length > 0,
    (usedSubpaths.length > 0 ? usedSubpaths.join(', ') : 'no imports of the package found (unexpected)') +
    ` [from ${scannedFiles} production source file(s); ${skippedFiles} test/fixture file(s) excluded]`);

  const exportsField = installed.exports || {};
  for (const subpath of usedSubpaths) {
    const target = exportTarget(exportsField, subpath);
    const targetPath = target ? join(installedDir, target.replace(/^\.\//, '')) : '';
    const ok = target !== '' && existsSync(targetPath);
    record(`exports:${subpath}`, ok,
      ok ? target : (target === '' ? `package ${REQUIRED_PACKAGE}@${installed.version} exports no "./${subpath}"` : `missing ${targetPath}`));
  }

  // ---- 4. report ----------------------------------------------------------------------------
  let allOk = true;
  for (const r of results) {
    if (!r.ok) allOk = false;
    if (!opts.json) process.stdout.write(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} - ${r.detail}\n`);
  }
  if (opts.json) process.stdout.write(`${JSON.stringify({ ok: allOk, node: nodeVersion, results }, null, 2)}\n`);
  if (!allOk) {
    process.stdout.write(
      `\nRemedy (deterministic, local-only, IPD stays read-only):\n` +
      `  cd frontend && npm ci\n` +
      `No file was modified by this preflight; nothing was copied from IPD, and no path into an IPD\n` +
      `checkout is used at runtime.\n`,
    );
    process.exit(1);
  }
  process.stdout.write('runtime-dependency preflight PASSED\n');
  process.exit(0);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main();
}
