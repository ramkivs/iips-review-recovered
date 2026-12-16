"""Read-only Dabur FY25/FY26 balance-sheet/note probe. No scoring, admission or prose export."""
import hashlib,json,os,re
from decimal import Decimal as D
from pathlib import Path

POOL='ad8bb7faed505a5a7b6192438d2aa2d194227e9468ec0e96b44184fcda2e1cab'
LEADS='b65416e3ad63f2abc48e4768ed268155f2afdfd2122e94ea33f34706a4d44294'
PLAN={'FY2024-25':[345,346,389,390,393,394,399,401,402],
      'FY2025-26':[411,412,448,449,453,465,480,483]}
TAGS={
 'consolidated':'consolidated','standalone':'standalone','balanceSheet':'balancesheet','pnl':'statementofprofit',
 'crore':'crore','million':'million','2025':'2025','2026':'2026','2024':'2024',
 'equity':'totalequity|otherequity|sharecapital|equityattributable','cash':'cashandcashequivalent',
 'otherBank':'bankbalancesotherthan|otherbankbalances','assets':'totalassets','liabilities':'totalequityandliabilit|totalliabilit',
 'borrowing':'borrowing','maturity':'currentmaturit|maturitoflongterm|currentportion|repaymentoflongterm',
 'lease':'leaseliabilit|leaseobligation','current':'(?<!non)current','noncurrent':'noncurrent',
 'overdraft':'overdraft','bank':'bank','credit':'cashcredit|creditfacilit','loan':'loan','commercialPaper':'commercialpaper',
 'debenture':'debenture','security':'secured|unsecured','total':'total','finance':'financecost',
 'da':'depreciation|amorti[sz]ation','pbt':'profitbeforetax','tax':'taxexpense|currenttax|deferredtax',
 'profit':'profitfortheyear|profitaftertax','owners':'ownersofthe|equityholders|attributableto',
 'noncontrolling':'noncontrolling','issued':'issued','closing':'attheend|closingbalance|asat31',
 'discontinued':'discontinued','restated':'restated|regrouped|reclassified','interest':'interest',
}
NUM=re.compile(r'[-–—]|\(?[-+]?\d[\d,]*(?:\.\d+)?%?\)?')
AMOUNT=re.compile(r'\(?[\d,]+\.\d\d\)?')
def req(x,msg):
 if not x:raise ValueError(msg)
def load(folder,name,pin):
 raw=(folder/name).read_bytes();req(hashlib.sha256(raw).hexdigest()==pin,'Original bytes required: '+name);return json.loads(raw)
def tags(s):
 t=re.sub('[^a-z0-9]','',s.lower());return [k for k,v in TAGS.items() if re.search(v,t)]
def getrows(page):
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
  rows.append(dict(row=i+1,y=round(line[0][3],1),signals=tags(text),
                   adjacentSignals=tags((texts[i-1]+' ' if i else '')+text),cells=cells))
 return dict(pdfPage=page.number+1,panel='full',signals=tags(' '.join(texts)),rows=[r for r in rows if r['signals'] or r['cells']])
def pair(table,n):
 row,=[r for r in table['rows'] if r['row']==n];values=[t for _,t in row['cells'] if AMOUNT.fullmatch(t)]
 req(len(values)==2,'Expected two decimal amounts on page %s row %s'%(table['pdfPage'],n))
 return [D(t.replace(',','').replace('(','-').replace(')','')) for t in values]

def main():
 import pymupdf
 folder=Path.home()/'Downloads';leads=load(folder,'consumer_metric_leads.review.json',LEADS);pool=load(folder,'consumer_corrected_pool.review.json',POOL)
 root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True);out=folder/'consumer_dabur_capital_probe.review.json'
 req(not out.exists() and not out.resolve().is_relative_to(root.parent),'Existing or unsafe output')
 records=[]
 for fy,pages in PLAN.items():
  doc,=[d for d in leads['documents'] if d['ref'].startswith('docs/DABUR/'+fy+'/ANNUAL_REPORT/')]
  target,=[o for o in pool['observations'] if o['issuer']=='DABUR' and o['fiscalYear']==fy]
  req(pool['sourcePins'][doc['ref']]==doc['sha256'],'Source detached from corrected pool')
  path=(root/doc['ref'][5:]).resolve(strict=True);req(path.is_relative_to(root),'Unsafe PDF path')
  raw=path.read_bytes();req(hashlib.sha256(raw).hexdigest()==doc['sha256'],'PDF hash changed')
  with pymupdf.open(stream=raw,filetype='pdf') as pdf:tables=[getrows(pdf[n-1]) for n in pages]
  bs=tables[0];pl=tables[1];required={'consolidated','balanceSheet','crore','2025',('2026' if fy=='FY2025-26' else '2024')}
  req(required<=set(bs['signals']) and 'standalone' not in bs['signals'],'Unclear balance-sheet panel')
  req({'consolidated','pnl','crore','2025'}<=set(pl['signals']) and 'standalone' not in pl['signals'],'Unclear P&L panel')
  totals={'equity':40,'longTerm':44,'noncurrentLease':45,'currentIncludingMaturities':52,'currentLease':53,'cash':27,'totalAssets':63}
  values={k:pair(bs,n) for k,n in totals.items()};pbt=pair(pl,25);curtax=pair(pl,27);deftax=pair(pl,28);tax=pair(pl,29);pat=pair(pl,30)
  for i in range(2):req(curtax[i]+deftax[i]==tax[i] and pbt[i]-tax[i]==pat[i],'P&L tax bridge mismatch')
  if fy=='FY2025-26':
   for k in totals:req(values[k][1]==previous[k][0],'Prior BS mismatch '+k)
   req(pbt[1]==previousPbt[0] and tax[1]==previousTax[0],'Prior P&L mismatch')
  previous=values;previousPbt=pbt;previousTax=tax
  records.append(dict(recordId=target['recordId'],base=target['base'],ref=doc['ref'],sha256=doc['sha256'],tables=tables,
     observed={**values,'pbt':pbt,'tax':tax,'pat':pat}))
  print(fy,len(tables),'pages verified',flush=True)
 report=dict(schema='consumer-dabur-capital-probe/1',poolPin=POOL,leadsPin=LEADS,status='NOTE_REVIEW_REQUIRED',gateCounted=False,records=records)
 with out.open('x',encoding='utf8') as f:json.dump(report,f,indent=2,default=str)
 print(out)
if __name__=='__main__':main()
