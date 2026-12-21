// Generate fixed, holding-free client data; no portfolio or network access.
import { BankingScoreEngine } from '../../iips-platform/src/sector-engines/banking/scoring/BankingScoreEngine';
import { HDFC_LOCAL_PILOT, localHdfcQ2Score } from '../hdfc-bank-pilot-2026-12-13/local_hdfc_q2_score';
import { ICICI_LOCAL_PILOT, scoreIcici } from '../icici-bank-pilot-2026-12-13/local_icici_q2_score';
import { bandScore, specs } from './generate-report';

export function makePanelSensitivity() {
  const engine = new BankingScoreEngine();
  const banks = [
    { key:'hdfc', isin:'INE040A01034', ratios:HDFC_LOCAL_PILOT.ratios, baseline:localHdfcQ2Score(HDFC_LOCAL_PILOT).composite },
    { key:'icici', isin:ICICI_LOCAL_PILOT.isin, ratios:ICICI_LOCAL_PILOT.ratios, baseline:scoreIcici().composite },
  ];
  return {
    schema:'personal-banking-sensitivity-v1', asOfEod:'2026-12-13', thresholdStatus:'UNVALIDATED_FOR_INTERIM',
    note:'Synthetic single-ratio probes; not predictions or observations. 0.001 percentage point below and above the nearest band boundary.',
    banks:banks.map(bank => {
      const values:Record<string,number> = Object.fromEntries(bank.ratios.map(r=>[r.id,r.value]));
      if (engine.score(values).composite !== bank.baseline) throw new Error(`Snapshot mismatch: ${bank.key}`);
      return { key:bank.key, isin:bank.isin, baseline:bank.baseline,
        metrics:specs.map(spec=>{
          const current=values[spec.id];
          if (!Number.isFinite(current)) throw new Error(`Missing ${spec.id}`);
          const boundary=[...spec.boundaries].sort((a,b)=>Math.abs(current-a)-Math.abs(current-b)||a-b)[0]!;
          const probes=[boundary-0.001,boundary,boundary+0.001].map(n=>Number(n.toFixed(3)));
          return { id:spec.id, name:spec.name, pillar:spec.pillar, current,
            band:bandScore(spec.id,current,spec.pillar), boundary,
            below:engine.score({...values,[spec.id]:probes[0]!}).composite,
            at:engine.score({...values,[spec.id]:probes[1]!}).composite,
            above:engine.score({...values,[spec.id]:probes[2]!}).composite,
          };
        }) };
    }),
  };
}
if (require.main === module) process.stdout.write(JSON.stringify(makePanelSensitivity(), null, 2)+'\n');
