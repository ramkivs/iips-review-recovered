"""Pinned Jubilant source: controlled overdraft and discontinued-scope leads; no scoring."""
import hashlib
import json
import os
from pathlib import Path
import re

CAPITAL_PIN='8fe5077d39865b7639d107c82d11e0b41971a83ed2d6dd1dc6a10571ab0806eb'
DETAIL_PIN='f2b795ab802f9cc364d65c0a3389284b186ca1293818c668ee19ea49db620108'
PATTERNS={
 'overdraft':r'overdrafts?', 'bankOverdraft':r'bankoverdrafts?|overdrafts?frombanks?',
 'bookOverdraft':r'bookoverdrafts?|overdrafts?asperbooks|bookbankoverdrafts?',
 'bank':r'banks?', 'book':r'books?', 'cashCredit':r'cashcredit', 'workingCapital':r'workingcapital',
 'borrowing':r'borrowings?', 'loan':r'loans?', 'secured':r'(?<!un)secured', 'unsecured':r'unsecured',
 'interest':r'interest', 'interestAccrued':r'interestaccrued', 'repayableOnDemand':r'repayableondemand',
 'cashEquivalent':r'cashandcashequivalents?', 'bankBalance':r'bankbalances?',
 'otherFinancialLiabilities':r'otherfinancialliabilit', 'currentLiabilities':r'currentliabilit',
 'tradePayables':r'tradepayables?', 'otherCurrentLiabilities':r'othercurrentliabilit',
 'lease':r'leaseliabilit', 'heldForSale':r'heldforsale', 'discontinued':r'discontinuedoperations?',
 'continuing':r'continuingoperations?', 'disposal':r'disposal|disposed|saleof',
 'loss':r'loss', 'profitBeforeTax':r'profitbeforetax', 'tax':r'tax',
 'financeCosts':r'financecosts?', 'depreciation':r'depreciation', 'amortisation':r'amorti[sz]ation',
 'otherExpense':r'otherexpenses?', 'total':r'total', 'provision':r'provisions?',
 'consolidated':r'consolidated', 'standalone':r'standalone|separatefinancialstatements',
 '2025':r'2025', '2024':r'2024', 'million':r'million|inmn', 'crore':r'crore',
 'nonCurrent':r'noncurrent', 'current':r'(?<!non)current',
}
NUMBER=re.compile(r'[-–—]|\(?[-+]?\d[\d,]*(?:\.\d+)?%?\)?')

def pinned(path,pin):
 raw=path.read_bytes()
 if hashlib.sha256(raw).hexdigest()!=pin:raise ValueError('Original file required: '+path.name)
 return json.loads(raw)

def signals(text):
 s=re.sub('[^a-z0-9]','',text.lower())
 return [k for k,v in PATTERNS.items() if re.search(v,s)]

def panels(page):
 split=page.rect.width>page.rect.height
 for side in (['left','right'] if split else ['full']):
  bands=[]
  for w in sorted(page.get_text('words'),key=lambda x:x[3]):
   if split and ((w[0]<page.rect.width/2)!=(side=='left')):continue
   if not bands or w[3]-bands[-1][0][3]>2.6:bands.append([])
   bands[-1].append(w)
  yield side,[sorted(line,key=lambda x:x[0]) for line in bands]

def scan(pdf):
 results=[]
 for page in pdf:
  n=page.number+1
  for side,lines in panels(page):
   raw=[' '.join(w[4] for w in line) for line in lines]
   # Restrict hits to individual lines or adjacent split lines; a full-page coincidence is not proof.
   anchors=set()
   for i,text in enumerate(raw):
    pair=(raw[i-1]+' '+text) if i else text
    compact=re.sub('[^a-z]','',pair.lower())
    if 'overdraft' in compact:anchors.add(i)
   # Note 41 and P&L preserve controlled nearby context for scope, not raw filing prose.
   near_scope=(n,side) in {(75,'right'),(106,'right'),(107,'left')}
   if not anchors and not near_scope:continue
   selected=set()
   for i in anchors:selected.update(range(max(0,i-4),min(len(lines),i+6)))
   if near_scope:
    selected.update(i for i,t in enumerate(raw) if set(signals(t))&{'heldForSale','discontinued','continuing','profitBeforeTax','financeCosts','depreciation','amortisation','tax','tradePayables','otherCurrentLiabilities','provision','otherExpense'})
   rows=[]
   for i in sorted(selected):
    line=lines[i];cells=[]
    for w in line:
     token=w[4].strip('₹ `').replace('−','-')
     if NUMBER.fullmatch(token):cells.append([round(w[2],1),token])
    text=raw[i];previous=raw[i-1] if i else ''
    rows.append(dict(row=i+1,y=round(line[0][3],1),cells=cells,tags=signals(text),
                     adjacentTags=signals(previous+' '+text) if previous else []))
   results.append(dict(pdfPage=n,panel=side,panelTags=signals(' '.join(raw)),
                       overdraftAnchorRows=[i+1 for i in sorted(anchors)],rows=rows))
 return results

def main():
 import pymupdf
 downloads=Path.home()/'Downloads'
 prior=pinned(downloads/'consumer_jubilant_capital.review.json',CAPITAL_PIN)
 detail=pinned(downloads/'consumer_jubilant_scope_detail.review.json',DETAIL_PIN)
 if detail['priorPin']!=CAPITAL_PIN or detail['recordId']!=prior['recordId'] or detail['sha256']!=prior['sha256']:raise ValueError('Reports do not match')
 detailrow,=[r for r in detail['rows'] if (r['pdfPage'],r['panel'],r['row'])==(94,'right',34)]
 if 'overdraft' not in detailrow['tags'] or not any(t=='38.27' for _,t in detailrow['cells']):raise ValueError('Expected overdraft lead missing')
 root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
 out=downloads/'consumer_jubilant_overdraft_check.review.json'
 if out.exists() or out.resolve().is_relative_to(root.parent):raise ValueError('Existing or unsafe output')
 area,relative=prior['ref'].split('/',1);path=(root/relative).resolve(strict=True)
 if area!='docs' or not path.is_relative_to(root):raise ValueError('Unsafe source path')
 data=path.read_bytes()
 if hashlib.sha256(data).hexdigest()!=prior['sha256']:raise ValueError('PDF hash mismatch')
 with pymupdf.open(stream=data,filetype='pdf') as pdf:results=scan(pdf)
 found=[r for t in results if (t['pdfPage'],t['panel'])==(94,'right') for r in t['rows'] if r['row']==34]
 if len(found)!=1 or found[0]['cells']!=detailrow['cells'] or found[0]['y']!=detailrow['y'] or 'overdraft' not in found[0]['tags']+found[0]['adjacentTags']:
  raise ValueError('Overdraft row drift')
 report=dict(schema='consumer-jubilant-overdraft-check/1',capitalPin=CAPITAL_PIN,detailPin=DETAIL_PIN,
             recordId=prior['recordId'],sha256=prior['sha256'],status='LEADS_ONLY',gateCounted=False,panels=results)
 with out.open('x',encoding='utf-8') as f:json.dump(report,f,indent=2,ensure_ascii=False)
 print('Source verified;',len(results),'panels. Output:',out)

if __name__=='__main__':main()
