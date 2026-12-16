"""Independently compare Asian Paints sample revenue leaves to its bound candidate bridge.

Only the three cited Asian P&L PDF pages are read. FY22 is the FY23 comparative.
Does not run population arithmetic, change candidate, gate, or freeze state.
"""
import hashlib,json
from decimal import Decimal
from consumer_lookback_sample_audit import H,I,P,pinned,pdf,pair,need,C
BASE='lookback-working-candidate/ASIAN_PAINTS_FY2024-25/base.json'
BASE_SHA='21c4b1ee314fd96c746efe5647a92c1c1d39874773f30f8074d5fce4f32ca6d0'
RID='sector.consumer:ASIAN_PAINTS:2025-03-31'
SPECS=[('FY2022-23',191,'23A',[('2022','prior',1),('2023','current',0)]),('FY2023-24',210,'22A',[('2024','current',0)]),('FY2024-25',223,'22A',[('2025','current',0)])]
FIELDS=[('product_sales','products',r'Revenue from Sale of Products'),('service_sales','services',r'Revenue from Sale of Services'),('other_operating_revenue','otherOperating',r'Other Operating Revenue')]
def build(candidate,base,inv,reader=pdf):
 recs=[r for r in candidate['observations'] if r['recordId']==RID]
 if len(recs)!=1 or RID not in [r['recordId'] for r in candidate['sample']]:raise ValueError('Unexpected sample record')
 if recs[0]['base']!=base['seal']['recordDigest'] or base['recordId']!=RID:raise ValueError('Candidate/base binding mismatch')
 periods={p['periodEnd'][:4]:p for p in base['lookbackBasis']['periods']}
 checks=[]
 for fy,page,note,years in SPECS:
  text,ref=reader(inv,'docs/ASIAN_PAINTS/'+fy+'/ANNUAL_REPORT/',page,'left')
  need(text,'consolidated statement of profit and loss')
  sources=[s for s in base['sources'] if s['fiscalYear']==fy]
  if len(sources)!=1 or sources[0]['sha256']!=ref['sha256'] or sources[0]['pdfPage']!=page:raise ValueError('Candidate source mismatch '+fy)
  src=sources[0]; extracted={key:pair(text,pattern+r'\s+'+note) for key,_,pattern in FIELDS}
  for year,column,index in years:
   bridge=src['bridge'][column];period=periods[year]
   if period['source']['sha256']!=ref['sha256'] or period['source']['pdfPage']!=page:raise ValueError('Period source mismatch '+year)
   if sum(Decimal(bridge[b]) for _,b,_ in FIELDS)!=Decimal(period['terms']['revenue']):raise ValueError('Candidate bridge does not reconcile to used revenue '+year)
   for key,b,label in FIELDS:
    actual=extracted[key][index];expected=Decimal(bridge[b]);difference=actual-expected
    if difference!=0:raise ValueError('Leaf disagreement '+year+':'+key)
    checks.append({'recordId':RID,'inventoryKey':year+':'+key,'candidateRawValue':str(expected),'sourceRawValue':str(actual),
     'difference':str(difference),'status':'MATCH','unit':'INR_CRORES',
     'candidateArtifact':BASE,'candidateJsonPath':'sources['+fy+'].bridge.'+column+'.'+b,
     'source':{**ref,'note':note,'row':label.replace('\\',''),'column':'comparative FY22' if index else 'current FY'+year[-2:]}})
 if len(checks)!=12 or len({x['inventoryKey'] for x in checks})!=12:raise ValueError('Unexpected leaf count')
 return {'schema':'consumer-sample-leaf-audit/1','status':'INDIVIDUAL_SOURCE_TERMS_MATCH_NOT_RECORD_ADMISSION',
  'candidateDigest':candidate['candidateDigest'],'candidateBaseSha256':BASE_SHA,'evidenceCommit':C,
  'checks':checks,'leafCount':len(checks),'matchedLeafCount':len(checks),'frozen':False,'gateCounted':False,
  'limitations':['The base stores both revenue subtotal and bridge components. The bridge is bound to the candidate and its sum is checked against the revenue used in the resilience derivation.',
   'FY22 is the FY23 filing comparative. Matching raw terms does not establish filing timing, full record audit or zero estimates.']}
def main():
 candidate=pinned(H/'lookback-working-candidate/consumer_lookback_candidate.json',P);base=pinned(H/BASE,BASE_SHA);inv=pinned(H/'consumer-source-inventory.json',I)
 print(json.dumps(build(candidate,base,inv),indent=2))
if __name__=='__main__':main()
