"""Identify dated exchange submissions embedded in the exact pinned 14 FY PDFs.

A board signature is not itself dissemination. Generic web notices and same-name
annual reports are not treated as proof of a particular PDF's dated identity.
This does not establish timing of all supplementary / lookback sources.
"""
import hashlib,json,subprocess,re
import pymupdf
from consumer_e06_closure_check import H,load
from consumer_lookback_sample_audit import R,C,I,pinned
SPECS={
 ('NESTLE_INDIA','FY2025-26'):{'date':'2026-06-05','patterns':[r'5th June 2026',r'BSE Limited',r'National Stock Exchange',r'Please find enclosed the electronic copy of the Annual Report for the financial year ended 31st March 2026',r'Date: 2026\.06\.05 15:27:14'], 'context':'Dated issuer letter addressed to BSE/NSE, enclosing electronic annual report and describing distribution/upload; signature time corroborates letter date. Exchange receipt is not independently established.'},
 ('MARICO','FY2024-25'):{'date':'2025-07-24','patterns':[r'July 24, 2025',r'BSE Limited',r'National Stock exchange',r'please find enclosed the revised Integrated Annual Report',r'Date: 2025\.07\.24 19:03:52'], 'context':'Dated issuer letter addressed to BSE/NSE, enclosing revised FY25 report, digitally signed. Do not backdate revised PDF to the earlier July 11 letter; exchange receipt is not independently established.'},
 ('AVENUE_SUPERMARTS','FY2024-25'):{'date':'2025-07-19','patterns':[r'19th July, 2025',r'BSE Limited',r'National Stock Exchange',r'please find enclosed herewith Annual Report for the Financial Year 2024-25',r'Date: 2025\.07\.19 19:42:41'], 'context':'Dated issuer letter addressed to BSE/NSE enclosing the FY25 annual report and describing its availability; signature time corroborates letter date. Exchange receipt is not independently established.'}}

def date_from_cover(text,spec):
 for pattern in spec['patterns']:
  if not re.search(pattern,text,re.I):raise ValueError('Missing dated cover evidence: '+pattern)
 return spec['date']
def build(candidate,inv,read_git=None):
 if read_git is None:read_git=lambda ref:subprocess.check_output(['git','show',C+':evidence/consumer-e06-source-archive/'+ref],cwd=R)
 if candidate['observationAsOf']!='2026-12-04' or len(candidate['observations'])!=14:raise ValueError('Unexpected candidate or cutoff')
 rows=[]
 for r in candidate['observations']:
  issuer,fy=r['issuer'],r['fiscalYear'];prefix='/'+issuer+'/'+fy+'/ANNUAL_REPORT/'
  matches=[x for x in inv['records'] if prefix in x['ref'] and x['ref'].endswith('.pdf')]
  if len(matches)!=1:raise ValueError('Missing or ambiguous annual-report source '+r['recordId'])
  source=matches[0];spec=SPECS.get((issuer,fy));row={'recordId':r['recordId'],'periodEnd':r['recordId'][-10:],'cutoff':'2026-12-04',
   'annualReport':{'ref':source['ref'],'sha256':source['expectedSha256']},'disseminationDate':None,'status':'NOT_VERIFIED','citation':None,
   'note':'No verified dissemination proof for the exact annual-report PDF has been established by this check.'}
  if spec:
   blob=read_git(source['ref'])
   if hashlib.sha256(blob).hexdigest()!=source['expectedSha256']:raise ValueError('PDF hash mismatch: '+source['ref'])
   doc=pymupdf.open(stream=blob,filetype='pdf')
   try:text=' '.join(doc[0].get_text().split())
   finally:doc.close()
   date=date_from_cover(text,spec)
   if date>'2026-12-04':raise ValueError('Date after cutoff '+r['recordId'])
   row.update(disseminationDate=date,status='DATED_ISSUER_SUBMISSION_LETTER_EMBEDDED',citation={'ref':source['ref'],'sha256':source['expectedSha256'],'pdfPage':1,'patterns':spec['patterns']},note=spec['context'])
  if issuer=='HINDUSTAN_UNILEVER' and fy=='FY2024-25':row['otherEvidence']='May 29 2025 issuer/BSE annual-report dissemination corroboration and determination; source byte identity not verified against the pinned PDF. Separate May 30 price date.'
  if issuer=='BRITANNIA' and fy=='FY2025-26':row['otherEvidence']='July 16 annual-report submission is corroborated externally, but equivalence to the pinned September-named PDF is not established.'
  rows.append(row)
 return {'schema':'consumer-e06-dissemination-check/1','candidateDigest':candidate['candidateDigest'],'sourceEvidenceCommit':C,'status':'PARTIAL_NOT_GATE_ADMISSION',
  'recordCount':len(rows),'datedEmbeddedLetterCount':sum(r['disseminationDate'] is not None for r in rows),'unverifiedCount':sum(r['disseminationDate'] is None for r in rows),
  'records':rows,'limitations':['Dates are issuer-dated enclosed-report submission or dispatch statements, not independently verified exchange receipt timestamps.',
   'The other 11 records have unknown exact-PDF dissemination in this local check, not evidence that reports were late or unavailable.',
   'Additional historical lookback and supplemental documents may require separate source availability evidence.'],'frozen':False,'gateCounted':False}
def main():
 import sys
 try:
  data=load();candidate=data['lookback-working-candidate/consumer_lookback_candidate.json'];inv=pinned(H/'consumer-source-inventory.json',I);result=build(candidate,inv);print(json.dumps(result,indent=2));return 1 if result['unverifiedCount'] else 0
 except (FileNotFoundError,ValueError,KeyError,subprocess.CalledProcessError) as e:print('ERROR: '+str(e),file=sys.stderr);return 2
if __name__=='__main__':raise SystemExit(main())
