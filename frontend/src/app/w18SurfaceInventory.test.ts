/**
 * W18 — route inventory contract test.
 *
 * Holds `w18SurfaceInventory.ts` (the W18 route-by-route inventory: disposition, truthful label,
 * source, scope, tests) in lock-step with the REAL route table in `App.tsx` and the frozen route
 * map in `routes.ts`. If a route is added, removed or re-pointed in `App.tsx`, this test fails
 * until the inventory entry — and therefore the W18 disposition record — is updated.
 *
 * Source-contract style (reads App.tsx as text) follows the existing precedent in
 * `features/dhan/DhanInstrumentSearchStyles.test.ts` and `api/investment.test.ts`.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { ROUTES } from './routes';
import {
  W18_SURFACE_INVENTORY,
  type W18CapabilityLabel,
  type W18Disposition,
} from './w18SurfaceInventory';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = path.resolve(HERE, '..', '..');
const APP_SOURCE = readFileSync(path.join(HERE, 'App.tsx'), 'utf8');

const LABELS: readonly W18CapabilityLabel[] = [
  'CERTIFIED_SNAPSHOT',
  'CERTIFIED_SNAPSHOT_AI_LAYER',
  'IPD_MARKET_DATA',
  'PERSISTED_OWNER_STATE',
  'LIVE_EXTERNAL_DATASET',
  'PROCESS_LOCAL_REFERENCE',
  'PLACEHOLDER_NOT_IMPLEMENTED',
  'COVERED_BY_W04_W17',
];
const DISPOSITIONS: readonly W18Disposition[] = [
  'RETAIN',
  'RETAIN_EXTENSION_DEFERRED',
  'RETAIN_EXTENSION_DECLINED',
  'PLACEHOLDER_RETAIN',
  'COVERED_BY_W04_W17',
];

/** Every `<Route …>` in App.tsx, in declaration order, with ROUTES.* resolved to its literal path. */
function routesDeclaredInApp(): { path: string; placeholderSurface: string | null }[] {
  const routes: { path: string; placeholderSurface: string | null }[] = [];
  const routeRe = /<Route\s+(?:index|path=(?:"([^"]+)"|\{ROUTES\.(\w+)\}))\s+element=\{(.+?)\}\s*\/>/g;
  let match: RegExpExecArray | null;
  while ((match = routeRe.exec(APP_SOURCE)) !== null) {
    const literal: string | undefined = match[1];
    const routesKey: string | undefined = match[2];
    const element: string = match[3];
    const routePath: string = literal !== undefined ? literal : routesKey !== undefined ? ROUTES[routesKey as keyof typeof ROUTES] : 'index';
    expect(routePath, `ROUTES.${routesKey ?? ''} must resolve to a string`).toBeTypeOf('string');
    const placeholder = /<FeaturePlaceholder\s+surface="([^"]+)"\s*\/>/.exec(element);
    routes.push({ path: routePath as string, placeholderSurface: placeholder ? placeholder[1] : null });
  }
  return routes;
}

describe('W18 route inventory ↔ App.tsx route table', () => {
  const declared = routesDeclaredInApp();

  it('parses the route table (sanity: the real App.tsx declares dozens of routes)', () => {
    expect(declared.length).toBeGreaterThan(30);
    expect(declared.map((r) => r.path)).toContain('/research/company/:id');
    expect(declared.map((r) => r.path)).toContain(ROUTES.dhanFreshness);
  });

  it('covers exactly the routes App.tsx declares — no route without a disposition, no disposition without a route', () => {
    const declaredPaths = declared.map((r) => r.path).sort();
    const inventoryPaths = W18_SURFACE_INVENTORY.map((s) => s.path).sort();
    expect(inventoryPaths).toEqual(declaredPaths);
  });

  it('inventory paths are unique', () => {
    const paths = W18_SURFACE_INVENTORY.map((s) => s.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('every placeholder route in App.tsx is inventoried as a truthfully labelled placeholder with the same surface name', () => {
    const declaredPlaceholders = declared
      .filter((r) => r.placeholderSurface !== null)
      .map((r) => `${r.path} → ${r.placeholderSurface}`)
      .sort();
    const inventoriedPlaceholders = W18_SURFACE_INVENTORY.filter((s) => s.disposition === 'PLACEHOLDER_RETAIN')
      .map((s) => s.path)
      .sort();
    expect(inventoriedPlaceholders).toEqual(declaredPlaceholders.map((p) => p.split(' → ')[0]));
    for (const s of W18_SURFACE_INVENTORY.filter((x) => x.disposition === 'PLACEHOLDER_RETAIN')) {
      expect(s.label).toBe('PLACEHOLDER_NOT_IMPLEMENTED');
      const declaredSurface = declaredPlaceholders.find((p) => p.startsWith(`${s.path} → `));
      expect(s.component).toBe(`FeaturePlaceholder("${declaredSurface?.split(' → ')[1] ?? ''}")`);
    }
  });

  it('every entry uses the closed label and disposition vocabularies', () => {
    for (const s of W18_SURFACE_INVENTORY) {
      expect(LABELS, `${s.path} label`).toContain(s.label);
      expect(DISPOSITIONS, `${s.path} disposition`).toContain(s.disposition);
    }
  });

  it('every W18 surface carries a non-empty source, scope note and at least one existing test file (placeholders excepted)', () => {
    for (const s of W18_SURFACE_INVENTORY.filter((x) => x.scope === 'W18')) {
      expect(s.source.length, `${s.path} source`).toBeGreaterThan(0);
      expect(s.scopeNote.length, `${s.path} scopeNote`).toBeGreaterThan(0);
      if (s.disposition === 'PLACEHOLDER_RETAIN') {
        expect(s.label).toBe('PLACEHOLDER_NOT_IMPLEMENTED');
        continue;
      }
      expect(s.tests.length, `${s.path} tests`).toBeGreaterThan(0);
      for (const t of s.tests) {
        expect(existsSync(path.join(FRONTEND_ROOT, t)), `${s.path}: listed test ${t} must exist`).toBe(true);
      }
    }
  });

  it('deferred extensions are exactly the analytical surfaces that need W11/W14 (roadmap: "requires W11/W14 where relevant")', () => {
    const deferred = W18_SURFACE_INVENTORY.filter((s) => s.disposition === 'RETAIN_EXTENSION_DEFERRED').map((s) => s.path).sort();
    expect(deferred).toEqual(
      ['/research/company/:id', '/research/cross-sector', '/research/sector/:id', '/intelligence/opportunities', '/intelligence/risks', '/intelligence/rankings'].sort(),
    );
    for (const p of deferred) {
      expect(W18_SURFACE_INVENTORY.find((s) => s.path === p)?.label).toBe('CERTIFIED_SNAPSHOT');
    }
  });

  it('declined extensions correspond one-to-one to roadmap prohibitions (nothing invented)', () => {
    const declined = W18_SURFACE_INVENTORY.filter((s) => s.disposition === 'RETAIN_EXTENSION_DECLINED').map((s) => s.path).sort();
    expect(declined).toEqual(
      ['/ai-advisory', '/evidence/replay/:id', '/intelligence/decision-matrix', '/screener', '/settings', '/watchlists'].sort(),
    );
  });

  it('keeps W-32 price context on the issuer route, never on the sector-reference Company Intelligence route', () => {
    const sectorCompany = W18_SURFACE_INVENTORY.find((surface) => surface.path === '/research/company/:id');
    const issuerCompany = W18_SURFACE_INVENTORY.find((surface) => surface.path === '/investment/company/:issuerId');
    expect(sectorCompany?.scopeNote).toMatch(/sector reference/i);
    expect(sectorCompany?.scopeNote).toMatch(/never attaches a quote/i);
    expect(issuerCompany?.source).toContain('W-32 issuer-scoped W-29 quote context');
  });

  it('routes outside W18 (W04–W17 scope) are listed for completeness and marked as such', () => {
    for (const s of W18_SURFACE_INVENTORY.filter((x) => x.scope === 'W04-W17')) {
      expect(s.disposition === 'COVERED_BY_W04_W17' || s.disposition === 'PLACEHOLDER_RETAIN').toBe(true);
      if (s.disposition === 'COVERED_BY_W04_W17') expect(s.label).toBe('COVERED_BY_W04_W17');
    }
    expect(W18_SURFACE_INVENTORY.some((s) => s.path === '/portfolio' && s.disposition === 'COVERED_BY_W04_W17')).toBe(true);
  });

  it('IPD-attributed surfaces state the never-LIVE / never-as-current rule and attribute freshness to IPD (RA-15)', () => {
    const ipd = W18_SURFACE_INVENTORY.filter((x) => x.label === 'IPD_MARKET_DATA');
    expect(ipd.map((s) => s.path).sort()).toEqual(['/dhan/connection-status', '/dhan/freshness', '/dhan/historical', '/dhan/instruments', '/dhan/quotes']);
    for (const s of ipd) {
      expect(s.source).toMatch(/IPD/);
      expect(s.scopeNote).toMatch(/never/i);
    }
    expect(W18_SURFACE_INVENTORY.find((s) => s.path === '/dhan/freshness')?.scopeNote).toMatch(/never shows LIVE/i);
  });
});
