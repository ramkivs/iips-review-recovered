/** Local-only Banking V3 candidate. Pure computation: no network, registry or dispatch. */
export const BANKING_V3_FIELDS = ['roa','roe','nim','casa','gnpa','nnpa','cet1','car','growth','efficiency','bookValuePerShare','marketClose'] as const;
export type BankingV3Field = typeof BANKING_V3_FIELDS[number];
export type BankingV3Values = Readonly<Record<BankingV3Field, number | null>>;
export type BankingV3Issuer = 'AU_SFB' | 'HDFC_Bank' | 'ICICI_Bank' | 'SBI';
export type BankingV3Quarter = string;
/** Quarter identifiers are labels, not inferred publication or capture dates. */
export function isBankingV3Quarter(value: unknown): value is BankingV3Quarter { return typeof value === 'string' && /^Q[1-4]FY[0-9]{2}$/.test(value); }
export interface BankingV3Capture {
  readonly sourceRef: string;
  readonly retrievedLater: boolean | null;
  readonly capturePrecision: 'TIMESTAMP' | 'DATE' | 'UNKNOWN';
  readonly captureTimestamp: string | null;
  readonly captureDate: string | null;
}
export interface BankingV3Input {
  readonly issuer: BankingV3Issuer;
  readonly quarter: BankingV3Quarter;
  readonly values: BankingV3Values;
  readonly maskReasons: Partial<Readonly<Record<BankingV3Field, string>>>;
  readonly nimBasis: 'IEA' | 'WHOLE_BANK' | 'ISSUER_REPORTED' | null;
  readonly sourceCaptures: readonly BankingV3Capture[];
}
type ScoredField = Exclude<BankingV3Field, 'bookValuePerShare' | 'marketClose'>;
type Pillar = 'profitability' | 'funding' | 'asset-quality' | 'capital-strength' | 'growth' | 'operating-efficiency' | 'valuation';
const BOUNDS: Readonly<Record<ScoredField, readonly [number, number, boolean]>> = {
  roa:[0,3,false], roe:[0,25,false], nim:[0,8,false], casa:[0,60,false],
  gnpa:[0,10,true], nnpa:[0,5,true], cet1:[0,25,false], car:[0,30,false],
  growth:[0,40,false], efficiency:[0,100,true],
};
const PILLARS: Readonly<Record<Exclude<Pillar, 'valuation'>, { readonly fields: readonly ScoredField[]; readonly weight: number }>> = {
  profitability:{fields:['roa','roe','nim'],weight:20}, funding:{fields:['casa'],weight:10},
  'asset-quality':{fields:['gnpa','nnpa'],weight:15}, 'capital-strength':{fields:['cet1','car'],weight:15},
  growth:{fields:['growth'],weight:15}, 'operating-efficiency':{fields:['efficiency'],weight:10},
};
export interface BankingV3Result {
  readonly state: 'COMPLETED' | 'WITHHELD';
  readonly composite: number | null;
  readonly pillars: Readonly<Record<Pillar, number | null>>;
  readonly notApplicable: readonly string[];
  readonly componentScores: Partial<Readonly<Record<ScoredField, number>>>;
  readonly effectiveWeights: Partial<Readonly<Record<ScoredField, number>>>;
  readonly maskedCells: readonly { readonly field: BankingV3Field; readonly reason: string }[];
  readonly metadata: {
    readonly engineId: 'sector.banking'; readonly engineVersion: 'RESEARCH_V02_PROVISIONAL';
    readonly calibration: 'DRAFT_UNVERIFIED'; readonly certificationStatus: 'PROVISIONAL_WAIVED';
    readonly routingEligibility: 'SHADOW_ONLY'; readonly liveQualified: false; readonly phase2Admitted: false;
    readonly valuation: 'WITHHELD'; readonly waiver: 'AU_Q3_COVERAGE_WAIVER' | null;
    readonly caveats: readonly string[]; readonly sourceCaptures: readonly BankingV3Capture[];
    readonly interpretation: 'ENGINEERING_ONLY_NOT_AN_INVESTMENT_SIGNAL';
  };
}
function roundEven(value: number): number {
  const scaled = value * 100; const floor = Math.floor(scaled); const frac = scaled - floor;
  if (Math.abs(frac - 0.5) < 1e-10) return (floor % 2 === 0 ? floor : floor + 1) / 100;
  return Math.round(scaled) / 100;
}
function validDate(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const ms=Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10)===day;
}
export function validateCapture(c: BankingV3Capture): void {
  if (!c || typeof c.sourceRef !== 'string' || !c.sourceRef.trim() || ![true,false,null].includes(c.retrievedLater)) throw new Error('Invalid source capture');
  if (c.capturePrecision === 'TIMESTAMP') {
    if (typeof c.captureTimestamp !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(c.captureTimestamp) || !Number.isFinite(Date.parse(c.captureTimestamp)) || !validDate(c.captureTimestamp.slice(0,10))) throw new Error('Capture timestamp requires a valid explicit offset');
    if (c.captureDate !== null && c.captureDate !== c.captureTimestamp.slice(0,10)) throw new Error('Capture date disagrees with timestamp');
  } else if (c.capturePrecision === 'DATE') {
    if (c.captureTimestamp !== null || typeof c.captureDate !== 'string' || !validDate(c.captureDate)) throw new Error('Invalid date-only capture');
  } else if (c.capturePrecision !== 'UNKNOWN' || c.captureTimestamp !== null || c.captureDate !== null) throw new Error('Invalid capture precision');
}
export function scoreBankingV3Local(input: BankingV3Input): BankingV3Result {
  if (!input || !['AU_SFB','HDFC_Bank','ICICI_Bank','SBI'].includes(input.issuer) || !isBankingV3Quarter(input.quarter) || !input.values || !input.maskReasons || !Array.isArray(input.sourceCaptures)) throw new Error('Invalid Banking V3 input');
  if (Object.keys(input.values).length !== BANKING_V3_FIELDS.length || Object.keys(input.values).some(k=>!(BANKING_V3_FIELDS as readonly string[]).includes(k))) throw new Error('Exactly 12 metric fields are required');
  const masked: {field:BankingV3Field;reason:string}[] = []; const present = new Set<BankingV3Field>();
  for (const field of BANKING_V3_FIELDS) {
    const n = input.values[field];
    if (n === null) {
      const reason = input.maskReasons[field]; if (typeof reason !== 'string' || !reason.trim()) throw new Error(`Mask reason required: ${field}`);
      masked.push({field,reason:reason.trim()});
    } else if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || ((field === 'marketClose' || field === 'bookValuePerShare') && n === 0)) throw new Error(`Invalid input: ${field}`);
    else present.add(field);
  }
  if (Object.keys(input.maskReasons).some(k => !(BANKING_V3_FIELDS as readonly string[]).includes(k) || input.values[k as BankingV3Field] !== null)) throw new Error('Mask reasons must refer only to masked inputs');
  input.sourceCaptures.forEach(validateCapture);
  const v=input.values;
  if (v.gnpa !== null && v.nnpa !== null && v.nnpa > v.gnpa) throw new Error('NNPA exceeds GNPA');
  if (v.car !== null && v.cet1 !== null && v.cet1 > v.car) throw new Error('CET1 exceeds CAR');
  if (v.nim !== null && input.issuer === 'HDFC_Bank' && input.nimBasis !== 'IEA') throw new Error('HDFC NIM must use the interest-earning-assets basis');
  if (v.nim !== null && input.issuer === 'SBI' && input.nimBasis !== 'WHOLE_BANK') throw new Error('SBI NIM must use the whole-bank basis');
  if (v.nim !== null && input.issuer !== 'SBI' && input.issuer !== 'HDFC_Bank' && input.nimBasis !== 'ISSUER_REPORTED') throw new Error('Issuer NIM basis must be explicit');
  if (input.issuer === 'SBI' && input.quarter === 'Q3FY26' && v.nim !== null && v.nim !== 2.99) throw new Error('SBI Q3 research policy selects 2.99%; later comparative 2.98% is retained as a caveat');
  const rawPillars = Object.entries(PILLARS).filter(([,p])=>p.fields.some(f=>present.has(f))).map(([name])=>name);
  if (present.has('bookValuePerShare') && present.has('marketClose')) rawPillars.push('valuation');
  const core = ['roa','gnpa','nnpa','marketClose'].every(f=>present.has(f as BankingV3Field)) && (present.has('cet1') || present.has('car'));
  const standard = present.size >= 10 && rawPillars.length >= 6 && core;
  const waiver = input.issuer==='AU_SFB' && input.quarter==='Q3FY26' && present.size>=10 && !present.has('casa') && !present.has('growth') && core && rawPillars.length===5 && ['profitability','asset-quality','capital-strength','operating-efficiency','valuation'].every(p=>rawPillars.includes(p));
  const pillars: Record<Pillar, number | null> = {profitability:null,funding:null,'asset-quality':null,'capital-strength':null,growth:null,'operating-efficiency':null,valuation:null};
  const componentScores: Partial<Record<ScoredField,number>> = {}; const effectiveWeights: Partial<Record<ScoredField,number>> = {};
  const active = Object.entries(PILLARS).filter(([,p])=>p.fields.some(f=>present.has(f))); const totalWeight=active.reduce((n,[,p])=>n+p.weight,0); let composite=0;
  for (const [name,p] of active) {
    const fields=p.fields.filter(f=>present.has(f)); let sum=0;
    for (const f of fields) { const [lo,hi,invert]=BOUNDS[f]; let x=Math.max(0,Math.min(1,((v[f] as number)-lo)/(hi-lo))); if (invert) x=1-x; const s=x*100; componentScores[f]=s; effectiveWeights[f]=p.weight/totalWeight/fields.length; sum+=s; composite+=s*effectiveWeights[f]!; }
    pillars[name as Exclude<Pillar,'valuation'>]=roundEven(sum/fields.length);
  }
  const caveats=['Unverified source leads and arbitrary draft calibration; not an investment signal.','Valuation is excluded: reported BVPS and post-publication price provenance are not established.'];
  if (input.issuer==='HDFC_Bank') caveats.push('HDFC_NIM_DENOMINATOR_NOTE: interest-earning-assets NIM is distinct from total-assets NIM; issuer precision retained.');
  if (input.issuer==='SBI' && input.quarter==='Q3FY26' && v.nim!==null) caveats.push('SBI_Q3_NIM_1BP_FLAG: original Q3 whole-bank 2.99%; later comparative 2.98%.');
  if (waiver) caveats.push('AU_Q3_COVERAGE_WAIVER: CASA and growth remain masked; review-only.');
  if (!input.sourceCaptures.length) caveats.push('Source capture provenance was not supplied.');
  return {state:standard||waiver?'COMPLETED':'WITHHELD',composite:standard||waiver?roundEven(composite):null,pillars,notApplicable:(Object.keys(pillars) as Pillar[]).filter(p=>pillars[p]===null),componentScores,effectiveWeights,maskedCells:masked,metadata:{engineId:'sector.banking',engineVersion:'RESEARCH_V02_PROVISIONAL',calibration:'DRAFT_UNVERIFIED',certificationStatus:'PROVISIONAL_WAIVED',routingEligibility:'SHADOW_ONLY',liveQualified:false,phase2Admitted:false,valuation:'WITHHELD',waiver:waiver?'AU_Q3_COVERAGE_WAIVER':null,caveats,sourceCaptures:input.sourceCaptures.map(c=>({...c})),interpretation:'ENGINEERING_ONLY_NOT_AN_INVESTMENT_SIGNAL'}};
}
