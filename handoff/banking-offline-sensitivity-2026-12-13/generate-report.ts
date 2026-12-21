// Offline sensitivity study only: synthetic one-ratio changes, never a scoring route.
import { BankingScoreEngine } from '../../iips-platform/src/sector-engines/banking/scoring/BankingScoreEngine';
import { HDFC_LOCAL_PILOT, localHdfcQ2Score } from '../hdfc-bank-pilot-2026-12-13/local_hdfc_q2_score';
import { ICICI_LOCAL_PILOT, scoreIcici } from '../icici-bank-pilot-2026-12-13/local_icici_q2_score';

type Pillar = 'profitability' | 'funding-quality' | 'asset-quality' | 'capital-strength';
export const specs = [
  { id:'BM-001', name:'ROA', pillar:'profitability', boundaries:[0.9, 1.2, 1.5, 1.8] },
  { id:'BM-002', name:'ROE', pillar:'profitability', boundaries:[6, 10, 13, 16] },
  { id:'BM-003', name:'NIM', pillar:'profitability', boundaries:[2, 3, 4] },
  { id:'BM-004', name:'CASA', pillar:'funding-quality', boundaries:[25, 35, 45] },
  { id:'BM-005', name:'GNPA', pillar:'asset-quality', boundaries:[1, 2, 3, 5] },
  { id:'BM-006', name:'NNPA', pillar:'asset-quality', boundaries:[0.5, 1, 1.5, 2.5] },
  { id:'BM-014', name:'CET1', pillar:'capital-strength', boundaries:[9, 11, 13] },
  { id:'BM-015', name:'Total CAR', pillar:'capital-strength', boundaries:[11, 13, 15] },
] as const satisfies readonly {id:string; name:string; pillar:Pillar; boundaries:readonly number[]}[];
const engine = new BankingScoreEngine();
const values = (ratios: readonly {id:string;value:number}[]) => Object.fromEntries(ratios.map(r=>[r.id,r.value]));
const baselines = [
  { name:'HDFC', values:values(HDFC_LOCAL_PILOT.ratios), official:localHdfcQ2Score(HDFC_LOCAL_PILOT) },
  { name:'ICICI', values:values(ICICI_LOCAL_PILOT.ratios), official:scoreIcici() },
];
const f = (n:number) => n.toFixed(1);
const p = (n:number) => n.toFixed(3);
const signed = (n:number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}`;
const delta = (after:number, before:number) => Math.round((after-before)*10)/10;

/** Score one metric in isolation. The frozen engine assigns that sole input 100%
 * of its pillar, exposing its own band score rather than a pillar contribution. */
export function bandScore(id:string, value:number, pillar:Pillar):number {
  return engine.score({[id]:value}).pillars[pillar];
}
export function generateReport():string {
  for (const b of baselines) {
    const reproduced = engine.score(b.values);
    if (JSON.stringify(reproduced.pillars) !== JSON.stringify(b.official.pillars) || reproduced.composite !== b.official.composite) throw Error(`Baseline mismatch for ${b.name}`);
  }
  const lines = [
    '# Offline Banking pilot — frozen-band sensitivity', '',
    '**Historical provisional only:** standalone Q2 FY27, as of 13 December 2026 EOD IST. Not W10/W11, a current score, forecast, investment recommendation or threshold validation.', '',
    'Quarterly use of the frozen bands is **UNVALIDATED_FOR_INTERIM**. Fixed reported values are used as-is: no added annualisation. Growth, operating efficiency and valuation remain neutral 50, not measured.', '',
    'ICICI ROE annualisation is unconfirmed; its NIM denominator is user-attested. ICICI GNPA/NNPA use customer assets, so peer comparisons with HDFC advances-based ratios are caveated. Manual associations do not establish identity. HDFC CASA availability by cutoff and issuer conventions remain uncertain.', '',
    '## Reported inputs and band scores', '',
    'The band score is the frozen engine score for each ratio, not its standalone contribution to the composite. Profitability combines ROA/ROE/NIM at 40%/30%/30%; asset quality averages GNPA/NNPA; funding uses CASA; capital averages CET1/total CAR.', '',
    '| Ratio | HDFC input % | HDFC band | ICICI input % | ICICI band | Pillar |', '|---|---:|---:|---:|---:|---|',
  ];
  for (const spec of specs) lines.push(`| ${spec.name} (${spec.id}) | ${baselines[0]!.values[spec.id]} | ${bandScore(spec.id,baselines[0]!.values[spec.id]!,spec.pillar)} | ${baselines[1]!.values[spec.id]} | ${bandScore(spec.id,baselines[1]!.values[spec.id]!,spec.pillar)} | ${spec.pillar} |`);
  lines.push('', '| Pillar / composite | HDFC | ICICI |', '|---|---:|---:|');
  for (const k of ['asset-quality','profitability','funding-quality','capital-strength','growth','operating-efficiency','valuation'] as const) lines.push(`| ${k} | ${f(baselines[0]!.official.pillars[k])} | ${f(baselines[1]!.official.pillars[k])} |`);
  lines.push(`| **Composite** | **${f(baselines[0]!.official.composite)}** | **${f(baselines[1]!.official.composite)}** |`, '',
    '## Synthetic one-ratio boundary probes', '',
    'Each row replaces only the named ratio, holding all seven other inputs fixed at the named bank’s actual snapshot. Values immediately below, exactly at, and immediately above each boundary use 0.001 percentage point spacing; these are fictional probes, not observations or expected changes. Each cell is the **resulting rounded composite**, with the change from that bank’s rounded baseline in parentheses. Changes include engine rounding. Boundary equality is evaluated separately because inclusive rules differ.', '',
    '| Ratio | Boundary % | HDFC below / at / above | ICICI below / at / above |', '|---|---:|---|---|');
  for(const spec of specs) for(const boundary of spec.boundaries) {
    const points=[boundary-0.001,boundary,boundary+0.001].map(v=>Number(v.toFixed(3)));
    // Fail rather than silently claiming complete boundaries if engine tables drift.
    if (bandScore(spec.id,points[0]!,spec.pillar) === bandScore(spec.id,points[2]!,spec.pillar)) throw Error(`Boundary no longer changes band: ${spec.id} ${boundary}`);
    const format=(b:typeof baselines[number])=>points.map(v=>{
      const score=engine.score({...b.values,[spec.id]:v}).composite;
      return `${f(score)} (${signed(delta(score,b.official.composite))})`;
    }).join(' / ');
    lines.push(`| ${spec.name} (${spec.id}) | ${p(boundary)} | ${format(baselines[0]!)} | ${format(baselines[1]!)} |`);
  }
  lines.push('', '## Interpretation limits', '',
    '- These probes reveal discrete engine mechanics, not sensitivity to actual future changes, uncertainty ranges, source accuracy, or a risk forecast.',
    '- Differences between the two banks are not a like-for-like ranking: input conventions and availability differ, and the NPA denominators are not directly equivalent.',
    '- Two banks and synthetic examples cannot validate quarterly thresholds. No threshold, source value, identity, holding or existing snapshot is modified.', '',
    'Reproduce from the repository root: `iips-platform/node_modules/.bin/tsx handoff/banking-offline-sensitivity-2026-12-13/generate-report.ts`.', '');
  return lines.join('\n');
}
if (require.main === module) {
  if (process.argv.length !== 2) { console.error('No arguments are accepted.'); process.exitCode=1; }
  else process.stdout.write(generateReport());
}
