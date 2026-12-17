"""Re-read 14 hash-pinned PDFs and apply the user's expressly labelled timing proxy.
The proxy is not proof of publication; does not touch candidate or gate state.
"""
import hashlib,json,re
from consumer_lookback_sample_audit import H,I,P,pinned,pdf,C
from consumer_e06_dissemination_check import SPECS,date_from_cover
SIG={
 ('HINDUSTAN_UNILEVER','FY2024-25'):(364,'2025-04-24',[r'Independent Auditor.s Report',r'Walker Chandiok',r'Date: 24th April, 2025']),
 ('HINDUSTAN_UNILEVER','FY2025-26'):(181,'2026-04-30',[r'Walker Chandiok',r'Date: 30th April 2026']),
 ('DABUR','FY2024-25'):(341,'2025-05-07',[r'consolidated financial statements',r'G Basu',r'Date\s*:\s*07 May 2025']),
 ('DABUR','FY2025-26'):(409,'2026-05-07',[r'G Basu',r'Date\s*:\s*07 May 2026']),
 ('ASIAN_PAINTS','FY2024-25'):(220,'2025-05-08',[r'Chartered Accountants',r'Date\s*:\s*May 8, 2025']),
 ('ASIAN_PAINTS','FY2025-26'):(230,'2026-05-29',[r'Chartered Accountants',r'Date\s*:\s*May 29, 2026']),
 ('NESTLE_INDIA','FY2024-25'):(193,'2025-04-24',[r'On behalf of the Board of Directors',r'Date:\s*24th April 2025']),
 ('BRITANNIA','FY2024-25'):(130,'2025-05-08',[r'Chartered Accountants',r'Date\s*:\s*8 May 2025']),
 ('BRITANNIA','FY2025-26'):(130,'2026-05-07',[r'Consolidated Financial Statements',r'Walker Chandiok',r'Bengaluru Membership No\.: 210122 07 May 2026']),
 ('MARICO','FY2025-26'):(188,'2026-05-05',[r'Chartered Accountants',r'Date:\s*05 May 2026']),
 ('JUBILANT_FOODWORKS','FY2024-25'):(73,'2025-05-14',[r'Chartered Accountants',r'Date:\s*May 14, 2025'])}
def build(c,inv,reader=pdf):
 if c['observationAsOf']!='2026-12-04' or len(c['observations'])!=14:raise ValueError('Unexpected candidate or cutoff')
 rows=[]
 for r in c['observations']:
  k=(r['issuer'],r['fiscalYear']);prefix=('corrections' if r['issuer']=='MARICO' else 'docs')+'/'+r['issuer']+'/'+r['fiscalYear']+'/ANNUAL_REPORT/'
  if k in SPECS:page=1;spec=SPECS[k];date=spec['date'];tier='PAGE1_EXCHANGE_LETTER';patterns=spec['patterns']
  elif k in SIG:page,date,patterns=SIG[k];tier='IN_PDF_BOARD_AUDIT_SIGNING_DATE'
  else:raise ValueError('No timing source '+str(k))
  text,ref=reader(inv,prefix,page)
  for pat in patterns:
   if not re.search(pat,text,re.I):raise ValueError('Missing signing evidence '+r['recordId']+' '+str(page)+' '+pat)
  if tier=='PAGE1_EXCHANGE_LETTER':date_from_cover(text,spec)
  if date>c['observationAsOf'] or (k==('HINDUSTAN_UNILEVER','FY2024-25') and date>'2025-05-30'):raise ValueError('Out of window '+r['recordId'])
  excerpts=[text[max(0,m.start()-100):min(len(text),m.end()+100)] for pat in patterns for m in [re.search(pat,text,re.I)]]
  rows.append({'recordId':r['recordId'],'periodEnd':r['recordId'][-10:],'date':date,'tier':tier,'source':ref,'patterns':patterns,'excerpts':excerpts,
    'interpretation':'Dated issuer cover letter, not independently verified exchange receipt' if tier=='PAGE1_EXCHANGE_LETTER' else 'Board/auditor signing date; admission proxy, not public dissemination date',
    **({'separateCorroboration':'FY25 annual-report May 29 public submission documented in CONSUMER-HUL-FY25-TIMING-CORROBORATION.md; not a byte-identity assertion.'} if k==('HINDUSTAN_UNILEVER','FY2024-25') else {})})
 if len(rows)!=14 or sum(r['tier']=='PAGE1_EXCHANGE_LETTER' for r in rows)!=3 or sum(r['tier']=='IN_PDF_BOARD_AUDIT_SIGNING_DATE' for r in rows)!=11:raise ValueError('Unexpected tiers')
 return {'schema':'consumer-e06-proxy-timing/1','candidateDigest':c['candidateDigest'],'evidenceCommit':C,'policySupplement':'CONSUMER-E06-TIMING-SUPPLEMENT-2026-12-16.md',
  'cutoff':'2026-12-04','count':14,'tiers':{'PAGE1_EXCHANGE_LETTER':3,'IN_PDF_BOARD_AUDIT_SIGNING_DATE':11},'records':rows,
  'limitations':['Signing date is not a public release date and does not prove the exact PDF existed in final form on that date.',
   'This user-authorized admission proxy applies to these annual-report dates; it does not establish actual dissemination of every supplemental/lookback input.'],'frozen':False,'gateCounted':False}
def main():
 import sys
 try:
  c=pinned(H/'lookback-working-candidate/consumer_lookback_candidate.json',P);i=pinned(H/'consumer-source-inventory.json',I);print(json.dumps(build(c,i),indent=2));return 0
 except (ValueError,KeyError,FileNotFoundError) as e:print('ERROR: '+str(e),file=sys.stderr);return 1
if __name__=='__main__':raise SystemExit(main())
