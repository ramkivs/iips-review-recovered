"""Pinned Asian Paints capital note probe; unscored, additive-evidence only."""
import hashlib,json,os,re
from decimal import Decimal as D
from pathlib import Path
POOL='ad8bb7faed505a5a7b6192438d2aa2d194227e9468ec0e96b44184fcda2e1cab'
LEADS='b65416e3ad63f2abc48e4768ed268155f2afdfd2122e94ea33f34706a4d44294'
PLAN={
 'FY2024-25':[(222,'left'),(222,'right'),(223,'left'),(246,'right'),(247,'left'),(247,'right'),(248,'left'),(248,'right')],
 'FY2025-26':[(232,'left'),(232,'right'),(233,'left'),(256,'right'),(257,'left'),(257,'right'),(258,'left'),(258,'right')],
}
PAT={'consolidated':'consolidated','standalone':'standalone','balanceSheet':'balancesheet','pnl':'statementofprofit',
 'crore':'crore','2024':'2024','2025':'2025','2026':'2026','equity':'totalequity|equityattributable|equitysharecapital',
 'cash':'cashandcashequivalent','otherBank':'bankbalancesotherthan|otherbankbalances',
 'borrowings':'borrowing','currentMaturities':'currentmaturit(?:y|ies)|currentportionoflongterm',
 'maturities':'maturit(?:y|ies)|maturing','current':'(?<!non)current','noncurrent':'noncurrent',
 'shortTerm':'shortterm','longTerm':'longterm','lease':'leaseliabilit|leaseobligation','loan':'loans?',
 'termLoan':'termloan','debenture':'debentures?','bank':'bank','overdraft':'overdraft','credit':'cashcredit|creditfacilit',
 'financialLiabilities':'financialliabilit','otherFinancialLiabilities':'otherfinancialliabilit','interestAccrued':'interestaccrued',
 'security':'secured|unsecured','repayment':'repayable|repayment|repaid','total':'total',
 'pbt':'profitbeforetax','finance':'financecost','da':'depreciation|amorti[sz]ation',
 'tax':'taxexpense|currenttax|deferredtax','profit':'profitfortheyear|profitaftertax',
 'assets':'totalassets','owners':'ownersofthe|equityholders|attributableto',
 'restated':'restated|regrouped|reclassified','nil':'nil|none','discontinued':'discontinued'}
NUM=re.compile(r'[-–—]|\(?[-+]?\d[\d,]*(?:\.\d+)?%?\)?')
AMOUNT=re.compile(r'\(?[\d,]+\.\d\d\)?')
def req(v,msg):
 if not v:raise ValueError(msg)
def read(folder,name,pin):
 raw=(folder/name).read_bytes();req(hashlib.sha256(raw).hexdigest()==pin,'Original file required: '+name);return json.loads(raw)
def tags(text):
 c=re.sub('[^a-z0-9]','',text.lower());return [k for k,v in PAT.items() if re.search(v,c)]
def scan(page,side):
 bands=[];half=page.rect.width/2
 for w in sorted(page.get_text('words'),key=lambda x:x[3]):
  if (w[0]<half)!=(side=='left'):continue
  if not bands or w[3]-bands[-1][0][3]>2.6:bands.append([])
  bands[-1].append(w)
 rows=[];texts=[]
 for i,line in enumerate(bands):
  line.sort(key=lambda w:w[0]);text=' '.join(w[4] for w in line);texts.append(text);cells=[]
  for w in line:
   t=w[4].strip('₹ `').replace('−','-')
   if NUM.fullmatch(t):cells.append([round(w[2],1),t])
  sig=tags(text)
  if sig or cells:rows.append(dict(row=i+1,y=round(line[0][3],1),signals=sig,adjacentSignals=tags((texts[i-1]+' ' if i else '')+text),cells=cells))
 return dict(pdfPage=page.number+1,panel=side,signals=tags(' '.join(texts)),rows=rows)
def pair(table,n):
 rows=[r for r in table['rows'] if r['row']==n];req(len(rows)==1,'Missing row %s/%s/%s'%(table['pdfPage'],table['panel'],n))
 tokens=[t for _,t in rows[0]['cells'] if AMOUNT.fullmatch(t)];req(len(tokens)==2,'Expected two monetary columns %s/%s/%s'%(table['pdfPage'],table['panel'],n))
 return [D(t.replace(',','').replace('(','-').replace(')','')) for t in tokens]

def main():
 import pymupdf
 folder=Path.home()/'Downloads';pool=read(folder,'consumer_corrected_pool.review.json',POOL);leads=read(folder,'consumer_metric_leads.review.json',LEADS)
 root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True);out=folder/'consumer_asian_capital_probe.review.json'
 req(not out.exists() and not out.resolve().is_relative_to(root.parent),'Existing or unsafe output')
 records=[];previous=None
 for i,(fy,plan) in enumerate(PLAN.items()):
  doc,=[r for r in leads['documents'] if r['ref'].startswith('docs/ASIAN_PAINTS/'+fy+'/ANNUAL_REPORT/')]
  target,=[r for r in pool['observations'] if r['issuer']=='ASIAN_PAINTS' and r['fiscalYear']==fy]
  req(pool['sourcePins'][doc['ref']]==doc['sha256'],'Source detached from corrected pool')
  path=(root/doc['ref'][5:]).resolve(strict=True);req(path.is_relative_to(root),'Unsafe source')
  raw=path.read_bytes();req(hashlib.sha256(raw).hexdigest()==doc['sha256'],'Source PDF changed')
  with pymupdf.open(stream=raw,filetype='pdf') as pdf:tables=[scan(pdf[n-1],side) for n,side in plan]
  bs,right,pl=tables[:3]
  for table,flag in ((bs,'balanceSheet'),(right,'balanceSheet'),(pl,'pnl')):
   req({'consolidated','crore',flag}<=set(table['signals']) and 'standalone' not in table['signals'],'Ambiguous panel scope')
  nums={'equity':pair(bs,40+2*i),'longTerm':pair(bs,44+2*i),'noncurrentLease':pair(bs,45+2*i),
        'cash':pair(bs,28+i),'currentBorrowing':pair(right,10),'currentLease':pair(right,11),'totalLiabilitiesEquity':pair(right,21),
        'pbt':pair(pl,28+i),'finance':pair(pl,22),'da':pair(pl,23),'tax':pair(pl,33+i),'pat':pair(pl,34+i)}
  for j in (0,1):
   req(sum(pair(pl,n+i)[j] for n in (30,31,32))==nums['tax'][j] and nums['pbt'][j]-nums['tax'][j]==nums['pat'][j],'P&L tax bridge mismatch')
  if previous:
   for k in nums:req(nums[k][1]==previous[k][0],'Comparative changed: '+k)
  previous=nums
  records.append(dict(recordId=target['recordId'],base=target['base'],ref=doc['ref'],sha256=doc['sha256'],observed=nums,tables=tables))
  print(fy,len(tables),'panels verified',flush=True)
 report=dict(schema='consumer-asian-capital-probe/1',poolPin=POOL,leadsPin=LEADS,status='NOTE_REVIEW_REQUIRED',gateCounted=False,records=records)
 with out.open('x',encoding='utf8') as f:json.dump(report,f,indent=2,default=str,ensure_ascii=False)
 print(out)
if __name__=='__main__':main()
