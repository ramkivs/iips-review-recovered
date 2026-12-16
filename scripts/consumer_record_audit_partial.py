"""Compare a previous, separately extracted numeric trace with one planned record.
Not a full audit: no PDF bytes here and no independent classification, source policy or NA review.
"""
import hashlib,json
from decimal import Decimal,localcontext
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
P=ROOT/'handoff/consumer-e06-2026-12-13'
PIN='ff1eb2077256d004bb8984e8e93e772307b27a1b9294dd5f22328fe74c532f89'
def main():
 raw=(P/'reviews/consumer_source_sample_v2.review.json').read_bytes()
 if hashlib.sha256(raw).hexdigest()!=PIN:raise ValueError('Unexpected previous extraction')
 trace=json.loads(raw);plan=json.loads((P/'consumer-record-audit-readiness.json').read_text())
 pool=json.loads((P/'reviews/consumer_asian_capital_pool.review.json').read_text())
 rid='sector.consumer:AVENUE_SUPERMARTS:2025-03-31'
 if rid not in {r['recordId'] for r in plan['sample']}:raise ValueError('Not sampled')
 r=next(r for r in trace['records'] if r['recordId']==rid);ob=next(r for r in pool['observations'] if r['recordId']==rid)
 if r['status']!='MATCH' or len(r['history'])!=1 or set(ob['metrics'])!={'ebitdaMargin'}:raise ValueError('Unexpected record or scope')
 h=r['history'][0];v=h['current']
 if h['pdfPage']!=196 or h['unit']!='INR_CRORES' or h['sha256']!='f5badec3455877b19c1638a043dae08936bc5f479c5537ab3e296f3d64317019':raise ValueError('Unexpected source')
 with localcontext() as ctx:
  ctx.prec=30
  val=Decimal(100)*(Decimal(v['pbt'])+Decimal(v['finance'])+Decimal(v['da']))/Decimal(v['revenue'])
  delta=abs(val-Decimal(str(ob['metrics']['ebitdaMargin'])))
 if delta>Decimal('0.0000000001'):raise ValueError('Mismatch')
 print(json.dumps({'schema':'consumer-record-audit-partial/1','recordId':rid,'status':'PARTIAL_NUMERIC_REDERIVATION_ONLY',
 'source':{'ref':h['ref'],'sha256':h['sha256'],'pdfPage':h['pdfPage'],'unit':h['unit']},
 'sourceTraceSha256':PIN,'terms':v,'formula':'100 * (pbt + finance + da) / revenue',
 'recomputed':str(val),'candidateValue':ob['metrics']['ebitdaMargin'],'absoluteDelta':str(delta),
 'independentRecordAuditPassed':False,'gateCounted':False,
 'limitations':['Uses a prior independently extracted numeric trace, not a fresh PDF reread; underlying PDF bytes unavailable in Arena.',
 'Does not independently establish classification, filing scope or timing, estimates, citation interpretation, completeness, NA decisions or independent composite evaluation.',
 'One component matching is not a passed record audit.']},indent=2))
if __name__=='__main__':main()
