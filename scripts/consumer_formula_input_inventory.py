"""Explicit, provisional per-record filed-input universe for the 14-record candidate.
Counts source terms, not derived scores; it does not certify admission or zero estimates.
"""
import hashlib,json
from pathlib import Path
H=Path(__file__).resolve().parent.parent/'handoff/consumer-e06-2026-12-13'
P='117eeba45710188ec42798c79692df42308bcbc7006f70b45111838d1a524b13'
def get(path,digest=None):
 b=path.read_bytes()
 if digest and hashlib.sha256(b).hexdigest()!=digest:raise ValueError('Pin mismatch '+str(path))
 return json.loads(b)
def build(candidate,audit,provenance):
 if candidate['candidateDigest']!=audit['candidateDigest'] or candidate['candidateDigest']!=provenance['candidateDigest']:raise ValueError('Candidate mismatch')
 sample={x['recordId'] for x in candidate['sample']};checks={(x['recordId'],x['field']):x['arithmeticStatus'] for x in audit['checks']}
 if any(v!='MATCH' for v in checks.values()):raise ValueError('Sample source mismatch')
 records=[]
 for r in candidate['observations']:
  rid=r['recordId'];issuer=r['issuer'];year=int(rid[-10:-6]);fields=set(r['metrics']);items=[]
  def add(label,period,usedBy):
   if not usedBy or not set(usedBy)<=fields:raise ValueError('Incorrect field mapping '+rid+' '+label)
   key=f'{period}:{label}'
   if any(x['key']==key for x in items):raise ValueError('Duplicate term '+rid+' '+key)
   items.append({'key':key,'usedBy':sorted(usedBy),'status':'SOURCE_EXTRACTED_FOR_SAMPLE_METRIC_REDERIVATION_NOT_INDIVIDUALLY_COMPARED' if rid in sample else 'NOT_IN_SAMPLE_REDERIVATION'})
  def income(year_,resilience):
   target=year_==year
   revused=({'marginResilience'} if resilience else set())|({'ebitdaMargin'} if target else set())|({'revenueGrowth'} if target or year_==year-1 else set() if not target else set())
   # Growth only belongs to records that actually have the metric.
   revused&=fields
   labels=['product_sales','service_sales','other_operating_revenue'] if issuer=='ASIAN_PAINTS' else ['sale_of_goods','other_operating_revenue'] if issuer=='BRITANNIA' else ['revenue_from_operations']
   for label in labels:add(label,str(year_),revused)
   for label in ['profit_before_tax','finance_cost','depreciation_amortisation']:
    uses=({'marginResilience'} if resilience else set())|({'ebitdaMargin'} if target else set())
    if target and 'debtEbitda' in fields:uses.add('debtEbitda')
    if target and 'roic' in fields and label!='depreciation_amortisation':uses.add('roic')
    add(label,str(year_),uses)
  if 'marginResilience' in fields:
   if issuer=='HINDUSTAN_UNILEVER':years=range(2023,year+1)
   else:years=range(2022,year+1)
   for y in years:income(y,True)
  else:
   income(year,False)
   if 'revenueGrowth' in fields:
    # Only prior revenue is used, not prior PBT, finance or depreciation.
    for label in (['product_sales','service_sales','other_operating_revenue'] if issuer=='ASIAN_PAINTS' else ['sale_of_goods','other_operating_revenue'] if issuer=='BRITANNIA' else ['revenue_from_operations']):add(label,str(year-1),['revenueGrowth'])
  if 'debtEbitda' in fields or 'roic' in fields:
   if not {'debtEbitda','roic'}<=fields:raise ValueError('Unexpected capital metric set')
   if issuer=='ASIAN_PAINTS':
    debt=['current_borrowing_total','current_maturities','noncurrent_borrowing_total','noncurrent_lease','current_lease']
    equity=['equity_parent','equity_noncontrolling']
   elif issuer=='BRITANNIA':
    debt=['secured_maturity','unsecured_maturity','bank_overdraft','working_capital_loan']+(['vendor_invoice_discounting'] if year==2026 else [])+['noncurrent_borrowing_total','noncurrent_lease','current_lease']
    equity=['total_equity']
   else:raise ValueError('Unexpected issuer capital '+issuer)
   for label in debt:add(label,str(year),['debtEbitda','roic'])
   for label in equity+['cash_and_equivalents','tax_expense']:add(label,str(year),['roic'])
  if 'peRatio' in fields:
   for label in ['closing_share_price','outstanding_shares','owner_earnings']:add(label,str(year),['peRatio'])
  if 'priceContribution' in fields:
   for label in ['disclosed_sales_growth','disclosed_volume_growth']:add(label,str(year),['priceContribution'])
  if rid in sample and any(checks.get((rid,f))!='MATCH' for f in fields):raise ValueError('Sample coverage incomplete '+rid)
  records.append({'recordId':rid,'sampled':rid in sample,'metricCount':len(fields),'inputTermCount':len(items),'inputs':items})
 total=sum(x['inputTermCount'] for x in records);sampled=sum(x['inputTermCount'] for x in records if x['sampled'])
 unique={(r['recordId'].split(':')[1],x['key']) for r in records for x in r['inputs']}
 sampled_unique={(r['recordId'].split(':')[1],x['key']) for r in records if r['sampled'] for x in r['inputs']}
 return {'schema':'consumer-formula-input-inventory/1','status':'PROVISIONAL_DENOMINATOR_NOT_AUDIT_CERTIFICATE','candidateDigest':candidate['candidateDigest'],
  'unit':'One filed numeric source term per target record and measurement period, reused across that record’s metrics counted once; same source term used in different target records counted separately.',
  'inclusion':'Numeric inputs to the 43 populated engine metrics. Split revenue line items and borrowing note components are counted separately; nonnumeric classification, source identity, filing dates, missing reasons, policies and issuer-reported accounting estimates are outside this denominator.',
  'populationRecords':len(records),'populatedEngineMetrics':sum(x['metricCount'] for x in records),'rawFormulaInputOccurrences':total,
  'sampleRecords':len(sample),'sampleInputOccurrencesUsedInSourceRederivedMetrics':sampled,'sampleInputPercentage':round(100*sampled/total,6),
  'alternativeIssuerPeriodTermDedup':{'population':len(unique),'sample':len(sampled_unique),'percent':round(100*len(sampled_unique)/len(unique),6),
    'note':'Deduplication by issuer, period and named term, not by physical filing row; only a sensitivity to counting basis.'},
  'calculation':'Numerator counts modeled terms used by sampled metrics independently rederived from PDFs. A matching derived metric does not by itself prove each candidate raw term was compared individually.',
  'records':records,'limitations':['Proposed occurrence-based denominator, not a declared universal interpretation of the W-R4 input rule; counts may change if source-term or deduplication policy differs.',
   'A term occurrence is counted independently for each target record; this is not the number of unique physical source rows across the population.',
   'The numerator is a term-coverage inventory of independently rederived sample metrics, not evidence of source-timing, full record audit or blind precommitment.',
   'No population-wide zero-estimate determination is made. HUL source-rate precision and FY25 P/E timing/action coverage retain prior qualifications.'],
  'recordAuditsCompleted':0,'estimatedObservationsVerified':None,'gateCounted':False,'frozen':False}
def main():
 c=get(H/'lookback-working-candidate/consumer_lookback_candidate.json',P);a=get(H/'consumer-lookback-sample-independent-check.json','55a46a7c26ffa8350ff7b024a90b2eef7059c03f399b37352b0ab4672d327a5e');p=get(H/'consumer-population-provenance.json','e402d1af78d038cbbc3f41b1877c59039b841ff537846661874fbc9a3b7ff754')
 print(json.dumps(build(c,a,p),indent=2))
if __name__=='__main__':main()
