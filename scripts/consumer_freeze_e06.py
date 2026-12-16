"""Consumer-only E-06 writer. Explicit policy proxy; never modifies Hospitality.

A dataset file is installed first with exclusive creation; the atomic state replacement
is the commit point. An interrupted run may leave an unreferenced immutable dataset;
it never leaves state referencing a dataset which has not been completely written.
"""
import argparse,hashlib,json,os,subprocess,sys,tempfile
from pathlib import Path
from consumer_e06_admission_determination import evaluate
from consumer_e06_disposition_check import H,FILES,pinned
from consumer_lookback_sample_audit import R,C,I,P,pinned as read_pinned
from consumer_e06_proxy_timing import build
STATE=R/'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json'
DATA=R/'docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json'
SUP='CONSUMER-E06-TIMING-SUPPLEMENT-2026-12-16.md'
SUP_SHA='c5081a640ff3b3a42bc010e9f7a5dd6b73cc30f887e8c280ac79736606fa1f89'
def sha(b):return hashlib.sha256(b).hexdigest()
def verify_pdf_sources(sources):
 for s in sources:
  ref=s['ref']
  if ref.startswith('/') or '..' in Path(ref).parts or not ref.endswith('.pdf'):raise ValueError('Unsafe PDF ref')
  b=subprocess.check_output(['git','show',C+':evidence/consumer-e06-source-archive/'+ref],cwd=R)
  if sha(b)!=s['sha256'] or len(b)!=s['bytes']:raise ValueError('PDF bytes mismatch '+ref)
def prepare():
 admission=evaluate(); c=read_pinned(H/'lookback-working-candidate/consumer_lookback_candidate.json',P)
 if sha((H/SUP).read_bytes())!=SUP_SHA:raise ValueError('Timing supplement pin mismatch')
 inv=read_pinned(H/'consumer-source-inventory.json',I)
 sources=pinned(H,'consumer-population-source-integrity.json',FILES['consumer-population-source-integrity.json'])['sources']
 if len(sources)!=30 or len({x['ref'] for x in sources})!=30:raise ValueError('Expected 30 unique PDF sources')
 verify_pdf_sources(sources)
 timing=build(c,inv)
 closure=pinned(H,'consumer-e06-closure-check.json',FILES['consumer-e06-closure-check.json'])
 pop=closure['population'];raw=closure['rawAudit']
 if (pop['records'],pop['fields'],pop['fieldArithmeticMatches'],pop['sampleRecords'],pop['sampleMetricsMatching'])!=(14,43,43,3,12):raise ValueError('Arithmetic baseline mismatch')
 if (raw['modeledInputOccurrences'],raw['oneToOneMappedOccurrences'],raw['additionalLeafChecksMatching'],raw['rawComparisonsMatching'])!=(248,53,12,57) or 53/248<.2:raise ValueError('Audit baseline mismatch')
 if not all(x['match'] for x in c['scoreReplay']) or len(c['scoreReplay'])!=14:raise ValueError('Replay mismatch')
 metrics={k for r in c['observations'] for k in r['metrics']};required={'debtEbitda','ebitdaMargin','marginResilience','peRatio','priceContribution','revenueGrowth','roic'}
 if metrics!=required:raise ValueError('Unexpected scored metric families')
 limitations=['Signing dates are user-authorized timing proxies, not evidence of public dissemination of exact PDF bytes.',
  'Submission letters are issuer-dated and do not independently establish exchange receipt.',
  'Additional lookback/supplemental source dissemination is not independently established.',
  'Three sampled records have 12 numeric metric matches, not complete independent record audits.',
  'Zero synthetic pipeline imputation is a governance disposition; 42 metric checks and one HUL action-conditional metric do not independently certify all estimates.',
  'HUL action screen completeness is unknown; FY26 share-count continuity is retrospective.',
  'FY26 HUL price contribution uses rounded and scope-qualified USG and UVG.',
  'Live 200-day valuation freshness is separate; eight annual series were STALE at the actual cutoff.',
  'Genuine NA floor waived; missing values remain missing. Classifications admitted with qualifications.',
  'Marico India and consolidated scopes are not assumed interchangeable; Asian segments fail closed where scope is unestablished.',
  'Jubilant discontinued components and held-for-sale liabilities and Dabur current maturities remain undisclosed or unidentified.']
 body={'schema':'consumer-e06-frozen-dataset/1','engineId':'sector.consumer','engineVersion':'3.0.0',
  'status':'FROZEN_WITH_QUALIFICATIONS','candidate':c,'candidateDigest':c['candidateDigest'],
  'determination':{'id':admission['determinationId'],'sha256':admission['determinationSha256'],'decisions':admission['decisions'],'records':admission['records']},
  'timingSupplement':{'path':str((H/SUP).relative_to(R)),'sha256':SUP_SHA},'timing':timing,
  'audit':{'matchedMetrics':43,'totalMetrics':43,'individualRawTermsMatched':53,'individualRawTerms':248,'individualSamplePercent':100*53/248,'agreementPercent':100,'sampleRecords':3,'sampleNumericMetrics':12,'pdfHashesVerified':30},'limitations':limitations}
 # Stable exact bytes are the dataset's SHA-256; no self-referential digest field.
 data=(json.dumps(body,sort_keys=True,indent=2,ensure_ascii=False)+'\n').encode();digest=sha(data)
 projection={'engineId':'sector.consumer','realIssuerObservations':14,'datasetDigest':digest,'evidencePath':str(DATA.relative_to(R)),
  'bandFamiliesExercised':len(metrics),'fiscalYears':len({r['fiscalYear'] for r in c['observations']}),
  'estimatedObservations':0,'estimatedObservationsBasis':'Governance disposition; HUL action conditional, not independent certification',
  'auditSamplePercent':100*53/248,'auditAgreementPercent':100,'segments':sorted({r['segment'] for r in c['observations']}),
  'derivationsExercised':['MARGIN_RESILIENCE_INDEX'],'notApplicableObservations':[],
  'qualification':'See Consumer determination and frozen dataset; missing values not relabelled NA.'}
 result=subprocess.run([str(R/'iips-platform/node_modules/.bin/tsx'),str(R/'iips-platform/scripts/consumer-e06-gate-projection.ts')],input=json.dumps(projection),text=True,capture_output=True,cwd=R/'iips-platform')
 if result.returncode or json.loads(result.stdout)['shortfalls']:raise ValueError('Consumer actual E-06 executor rejected projection: '+result.stdout+result.stderr)
 return data,digest,projection

def write(data,digest,projection):
 old=STATE.read_bytes();state=json.loads(old);entries=state['observations']; matches=[i for i,x in enumerate(entries) if x.get('engineId')=='sector.consumer']
 if len(matches)!=1 or entries[matches[0]].get('datasetDigest') or 'consumerE06Entry' in state:raise ValueError('Consumer state already occupied')
 if state.get('e06Entry',{}).get('engineId')!='sector.hospitality':raise ValueError('Hospitality entry missing or changed')
 if DATA.exists():raise FileExistsError('Dataset path already exists: '+str(DATA))
 entries[matches[0]]=projection
 state['consumerE06Entry']={'engineId':'sector.consumer','status':'ENTERED','datasetDigest':digest,'frozenDatasetArtifact':str(DATA.relative_to(R)),
  'determination':'CONSUMER-E06-ADM-2026-12-16','timingSupplement':str((H/SUP).relative_to(R)),'timingPolicy':'3 issuer letters, 11 accepted signing-date proxies; not proof of dissemination'}
 new=(json.dumps(state,sort_keys=True,indent=2,ensure_ascii=False)+'\n').encode()
 with open(DATA,'xb') as f:f.write(data);f.flush();os.fsync(f.fileno())
 if sha(DATA.read_bytes())!=digest:raise ValueError('Post-write dataset digest mismatch')
 if STATE.read_bytes()!=old:raise ValueError('Shared state changed during preparation; orphan dataset retained')
 name=None
 try:
  with tempfile.NamedTemporaryFile(dir=STATE.parent,prefix='.consumer-state-',delete=False) as f:
   name=f.name;f.write(new);f.flush();os.fsync(f.fileno())
  if STATE.read_bytes()!=old:raise ValueError('Shared state changed before replacement; orphan dataset retained')
  os.replace(name,STATE);name=None
 finally:
  if name and os.path.exists(name):os.unlink(name)
 return {'schema':'consumer-e06-freeze-result/1','status':'ENTERED','frozen':True,'candidateDigest':json.loads(data)['candidateDigest'],'datasetPath':str(DATA.relative_to(R)),'datasetSha256':digest,'timingTiers':{'PAGE1_EXCHANGE_LETTER':3,'IN_PDF_BOARD_AUDIT_SIGNING_DATE':11},'pdfHashesVerified':30,'metricMatches':'43/43','individualRawTerms':'53/248','auditAgreementPercent':100}
def run():
 p=argparse.ArgumentParser();p.add_argument('--write',action='store_true');args=p.parse_args()
 try:
  data,digest,projection=prepare()
  result=write(data,digest,projection) if args.write else {'status':'READY_NOT_WRITTEN','frozen':False,'datasetSha256':digest,'projection':projection}
  print(json.dumps(result,indent=2));return 0
 except (ValueError,KeyError,FileNotFoundError,FileExistsError,subprocess.SubprocessError,json.JSONDecodeError,OSError) as exc:
  print(json.dumps({'status':'ERROR','writeCompletedByThisAttempt':False,'error':str(exc)},indent=2),file=sys.stderr);return 2
if __name__=='__main__':raise SystemExit(run())
