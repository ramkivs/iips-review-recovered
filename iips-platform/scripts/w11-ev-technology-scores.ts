/**
 * Score the 12 Technology company-years with the unverified v3.0.0 engine and print them next to v1.0.0.
 * Read-only: writes and freezes nothing.
 *
 * Run: cd iips-platform && npx tsx scripts/w11-ev-technology-scores.ts
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { loadTechnologyCalibration } from '../src/sector-engines/technology/calibration/TechnologyCalibration';
import { loadTechnologyCalibrationV3 } from '../src/sector-engines/technology/calibration/TechnologyCalibrationV3';
import { TechnologyDecision } from '../src/sector-engines/technology/decision/TechnologyDecision';
import { TechnologyScoreEngine } from '../src/sector-engines/technology/scoring/TechnologyScoreEngine';
import { TechnologyScoreEngineV3 } from '../src/sector-engines/technology/scoring/TechnologyScoreEngineV3';
import { technologyMetrics, technologyV3Input } from './lib/w11evTechnologyIntake';

const extraction = JSON.parse(
  readFileSync(resolve(__dirname, '../../evidence/real-issuer/W11-EV-TECHNOLOGY-INTAKE/technology-extraction.json'), 'utf8'),
);
const v1 = new TechnologyScoreEngine(loadTechnologyCalibration());
const v1Decision = new TechnologyDecision(loadTechnologyCalibration());
const v3 = new TechnologyScoreEngineV3(loadTechnologyCalibrationV3());

console.log('                      v3.0.0               quality growth risk  profit cash  value | v1.0.0 (same inputs, managed-services as the repo tags Infosys)');
for (const record of extraction.records) {
  const input = technologyV3Input(technologyMetrics(record, extraction.closingPrices));
  const now = v3.score(input);
  const before = v1.score({ ...input, archetype: 'managed-services' } as never, 'it-services', 'managed-services');
  const pillars = Object.values(now.pillars).map((x) => x.toFixed(1).padStart(6)).join('');
  console.log(
    `${record.slotId.slice(5).padEnd(20)} ${now.composite.toFixed(1).padStart(5)} ${now.verdict.padEnd(12)}  ${pillars}  | ` +
      `${before.composite.toFixed(1)} ${v1Decision.decide({ composite: before.composite, subsegment: 'it-services', debtEbitda: input.debtEbitda as number }).verdict}`,
  );
}
