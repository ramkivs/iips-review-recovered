"""Independent Decimal calculations on visually transcribed statement rows; non-admitted screening."""
from decimal import Decimal as D, localcontext
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parent
repo=root.parent.parent
frozen=repo/'docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json'
if hashlib.sha256(frozen.read_bytes()).hexdigest()!='c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703':raise ValueError('frozen hash mismatch')
row=[('2023','13315.97','2132.73','175.74','236.29'),('2024','14096.11','198.23','296.37','240.96'),('2025','14364.29','2671.89','350.11','234.00')]
with localcontext() as c:
 c.prec=40
 margins=[]; series=[]
 for year,rev,pbt,fin,da in row:
  e=D(pbt)+D(fin)+D(da);m=100*e/D(rev);margins.append(m)
  series.append({'year':year,'revenue':rev,'pbt':pbt,'finance':fin,'da':da,'ebitda_derived':str(e),'margin_percent':str(m)})
 mean=sum(margins)/D(3); deviation=(sum((m-mean)**2 for m in margins)/D(3)).sqrt(); index=1-deviation/mean
 current=D('3154.64');leases=D('35.83')+D('31.73');ebitda=D('735.56')
 pool=json.loads(frozen.read_text(encoding='utf8'))['candidate']['observations']
 frozen_item=next(x for x in pool if x['recordId']=='sector.consumer:ASIAN_PAINTS:2025-03-31')
 result={'status':'SCREENING_ONLY_NOT_ADMITTED','units':'INR crore', 'series':series,'mean_margin_pct':str(mean),'population_stddev_pct':str(deviation),'resilience_raw':str(index),
 'resolver_rounded':json.loads((root/'gcpl-margin-resilience-transcript.json').read_text())['field']['value'],
 'visible_current_borrowings_divided_by_ebitda':str(current/ebitda),'visible_current_borrowings_plus_leases_divided_by_ebitda':str((current+leases)/ebitda),
 'gross_debt_status':'Not computed: non-current borrowings and current maturity dashes not converted to zero; W07 aggregation and source eligibility unresolved.',
 'frozen_comparison':{'recordId':frozen_item['recordId'],'marginResilience':frozen_item['metrics']['marginResilience'],'debtEbitda':frozen_item['metrics']['debtEbitda']},
 'limitations':['Simulated filing/as-of dates; source dissemination and independent origin are unverified.', 'Three-year-only window; additional consecutive history and comparability of acquisitions/disposals require investigation.', 'No cohort admission or exit adjudication.']}
 if abs(index-D(str(result['resolver_rounded'])))>D('0.0000005'):raise ValueError('independent and resolver differ beyond six-decimal rounding')
(root/'gcpl-independent-screen.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
print('Independent resilience', index, 'resolver',result['resolver_rounded'])
print('Visible borrowing/EBITDA',current/ebitda)
