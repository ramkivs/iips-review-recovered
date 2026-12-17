"""Arithmetic preflight of exploratory V-09 sample. NOT an independent PDF audit."""
import hashlib,json
from decimal import Decimal, localcontext
from pathlib import Path
from consumer_v09_input_audit_plan import PIN,POOL,CAL,CALPIN,plan
ROOT=Path(__file__).resolve().parent.parent
BRIDGE=ROOT/'handoff/consumer-e06-2026-12-13/reviews/consumer_asian_bridge.review.json'
# Raw-byte pin fixed by local verification of the previously uploaded source trace.
BRIDGE_PIN='5e36c280906f6d511adb080c97455cb9325671ee63646071fa86d7fec9f39184'

def readpin(path,pin):
 raw=path.read_bytes()
 if hashlib.sha256(raw).hexdigest()!=pin: raise ValueError('Pinned bytes differ: '+path.name)
 return json.loads(raw)

def main():
 pool=readpin(POOL,PIN);cal=readpin(CAL,CALPIN);sample=plan(pool,cal);bridge=readpin(BRIDGE,BRIDGE_PIN)
 hist={r['fiscalYear']:r for r in bridge['history']};checks=[]
 for fy,prior in [('FY2024-25','FY2023-24'),('FY2025-26','FY2024-25')]:
  obs=next(r for r in sample['sample'] if r['issuer']=='ASIAN_PAINTS' and r['fiscalYear']==fy and r['field']=='revenueGrowth')
  cur=hist[fy]['current'];p=hist[prior]['current'];cp=hist[fy]['prior']
  def rev(r):
   val=sum(Decimal(r[k]) for k in ['products','services','otherOperating'])
   if val != Decimal(r['revenue']) or val != Decimal(r['totalIncome'])-Decimal(r['otherIncome']):raise ValueError('Income bridge mismatch')
   return val
  current=rev(cur);previous=rev(p)
  if rev(cp)!=previous:raise ValueError('Comparative mismatch')
  with localcontext() as ctx:
   ctx.prec=30;result=Decimal(100)*(current-previous)/previous
  delta=abs(result-Decimal(str(obs['expectedLocalValue'])))
  if delta>Decimal('0.0000000001'):raise ValueError('Pool arithmetic disagrees')
  checks.append({'recordId':obs['recordId'],'field':'revenueGrowth','sourceRefs':[hist[prior]['ref'],hist[fy]['ref']],
    'revenuePrior':str(previous),'revenueCurrent':str(current),'recomputedPct':str(result),'delta':str(delta),
    'result':'ARITHMETIC_MATCH_ONLY','independentPdfReread':False})
 print(json.dumps({'schema':'consumer-v09-preflight/1','status':'NOT_AN_INDEPENDENT_AUDIT','samplePopulation':43,
  'plannedSampleSize':9,'checks':checks,'inputsIndependentlyAudited':0,'auditSamplePercent':0,
  'agreementPercent':None,'gateCounted':False,'limitations':['The trace is the source used to construct corrected local evidence, not an independent reread.',
   'No new source bytes, accounting interpretation, classification, remaining seven planned input values or full underlying input population have been audited.']},indent=2))
if __name__=='__main__':main()
