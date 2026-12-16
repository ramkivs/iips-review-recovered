"""Exhaustive read-only 12-of-14 selection feasibility. This is NOT a gate or freeze."""
import hashlib,json,math,sys
from collections import Counter
from itertools import combinations
from pathlib import Path

POOL='ad8bb7faed505a5a7b6192438d2aa2d194227e9468ec0e96b44184fcda2e1cab'
CAPITAL_POOL='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536'
CALIBRATION='1c74ec38f3f47bb53c1e9f879cc0117be2e0b664624695082e07c6b7c56c6461'
FAMILIES={
 'ebitdaMargin':'CM-001-ebitda-margin','revenueGrowth':'CM-002-revenue-growth',
 'debtEbitda':'CM-003-leverage','roic':'CM-005-roic',
 'priceContribution':'CM-006-pricing-power','marginResilience':'CM-008-margin-resilience',
 'peRatio':'CM-009-valuation',
}

def compact_hash(o):return hashlib.sha256(json.dumps(o,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()

def load(poolfile,calfile):
 raw=poolfile.read_bytes()
 digest=hashlib.sha256(raw).hexdigest()
 if digest not in (POOL,CAPITAL_POOL):raise ValueError('Original pinned pool bytes required')
 p=json.loads(raw);
 if digest==POOL and p.get('schema')!='consumer-corrected-pool/1':raise ValueError('Unexpected corrected schema')
 if digest==CAPITAL_POOL and p.get('schema')!='consumer-asian-capital-pool-audit/1':raise ValueError('Unexpected capital schema')
 calraw=calfile.read_bytes();cal=json.loads(calraw)
 if hashlib.sha256(calraw).hexdigest()!=CALIBRATION:raise ValueError('Unexpected Consumer calibration')
 return p,cal

def analyze(p,cal):
 obs=p['observations'];ids=[o['recordId'] for o in obs]
 if len(obs)!=14 or len(set(ids))!=14 or p['gateCounted'] or p.get('sourceInterpretationAudited',False) or p.get('frozen',False):
  raise ValueError('Unexpected source pool state')
 counts=Counter(k for o in obs for k in o['metrics'])
 if set(counts)!=set(FAMILIES) or dict(counts)!=p['counts'] or sum(counts.values()) not in (39,43):raise ValueError('Pool coverage differs')
 if p.get('schema')=='consumer-asian-capital-pool-audit/1' and sum(counts.values())!=43:raise ValueError('Updated pool must have 43 values')
 for o in obs:
  if any(not isinstance(v,(float,int)) or isinstance(v,bool) or not math.isfinite(v) for v in o['metrics'].values()):raise ValueError('Non-finite metric')
 cuts={}
 for key,band in FAMILIES.items():
  rules=cal['bandScores'][band];cuts[key]=sorted({n for r in rules for n in r[1:-1] if isinstance(n,(float,int)) and not isinstance(n,bool)})
 summary=Counter();threshold=Counter();eligible=0;metric_counts=[];required=set(ids);only_two_segments={'retailer','restaurant'}
 # 12 is a counterfactual size used by the current generic frozen-dataset helper;
 # it does not claim that a Consumer-specific executor exists or require selection now.
 for group in combinations(obs,12):
  segments={o['segment'] for o in group};models={o['businessModel'] for o in group};years={o['fiscalYear'] for o in group}
  fam={k for o in group for k in o['metrics']}
  ok=len(segments)>=4 and len(years)>=2 and fam==set(FAMILIES)
  summary[f'{len(segments)} segments, {len(fam)} families, {len(years)} fiscal years']+=1
  if not ok:continue
  eligible+=1;required.intersection_update(o['recordId'] for o in group)
  metric_counts.append(sum(len(o['metrics']) for o in group))
  crossed=[]
  for key in FAMILIES:
   v=[o['metrics'][key] for o in group if key in o['metrics']]
   if any(min(v)<cut<max(v) for cut in cuts[key]):crossed.append(key)
  threshold[','.join(sorted(crossed))]+=1
  if not only_two_segments<=segments or len(models)<2:raise ValueError('Unexpected eligible selection')
 return dict(schema='consumer-selection-feasibility/1',status='COUNTERFACTUAL_ONLY',gateCounted=False,selected=False,
  frozen=False,audited=False,sourcePoolPin=(CAPITAL_POOL if p.get('schema')=='consumer-asian-capital-pool-audit/1' else POOL),calibrationPin=CALIBRATION,sourceObservationCount=len(obs),sourceMetricCount=sum(counts.values()),
  combinationsConsidered=math.comb(len(obs),12),segmentFamilyYearHistogram=dict(sorted(summary.items())),
  combinationsPassingThoseThreeProvisionalFloors=eligible,alwaysPresentInSuchCombinations=sorted(required),
  metricCountRange=[min(metric_counts),max(metric_counts)],crossedFamiliesHistogram=dict(sorted(threshold.items())),
  caveats=['Four segment and business-model labels are provisional, not validated classifications.',
    'This is a hypothetical selection-size analysis, not a Consumer freeze, independent audit, V-09 pass or E-06 evaluation.',
    'Threshold crossings and coverage cannot replace source verification, zero-estimates checks, genuine-NA analysis or the required input audit.',
    'All 14 observations remain preserved. This report selects no records and changes no evidence or state.'])

if __name__=='__main__':
 pool=Path(sys.argv[1]) if len(sys.argv)>1 else Path.home()/'Downloads'/'consumer_corrected_pool.review.json'
 cal=Path(__file__).resolve().parent.parent/'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json'
 print(json.dumps(analyze(*load(pool,cal)),indent=2))
