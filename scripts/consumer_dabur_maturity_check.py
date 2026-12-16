"""Targeted Dabur borrowing note classifications; output controlled signals, not prose."""
import hashlib,json,os,re
from pathlib import Path
PIN='50696abde8979d9e64b0d12b87f8d9d8f0180b683bbe7207cc40991e72822c94'
PAGES={'FY2024-25':[389,390,393,394,395,396,406,407,422,425],
       'FY2025-26':[448,449,452,453,454,455,465,480,483]}
PAT={
 'shortTerm':'shortterm','longTerm':'longterm','borrowing':'borrowings?|borrowed',
 'loan':'loans?','termLoan':'termloans?','bank':'banks?','overdraft':'overdrafts?',
 'cashCredit':'cashcredit','creditFacility':'creditfacilit','creditCard':'creditcard',
 'current':'(?<!non)current','nonCurrent':'noncurrent',
 'currentMaturities':'currentmaturit(?:y|ies)|currentportionoflongterm|currentportionofborrowings?',
 'maturities':'maturit(?:y|ies)|maturing|matured','repayment':'repayable|repayment|repaid|payableondemand',
 'debenture':'debentures?','commercialPaper':'commercialpaper','securitisation':'securiti[sz]ation',
 'secured':'(?<!un)secured','unsecured':'unsecured','lease':'leaseliabilit|leaseobligation',
 'total':'total','issued':'issued','amountDue':'amountdue|dueduring|fallingdue',
 'nonFinancial':'nonfinancial','otherFinancialLiabilities':'otherfinancialliabilit',
 'interestAccrued':'interestaccrued','interestPayable':'interestpayable',
 'relatedParty':'relatedpart','director':'director','subsidiary':'subsidiar',
 'nil':'\bnil\b|\bnone\b','noBorrowings':'noborrowings?|hasnotborrowed|withoutborrowings?',
 'crore':'crore','consolidated':'consolidated','standalone':'standalone',
 '2024':'2024','2025':'2025','2026':'2026','restated':'restated|regrouped|reclassified',
}
NUM=re.compile(r'[-–—]|\(?[-+]?\d[\d,]*(?:\.\d+)?%?\)?')

def tags(text):
 compact=re.sub('[^a-z0-9]','',text.lower())
 return [k for k,v in PAT.items() if re.search(v,compact)]

def scan(page):
 bands=[]
 for w in sorted(page.get_text('words'),key=lambda w:w[3]):
  if not bands or w[3]-bands[-1][0][3]>2.6:bands.append([])
  bands[-1].append(w)
 rows=[];texts=[]
 for i,line in enumerate(bands):
  line.sort(key=lambda w:w[0]);text=' '.join(w[4] for w in line);texts.append(text);cells=[]
  for w in line:
   token=w[4].strip('₹ `').replace('−','-')
   if NUM.fullmatch(token):cells.append([round(w[2],1),token])
  signals=tags(text);both=tags((texts[i-1]+' ' if i else '')+text)
  if signals or cells:rows.append(dict(row=i+1,y=round(line[0][3],1),signals=signals,adjacentSignals=both,cells=cells))
 return dict(pdfPage=page.number+1,signals=tags(' '.join(texts)),rows=rows)

def main():
 import pymupdf
 folder=Path.home()/'Downloads';raw=(folder/'consumer_dabur_capital_probe.review.json').read_bytes()
 if hashlib.sha256(raw).hexdigest()!=PIN:raise ValueError('Original Dabur probe bytes required')
 probe=json.loads(raw);root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
 out=folder/'consumer_dabur_maturity_check.review.json'
 if out.exists() or out.resolve().is_relative_to(root.parent):raise ValueError('Existing or unsafe output')
 reports=[]
 for fy,pages in PAGES.items():
  rec,=[r for r in probe['records'] if '/'+fy+'/' in r['ref']]
  area,rel=rec['ref'].split('/',1);path=(root/rel).resolve(strict=True)
  if area!='docs' or not path.is_relative_to(root):raise ValueError('Unsafe source')
  data=path.read_bytes()
  if hashlib.sha256(data).hexdigest()!=rec['sha256']:raise ValueError('PDF changed')
  with pymupdf.open(stream=data,filetype='pdf') as pdf:
   tables=[scan(pdf[n-1]) for n in pages]
  # Pin baseline row numbers, coordinates, and cells wherever the original probe overlaps.
  old={t['pdfPage']:t for t in rec['tables']}
  for table in tables:
   if table['pdfPage'] not in old:continue
   prior={r['row']:r for r in old[table['pdfPage']]['rows']}
   now={r['row']:r for r in table['rows']}
   for n,r in prior.items():
    if not r['cells']:continue
    if n not in now or r['y']!=now[n]['y'] or r['cells']!=now[n]['cells']:
     raise ValueError('Layout mismatch page %s row %s'%(table['pdfPage'],n))
  reports.append(dict(recordId=rec['recordId'],base=rec['base'],ref=rec['ref'],sha256=rec['sha256'],tables=tables))
  print(fy,len(tables),'pages rechecked',flush=True)
 result=dict(schema='consumer-dabur-maturity-check/1',probePin=PIN,status='CLASSIFICATION_REVIEW_REQUIRED',gateCounted=False,reports=reports)
 with out.open('x',encoding='utf8') as f:json.dump(result,f,indent=2,ensure_ascii=False)
 print(out)
if __name__=='__main__':main()
