"""Consumer E-06 closure diagnostic. Read-only: never writes a freeze or gate state.

The requested writer cannot safely be enabled until its inputs constitute evidence rather
than assertions. In particular, a subtotal comparison is not a comparison of each of its
components. This checker emits the individual mapping so that distinction is reviewable.
"""
import hashlib, json, re
from decimal import Decimal, InvalidOperation
from pathlib import Path
H=Path(__file__).resolve().parent.parent/'handoff/consumer-e06-2026-12-13'
PINS={
 'lookback-working-candidate/consumer_lookback_candidate.json':'117eeba45710188ec42798c79692df42308bcbc7006f70b45111838d1a524b13',
 'consumer-lookback-sample-independent-check.json':'55a46a7c26ffa8350ff7b024a90b2eef7059c03f399b37352b0ab4672d327a5e',
 'consumer-formula-input-inventory.json':'4f81a229789c0365aa386bc2f824cfab407262a23699345297533b7d80bdf0aa',
 'consumer-sample-leaf-audit.json':'3bc47a0e324a76302790de340f9c8a59d9fd991de7eef7d2e7d9c969c18b7beb',
 'lookback-working-candidate/ASIAN_PAINTS_FY2024-25/base.json':'21c4b1ee314fd96c746efe5647a92c1c1d39874773f30f8074d5fce4f32ca6d0',
 'consumer-population-estimate-ledger.json':'c95778b25aa64d5da8cf9679cd5060eb3daf79b7aca64aed4fbaaa6824bb64ae',
 'consumer-hul-valuation-action-review.json':'5d01d46b41761ed4783913cf1c02d73cfcc5f0a1e43a2bb29b09abcace7fb7cc',
 'consumer-hul-share-count-recheck.json':'49e4699a0b29b1445eab92f0b3aa5d04e459811eae4d093fb12d508aa922ff35',
 'reviews/nse_actions.csv':'0f2ff46d3697d4cd2f3e3dc4607d2b7ec0635e85d8506c7ec5315764e5f9bf69',
 'reviews/BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV':'137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99',
}
def load(root=H):
 out={}
 for name,pin in PINS.items():
  path=root/name
  if not path.is_file():raise FileNotFoundError(str(path))
  data=path.read_bytes()
  if hashlib.sha256(data).hexdigest()!=pin:raise ValueError('SHA-256 mismatch: '+str(path))
  if name.endswith('.json'):out[name]=json.loads(data)
 return out

def reconcile(sample,inventory,leaf=None,base=None,candidate=None):
 universe={(r['recordId'],t['key']) for r in inventory['records'] for t in r['inputs']}
 if len(universe)!=248 or inventory['rawFormulaInputOccurrences']!=248:raise ValueError('Unexpected or duplicated modeled input universe')
 checks=sample['normalizedSourceTermComparisons'];seen=set();mapped=set();log=[]
 for c in checks:
  rid,term=c['recordId'],c['term']; identity=(rid,term)
  if identity in seen:raise ValueError('Duplicate raw comparison: '+str(identity))
  seen.add(identity)
  try:equal=abs(Decimal(c['sourceValue'])-Decimal(c['candidateValue']))<=Decimal('1e-10')
  except (InvalidOperation,KeyError):raise ValueError('Invalid raw comparison: '+str(identity))
  if not equal or c['status']!='MATCH':raise ValueError('Raw comparison disagreement: '+str(identity))
  issuer=rid.split(':')[1]; key=None; explanation='Subtotal or component group: no one-to-one inventory term.'
  match=re.fullmatch(r'(\d{4})(?:-03-31)?:(revenue|pbt|finance|depreciation|disclosed_sales_growth|disclosed_volume_growth)',term)
  if match:
   yr,label=match.groups(); labelmap={'pbt':'profit_before_tax','finance':'finance_cost','depreciation':'depreciation_amortisation','disclosed_sales_growth':'disclosed_sales_growth','disclosed_volume_growth':'disclosed_volume_growth'}
   if label=='revenue' and issuer=='HINDUSTAN_UNILEVER':key=yr+':revenue_from_operations'
   elif label in labelmap:key=yr+':'+labelmap[label]
  if term.startswith('capital:'):
   year=rid[-10:-6];label=term.split(':')[1]
   labels={'ASIAN_PAINTS':{'currentBorrowing':'current_borrowing_total','maturities':'current_maturities','longTerm':'noncurrent_borrowing_total','cash':'cash_and_equivalents','tax':'tax_expense'},
           'BRITANNIA':{'longTerm':'noncurrent_borrowing_total','equity':'total_equity','cash':'cash_and_equivalents','tax':'tax_expense'}}
   if label in labels.get(issuer,{}):key=year+':'+labels[issuer][label]
   if issuer=='ASIAN_PAINTS' and label=='currentBorrowing':
    key=None;explanation='Excluded overlapping parent total: it includes separately counted current maturities.'
  if key is not None:
   if Decimal(c['sourceValue'])!=Decimal(c['candidateValue']):raise ValueError('Mapped individual term not an exact match: '+str(identity))
   occurrence=(rid,key)
   if occurrence not in universe or occurrence in mapped:raise ValueError('Bad or duplicate mapped occurrence: '+str(occurrence))
   mapped.add(occurrence);explanation='One-to-one normalized comparison to modeled occurrence.'
  log.append({**c,'inventoryKey':key,'countedAsIndividualModeledOccurrence':key is not None,'mappingExplanation':explanation})
 if len(checks)!=57 or sample['normalizedTermCount']!=57 or sample['normalizedTermMatches']!=57:raise ValueError('Unexpected raw comparison count')
 original_count=len(mapped); additions=[]
 if leaf is not None:
  if base is None or candidate is None or leaf['candidateDigest']!=candidate['candidateDigest']:raise ValueError('Leaf candidate binding mismatch')
  rid='sector.consumer:ASIAN_PAINTS:2025-03-31'
  record=next((r for r in candidate['observations'] if r['recordId']==rid),None)
  if record is None or rid not in {r['recordId'] for r in candidate['sample']} or record['base']!=base['seal']['recordDigest']:raise ValueError('Leaf base/sample mismatch')
  if leaf['candidateBaseSha256']!=PINS['lookback-working-candidate/ASIAN_PAINTS_FY2024-25/base.json']:raise ValueError('Leaf base byte pin mismatch')
  years={'2022':('FY2022-23','prior'),'2023':('FY2022-23','current'),'2024':('FY2023-24','current'),'2025':('FY2024-25','current')}
  names={'product_sales':'products','service_sales':'services','other_operating_revenue':'otherOperating'}
  if leaf['leafCount']!=12 or leaf['matchedLeafCount']!=12 or len(leaf['checks'])!=12:raise ValueError('Incomplete leaf checks')
  for c in leaf['checks']:
   if c['recordId']!=rid:raise ValueError('Leaf outside sample')
   try:
    year,name=c['inventoryKey'].split(':');fy,column=years[year];bridge_name=names[name]
    sources=[s for s in base['sources'] if s['fiscalYear']==fy];periods=[p for p in base['lookbackBasis']['periods'] if p['periodEnd']==year+'-03-31']
    if len(sources)!=1 or len(periods)!=1:raise ValueError('Leaf source/period missing')
    src=sources[0];p=periods[0];bridge=src['bridge'][column];reference=c['source']
    if reference['sha256']!=src['sha256'] or reference['sha256']!=p['source']['sha256'] or reference['ref']!=p['source']['ref'] or reference['pdfPage']!=src['pdfPage'] or reference['pdfPage']!=p['source']['pdfPage'] or reference['panel']!='left':raise ValueError('Leaf source citation mismatch')
    if sum(Decimal(bridge[x]) for x in names.values())!=Decimal(p['terms']['revenue']):raise ValueError('Candidate bridge mismatch')
    actual=Decimal(c['sourceRawValue']);expected=Decimal(c['candidateRawValue'])
    if expected!=Decimal(bridge[bridge_name]) or actual!=expected or Decimal(c['difference'])!=0 or c['status']!='MATCH':raise ValueError('Leaf disagreement')
   except (KeyError,InvalidOperation) as e:raise ValueError('Invalid leaf assertion') from e
   occurrence=(rid,c['inventoryKey'])
   if occurrence not in universe or occurrence in mapped:raise ValueError('Duplicate or unmodeled leaf occurrence: '+str(occurrence))
   mapped.add(occurrence);additions.append({**c,'countedAsIndividualModeledOccurrence':True})
 return {'rawComparisons':len(log),'rawComparisonsMatching':len(log),'modeledInputOccurrences':len(universe),
  'previousOneToOneMappedOccurrences':original_count,'additionalLeafChecks':len(additions),'additionalLeafChecksMatching':len(additions),
  'oneToOneMappedOccurrences':len(mapped),'oneToOnePercentage':100*len(mapped)/len(universe),
  'unmappedComparisons':len(log)-original_count,'individualChecks':log,'individualLeafChecks':additions,
  'note':'The original 57 comparisons include subtotals or overlapping groups. Asian current borrowing total is also excluded because it contains separately counted maturities. Individually checked source leaves are counted separately, once per modeled occurrence.'}

def evaluate(d):
 candidate=d['lookback-working-candidate/consumer_lookback_candidate.json'];audit=d['consumer-lookback-sample-independent-check.json'];inv=d['consumer-formula-input-inventory.json']; ledger=d['consumer-population-estimate-ledger.json']; action=d['consumer-hul-valuation-action-review.json'];shares=d['consumer-hul-share-count-recheck.json']
 digest=candidate['candidateDigest']
 if any(x['candidateDigest']!=digest for x in [audit,inv,ledger]):raise ValueError('Candidate digest mismatch')
 obs=candidate['observations']; expected={(r['recordId'],f) for r in obs for f in r['metrics']}
 checks=ledger['checks'];got={(c['recordId'],c['field']) for c in checks}
 if len(obs)!=14 or len(expected)!=43 or len(checks)!=43 or got!=expected or any(c['arithmetic']!='MATCH' for c in checks):raise ValueError('Population arithmetic ledger incomplete')
 if len(audit['checks'])!=12 or any(c['arithmeticStatus']!='MATCH' for c in audit['checks']) or len(candidate['sample'])!=3:raise ValueError('Sample metrics incomplete')
 raw=reconcile(audit,inv,d['consumer-sample-leaf-audit.json'],d['lookback-working-candidate/ASIAN_PAINTS_FY2024-25/base.json'],candidate)
 if action['screenMatchesInWindow']!=0 or shares['shares']!='2349591262' or action['pe']['close']!='2349.35':raise ValueError('HUL action or price finding changed')
 blockers=[]
 if raw['oneToOneMappedOccurrences']*5<248:blockers.append('Less than 20% of the declared 248 modeled raw input occurrences have one-to-one comparisons; normalized subtotals are not the same unit.')
 blockers += ['Historical observation-specific as-of and pre-observation dissemination are not established for each of the 14 records and their supporting sources.',
  'Sample record audits and 14 source-supported classification determinations are incomplete; 12 metric matches do not establish complete record agreement.',
  'A genuine record-level NOT_APPLICABLE has not been established; absent evidence and structural pillar NAs are not genuine record NAs.',
  'HUL exchange screen has zero in-window rows but unknown action-universe completeness; share-count continuity is retrospective and does not establish every action.',
  'Zero estimated observations has not been established for the full population.',
  'A Consumer-specific verified freeze/state writer is not implemented; this read-only diagnostic cannot enter E-06.']
 return {'schema':'consumer-e06-closure-check/1','status':'NOT_READY','candidateDigest':digest,'gateStatus':'NOT_ENTERED','frozen':False,
  'policy':{'historicalAsOf':'48-month acquisition window and verified source dissemination no later than each observation as-of; not the live 200-day freshness test. Does not authorize backdating.',
   'liveFreshness':'200-day live valuation rule remains unchanged.', 'auditUnit':'one per-record modeled source-term occurrence; one-to-one distinct raw comparison required',
   'genuineNA':'not an unprovided field or structural pillar NA','humanApprovalRequired':False},
  'population':{'records':len(obs),'fields':len(expected),'fieldArithmeticMatches':len(checks),'sampleRecords':3,'sampleMetricsMatching':12},
  'rawAudit':raw,'hul':{'marketDate':'2025-05-30','priceINR':action['pe']['close'],'shares':shares['shares'],'pe':action['pe']['candidate'],
   'screenInWindow':action['screenMatchesInWindow'],'screenUniverseCompleteness':action['screenUniverseCompleteness'],'fy26NoShareChange':'ex-post corroboration only'},
  'blockers':blockers}
def main():
 import sys
 try:print(json.dumps(evaluate(load()),indent=2));return 1
 except (FileNotFoundError,ValueError,KeyError,json.JSONDecodeError) as e:print('ERROR: '+str(e),file=sys.stderr);return 2
if __name__=='__main__':raise SystemExit(main())
