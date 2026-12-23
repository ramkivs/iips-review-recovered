/** Scores the 12 Auto company-years with the v3 engine. Run: npx tsx scripts/auto-scores.ts */
import { readFileSync } from 'node:fs';
import { loadAutoCalibrationV3 } from '../src/sector-engines/auto/calibration/AutoCalibrationV3';
import { AutoScoreEngineV3 } from '../src/sector-engines/auto/scoring/AutoScoreEngineV3';

const file = new URL('../../evidence/real-issuer/W11-EV-AUTO-INTAKE/auto-inputs.json', import.meta.url);
const rows = JSON.parse(readFileSync(file, 'utf8'));
const engine = new AutoScoreEngineV3(loadAutoCalibrationV3());

console.table(
  rows.map(({ company, fiscalYear, ...fields }: any) => {
    const { composite, pillars } = engine.score({ ...fields, subSegment: 'oem' } as never);
    return { company, fiscalYear, score: composite, ...pillars };
  }),
);
