"""Decimal re-calculation from visually transcribed consolidated P&L rows, not an admission."""
from pathlib import Path
from decimal import Decimal as D, localcontext
import json,hashlib
root=Path(__file__).resolve().parent
records=[('2021','11028.62','2080.36','126.63','203.85'),('2022','12276.50','2155.26','110.16','209.93'),('2023','13315.97','2132.73','175.74','236.29'),('2024','14096.11','198.23','296.37','240.96'),('2025','14364.29','2671.89','350.11','234.00')]
with localcontext() as ctx:
 ctx.prec=40; margins=[]; rows=[]
 for year,revenue,pbt,finance,da in records:
  ebitda=D(pbt)+D(finance)+D(da); margin=100*ebitda/D(revenue);margins.append(margin)
  rows.append({'year':year,'revenue':revenue,'pbt':pbt,'finance':finance,'depreciationAmortisation':da,'ebitda':str(ebitda),'marginPct':str(margin)})
 mean=sum(margins)/D(5);sd=(sum((m-mean)**2 for m in margins)/D(5)).sqrt();index=1-sd/mean
 transcript=json.loads((root/'gcpl-five-year-transcript.json').read_text(encoding='utf8'))
 if transcript['field']['outcome']!='RESOLVED' or abs(index-D(str(transcript['field']['value'])))>D('0.0000005'): raise ValueError('Resolver and Decimal mismatch')
 output={'status':'NON_ADMITTED_SOURCE_PROVENANCE_AND_ASOF_PENDING','units':'INR crore', 'rows':rows,'meanPct':str(mean),'populationDeviationPct':str(sd),'rawIndex':str(index),'resolverRounded':transcript['field']['value'],'warnings':['User-provided original FY22 size and SHA-256 match the reconstructed bytes; this does not independently verify the original source or public dissemination.','Source origin, cutoff dissemination, simulated as-of, five-year comparability and supplemental audit remain open.']}
 (root/'gcpl-five-year-independent.json').write_text(json.dumps(output,indent=2)+'\n',encoding='utf8');print('Decimal',index,'resolver',transcript['field']['value'])
