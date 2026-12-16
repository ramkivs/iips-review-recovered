"""Reconcile existing source leads and BSE identities for the two rare Consumer segments.
Source leads are not source interpretation, issuer classification or an independent audit.
"""
import csv,hashlib,io,json
from decimal import Decimal
from consumer_record_audit_filing_check import ROOT,H,POOL_PIN,get

PINS={
 'identity':'cdda4587b81a67776cccc2274469823ab9257e420958053c478574d1d5297b66',
 'scan':'5e0998c37fdaaaf5ba878cd3df20d19dd6bd3cc3b59f511128241480248e4540',
 'segments':'66862ddf226470c33bbaef57b60d6e65d0f9aea115512fbb3adbccd23121c553',
 'sample':'ff1eb2077256d004bb8984e8e93e772307b27a1b9294dd5f22328fe74c532f89',
 'bse':'137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99',
 'jubilantScope':'ea89e234ecfd8055903c613059fbc4104fa2219d356632e4f6054505d43e366c',
 'audit':'d975eb5dae1542a2c3612795382c810aee6356487decf542304b906ec8af81ca',
}
TARGETS={
 'AVENUE_SUPERMARTS':{'isin':'INE192R01011','cin':'L51900MH2000PLC126473','code':'540376','ticker':'DMART','segment':'retailer','page':201,'category':'retail'},
 'JUBILANT_FOODWORKS':{'isin':'INE797F01020','cin':'L74899UP1995PLC043677','code':'533155','ticker':'JUBLFOOD','segment':'restaurant','page':79,'category':'restaurants'}}

def only(xs,message):
 if len(xs)!=1:raise ValueError(message)
 return xs[0]

def main():
 p=H/'reviews';pool=get(ROOT,p/'consumer_asian_capital_pool.review.json',POOL_PIN)
 identity=get(ROOT,p/'consumer_identity_crosscheck.review.json',PINS['identity']);scan=get(ROOT,p/'consumer_identity_scan.review.json',PINS['scan'])
 segment=get(ROOT,p/'consumer_segments.review.json',PINS['segments']);partial=get(ROOT,p/'consumer_source_sample_v2.review.json',PINS['sample'])
 audit=get(ROOT,H/'consumer-record-audit-readiness.json',PINS['audit'])
 scope=get(ROOT,p/'consumer_jubilant_total_scope.review.json',PINS['jubilantScope'])
 raw=(p/'BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV').read_bytes()
 if hashlib.sha256(raw).hexdigest()!=PINS['bse']:raise ValueError('BSE pin mismatch')
 reader=csv.DictReader(io.StringIO(raw.decode('utf-8-sig'),newline=''));rows=[]
 for r in reader:rows.append((reader.line_num,r))
 out=[]
 for issuer,want in TARGETS.items():
  rid=f'sector.consumer:{issuer}:2025-03-31'
  o=only([o for o in pool['observations'] if o['recordId']==rid],'Candidate missing or duplicate')
  i=only([r for r in identity['records'] if r['recordId']==rid],'Identity crosscheck missing or duplicate')
  s=only([r for r in scan['records'] if r['recordId']==rid],'Identity scan missing or duplicate')
  d=only([r for r in segment['documents'] if r['issuer']==issuer],'Segment source missing or duplicate')
  a=only([r for r in partial['records'] if r['recordId']==rid],'Financial lead missing or duplicate')
  if o['segment']!=want['segment'] or o['businessModel']!=want['segment']:raise ValueError('Unexpected provisional label')
  if any(i[k]!=want[k] for k in ('isin','cin')) or i['bseCode']!=want['code']:raise ValueError('Unexpected identifier')
  if i['sha256']!=s['sha256'] or i['sha256']!=d['sha256'] or i['ref']!=s['ref'] or 'docs/'+d['externalRef'][9:]!=i['ref']:raise ValueError('Source refs disagree')
  for k in ('isin','cin'):
   hits=s['identifierCandidates'].get(want[k],[])
   if not any(h['labelNearby'] and h['pdfPage'] in i[k+'Pages'] for h in hits):raise ValueError('No labelled identifier lead')
  line,b=only([(line,r) for line,r in rows if r['ISIN']==want['isin']],'BSE identity missing or duplicate')
  if line!=i['bseLine']:raise ValueError('BSE line mismatch')
  for k,v in {'TradDt':'2025-05-30','BizDt':'2025-05-30','Src':'BSE','Sgmt':'CM','FinInstrmTp':'STK','FinInstrmId':want['code'],'TckrSymb':want['ticker']}.items():
   if b[k]!=v:raise ValueError('BSE field mismatch '+k)
  history=only(a['history'],'Unexpected P&L history')
  if history['sha256']!=i['sha256'] or history['ref']!=i['ref'] or a['status']!='MATCH':raise ValueError('P&L source mismatch')
  vals=history['current'];margin=(Decimal(vals['pbt'])+Decimal(vals['finance'])+Decimal(vals['da']))/Decimal(vals['revenue'])*100
  if abs(margin-Decimal(str(o['metrics']['ebitdaMargin'])))>Decimal('0.000001'):raise ValueError('P&L calculation differs')
  sensitivity=None
  if issuer=='JUBILANT_FOODWORKS':
   if scope['recordId']!=rid or scope['sha256']!=i['sha256'] or scope['status']!='SCOPE_AND_DEBT_REVIEW_REQUIRED':raise ValueError('Jubilant scope source mismatch')
   proxy=Decimal(scope['ebitdaProxyFromCashFlow']);alt=100*proxy/Decimal(vals['revenue'])
   if proxy!=Decimal(scope['totalPbt'])+Decimal(scope['cashFlowFinanceAdjustment'])+Decimal(scope['cashFlowDAAdjustment']):raise ValueError('Scope sensitivity arithmetic mismatch')
   sensitivity={'totalPbtPlusCashFlowAdjustments':str(proxy),'sensitivityMarginPct':str(alt),
      'sourceUnit':history['unit'],'admissible':False,'note':'Uses cash-flow adjustments and continuing revenue; total-operation perimeter and discontinued components not proven aligned.'}
  page=want['page'];lead={'pdfPage':page,'principalActivityScanHit':page in d['signalPages']['principalActivity'],
    'categoryScanHit':page in d['signalPages'].get('retail' if issuer=='AVENUE_SUPERMARTS' else 'restaurants',[]),
    'consolidatedScanHit':page in d['signalPages']['consolidated'],
    'nearbyActivityHits':[h for h in i['activityEvidence'] if h['pdfPage']==page]}
  out.append({'recordId':rid,'provisionalSegment':o['segment'],'provisionalBusinessModel':o['businessModel'],
    'sourceRef':i['ref'],'operatorReportedPdfSha256':i['sha256'],'isin':want['isin'],'cin':want['cin'],
    'bseIdentity':{'date':b['TradDt'],'securityCode':b['FinInstrmId'],'ticker':b['TckrSymb'],'name':b['FinInstrmNm'],
       'csvLine':i['bseLine'],'pdfIsinLeadPages':i['isinPages'],'pdfCinLeadPages':i['cinPages']},
    'classificationSourceLead':lead,'classificationStatus':'SOURCE_TEXT_AND_GROUP_SCOPE_REVIEW_REQUIRED',
    'ebitdaMargin':{'pdfPage':history['pdfPage'],'panel':history['panel'],'sourceUnit':history['unit'],
       'derivedPct':str(margin),'candidatePct':o['metrics']['ebitdaMargin'],'arithmeticMatches':True,'scopeSensitivity':sensitivity,
       'limitations':['Labels and cells are prior operator-extracted leads, not a new PDF-byte review.']+
        (['Continuing versus discontinued components and perimeter require further review.'] if issuer=='JUBILANT_FOODWORKS' else [])},
    'inPriorProposedSample':any(x['recordId']==rid for x in audit['sample']),
    'independentRecordAuditComplete':False,'gateCounted':False})
 print(json.dumps({'schema':'consumer-critical-segment-review/1','status':'PARTIAL_EVIDENCE_NOT_AUDIT','gateCounted':False,
  'records':out,'limitations':['The operator-supplied PDFs were not re-opened or byte-hashed in Arena; source scans are page/coordinate leads, not complete contextual text.',
   'BSE identity is a dated identifier cross-check, not proof of business activity, source availability, or share-action completeness.',
   'Scan proximity, names or issuer brands do not prove group-level segment classification.',
   'Arithmetic alone does not resolve scope, record-level independence, estimates, NA or missing inputs.',
   'Prior proposed sample is provisional and must bind the final selected population; no sample has been approved or frozen.']},indent=2))
if __name__=='__main__':main()
