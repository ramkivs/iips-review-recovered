#!/usr/bin/env node
/**
 * Verify the app scores every migrated sector on its VERIFIED v3.0.0 engine
 * (Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer,
 * Insurance — per-sector owner-ordered switches). Generalises the original
 * Materials-only script — add each newly migrated sector's block here in its
 * switch PR.
 *
 * Prerequisites (two terminals, from the frontend/ folder):
 *   1. npm ci                      (once, after cloning/pulling)
 *   2. npm run build:broker-import (once; the dev/test hooks also run this)
 *   3. npm run server:dev          (app server on http://127.0.0.1:8787)
 * Then, in the other terminal:
 *   npm run verify:materials-v3
 *
 * Optional UI check: `npm run dev` (http://localhost:5173) -> open the
 * Materials & Metals sector page: decision Accumulate 68.3, calibration
 * materials-metals-calibration-3.0.0, engine version 3.0.0; and the
 * Industrials sector page: decision Buy 77.2, calibration
 * industrials-calibration-3.0.0, engine version 3.0.0, plus the
 * WITH LIMITATIONS (VR industrials-2026-12-24) chip; and the Energy
 * sector page: decision Buy 73.5, calibration energy-calibration-3.0.0,
 * engine version 3.0.0, WITH LIMITATIONS (VR energy-2026-12-22) chip.
 *
 * Environment:
 *   IIPS_APP_URL           base URL of the app server (default http://127.0.0.1:8787)
 *   EXEC_TRANSPORT_PORT    port override used to build the default URL (8787)
 *
 * Exit code 0 = every check passed, 1 = at least one failed (or server unreachable).
 */
const BASE = (process.env.IIPS_APP_URL ?? `http://127.0.0.1:${process.env.EXEC_TRANSPORT_PORT ?? 8787}`).replace(/\/$/, '');

/* Test construction from iips-platform/tests/integration/v3-materials-api.test.ts (not issuer data). */
const STEEL = {
  subsegment: 'steel', archetype: 'integrated',
  'MM-001': 65, 'MM-002': 3200, 'MM-003': 16, 'MM-004': 16, 'MM-005': 2.5, 'MM-006': 20, 'MM-008': 6,
};
const INDUSTRIALS = {
  id: 'IN-001', subsegment: 'capital-goods', archetype: 'oem',
  ebitdaMargin: 22, revenueGrowth: 8, debtEbitda: 2.0, evEbitda: 12, roce: 20,
  backlog: 2.5, bookToBill: 1.05, aftermarketShare: 30, fcfYield: 8,
  orderGrowth: 8, operatingMargin: 22, projectRiskExposure: 20,
};
const UTILITIES = {
  id: 'UT-001', segment: 'regulated-electric', regulatoryPosture: 'constructive',
  rateBaseGrowth: 7, allowedRoe: 10, ffoDebt: 18, omEfficiency: 18, demandGrowth: 2,
  saidi: 90, transitionCapexIntensity: 30, ebitdaMargin: 42, revenueGrowth: 4,
  debtEbitda: 3.5, peRatio: 18, roe: 11,
};
const ENERGY = {
  id: 'EN-001', segment: 'integrated', commodityExposure: 'diversified',
  productionGrowth: 4, liftingCost: 30, reserveReplacement: 1.1, ebitdaMargin: 32,
  revenueGrowth: 6, debtEbitda: 2.0, roce: 14, transitionMix: 15, fcfYield: 7, evEbitda: 5,
};
const TELECOM = {
  'TL-001': 72, 'TL-002': 4500, 'TL-003': 15.2, 'TL-004': 38,
  'TL-005': 8.5, 'TL-006': 12, 'TL-007': 28, 'TL-008': 4.2,
};
const CONSUMER = {
  id: 'CS-001', segment: 'luxury', businessModel: 'branded', revenueGrowth: 9,
  priceContribution: 75, brandLoyalty: 85, marginResilience: 0.85, dtcShare: 50,
  fcfYield: 4, innovationIntensity: 20, privateLabelExposure: 5, ebitdaMargin: 28,
  debtEbitda: 2, peRatio: 25, roic: 18,
};
const INSURANCE = {
  'IM-001': 92, 'IM-002': 1.7, 'IM-003': 1800, 'IM-004': 300,
  'IM-005': 88, 'IM-006': 5000, 'IM-007': 16, 'IM-008': 7.2,
};
const CAPITAL_MARKETS = {
  'CM-001': 5000, 'CM-002': 22, 'CM-003': 0.6, 'CM-004': 45,
  'CM-005': 85, 'CM-006': 12, 'CM-008': 800,
};
const HEALTHCARE = {
  'HC-001': 85, 'HC-002': 18000, 'HC-004': 28, 'HC-005': 15, 'HC-007': 45,
};
const HOSPITALITY = {
  id: 'HP-001', businessModel: 'owned', occupancy: 78, adr: 12000, revpar: 9360,
  revparGrowth: 12, gopMargin: 40, ebitdaMargin: 32, feeMix: 10,
  demandQualityMix: 70, debtEbitda: 3, roic: 12,
};
const AUTO_RAW = {
  'AU-001': 125000, 'AU-002': 8.2, 'AU-003': 22, 'AU-004': 18,
  'AU-005': 45, 'AU-006': 9.5, 'AU-007': 14, 'AU-008': 3.1,
};
const AUTO_OEM = { ...AUTO_RAW, subSegment: 'oem' };
const BANKING = {
  'BM-001': 0.55, 'BM-002': 9.5, 'BM-003': 2.6, 'BM-004': 40.0,
  'BM-005': 6.5, 'BM-006': 3.0, 'BM-014': 11.0, 'BM-015': 13.0,
};

let failures = 0;
function check(label, condition, detail = '') {
  if (condition) {
    console.log(`PASS  ${label}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${label}${detail ? ` -- ${detail}` : ''}`);
  }
}

async function request(path, init) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, signal: controller.signal });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* keep null; checks below report it */ }
    return { status: res.status, json, text };
  } finally {
    clearTimeout(timer);
  }
}

const post = (path, body) => request(path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

/**
 * Close the global fetch dispatcher (keep-alive sockets) so Node can exit on its own.
 * This script deliberately never calls process.exit(): on Windows, exiting while
 * libuv handles are still closing aborts with
 * "Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)" (src/win/async.c),
 * even when every check passed. Setting process.exitCode + draining handles is clean.
 */
async function closeFetchDispatcherQuietly() {
  try {
    const { getGlobalDispatcher } = await import('undici');
    const timer = new Promise((resolve) => {
      const t = setTimeout(resolve, 3000);
      t.unref?.();
    });
    await Promise.race([getGlobalDispatcher().close(), timer]);
  } catch {
    /* No undici global dispatcher on this Node: natural event-loop exit still applies. */
  }
}

async function main() {
  console.log(`Verifying app v3 sector wiring (all 11 approved sectors, Materials through Automobile) against ${BASE}\n`);

  // 1. Direct dispatch: no apiVersion -> Materials defaults to v3.0.0.
  const def = await post('/api/engines/sector.materials/execute', {
    engineId: 'sector.materials', requestId: 'verify-mat-default', inputs: STEEL,
  });
  check('materials execute (no apiVersion) -> 200', def.status === 200, `status ${def.status}: ${def.text.slice(0, 200)}`);
  check('  engineVersion is 3.0.0', def.json?.engineVersion === '3.0.0', `got ${def.json?.engineVersion}`);
  check('  composite 79.5 / verdict Buy', def.json?.composite === 79.5 && def.json?.verdict === 'Buy', `got ${def.json?.composite}/${def.json?.verdict}`);
  check('  verificationStatus VERIFIED', def.json?.verificationStatus === 'VERIFIED', `got ${def.json?.verificationStatus}`);

  // 2. Explicit versions are still honoured (no silent swap).
  const v1 = await post('/api/engines/sector.materials/execute', {
    apiVersion: '1.0', engineId: 'sector.materials', requestId: 'verify-mat-v1', inputs: STEEL,
  });
  check('materials execute (explicit apiVersion 1.0) -> engineVersion 1.0.0', v1.status === 200 && v1.json?.engineVersion === '1.0.0', `status ${v1.status}, got ${v1.json?.engineVersion}`);

  // 3. Other engines keep their historic 1.0 default.
  const bank = await post('/api/engines/sector.banking/execute', {
    engineId: 'sector.banking', requestId: 'verify-bank-default', inputs: BANKING,
  });
  check('banking execute (no apiVersion) -> engineVersion 1.0.0 (unchanged)', bank.status === 200 && bank.json?.engineVersion === '1.0.0', `status ${bank.status}, got ${bank.json?.engineVersion}`);

  // 4. Sector/company surface: frozen reference subject scores on v3 ladders.
  const company = await request('/api/company/Materials%20%26%20Metals');
  check('GET /api/company/Materials & Metals -> 200', company.status === 200, `status ${company.status}`);
  check('  decision 68.3 / Accumulate', company.json?.decision?.composite === 68.3 && company.json?.decision?.verdict === 'Accumulate', `got ${company.json?.decision?.composite}/${company.json?.decision?.verdict}`);
  check('  calibrationVersion 3.0.0', company.json?.calibrationVersion === '3.0.0', `got ${company.json?.calibrationVersion}`);
  check('  pillars are the v3 pillars (risk 60, valuation 35)', company.json?.pillars?.risk === 60 && company.json?.pillars?.valuation === 35, `got risk ${company.json?.pillars?.risk}, valuation ${company.json?.pillars?.valuation}`);

  // 5. Evidence surface stamps the v3 engine version.
  const evidence = await request('/api/evidence/Materials%20%26%20Metals');
  check('GET /api/evidence/Materials & Metals -> engineVersion 3.0.0', evidence.status === 200 && evidence.json?.evidence?.provenance?.engineVersion === '3.0.0', `status ${evidence.status}, got ${evidence.json?.evidence?.provenance?.engineVersion}`);
  check('  evidence compositeScore 68.3', evidence.json?.evidence?.compositeScore === 68.3, `got ${evidence.json?.evidence?.compositeScore}`);

  // 6. Registry listing at apiVersion 3.0 shows Materials VERIFIED 3.0.0.
  const listing = await request('/api/engines?apiVersion=3.0');
  const matEntry = listing.json?.engines?.find((e) => e.engineId === 'sector.materials');
  check('GET /api/engines?apiVersion=3.0 -> materials 3.0.0 VERIFIED', matEntry?.engineVersion === '3.0.0' && matEntry?.verificationStatus === 'VERIFIED', `got ${matEntry?.engineVersion}/${matEntry?.verificationStatus}`);

  // 7. Governed screener: the Materials member is produced at v3.0.0.
  const screen = await post('/api/screener', {
    definition: { definitionId: 'VERIFY-MATCH-ALL', version: '1', predicates: [{ field: 'conviction', operator: 'gte', operand: '0' }] },
  });
  const frames = screen.json?.result?.frames ?? screen.json?.execution?.members ?? [];
  const matFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Materials & Metals' || f?.frame?.sector === 'Materials & Metals');
  const frameText = JSON.stringify(matFrame ?? '');
  check('POST /api/screener -> Materials member at engineVersion 3.0.0, conviction 68.3',
    screen.status === 200 && frameText.includes('"engineVersion":"3.0.0"') && frameText.includes('68.3'),
    `status ${screen.status}, frame: ${frameText.slice(0, 300)}`);

  // 8. Industrials direct dispatch: no apiVersion -> v3.0.0 (per-sector switch 2026-12-24).
  const indDef = await post('/api/engines/sector.industrials/execute', {
    engineId: 'sector.industrials', requestId: 'verify-ind-default', inputs: INDUSTRIALS,
  });
  check('industrials execute (no apiVersion) -> 200', indDef.status === 200, `status ${indDef.status}: ${indDef.text.slice(0, 200)}`);
  check('  engineVersion is 3.0.0', indDef.json?.engineVersion === '3.0.0', `got ${indDef.json?.engineVersion}`);
  check('  composite 77.2 / verdict Buy', indDef.json?.composite === 77.2 && indDef.json?.verdict === 'Buy', `got ${indDef.json?.composite}/${indDef.json?.verdict}`);
  check('  verificationStatus VERIFIED', indDef.json?.verificationStatus === 'VERIFIED', `got ${indDef.json?.verificationStatus}`);

  const indV1 = await post('/api/engines/sector.industrials/execute', {
    apiVersion: '1.0', engineId: 'sector.industrials', requestId: 'verify-ind-v1', inputs: INDUSTRIALS,
  });
  check('industrials execute (explicit apiVersion 1.0) -> engineVersion 1.0.0', indV1.status === 200 && indV1.json?.engineVersion === '1.0.0', `status ${indV1.status}, got ${indV1.json?.engineVersion}`);

  // 9. Industrials company/evidence surfaces on v3 ladders, with the honest limitations note.
  const indCompany = await request('/api/company/Industrials');
  check('GET /api/company/Industrials -> 200', indCompany.status === 200, `status ${indCompany.status}`);
  check('  decision 77.2 / Buy', indCompany.json?.decision?.composite === 77.2 && indCompany.json?.decision?.verdict === 'Buy', `got ${indCompany.json?.decision?.composite}/${indCompany.json?.decision?.verdict}`);
  check('  calibrationVersion 3.0.0', indCompany.json?.calibrationVersion === '3.0.0', `got ${indCompany.json?.calibrationVersion}`);
  check('  resolved selectors capital-goods/oem', indCompany.json?.resolvedSubsegment === 'capital-goods' && indCompany.json?.resolvedArchetype === 'oem', `got ${indCompany.json?.resolvedSubsegment}/${indCompany.json?.resolvedArchetype}`);
  check('  verificationNote WITH LIMITATIONS (VR industrials-2026-12-24)', indCompany.json?.verificationNote === 'WITH LIMITATIONS (VR industrials-2026-12-24)', `got ${indCompany.json?.verificationNote}`);

  const indEvidence = await request('/api/evidence/Industrials');
  check('GET /api/evidence/Industrials -> engineVersion 3.0.0, methodology IES-014 v3.0.0',
    indEvidence.status === 200 && indEvidence.json?.evidence?.provenance?.engineVersion === '3.0.0'
      && indEvidence.json?.evidence?.provenance?.methodologyVersion === 'IES-014 v3.0.0',
    `status ${indEvidence.status}, got ${indEvidence.json?.evidence?.provenance?.engineVersion}/${indEvidence.json?.evidence?.provenance?.methodologyVersion}`);
  check('  evidence compositeScore 77.2', indEvidence.json?.evidence?.compositeScore === 77.2, `got ${indEvidence.json?.evidence?.compositeScore}`);

  // 10. Registry listing at apiVersion 3.0 shows Industrials VERIFIED 3.0.0.
  const matInd = listing.json?.engines?.find((e) => e.engineId === 'sector.industrials');
  check('GET /api/engines?apiVersion=3.0 -> industrials 3.0.0 VERIFIED', matInd?.engineVersion === '3.0.0' && matInd?.verificationStatus === 'VERIFIED', `got ${matInd?.engineVersion}/${matInd?.verificationStatus}`);

  // 11. Screener: Industrials member at v3.0.0; Banking member untouched at v1.0.0.
  const indFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Industrials' || f?.frame?.sector === 'Industrials');
  const indFrameText = JSON.stringify(indFrame ?? '');
  check('POST /api/screener -> Industrials member at engineVersion 3.0.0, conviction 77.2',
    screen.status === 200 && indFrameText.includes('"engineVersion":"3.0.0"') && indFrameText.includes('77.2'),
    `status ${screen.status}, frame: ${indFrameText.slice(0, 300)}`);
  const bankFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Banking' || f?.frame?.sector === 'Banking');
  check('POST /api/screener -> Banking member stays engineVersion 1.0.0',
    JSON.stringify(bankFrame ?? '').includes('"engineVersion":"1.0.0"'),
    `frame: ${JSON.stringify(bankFrame ?? '').slice(0, 200)}`);

  // 12. Aggregate provenance names every migrated sector.
  const exec = await request('/api/executive');
  check('GET /api/executive provenance names all eleven v3 sectors on v3.0.0',
    exec.status === 200 && typeof exec.json?.provenance?.dataSource === 'string'
      && exec.json.provenance.dataSource.includes('Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile on v3.0.0'),
    `got ${exec.json?.provenance?.dataSource}`);

  // 13. Energy direct dispatch: no apiVersion -> v3.0.0 (per-sector switch 2026-12-24).
  const enDef = await post('/api/engines/sector.energy/execute', {
    engineId: 'sector.energy', requestId: 'verify-en-default', inputs: ENERGY,
  });
  check('energy execute (no apiVersion) -> 200', enDef.status === 200, `status ${enDef.status}: ${enDef.text.slice(0, 200)}`);
  check('  engineVersion is 3.0.0', enDef.json?.engineVersion === '3.0.0', `got ${enDef.json?.engineVersion}`);
  check('  composite 73.5 / verdict Buy', enDef.json?.composite === 73.5 && enDef.json?.verdict === 'Buy', `got ${enDef.json?.composite}/${enDef.json?.verdict}`);
  check('  verificationStatus VERIFIED', enDef.json?.verificationStatus === 'VERIFIED', `got ${enDef.json?.verificationStatus}`);
  check('  evidenceRef emitted (GDS-09)', /^ev_sector\.energy_/.test(String(enDef.json?.evidenceRef ?? '')), `got ${enDef.json?.evidenceRef}`);

  const enV1 = await post('/api/engines/sector.energy/execute', {
    apiVersion: '1.0', engineId: 'sector.energy', requestId: 'verify-en-v1', inputs: ENERGY,
  });
  check('energy execute (explicit apiVersion 1.0) -> engineVersion 1.0.0', enV1.status === 200 && enV1.json?.engineVersion === '1.0.0', `status ${enV1.status}, got ${enV1.json?.engineVersion}`);

  // 14. Energy company/evidence surfaces on v3 ladders, with the honest limitations note.
  const enCompany = await request('/api/company/Energy');
  check('GET /api/company/Energy -> 200', enCompany.status === 200, `status ${enCompany.status}`);
  check('  decision 73.5 / Buy', enCompany.json?.decision?.composite === 73.5 && enCompany.json?.decision?.verdict === 'Buy', `got ${enCompany.json?.decision?.composite}/${enCompany.json?.decision?.verdict}`);
  check('  calibrationVersion 3.0.0', enCompany.json?.calibrationVersion === '3.0.0', `got ${enCompany.json?.calibrationVersion}`);
  check('  verificationNote WITH LIMITATIONS (VR energy-2026-12-22)', enCompany.json?.verificationNote === 'WITH LIMITATIONS (VR energy-2026-12-22)', `got ${enCompany.json?.verificationNote}`);

  const enEvidence = await request('/api/evidence/Energy');
  check('GET /api/evidence/Energy -> engineVersion 3.0.0, methodology IES-011 v3.0.0',
    enEvidence.status === 200 && enEvidence.json?.evidence?.provenance?.engineVersion === '3.0.0'
      && enEvidence.json?.evidence?.provenance?.methodologyVersion === 'IES-011 v3.0.0',
    `status ${enEvidence.status}, got ${enEvidence.json?.evidence?.provenance?.engineVersion}/${enEvidence.json?.evidence?.provenance?.methodologyVersion}`);
  check('  evidence compositeScore 73.5', enEvidence.json?.evidence?.compositeScore === 73.5, `got ${enEvidence.json?.evidence?.compositeScore}`);

  // 15. Registry listing at apiVersion 3.0 shows Energy VERIFIED 3.0.0.
  const enEntry = listing.json?.engines?.find((e) => e.engineId === 'sector.energy');
  check('GET /api/engines?apiVersion=3.0 -> energy 3.0.0 VERIFIED', enEntry?.engineVersion === '3.0.0' && enEntry?.verificationStatus === 'VERIFIED', `got ${enEntry?.engineVersion}/${enEntry?.verificationStatus}`);

  // 16. Screener: Energy member at v3.0.0.
  const enFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Energy' || f?.frame?.sector === 'Energy');
  check('POST /api/screener -> Energy member at engineVersion 3.0.0, conviction 73.5',
    screen.status === 200 && JSON.stringify(enFrame ?? '').includes('"engineVersion":"3.0.0"') && JSON.stringify(enFrame ?? '').includes('73.5'),
    `status ${screen.status}, frame: ${JSON.stringify(enFrame ?? '').slice(0, 300)}`);

  // 17. Utilities direct dispatch: no apiVersion -> v3.0.0 (per-sector switch 2026-12-24).
  const utDef = await post('/api/engines/sector.utilities/execute', {
    engineId: 'sector.utilities', requestId: 'verify-ut-default', inputs: UTILITIES,
  });
  check('utilities execute (no apiVersion) -> 200', utDef.status === 200, `status ${utDef.status}: ${utDef.text.slice(0, 200)}`);
  check('  engineVersion is 3.0.0', utDef.json?.engineVersion === '3.0.0', `got ${utDef.json?.engineVersion}`);
  check('  composite 75.4 / verdict Buy', utDef.json?.composite === 75.4 && utDef.json?.verdict === 'Buy', `got ${utDef.json?.composite}/${utDef.json?.verdict}`);
  check('  verificationStatus VERIFIED', utDef.json?.verificationStatus === 'VERIFIED', `got ${utDef.json?.verificationStatus}`);
  check('  evidenceRef emitted (GDS-09)', /^ev_sector\.utilities_/.test(String(utDef.json?.evidenceRef ?? '')), `got ${utDef.json?.evidenceRef}`);

  const utV1 = await post('/api/engines/sector.utilities/execute', {
    apiVersion: '1.0', engineId: 'sector.utilities', requestId: 'verify-ut-v1', inputs: UTILITIES,
  });
  check('utilities execute (explicit apiVersion 1.0) -> engineVersion 1.0.0', utV1.status === 200 && utV1.json?.engineVersion === '1.0.0', `status ${utV1.status}, got ${utV1.json?.engineVersion}`);

  // 18. Utilities company/evidence surfaces on v3 ladders, with the honest limitations note.
  const utCompany = await request('/api/company/Utilities');
  check('GET /api/company/Utilities -> 200', utCompany.status === 200, `status ${utCompany.status}`);
  check('  decision 75.4 / Buy', utCompany.json?.decision?.composite === 75.4 && utCompany.json?.decision?.verdict === 'Buy', `got ${utCompany.json?.decision?.composite}/${utCompany.json?.decision?.verdict}`);
  check('  calibrationVersion 3.0.0', utCompany.json?.calibrationVersion === '3.0.0', `got ${utCompany.json?.calibrationVersion}`);
  check('  verificationNote WITH LIMITATIONS (VR utilities-2026-12-22)', utCompany.json?.verificationNote === 'WITH LIMITATIONS (VR utilities-2026-12-22)', `got ${utCompany.json?.verificationNote}`);

  const utEvidence = await request('/api/evidence/Utilities');
  check('GET /api/evidence/Utilities -> engineVersion 3.0.0, methodology IES-012 v3.0.0',
    utEvidence.status === 200 && utEvidence.json?.evidence?.provenance?.engineVersion === '3.0.0'
      && utEvidence.json?.evidence?.provenance?.methodologyVersion === 'IES-012 v3.0.0',
    `status ${utEvidence.status}, got ${utEvidence.json?.evidence?.provenance?.engineVersion}/${utEvidence.json?.evidence?.provenance?.methodologyVersion}`);
  check('  evidence compositeScore 75.4', utEvidence.json?.evidence?.compositeScore === 75.4, `got ${utEvidence.json?.evidence?.compositeScore}`);

  // 19. Registry listing at apiVersion 3.0 shows Utilities VERIFIED 3.0.0.
  const utEntry = listing.json?.engines?.find((e) => e.engineId === 'sector.utilities');
  check('GET /api/engines?apiVersion=3.0 -> utilities 3.0.0 VERIFIED', utEntry?.engineVersion === '3.0.0' && utEntry?.verificationStatus === 'VERIFIED', `got ${utEntry?.engineVersion}/${utEntry?.verificationStatus}`);

  // 20. Screener: Utilities member at v3.0.0.
  const utFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Utilities' || f?.frame?.sector === 'Utilities');
  check('POST /api/screener -> Utilities member at engineVersion 3.0.0, conviction 75.4',
    screen.status === 200 && JSON.stringify(utFrame ?? '').includes('"engineVersion":"3.0.0"') && JSON.stringify(utFrame ?? '').includes('75.4'),
    `status ${screen.status}, frame: ${JSON.stringify(utFrame ?? '').slice(0, 300)}`);

  // 21. Telecom direct dispatch: no apiVersion -> v3.0.0 (per-sector switch 2026-12-24).
  const tlDef = await post('/api/engines/sector.telecom/execute', {
    engineId: 'sector.telecom', requestId: 'verify-tl-default', inputs: TELECOM,
  });
  check('telecom execute (no apiVersion) -> 200', tlDef.status === 200, `status ${tlDef.status}: ${tlDef.text.slice(0, 200)}`);
  check('  engineVersion is 3.0.0', tlDef.json?.engineVersion === '3.0.0', `got ${tlDef.json?.engineVersion}`);
  check('  composite 70.3 / verdict Watch (51-A cap)', tlDef.json?.composite === 70.3 && tlDef.json?.verdict === 'Watch', `got ${tlDef.json?.composite}/${tlDef.json?.verdict}`);
  check('  verificationStatus VERIFIED', tlDef.json?.verificationStatus === 'VERIFIED', `got ${tlDef.json?.verificationStatus}`);
  check('  evidenceRef emitted (GDS-09)', /^ev_sector\.telecom_/.test(String(tlDef.json?.evidenceRef ?? '')), `got ${tlDef.json?.evidenceRef}`);

  const tlV1 = await post('/api/engines/sector.telecom/execute', {
    apiVersion: '1.0', engineId: 'sector.telecom', requestId: 'verify-tl-v1', inputs: TELECOM,
  });
  check('telecom execute (explicit apiVersion 1.0) -> engineVersion 1.0.0', tlV1.status === 200 && tlV1.json?.engineVersion === '1.0.0', `status ${tlV1.status}, got ${tlV1.json?.engineVersion}`);

  // 22. Telecommunications company/evidence surfaces on v3 ladders, with the honest limitations note.
  const tlCompany = await request('/api/company/Telecommunications');
  check('GET /api/company/Telecommunications -> 200', tlCompany.status === 200, `status ${tlCompany.status}`);
  check('  decision 70.3 / Watch', tlCompany.json?.decision?.composite === 70.3 && tlCompany.json?.decision?.verdict === 'Watch', `got ${tlCompany.json?.decision?.composite}/${tlCompany.json?.decision?.verdict}`);
  check('  calibrationVersion 3.0.0', tlCompany.json?.calibrationVersion === '3.0.0', `got ${tlCompany.json?.calibrationVersion}`);
  check('  verificationNote WITH LIMITATIONS (VR telecom-2026-12-23 ...)', String(tlCompany.json?.verificationNote ?? '').startsWith('WITH LIMITATIONS (VR telecom-2026-12-23'), `got ${tlCompany.json?.verificationNote}`);

  const tlEvidence = await request('/api/evidence/Telecommunications');
  check('GET /api/evidence/Telecommunications -> engineVersion 3.0.0, methodology IES-016 v3.0.0',
    tlEvidence.status === 200 && tlEvidence.json?.evidence?.provenance?.engineVersion === '3.0.0'
      && tlEvidence.json?.evidence?.provenance?.methodologyVersion === 'IES-016 v3.0.0',
    `status ${tlEvidence.status}, got ${tlEvidence.json?.evidence?.provenance?.engineVersion}/${tlEvidence.json?.evidence?.provenance?.methodologyVersion}`);
  check('  evidence compositeScore 70.3', tlEvidence.json?.evidence?.compositeScore === 70.3, `got ${tlEvidence.json?.evidence?.compositeScore}`);

  // 23. Registry listing at apiVersion 3.0 shows telecom VERIFIED 3.0.0.
  const tlEntry = listing.json?.engines?.find((e) => e.engineId === 'sector.telecom');
  check('GET /api/engines?apiVersion=3.0 -> telecom 3.0.0 VERIFIED', tlEntry?.engineVersion === '3.0.0' && tlEntry?.verificationStatus === 'VERIFIED', `got ${tlEntry?.engineVersion}/${tlEntry?.verificationStatus}`);

  // 24. Screener: Telecommunications member at v3.0.0.
  const tlFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Telecommunications' || f?.frame?.sector === 'Telecommunications');
  check('POST /api/screener -> Telecommunications member at engineVersion 3.0.0, conviction 70.3',
    screen.status === 200 && JSON.stringify(tlFrame ?? '').includes('"engineVersion":"3.0.0"') && JSON.stringify(tlFrame ?? '').includes('70.3'),
    `status ${screen.status}, frame: ${JSON.stringify(tlFrame ?? '').slice(0, 300)}`);

  // 25. Consumer direct dispatch: no apiVersion -> v3.0.0 (per-sector switch 2026-12-24).
  const csDef = await post('/api/engines/sector.consumer/execute', {
    engineId: 'sector.consumer', requestId: 'verify-cs-default', inputs: CONSUMER,
  });
  check('consumer execute (no apiVersion) -> 200', csDef.status === 200, `status ${csDef.status}: ${csDef.text.slice(0, 200)}`);
  check('  engineVersion is 3.0.0', csDef.json?.engineVersion === '3.0.0', `got ${csDef.json?.engineVersion}`);
  check('  composite 81.6 / verdict Strong Buy', csDef.json?.composite === 81.6 && csDef.json?.verdict === 'Strong Buy', `got ${csDef.json?.composite}/${csDef.json?.verdict}`);
  check('  verificationStatus VERIFIED', csDef.json?.verificationStatus === 'VERIFIED', `got ${csDef.json?.verificationStatus}`);
  check('  evidenceRef emitted (GDS-09)', /^ev_sector\.consumer_/.test(String(csDef.json?.evidenceRef ?? '')), `got ${csDef.json?.evidenceRef}`);
  check('  capitalEfficiency 75 via CM-010 (PA 032), nothing NA', Array.isArray(csDef.json?.notApplicableFields) && csDef.json.notApplicableFields.length === 0 && csDef.json?.pillars?.capitalEfficiency === 75, `na=${JSON.stringify(csDef.json?.notApplicableFields)}, ce=${csDef.json?.pillars?.capitalEfficiency}`);

  const csV1 = await post('/api/engines/sector.consumer/execute', {
    apiVersion: '1.0', engineId: 'sector.consumer', requestId: 'verify-cs-v1', inputs: CONSUMER,
  });
  check('consumer execute (explicit apiVersion 1.0) -> engineVersion 1.0.0', csV1.status === 200 && csV1.json?.engineVersion === '1.0.0', `status ${csV1.status}, got ${csV1.json?.engineVersion}`);

  // 26. Consumer company/evidence surfaces on v3 ladders, with the honest limitations note.
  const csCompany = await request('/api/company/Consumer');
  check('GET /api/company/Consumer -> 200', csCompany.status === 200, `status ${csCompany.status}`);
  check('  decision 81.6 / Strong Buy', csCompany.json?.decision?.composite === 81.6 && csCompany.json?.decision?.verdict === 'Strong Buy', `got ${csCompany.json?.decision?.composite}/${csCompany.json?.decision?.verdict}`);
  check('  calibrationVersion 3.0.0', csCompany.json?.calibrationVersion === '3.0.0', `got ${csCompany.json?.calibrationVersion}`);
  check('  verificationNote WITH LIMITATIONS (VR v2)', csCompany.json?.verificationNote === 'WITH LIMITATIONS (VR v2)', `got ${csCompany.json?.verificationNote}`);

  const csEvidence = await request('/api/evidence/Consumer');
  check('GET /api/evidence/Consumer -> engineVersion 3.0.0, methodology IES-013 v3.0.0',
    csEvidence.status === 200 && csEvidence.json?.evidence?.provenance?.engineVersion === '3.0.0'
      && csEvidence.json?.evidence?.provenance?.methodologyVersion === 'IES-013 v3.0.0',
    `status ${csEvidence.status}, got ${csEvidence.json?.evidence?.provenance?.engineVersion}/${csEvidence.json?.evidence?.provenance?.methodologyVersion}`);
  check('  evidence compositeScore 81.6', csEvidence.json?.evidence?.compositeScore === 81.6, `got ${csEvidence.json?.evidence?.compositeScore}`);

  // 27. Registry listing at apiVersion 3.0 shows consumer VERIFIED 3.0.0.
  const csEntry = listing.json?.engines?.find((e) => e.engineId === 'sector.consumer');
  check('GET /api/engines?apiVersion=3.0 -> consumer 3.0.0 VERIFIED', csEntry?.engineVersion === '3.0.0' && csEntry?.verificationStatus === 'VERIFIED', `got ${csEntry?.engineVersion}/${csEntry?.verificationStatus}`);

  // 28. Screener: Consumer member at v3.0.0.
  const csFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Consumer' || f?.frame?.sector === 'Consumer');
  check('POST /api/screener -> Consumer member at engineVersion 3.0.0, conviction 81.6',
    screen.status === 200 && JSON.stringify(csFrame ?? '').includes('"engineVersion":"3.0.0"') && JSON.stringify(csFrame ?? '').includes('81.6'),
    `status ${screen.status}, frame: ${JSON.stringify(csFrame ?? '').slice(0, 300)}`);

  // 29. Insurance direct dispatch: no apiVersion -> v3.0.0 (per-sector switch 2026-12-24).
  const imDef = await post('/api/engines/sector.insurance/execute', {
    engineId: 'sector.insurance', requestId: 'verify-im-default', inputs: INSURANCE,
  });
  check('insurance execute (no apiVersion) -> 200', imDef.status === 200, `status ${imDef.status}: ${imDef.text.slice(0, 200)}`);
  check('  engineVersion is 3.0.0', imDef.json?.engineVersion === '3.0.0', `got ${imDef.json?.engineVersion}`);
  check('  composite 73.2 / verdict Buy', imDef.json?.composite === 73.2 && imDef.json?.verdict === 'Buy', `got ${imDef.json?.composite}/${imDef.json?.verdict}`);
  check('  verificationStatus VERIFIED', imDef.json?.verificationStatus === 'VERIFIED', `got ${imDef.json?.verificationStatus}`);
  check('  evidenceRef emitted (GDS-09)', /^ev_sector\.insurance_/.test(String(imDef.json?.evidenceRef ?? '')), `got ${imDef.json?.evidenceRef}`);
  check('  non-standard pillars (underwriting 75, solvency 75)', imDef.json?.pillars?.underwriting === 75 && imDef.json?.pillars?.solvency === 75, `uw=${imDef.json?.pillars?.underwriting}, solv=${imDef.json?.pillars?.solvency}`);

  const imV1 = await post('/api/engines/sector.insurance/execute', {
    apiVersion: '1.0', engineId: 'sector.insurance', requestId: 'verify-im-v1', inputs: INSURANCE,
  });
  check('insurance execute (explicit apiVersion 1.0) -> engineVersion 1.0.0', imV1.status === 200 && imV1.json?.engineVersion === '1.0.0', `status ${imV1.status}, got ${imV1.json?.engineVersion}`);

  // 30. Insurance company/evidence surfaces on v3 ladders, with the honest limitations note.
  const imCompany = await request('/api/company/Insurance');
  check('GET /api/company/Insurance -> 200', imCompany.status === 200, `status ${imCompany.status}`);
  check('  decision 73.2 / Buy', imCompany.json?.decision?.composite === 73.2 && imCompany.json?.decision?.verdict === 'Buy', `got ${imCompany.json?.decision?.composite}/${imCompany.json?.decision?.verdict}`);
  check('  calibrationVersion 3.0.0', imCompany.json?.calibrationVersion === '3.0.0', `got ${imCompany.json?.calibrationVersion}`);
  check('  verificationNote WITH LIMITATIONS (VR insurance-2026-12-22)', imCompany.json?.verificationNote === 'WITH LIMITATIONS (VR insurance-2026-12-22)', `got ${imCompany.json?.verificationNote}`);

  const imEvidence = await request('/api/evidence/Insurance');
  check('GET /api/evidence/Insurance -> engineVersion 3.0.0, methodology IES-007 v3.0.0',
    imEvidence.status === 200 && imEvidence.json?.evidence?.provenance?.engineVersion === '3.0.0'
      && imEvidence.json?.evidence?.provenance?.methodologyVersion === 'IES-007 v3.0.0',
    `status ${imEvidence.status}, got ${imEvidence.json?.evidence?.provenance?.engineVersion}/${imEvidence.json?.evidence?.provenance?.methodologyVersion}`);
  check('  evidence compositeScore 73.2', imEvidence.json?.evidence?.compositeScore === 73.2, `got ${imEvidence.json?.evidence?.compositeScore}`);

  // 31. Registry listing at apiVersion 3.0 shows insurance VERIFIED 3.0.0.
  const imEntry = listing.json?.engines?.find((e) => e.engineId === 'sector.insurance');
  check('GET /api/engines?apiVersion=3.0 -> insurance 3.0.0 VERIFIED', imEntry?.engineVersion === '3.0.0' && imEntry?.verificationStatus === 'VERIFIED', `got ${imEntry?.engineVersion}/${imEntry?.verificationStatus}`);

  // 32. Screener: Insurance member at v3.0.0.
  const imFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Insurance' || f?.frame?.sector === 'Insurance');
  check('POST /api/screener -> Insurance member at engineVersion 3.0.0, conviction 73.2',
    screen.status === 200 && JSON.stringify(imFrame ?? '').includes('"engineVersion":"3.0.0"') && JSON.stringify(imFrame ?? '').includes('73.2'),
    `status ${screen.status}, frame: ${JSON.stringify(imFrame ?? '').slice(0, 300)}`);

  // 33. Capital Markets direct dispatch: no apiVersion -> v3.0.0 (per-sector switch 2026-12-24).
  const cmDef = await post('/api/engines/sector.capital-markets/execute', {
    engineId: 'sector.capital-markets', requestId: 'verify-cm-default', inputs: CAPITAL_MARKETS,
  });
  check('capital-markets execute (no apiVersion) -> 200', cmDef.status === 200, `status ${cmDef.status}: ${cmDef.text.slice(0, 200)}`);
  check('  engineVersion is 3.0.0', cmDef.json?.engineVersion === '3.0.0', `got ${cmDef.json?.engineVersion}`);
  check('  composite 79.6 / verdict Buy', cmDef.json?.composite === 79.6 && cmDef.json?.verdict === 'Buy', `got ${cmDef.json?.composite}/${cmDef.json?.verdict}`);
  check('  verificationStatus VERIFIED', cmDef.json?.verificationStatus === 'VERIFIED', `got ${cmDef.json?.verificationStatus}`);
  check('  evidenceRef emitted (GDS-09)', /^ev_sector\.capital-markets_/.test(String(cmDef.json?.evidenceRef ?? '')), `got ${cmDef.json?.evidenceRef}`);

  const cmV1 = await post('/api/engines/sector.capital-markets/execute', {
    apiVersion: '1.0', engineId: 'sector.capital-markets', requestId: 'verify-cm-v1', inputs: CAPITAL_MARKETS,
  });
  check('capital-markets execute (explicit apiVersion 1.0) -> engineVersion 1.0.0', cmV1.status === 200 && cmV1.json?.engineVersion === '1.0.0', `status ${cmV1.status}, got ${cmV1.json?.engineVersion}`);

  // 34. Capital Markets company/evidence surfaces on v3 ladders, with the honest limitations note.
  const cmCompany = await request('/api/company/Capital%20Markets');
  check('GET /api/company/Capital Markets -> 200', cmCompany.status === 200, `status ${cmCompany.status}`);
  check('  decision 79.6 / Buy', cmCompany.json?.decision?.composite === 79.6 && cmCompany.json?.decision?.verdict === 'Buy', `got ${cmCompany.json?.decision?.composite}/${cmCompany.json?.decision?.verdict}`);
  check('  calibrationVersion 3.0.0', cmCompany.json?.calibrationVersion === '3.0.0', `got ${cmCompany.json?.calibrationVersion}`);
  check('  verificationNote WITH LIMITATIONS (VR capital-markets-2026-12-22)', cmCompany.json?.verificationNote === 'WITH LIMITATIONS (VR capital-markets-2026-12-22)', `got ${cmCompany.json?.verificationNote}`);

  const cmEvidence = await request('/api/evidence/Capital%20Markets');
  check('GET /api/evidence/Capital Markets -> engineVersion 3.0.0, methodology IES-008 v3.0.0',
    cmEvidence.status === 200 && cmEvidence.json?.evidence?.provenance?.engineVersion === '3.0.0'
      && cmEvidence.json?.evidence?.provenance?.methodologyVersion === 'IES-008 v3.0.0',
    `status ${cmEvidence.status}, got ${cmEvidence.json?.evidence?.provenance?.engineVersion}/${cmEvidence.json?.evidence?.provenance?.methodologyVersion}`);
  check('  evidence compositeScore 79.6', cmEvidence.json?.evidence?.compositeScore === 79.6, `got ${cmEvidence.json?.evidence?.compositeScore}`);

  // 35. Registry listing at apiVersion 3.0 shows capital-markets VERIFIED 3.0.0.
  const cmEntry = listing.json?.engines?.find((e) => e.engineId === 'sector.capital-markets');
  check('GET /api/engines?apiVersion=3.0 -> capital-markets 3.0.0 VERIFIED', cmEntry?.engineVersion === '3.0.0' && cmEntry?.verificationStatus === 'VERIFIED', `got ${cmEntry?.engineVersion}/${cmEntry?.verificationStatus}`);

  // 36. Screener: Capital Markets member at v3.0.0.
  const cmFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Capital Markets' || f?.frame?.sector === 'Capital Markets');
  check('POST /api/screener -> Capital Markets member at engineVersion 3.0.0, conviction 79.6',
    screen.status === 200 && JSON.stringify(cmFrame ?? '').includes('"engineVersion":"3.0.0"') && JSON.stringify(cmFrame ?? '').includes('79.6'),
    `status ${screen.status}, frame: ${JSON.stringify(cmFrame ?? '').slice(0, 300)}`);

  // 37. Healthcare direct dispatch: no apiVersion -> v3.0.0 (per-sector switch 2026-12-24).
  const hcDef = await post('/api/engines/sector.healthcare/execute', {
    engineId: 'sector.healthcare', requestId: 'verify-hc-default', inputs: HEALTHCARE,
  });
  check('healthcare execute (no apiVersion) -> 200', hcDef.status === 200, `status ${hcDef.status}: ${hcDef.text.slice(0, 200)}`);
  check('  engineVersion is 3.0.0', hcDef.json?.engineVersion === '3.0.0', `got ${hcDef.json?.engineVersion}`);
  check('  composite 82.5 / verdict Strong Buy', hcDef.json?.composite === 82.5 && hcDef.json?.verdict === 'Strong Buy', `got ${hcDef.json?.composite}/${hcDef.json?.verdict}`);
  check('  verificationStatus VERIFIED', hcDef.json?.verificationStatus === 'VERIFIED', `got ${hcDef.json?.verificationStatus}`);
  check('  evidenceRef emitted (GDS-09)', /^ev_sector\.healthcare_/.test(String(hcDef.json?.evidenceRef ?? '')), `got ${hcDef.json?.evidenceRef}`);

  const hcV1 = await post('/api/engines/sector.healthcare/execute', {
    apiVersion: '1.0', engineId: 'sector.healthcare', requestId: 'verify-hc-v1', inputs: HEALTHCARE,
  });
  check('healthcare execute (explicit apiVersion 1.0) -> engineVersion 1.0.0', hcV1.status === 200 && hcV1.json?.engineVersion === '1.0.0', `status ${hcV1.status}, got ${hcV1.json?.engineVersion}`);

  // 38. Healthcare company/evidence surfaces on v3 ladders, with the honest limitations note.
  const hcCompany = await request('/api/company/Healthcare');
  check('GET /api/company/Healthcare -> 200', hcCompany.status === 200, `status ${hcCompany.status}`);
  check('  decision 82.5 / Strong Buy', hcCompany.json?.decision?.composite === 82.5 && hcCompany.json?.decision?.verdict === 'Strong Buy', `got ${hcCompany.json?.decision?.composite}/${hcCompany.json?.decision?.verdict}`);
  check('  calibrationVersion 3.0.0', hcCompany.json?.calibrationVersion === '3.0.0', `got ${hcCompany.json?.calibrationVersion}`);
  check('  verificationNote WITH LIMITATIONS (VR healthcare-2026-12-21)', hcCompany.json?.verificationNote === 'WITH LIMITATIONS (VR healthcare-2026-12-21)', `got ${hcCompany.json?.verificationNote}`);

  const hcEvidence = await request('/api/evidence/Healthcare');
  check('GET /api/evidence/Healthcare -> engineVersion 3.0.0, methodology IES-009 v3.0.0',
    hcEvidence.status === 200 && hcEvidence.json?.evidence?.provenance?.engineVersion === '3.0.0'
      && hcEvidence.json?.evidence?.provenance?.methodologyVersion === 'IES-009 v3.0.0',
    `status ${hcEvidence.status}, got ${hcEvidence.json?.evidence?.provenance?.engineVersion}/${hcEvidence.json?.evidence?.provenance?.methodologyVersion}`);
  check('  evidence compositeScore 82.5', hcEvidence.json?.evidence?.compositeScore === 82.5, `got ${hcEvidence.json?.evidence?.compositeScore}`);

  // 39. Registry listing at apiVersion 3.0 shows healthcare VERIFIED 3.0.0.
  const hcEntry = listing.json?.engines?.find((e) => e.engineId === 'sector.healthcare');
  check('GET /api/engines?apiVersion=3.0 -> healthcare 3.0.0 VERIFIED', hcEntry?.engineVersion === '3.0.0' && hcEntry?.verificationStatus === 'VERIFIED', `got ${hcEntry?.engineVersion}/${hcEntry?.verificationStatus}`);

  // 40. Screener: Healthcare member at v3.0.0.
  const hcFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Healthcare' || f?.frame?.sector === 'Healthcare');
  check('POST /api/screener -> Healthcare member at engineVersion 3.0.0, conviction 82.5',
    screen.status === 200 && JSON.stringify(hcFrame ?? '').includes('"engineVersion":"3.0.0"') && JSON.stringify(hcFrame ?? '').includes('82.5'),
    `status ${screen.status}, frame: ${JSON.stringify(hcFrame ?? '').slice(0, 300)}`);

  // 41. Hospitality direct dispatch: no apiVersion -> v3.0.0 (per-sector switch 2026-12-24).
  const hospDef = await post('/api/engines/sector.hospitality/execute', {
    engineId: 'sector.hospitality', requestId: 'verify-hosp-default', inputs: HOSPITALITY,
  });
  check('hospitality execute (no apiVersion) -> 200', hospDef.status === 200, `status ${hospDef.status}: ${hospDef.text.slice(0, 200)}`);
  check('  engineVersion is 3.0.0', hospDef.json?.engineVersion === '3.0.0', `got ${hospDef.json?.engineVersion}`);
  check('  composite 78 / verdict Buy', hospDef.json?.composite === 78 && hospDef.json?.verdict === 'Buy', `got ${hospDef.json?.composite}/${hospDef.json?.verdict}`);
  check('  verificationStatus VERIFIED', hospDef.json?.verificationStatus === 'VERIFIED', `got ${hospDef.json?.verificationStatus}`);
  check('  evidenceRef emitted (GDS-09)', /^ev_sector\.hospitality_/.test(String(hospDef.json?.evidenceRef ?? '')), `got ${hospDef.json?.evidenceRef}`);

  const hospV1 = await post('/api/engines/sector.hospitality/execute', {
    apiVersion: '1.0', engineId: 'sector.hospitality', requestId: 'verify-hosp-v1', inputs: HOSPITALITY,
  });
  check('hospitality execute (explicit apiVersion 1.0) -> engineVersion 1.0.0', hospV1.status === 200 && hospV1.json?.engineVersion === '1.0.0', `status ${hospV1.status}, got ${hospV1.json?.engineVersion}`);

  // 42. Hospitality company/evidence surfaces on v3 ladders, with the honest limitations note.
  const hospCompany = await request('/api/company/Hospitality');
  check('GET /api/company/Hospitality -> 200', hospCompany.status === 200, `status ${hospCompany.status}`);
  check('  decision 78 / Buy', hospCompany.json?.decision?.composite === 78 && hospCompany.json?.decision?.verdict === 'Buy', `got ${hospCompany.json?.decision?.composite}/${hospCompany.json?.decision?.verdict}`);
  check('  calibrationVersion 3.1.0', hospCompany.json?.calibrationVersion === '3.1.0', `got ${hospCompany.json?.calibrationVersion}`);
  check('  verificationNote WITH LIMITATIONS (VR v4 8f98a777…)', hospCompany.json?.verificationNote === 'WITH LIMITATIONS (VR v4 8f98a777…)', `got ${hospCompany.json?.verificationNote}`);

  const hospEvidence = await request('/api/evidence/Hospitality');
  check('GET /api/evidence/Hospitality -> engineVersion 3.0.0, methodology IES-010 v3.0.0',
    hospEvidence.status === 200 && hospEvidence.json?.evidence?.provenance?.engineVersion === '3.0.0'
      && hospEvidence.json?.evidence?.provenance?.methodologyVersion === 'IES-010 v3.0.0',
    `status ${hospEvidence.status}, got ${hospEvidence.json?.evidence?.provenance?.engineVersion}/${hospEvidence.json?.evidence?.provenance?.methodologyVersion}`);
  check('  evidence compositeScore 78', hospEvidence.json?.evidence?.compositeScore === 78, `got ${hospEvidence.json?.evidence?.compositeScore}`);

  // 43. Registry listing at apiVersion 3.0 shows hospitality VERIFIED 3.0.0.
  const hospEntry = listing.json?.engines?.find((e) => e.engineId === 'sector.hospitality');
  check('GET /api/engines?apiVersion=3.0 -> hospitality 3.0.0 VERIFIED', hospEntry?.engineVersion === '3.0.0' && hospEntry?.verificationStatus === 'VERIFIED', `got ${hospEntry?.engineVersion}/${hospEntry?.verificationStatus}`);

  // 44. Screener: Hospitality member at v3.0.0.
  const hospFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Hospitality' || f?.frame?.sector === 'Hospitality');
  check('POST /api/screener -> Hospitality member at engineVersion 3.0.0, conviction 78',
    screen.status === 200 && JSON.stringify(hospFrame ?? '').includes('"engineVersion":"3.0.0"') && JSON.stringify(hospFrame ?? '').includes('78'),
    `status ${screen.status}, frame: ${JSON.stringify(hospFrame ?? '').slice(0, 300)}`);

  // 45. Automobile direct dispatch: no apiVersion -> v3.0.0 (per-sector switch 2026-12-24).
  const autoDef = await post('/api/engines/sector.auto/execute', {
    engineId: 'sector.auto', requestId: 'verify-auto-default', inputs: AUTO_OEM,
  });
  check('auto execute (no apiVersion, governed OEM selector) -> 200', autoDef.status === 200, `status ${autoDef.status}: ${autoDef.text.slice(0, 200)}`);
  check('  engineVersion is 3.0.0', autoDef.json?.engineVersion === '3.0.0', `got ${autoDef.json?.engineVersion}`);
  check('  composite 68.8 / verdict Accumulate', autoDef.json?.composite === 68.8 && autoDef.json?.verdict === 'Accumulate', `got ${autoDef.json?.composite}/${autoDef.json?.verdict}`);
  check('  verificationStatus VERIFIED', autoDef.json?.verificationStatus === 'VERIFIED', `got ${autoDef.json?.verificationStatus}`);
  check('  evidenceRef emitted (GDS-09)', /^ev_sector\.auto_/.test(String(autoDef.json?.evidenceRef ?? '')), `got ${autoDef.json?.evidenceRef}`);

  const autoRaw = await post('/api/engines/sector.auto/execute', {
    engineId: 'sector.auto', requestId: 'verify-auto-raw', inputs: AUTO_RAW,
  });
  check('auto execute (raw baseline, no selector) fails closed selector-missing',
    autoRaw.status === 400 && /selector-missing/.test(String(autoRaw.json?.reason ?? autoRaw.json?.error ?? '')),
    `status ${autoRaw.status}: ${autoRaw.text.slice(0, 160)}`);

  const autoV1 = await post('/api/engines/sector.auto/execute', {
    apiVersion: '1.0', engineId: 'sector.auto', requestId: 'verify-auto-v1', inputs: AUTO_RAW,
  });
  check('auto execute (explicit apiVersion 1.0) -> engineVersion 1.0.0', autoV1.status === 200 && autoV1.json?.engineVersion === '1.0.0', `status ${autoV1.status}, got ${autoV1.json?.engineVersion}`);

  // 46. Automobile company/evidence surfaces on v3 ladders, with the honest limitations note.
  const autoCompany = await request('/api/company/Automobile');
  check('GET /api/company/Automobile -> 200', autoCompany.status === 200, `status ${autoCompany.status}`);
  check('  decision 68.8 / Accumulate', autoCompany.json?.decision?.composite === 68.8 && autoCompany.json?.decision?.verdict === 'Accumulate', `got ${autoCompany.json?.decision?.composite}/${autoCompany.json?.decision?.verdict}`);
  check('  calibrationVersion 3.0.0', autoCompany.json?.calibrationVersion === '3.0.0', `got ${autoCompany.json?.calibrationVersion}`);
  check('  verificationNote WITH LIMITATIONS (VR auto-2026-12-23)', autoCompany.json?.verificationNote === 'WITH LIMITATIONS (VR auto-2026-12-23)', `got ${autoCompany.json?.verificationNote}`);

  const autoEvidence = await request('/api/evidence/Automobile');
  check('GET /api/evidence/Automobile -> engineVersion 3.0.0, methodology IES-017 v3.0.0',
    autoEvidence.status === 200 && autoEvidence.json?.evidence?.provenance?.engineVersion === '3.0.0'
      && autoEvidence.json?.evidence?.provenance?.methodologyVersion === 'IES-017 v3.0.0',
    `status ${autoEvidence.status}, got ${autoEvidence.json?.evidence?.provenance?.engineVersion}/${autoEvidence.json?.evidence?.provenance?.methodologyVersion}`);
  check('  evidence compositeScore 68.8', autoEvidence.json?.evidence?.compositeScore === 68.8, `got ${autoEvidence.json?.evidence?.compositeScore}`);

  // 47. Registry listing at apiVersion 3.0 shows auto VERIFIED 3.0.0.
  const autoEntry = listing.json?.engines?.find((e) => e.engineId === 'sector.auto');
  check('GET /api/engines?apiVersion=3.0 -> auto 3.0.0 VERIFIED', autoEntry?.engineVersion === '3.0.0' && autoEntry?.verificationStatus === 'VERIFIED', `got ${autoEntry?.engineVersion}/${autoEntry?.verificationStatus}`);

  // 48. Screener: Automobile member at v3.0.0.
  const autoFrame = (Array.isArray(frames) ? frames : []).find((f) => f?.sector === 'Automobile' || f?.frame?.sector === 'Automobile');
  check('POST /api/screener -> Automobile member at engineVersion 3.0.0, conviction 68.8',
    screen.status === 200 && JSON.stringify(autoFrame ?? '').includes('"engineVersion":"3.0.0"') && JSON.stringify(autoFrame ?? '').includes('68.8'),
    `status ${screen.status}, frame: ${JSON.stringify(autoFrame ?? '').slice(0, 300)}`);

  console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
  process.exitCode = failures === 0 ? 0 : 1;
}

main()
  .catch((error) => {
    console.error(`FAIL  could not reach the app server at ${BASE}`);
    console.error('Start it first:  cd frontend && npm run server:dev');
    console.error(String(error?.cause ?? error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeFetchDispatcherQuietly();
  });
