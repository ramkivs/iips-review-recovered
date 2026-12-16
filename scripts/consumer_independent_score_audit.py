"""Separate Decimal evaluator for Consumer V3 candidate outputs, not a source-input audit."""
import hashlib,json
from decimal import Decimal,ROUND_HALF_EVEN
from pathlib import Path
from consumer_record_audit_filing_check import H,POOL_PIN,ROOT,get
CAL=ROOT/'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json'
CALPIN='1c74ec38f3f47bb53c1e9f879cc0117be2e0b664624695082e07c6b7c56c6461'
FAMILIES={'ebitdaMargin':'CM-001-ebitda-margin','revenueGrowth':'CM-002-revenue-growth','debtEbitda':'CM-003-leverage',
 'roic':'CM-005-roic','priceContribution':'CM-006-pricing-power','marginResilience':'CM-008-margin-resilience','peRatio':'CM-009-valuation'}
D=lambda n:Decimal(str(n))

def score(metrics,segment,cal):
 # This evaluator is separate from the TypeScript score engine. It consumes the same calibration
 # and candidate inputs, so agreement does not independently validate the source inputs or bands.
 values={}
 for field,fam in FAMILIES.items():
  if field not in metrics:values[field]=None;continue
  v=D(metrics[field]);scores=[]
  for rule in cal['bandScores'][fam]:
   if rule[0]=='lt' and v<D(rule[1]):scores.append(D(rule[2]))
   elif rule[0]=='gt' and v>D(rule[1]):scores.append(D(rule[2]))
   elif rule[0]=='range' and D(rule[1])<=v<=D(rule[2]):scores.append(D(rule[3]))
  if not scores:raise ValueError('No band '+field)
  # Calibration ranges overlap at endpoints; the declared rule ordering is authoritative.
  values[field]=scores[0]
 def mix(pairs):
  a=[(values[k],D(w)) for k,w in pairs if values[k] is not None]
  return None if not a else sum(v*w for v,w in a)/sum(w for _,w in a)
 def round1(v):return v.quantize(Decimal('.1'),rounding=ROUND_HALF_EVEN)
 q=mix([('priceContribution','.4'),('marginResilience','.3')]);p=mix([('ebitdaMargin','.7'),('roic','.3')]);
 named={'quality':q,'growth':values['revenueGrowth'],'risk':values['debtEbitda'],'profitability':p,
        'capital-efficiency':None,'valuation':values['peRatio']}
 pillars={k:Decimal(0) if v is None else round1(v) for k,v in named.items()}
 na=[k for k,v in named.items() if v is None]
 weights={('capital-efficiency' if k=='capitalEfficiency' else k):D(v) for k,v in cal['segments'][segment]['weights'].items()}
 available=[k for k in named if named[k] is not None and weights[k]!=0]
 composite=Decimal(0) if not available else round1(sum(pillars[k]*weights[k] for k in available)/sum(weights[k] for k in available))
 return {'pillars':{('capitalEfficiency' if k=='capital-efficiency' else k):str(v) for k,v in pillars.items()},
         'composite':str(composite),'notApplicable':sorted(na)}

def main():
 pool=get(ROOT,H/'reviews/consumer_asian_capital_pool.review.json',POOL_PIN);cal=get(ROOT,CAL,CALPIN)
 results=[]
 for o in sorted(pool['observations'],key=lambda o:o['recordId']):
  folder=H/'reconstructed-pilot'/f"{o['issuer']}_{o['fiscalYear']}"
  if o['supplement']:
   paths=list(folder.glob('*supplement.json'))
   if len(paths)!=1:raise ValueError('Ambiguous supplement '+o['recordId'])
   path=paths[0];expected=o['supplement']
  elif o['issuer']=='ASIAN_PAINTS':path=folder/'consumer_v3_revenue_revision.json';expected=o['base']
  else:path=folder/'consumer_v3_local_seal.json';expected=o['base']
  artifact=json.loads(path.read_text(encoding='utf-8'))
  if artifact['recordId']!=o['recordId'] or artifact['seal']['recordDigest']!=expected:raise ValueError('Record/seal reference mismatch')
  if any(abs(D(artifact['inputs'][k])-D(v))>D('1e-12') for k,v in o['metrics'].items()):raise ValueError('Input mismatch '+o['recordId'])
  rederived=score(o['metrics'],o['segment'],cal);out=artifact['outputs']
  artifact_rederived=score({k:artifact['inputs'][k] for k in o['metrics']},o['segment'],cal)
  if artifact_rederived!=rederived:raise ValueError('Tiny input difference changes score '+o['recordId'])
  checks={'pillars':{k:D(rederived['pillars'][k])==D(v) for k,v in out['pillars'].items()},
   'composite':D(rederived['composite'])==D(out['composite'])==D(o['composite']),
   'notApplicable':rederived['notApplicable']==sorted(out['notApplicable'])}
  if set(checks['pillars'])!={'quality','growth','risk','profitability','capitalEfficiency','valuation'}:raise ValueError('Unexpected pillar set')
  results.append({'recordId':o['recordId'],'artifact':str(path.relative_to(H)),'checks':checks,
    'matches':all(checks['pillars'].values()) and checks['composite'] and checks['notApplicable']})
 print(json.dumps({'schema':'consumer-independent-score-check/1','status':'OUTPUT_RECOMPUTATION_ONLY',
  'records':len(results),'matching':sum(r['matches'] for r in results),'results':results,
  'fullyAuditedRecords':0,'gateCounted':False,'limitations':['Separate evaluator shares the same calibration and candidate inputs; source terms and classification are not independently established.',
   'This does not establish sample input agreement, scope, no estimates, timing or genuine NA.',
   'Decimal half-even and JavaScript floating-point may differ at boundary values; any discrepancy requires review, not assumed error.',
   'Inputs are compared within 1e-12 and both versions must score identically, avoiding tiny cross-serialization differences.',
   'Input artifact seal references are compared; full reconstruction was performed separately by consumer-record-audit-readiness.']},indent=2))
if __name__=='__main__':main()
