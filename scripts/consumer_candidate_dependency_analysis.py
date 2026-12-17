"""Pinned, read-only Consumer evidence-dependency analysis, never a selection or gate."""
import copy,json,math
from collections import Counter
from itertools import combinations
from pathlib import Path
from consumer_selection_feasibility import load,FAMILIES

ROOT=Path(__file__).resolve().parent.parent
POOL=ROOT/'handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json'
CAL=ROOT/'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json'

def analyze(pool,cal):
 obs=pool['observations']; ids=[o['recordId'] for o in obs]
 if len(obs)!=14 or len(set(ids))!=14 or pool['gateCounted'] or pool['frozen']:raise ValueError('Unexpected pool state')
 counts=Counter(k for o in obs for k in o['metrics'])
 if dict(counts)!=pool['counts'] or sum(counts.values())!=43 or set(counts)!=set(FAMILIES):raise ValueError('Unexpected pool metrics')
 for o in obs:
  if any(not isinstance(v,(int,float)) or isinstance(v,bool) or not math.isfinite(v) for v in o['metrics'].values()):raise ValueError('Invalid metric')
 sole={k:next(o['recordId'] for o in obs if k in o['metrics']) for k,v in counts.items() if v==1}
 # Do not add observations or mutate pool. This is a coverage sensitivity, not a change to admissibility.
 scenarios={'all_candidate_values':[], 'withhold_peRatio':['peRatio'], 'withhold_priceContribution':['priceContribution'],
            'withhold_both':['peRatio','priceContribution']}
 results={}
 for label,withhold in scenarios.items():
  scenario=[]
  for o in obs:
   r=copy.deepcopy(o);r['metrics']={k:v for k,v in o['metrics'].items() if k not in withhold};scenario.append(r)
  families={k for o in scenario for k in o['metrics']}
  by_size={}
  for size in (12,13,14):
   total=0;passing=0;required=set(ids)
   for group in combinations(scenario,size):
    total+=1
    if (len({x['segment'] for x in group})<4 or len({x['fiscalYear'] for x in group})<2 or
        len({x['businessModel'] for x in group})<2 or {k for x in group for k in x['metrics']}!=set(FAMILIES)):
     continue
    passing+=1;required.intersection_update(x['recordId'] for x in group)
   by_size[str(size)]={'combinations':total,'provisionallyCoveringFamiliesSegmentsYearsModels':passing,
      'recordsInEveryPassingCombination':sorted(required) if passing else []}
  results[label]={'withheldMetrics':withhold,'metricCount':sum(len(o['metrics']) for o in scenario),
   'populatedFamilies':len(families),'missingFamilies':sorted(set(FAMILIES)-families),'selectionSizes':by_size}
 return {'schema':'consumer-candidate-dependencies/1','status':'COUNTERFACTUAL_NOT_GATE_EVIDENCE',
  'sourcePoolSha256':'c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536',
  'calibrationSha256':'1c74ec38f3f47bb53c1e9f879cc0117be2e0b664624695082e07c6b7c56c6461',
  'population':14,'metricValues':43,'solePopulatedFamilyRecords':sole,'scenarios':results,
  'gateCounted':False,'selected':False,'frozen':False,'auditPassed':False,
  'limitations':['Scenario withholding is a sensitivity only, not a determination that a value is inadmissible.',
    'Segment and business-model labels remain provisional; counts do not verify sources, timeliness, genuine NA, zero estimates or independent record audit.',
    'Counts test only the named provisional family, segment, fiscal-year and business-model floors, not all E-06 requirements.',
    'V-09 threshold crossing is an additional requirement and is not satisfied by this analysis.',
    'All 14 observations and their values remain unchanged.']}
if __name__=='__main__':print(json.dumps(analyze(*load(POOL,CAL)),indent=2))
