"""Read-only D4 crosswalk and V-09 capital evidence search. No scoring, no raw text export."""
import hashlib
import json
import os
from pathlib import Path
import re

POOL = 'ad8bb7faed505a5a7b6192438d2aa2d194227e9468ec0e96b44184fcda2e1cab'
IDENTITY = 'cdda4587b81a67776cccc2274469823ab9257e420958053c478574d1d5297b66'
# Preselected panel leads, not formal classifications. A panel tag is not scope proof.
LEADS = {
    'HINDUSTAN_UNILEVER': ('segment','care',[388,194]),
    'DABUR': ('segment','foods',[367,465]),
    'ASIAN_PAINTS': ('activity','coatings',[226,236]),
    'NESTLE_INDIA': ('segment','foods',[171,163]),
    'BRITANNIA': ('segment','foods',[155,156]),
    'MARICO': ('segment','goods',[200,219]),
    'AVENUE_SUPERMARTS': ('activity','retail',[201]),
    'JUBILANT_FOODWORKS': ('portfolio','restaurants',[78]),
}
TARGETS = {'AVENUE_SUPERMARTS':(196,'full','crore'), 'JUBILANT_FOODWORKS':(75,'right','million')}


def checked(file,pin):
    raw=file.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=pin:
        raise ValueError('Original bytes required: '+file.name)
    return raw


def crosswalk(folder):
    pool=json.loads(checked(folder/'consumer_corrected_pool.review.json',POOL))
    report=json.loads(checked(folder/'consumer_identity_crosscheck.review.json',IDENTITY))
    if report['poolPin']!=POOL:raise ValueError('Detached pool')
    result=[]
    for o in pool['observations']:
        r,=[r for r in report['records'] if r['recordId']==o['recordId']]
        if o['issuer']!=r['issuer'] or pool['sourcePins'][r['ref']]!=r['sha256']:
            raise ValueError('Detached identity')
        anchor,tag,pages=LEADS[r['issuer']]
        page=pages[int(o['recordId'][-10:-6])-2025]
        evidence=r['activityEvidence']
        hits=[e for e in evidence if e['pdfPage']==page and e['anchor']==anchor and
              tag in e['categories'] and e['panelSignals']==['consolidated']]
        if not hits:raise ValueError('Missing panel lead: '+o['recordId'])
        # Do not borrow another year's brands or treat a keyword as proof of ownership.
        portfolio=[e for e in evidence if e['anchor'] in ('activity','portfolio') and len(set(e['brandTerms']))>=2]
        result.append(dict(**{k:v for k,v in r.items() if k!='activityEvidence'},
                           base=o['base'],proposedSegment=o['segment'],proposedModel=o['businessModel'],
                           panelLeads=hits,brandLeads=portfolio,classification='PROVISIONAL'))
    return result


FIELDS={
    'assets':'totalassets','liabilities':'totalliabilities|totalequityandliabilities',
    'equity':'totalequity|otherequity|sharecapital|equityattributable',
    'nci':'noncontrolling|minorityinterest','cash':'cashandcashequivalent|cashandbankbalance',
    'current':'(?<!non)currentliabilities|shortterm|currentborrowings',
    'noncurrent':'noncurrentliabilities|longterm|noncurrentborrowings',
    'debt':'borrowing|debenture|termloan|commercialpaper|bankoverdraft|cashcredit|loansfrombanks',
    'maturity':'currentmaturit|currentportion|repayableondemand|duewithinoneyear',
    'lease':'leaseliabilit|leaseobligation|leasepayments|leaserental',
    'nilLead':'noborrowing|hasnotborrowed|debtfree|nooutstandingloan|noloans|thereareno',
    'tax':'taxexpense|currenttax|deferredtax|totaltax|incometax',
    'pbt':'profitbefore|lossbefore','pat':'profitfortheyear|lossfortheyear|profitaftertax',
    'owners':'ownersofthe|equityholders|attributableto','finance':'financecost|financeexpense',
    'da':'depreciation|amorti[sz]ation','revenue':'revenuefromoperations',
    'discontinued':'discontinued|heldforsale','continuing':'continuingoperations',
    'acquisition':'acquisition|businesscombination|changeinscope',
    'total':'total|subtotal','closing':'balanceasat|closingbalance|attheendof|asat31',
    'secured':'secured|unsecured','bank':'bank|financialinstitution','principal':'principalamount',
    'changes':'financingactivities|reconciliationofliabilities|movementin',
}
FLAGS={'bs':'balancesheet','pnl':'statementofprofit','consolidated':'consolidated',
       'standalone':'standalone|separatefinancialstatements','crore':'crore','million':'million|inmn',
       'lakh':'lakh','2025':'2025','2024':'2024','march':'march','notes':'notesto',
       'discontinued':'discontinued|heldforsale','continuing':'continuingoperations',
       'acquisition':'acquisition|businesscombination','restated':'restated|regrouped|reclassified'}
NUMBER=re.compile(r'[-–—]|\(?[-+]?\d[\d,]*(?:\.\d+)?%?\)?')


def tags(text,patterns):
    return [k for k,v in patterns.items() if re.search(v,text)]


def panel(words,page,side,near):
    bands=[]
    for w in sorted(words,key=lambda w:w[3]):
        if not bands or w[3]-bands[-1][0][3]>2.6:bands.append([])
        bands[-1].append(w)
    rows=[];texts=[];keep=set()
    for n,line in enumerate(bands,1):
        line.sort(key=lambda t:t[0])
        text=re.sub('[^a-z0-9]','',''.join(t[4] for t in line).lower())
        labels=tags(text,FIELDS)
        if texts:
            labels.extend(k for k in tags(texts[-1]+text,FIELDS) if k not in labels and not re.search(FIELDS[k],texts[-1]))
        texts.append(text)
        cells=[]
        for t in line:
            token=t[4].strip('₹ `').replace('−','-')
            if NUMBER.fullmatch(token):cells.append([round(t[2],1),token])
        if set(labels)&{'debt','lease','maturity','nilLead','changes','discontinued'}:
            keep.update(range(n-5,n+10))
        rows.append(dict(row=n,y=round(line[0][3],1),labels=labels,cells=cells))
    flags=tags(''.join(texts),FLAGS)
    full=near or ('bs' in flags and any('equity' in r['labels'] for r in rows))
    if not full and not keep:return None
    return dict(pdfPage=page,panel=side,signals=flags,rows=[r for r in rows if
                (full or r['row'] in keep) and (r['labels'] or r['cells'])])


def scan(pdf,issuer):
    target,side,unit=TARGETS[issuer]
    tables=[]
    # Search the whole report, keeping pre-statement and standalone panels separate as leads.
    for page in pdf:
        n=page.number+1
        words=page.get_text('words')
        split=page.rect.width>page.rect.height
        for part in (['left','right'] if split else ['full']):
            group=[w for w in words if not split or (w[0]<page.rect.width/2)==(part=='left')]
            table=panel(group,n,part,target-2<=n<=target+1)
            if table:tables.append(table)
    match=[t for t in tables if t['pdfPage']==target and t['panel']==side]
    flags=set(match[0]['signals']) if len(match)==1 else set()
    ok={'consolidated','pnl','march','2025',unit}<=flags and 'standalone' not in flags
    return dict(pnlPage=target,pnlPanel=side,expectedUnit=unit,scopeLeadMatched=ok,tables=tables)


def brand_panels(pdf,issuer):
    # Search only the two weak years, retaining counts/locators but no prose.
    import unicodedata
    terms={'NESTLE_INDIA':['maggi','nescafe','kitkat','milkmaid','munch','cerelac'],
           'BRITANNIA':['goodday','mariegold','nutrichoice','milkbikis','fiftyfifty','treatjimjam']}[issuer]
    panels=[]
    for p in pdf:
        split=p.rect.width>p.rect.height
        for side in (['left','right'] if split else ['full']):
            clip=p.rect
            if side=='left':clip.x1=p.rect.width/2
            if side=='right':clip.x0=p.rect.width/2
            raw=unicodedata.normalize('NFKD',p.get_text('text',clip=clip,sort=True))
            text=re.sub('[^a-z0-9]','',raw.lower())
            found=[k for k in terms if k in text]
            if len(found)>=2:
                panels.append(dict(pdfPage=p.number+1,panel=side,brandTerms=found,
                    context=tags(text,{'brand':'brand','portfolio':'portfolio','products':'products','food':'food|biscuits|nutrition'})))
    return panels


def main():
    import pymupdf
    folder=Path.home()/'Downloads'
    root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
    out=folder/'consumer_coverage_probe.review.json'
    if out.exists() or out.resolve().is_relative_to(root.parent):raise ValueError('Existing or unsafe output')
    records=crosswalk(folder)
    probes=[]
    for r in records:
        weak=r['proposedModel']=='multi-brand' and not r['brandLeads']
        if not weak and r['issuer'] not in TARGETS:continue
        area,relative=r['ref'].split('/',1)
        path=(root/relative).resolve(strict=True)
        if area!='docs' or not path.is_relative_to(root):raise ValueError('Outside docs')
        with pymupdf.open(stream=checked(path,r['sha256']),filetype='pdf') as pdf:
            if weak:
                r['additionalBrandPanels']=brand_panels(pdf,r['issuer'])
                print(r['recordId'],len(r['additionalBrandPanels']),'brand panels',flush=True)
                continue
            result=scan(pdf,r['issuer'])
        probes.append(dict(recordId=r['recordId'],sha256=r['sha256'],**result))
        print(r['issuer'],len(result['tables']),'panels; P&L scope lead:',result['scopeLeadMatched'],flush=True)
    report=dict(schema='consumer-coverage-probe/1',poolPin=POOL,identityPin=IDENTITY,gateCounted=False,
                status='LEADS_ONLY',crosswalk=records,capitalProbes=probes)
    with out.open('x',encoding='utf-8') as f:json.dump(report,f,indent=2,ensure_ascii=False)
    print(out)


if __name__=='__main__':main()
