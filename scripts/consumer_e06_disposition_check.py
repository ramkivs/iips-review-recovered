"""Record-specific Consumer E-06 disposition report, using only locked evidence.

This is a fail-closed diagnostic, not an admission certificate or gate writer.
The candidate has a qualified shared working cutoff; periodEnd and diagnostic
replay dates are not record-specific observation as-of dates. Publication leads
are not treated as pinned source-availability proofs.
"""
import hashlib,json
from pathlib import Path
from consumer_e06_closure_check import H,load,evaluate
FILES={
 'consumer-e06-closure-check.json':'1008e9e69c1b7ae48135b87a456b0538e0455772fdc858c141c7dd10a28a02f2',
 'consumer-population-source-integrity.json':'c3d19565a98e7df234fe36431b6587c2b038ec655f5b48bca837fdd6f1bcbdd9',
 'consumer-population-provenance.json':'e402d1af78d038cbbc3f41b1877c59039b841ff537846661874fbc9a3b7ff754',
 'consumer-archived-admission-checks.json':'a0670ca96dfc9b8516d35f4ee120f49893eaa35aff6c9397ef76cd8f987ba1ce',
 'consumer-lookback-sample-independent-check.json':'55a46a7c26ffa8350ff7b024a90b2eef7059c03f399b37352b0ab4672d327a5e',
}
def pinned(root,name,digest):
 p=root/name
 if not p.is_file():raise FileNotFoundError(str(p))
 data=p.read_bytes()
 if hashlib.sha256(data).hexdigest()!=digest:raise ValueError('SHA-256 mismatch: '+str(p))
 return json.loads(data)
def inspect(root=H):
 locked={name:pinned(root,name,sha) for name,sha in FILES.items()}; data=load(root);computed=evaluate(data);prior=locked['consumer-e06-closure-check.json']
 if computed!=prior:raise ValueError('Locked closure report does not reproduce')
 candidate=data['lookback-working-candidate/consumer_lookback_candidate.json'];prov=locked['consumer-population-provenance.json'];sample=locked['consumer-lookback-sample-independent-check.json'];sources=locked['consumer-population-source-integrity.json'];adm=locked['consumer-archived-admission-checks.json']
 if prov['candidateDigest']!=candidate['candidateDigest'] or sources['pdfCount']!=30 or len(sources['sources'])!=30 or len({s['ref'] for s in sources['sources']})!=30:raise ValueError('Locked evidence identity mismatch')
 if any(len(s['sha256'])!=64 for s in sources['sources']):raise ValueError('PDF digest malformed')
 pc={r['recordId']:r for r in prov['records']};sc={r['recordId']:r for r in sample['classificationSourceChecks']};sampleids={x['recordId'] for x in candidate['sample']};records=[]
 archived={r['issuer']:r for r in adm['classifications']}
 for r in candidate['observations']:
  rid=r['recordId'];pr=pc[rid];issuer=r['issuer'];evidence=sc.get(rid);anchor=archived.get(issuer)
  cstatus='PROVISIONAL_NO_RECORD_CLASSIFICATION_DETERMINATION';support=None
  if anchor:
   cstatus='SEGMENT_SUPPORTED_BY_GROUP_DISCLOSURE_MODEL_REQUIRES_DETERMINATION';support={'source':anchor['source'],'sha256':anchor['sha256'],'pdfPages':anchor['pdfPages'],'determination':anchor['determination']}
  elif evidence:
   cstatus='ISSUER_ACTIVITY_SUPPORTS_REVIEW_NOT_COMPLETE_CLASSIFICATION';support=evidence
  classifications={'segment':r['segment'],'businessModel':r['businessModel'],'basisInArtifact':pr['classificationBasis'],'status':cstatus,'support':support}
  known_price_date='2025-05-30' if issuer=='HINDUSTAN_UNILEVER' and r['fiscalYear']=='FY2024-25' else None
  timing={'periodEnd':rid[-10:],'candidateObservationAsOf':candidate['observationAsOf'],'candidateAsOfQualification':candidate['asOfQualification'],
    'recordSpecificObservationAsOf':None,'marketPriceDate':known_price_date,'requiredDisseminationForEachSource':None,'status':'NOT_VERIFIED',
    'basis':'Candidate supplies a shared working observation cutoff; distinct per-record dates are not required. Source dissemination against that cutoff is not established. The diagnostic 1 September replay is not an observation as-of. HUL P/E additionally has a separate price-date constraint.'}
  if known_price_date:timing['knownLead']='FY25 report 29 May 2025 dissemination corroborated by issuer/BSE web materials, not archived and byte-bound; the price date is known, not a blanket observation as-of.'
  if issuer=='BRITANNIA' and r['fiscalYear']=='FY2025-26':timing['knownLead']='July BSE submission and pinned September-named annual-report file have not been shown byte-identical; no backdating.'
  metrics={k:{'status':'PRESENT_ARITHMETIC_MATCH_NOT_FULL_RECORD_AUDIT','value':v} for k,v in r['metrics'].items()}
  for m in pr['missing']:
   if m['field'] in metrics:raise ValueError('Present/missing overlap '+rid)
   metrics[m['field']]={'status':'MISSING_NOT_GENUINE_NA','reason':m['reason']}
  if len(metrics)!=7:raise ValueError('Disposition coverage mismatch '+rid)
  qualifications=[]
  if issuer=='JUBILANT_FOODWORKS':qualifications.append('Continuing/discontinued operations perimeter not silently conflated; discontinued finance and depreciation not separately established.')
  if issuer=='HINDUSTAN_UNILEVER' and r['fiscalYear']=='FY2025-26':qualifications.append('Price contribution uses printed 5% USG and 4% UVG; USG excludes acquisition/disposal effects, UVG includes mix, printed precision may affect score band.')
  if known_price_date:qualifications.append('P/E 51.835968 uses total-owner earnings, not continuing earnings; no independently complete action-universe evidence.')
  records.append({'recordId':rid,'sampled':rid in sampleids,'sourceAndSeal':{'base':pr['baseArtifact'],'baseDigest':pr['baseDigest'],'supplement':pr['supplementArtifact'],'supplementDigest':pr['supplementDigest'],'scoreReplay':pr['scoreReplay']},'timing':timing,'classification':classifications,'metrics':metrics,'qualifications':qualifications,'fullRecordAudit':'NOT_VERIFIED','gateCounted':False})
 if len(records)!=14 or len({r['recordId'] for r in records})!=14:raise ValueError('Unexpected population')
 blockers=[{'code':'HISTORICAL_AS_OF_AND_DISSEMINATION','records':[r['recordId'] for r in records if r['timing']['status']!='VERIFIED'],'detail':'The candidate records 2026-12-04 as a qualified shared working observation cutoff; source-specific dissemination no later than the applicable as-of has not been established for the records. A distinct date per record is not required. The HUL price also has a separate 2025-05-30 date constraint.'},
  {'code':'RECORD_AUDIT_AND_CLASSIFICATION','sampleRecords':[r['recordId'] for r in records if r['sampled']],'detail':'All 12 sampled numeric metrics match but the 3 complete record audits are not established; all 14 classifications require record/model disposition, including 2 group-source supported segments.'},
  {'code':'GENUINE_RECORD_NA','detail':'No evidenced genuine record-level NA is present; 55 missing values and structural engine NAs cannot be recoded as NA.'},
  {'code':'ESTIMATED_OBSERVATIONS_UNKNOWN','detail':'Locked population ledger reports 42 metric-level no-imputation findings, one HUL action-conditional metric and null verified estimated-observation count.'},
  {'code':'HUL_ACTION_UNIVERSE','detail':'The staged NSE screen has zero HUL equity ex-date rows in (2025-03-31, 2025-05-30], but query and event completeness are unknown. FY26 share continuity is ex-post evidence, not a complete action history.'},
  {'code':'CONSUMER_FREEZE_WRITER','detail':'A fully source-verifying writer and shared-state integration are not implemented; a guard that cannot pass cannot be presented as a completed writer.'}]
 return {'schema':'consumer-e06-disposition-check/1','status':'NOT_READY','gateStatus':'NOT_ENTERED','candidateDigest':candidate['candidateDigest'],
  'lockedEvidence':{'populatedMetricMatches':43,'sampleMetricMatches':12,'recordSample':'3/14','individualRawTerms':'53/248','pdfHashes':30},
  'policy':{'historical':'48-month acquisition window and verified dissemination no later than each observation as-of','live200Day':'separate live valuation freshness policy; unchanged','approvalRequired':False},
  'classificationModelDiversity':{'provisionalModels':sorted({r['businessModel'] for r in candidate['observations']}),'floor':2,'status':'PROVISIONAL_LABELS_NOT_FULL_RECORD_CLASSIFICATIONS'},
  'genuineNA':{'verifiedCount':0,'planRequirement':1,'consumerExecutor':'does not enforce plan NA/model provisions; do not infer a pass'},
  'hulAction':{'marketDate':'2025-05-30','priceINR':'2349.35','shares':'2349591262','peRatio':'51.835968','screenWindowMatches':0,'screenUniverseCompleteness':'UNKNOWN','fy26ShareContinuity':'RETROSPECTIVE_ONLY'},
  'records':records,'blockers':blockers,'frozen':False,'gateCounted':False}
def main():
 import sys
 try:print(json.dumps(inspect(),indent=2));return 1
 except (FileNotFoundError,ValueError,KeyError,json.JSONDecodeError) as e:print('ERROR: '+str(e),file=sys.stderr);return 2
if __name__=='__main__':raise SystemExit(main())
