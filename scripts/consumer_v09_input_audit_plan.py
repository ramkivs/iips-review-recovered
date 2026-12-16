"""Deterministic audit preparation over current 43-metric pool; no audit claim or gate changes."""
import hashlib,json,math
from collections import Counter
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
POOL=ROOT/'handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json'
PIN='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536'
CAL=ROOT/'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json'
CALPIN='1c74ec38f3f47bb53c1e9f879cc0117be2e0b664624695082e07c6b7c56c6461'
FAMILIES={'ebitdaMargin','revenueGrowth','roic','debtEbitda','priceContribution','marginResilience','peRatio'}

def plan(pool,cal):
    if len(pool['observations'])!=14 or pool.get('gateCounted') is not False or pool.get('frozen') is not False:raise ValueError('Unexpected pool status')
    rows=[]
    for o in pool['observations']:
        for field,value in o['metrics'].items():
            key=o['recordId']+'|'+field
            rows.append({'recordId':o['recordId'],'issuer':o['issuer'],'fiscalYear':o['fiscalYear'],
                         'field':field,'expectedLocalValue':value,'baseSeal':o['base'],
                         'supplementSeal':o['supplement'],
                         'rank':hashlib.sha256(('consumer-v09-audit-plan/1|'+PIN+'|'+key).encode()).hexdigest()})
    if len(rows)!=43 or {r['field'] for r in rows}!=FAMILIES:raise ValueError('Unexpected pool metrics')
    rows.sort(key=lambda r:(r['rank'],r['recordId'],r['field']))
    chosen=[]
    # Cover each currently populated family, then fill by the same pseudorandom hash ordering.
    for family in sorted(FAMILIES): chosen.append(next(r for r in rows if r['field']==family))
    taken={(r['recordId'],r['field']) for r in chosen};target=math.ceil(len(rows)*0.20)
    for r in rows:
        if len(chosen)>=target:break
        if (r['recordId'],r['field']) not in taken:
            chosen.append(r);taken.add((r['recordId'],r['field']))
    chosen.sort(key=lambda r:(r['recordId'],r['field']))
    for row in chosen: row.update(auditStatus='NOT_STARTED',independentlyRederived=None,agreement=None)
    return {'schema':'consumer-v09-input-audit-plan/1','status':'EXPLORATORY_PREPARATION_NOT_AUDIT',
            'poolSha256':PIN,'calibrationSha256':CALPIN,'poolObservations':14,'populationEngineMetricInputs':len(rows),
            'sampleSize':len(chosen),'samplePercent':100*len(chosen)/len(rows),'sampledValuesReDerived':0,
            'auditedInputPercent':0,'agreementPercent':None,'selectionFrozen':False,'gateCounted':False,
            'basis':'One hash-ranked input from each family, then remaining lowest hashes until ceil(20% of 43). Not an endorsement of record selection.',
            'limitations':['Population counts engine metric values, not underlying source terms. All source terms for each derived sample must be independently reread and checked.',
              'No final Consumer selection or freeze exists. If pool, observations, or metric inputs change, rebuild the population and precommit a new sample.',
              'This independent method is a proposed Consumer-specific plan; the existing audit implementation is Hospitality-specific and cannot be represented as this audit.',
              'Hashes and numerical replay alone do not independently establish the correctness of PDF extraction or source interpretation.',
              'No independent re-derivation has been performed by this plan.'],
            'sample':chosen}

def main():
    raw=POOL.read_bytes();cal=CAL.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=PIN or hashlib.sha256(cal).hexdigest()!=CALPIN:raise ValueError('Pinned pool or calibration differs')
    print(json.dumps(plan(json.loads(raw),json.loads(cal)),indent=2))
if __name__=='__main__':main()
