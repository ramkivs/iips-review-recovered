"""Consumer D4. Reconcile identifiers and extract bounded activity evidence, not filing text.
Requires consumer_identity_scan.py alongside this file. Never writes to the archive or pilot.
"""
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import re
import unicodedata

import pymupdf
from consumer_identity_scan import NAMES, PIN

SCAN = '5e0998c37fdaaaf5ba878cd3df20d19dd6bd3cc3b59f511128241480248e4540'


def checked(file, pin):
    data = file.read_bytes()
    if hashlib.sha256(data).hexdigest() != pin:
        raise ValueError('Changed file: '+file.name)
    return data


def compact(text):
    return re.sub('[^a-z0-9]', '', unicodedata.normalize('NFKD',text).lower())


def valid_isin(code):
    if not re.fullmatch('INE[A-Z0-9]{6}[0-9]{3}', code):
        return False
    digits = ''.join(str(int(ch,36)) for ch in code)
    values = [int(n)*(1+i%2) for i,n in enumerate(reversed(digits))]
    return sum(n//10+n%10 for n in values)%10 == 0


def identities(folder):
    pool = json.loads(checked(folder/'consumer_corrected_pool.review.json',PIN))
    scan = json.loads(checked(folder/'consumer_identity_scan.review.json',SCAN))
    if scan['poolPin'] != PIN or len(scan['records']) != len(pool['observations']):
        raise ValueError('Pool mismatch')
    (ref,pin), = [(k,v) for k,v in pool['sourcePins'].items() if k.startswith('csv/BhavCopy_BSE_')]
    raw = checked(folder/ref.split('/')[1],pin)
    reader = csv.DictReader(io.StringIO(raw.decode('utf-8-sig')))
    stocks = [(reader.line_num,r) for r in reader if r['TradDt']=='2025-05-30' and r['Src']=='BSE'
              and r['Sgmt']=='CM' and r['FinInstrmTp']=='STK']
    records = []
    for r,o in zip(scan['records'],pool['observations']):
        issuer = o['issuer']
        if (r['recordId']!=o['recordId'] or r['sha256']!=pool['sourcePins'][r['ref']] or
                r['ref'].split('/')[1:4]!=[issuer,o['fiscalYear'],'ANNUAL_REPORT']):
            raise ValueError('Detached identity evidence')
        candidates = r['identifierCandidates']
        cins = {k:sorted({x['pdfPage'] for x in hits if x['labelNearby'] and x['issuerNameNearby']})
                for k,hits in candidates.items() if re.fullmatch(r'L\d{5}[A-Z]{2}\d{4}PLC\d{6}',k)}
        # Require repeated attribution on distinct pages, never choose the most frequent CIN.
        cin, = [k for k,pages in cins.items() if len(pages)>=2]
        (line,stock), = [(line,v) for line,v in stocks if valid_isin(v['ISIN']) and
                        re.sub('(limited|ltd)$','',compact(v['FinInstrmNm']))==NAMES[issuer] and
                        any(x['labelNearby'] for x in candidates.get(v['ISIN'],[]))]
        isin = stock['ISIN']
        records.append(dict(recordId=r['recordId'],issuer=issuer,ref=r['ref'],sha256=r['sha256'],
                            cin=cin,cinPages=cins[cin],otherNamedCins={k:v for k,v in cins.items() if v and k!=cin},
                            isin=isin,isinPages=sorted({x['pdfPage'] for x in candidates[isin] if x['labelNearby']}),
                            bseCode=stock['FinInstrmId'],bseName=stock['FinInstrmNm'],bseLine=line))
    for field in ['cin','isin','bseCode']:
        pairs = {(r['issuer'],r[field]) for r in records}
        if len(pairs)!=len(NAMES) or len({v for _,v in pairs})!=len(NAMES):
            raise ValueError('Conflicting '+field)
    return dict(schema='consumer-identity-crosscheck/1',poolPin=PIN,scanPin=SCAN,
                bse=dict(ref=ref,sha256=pin,date='2025-05-30',use='identity only'),
                records=records,gateCounted=False,classification='LEADS_ONLY')


ANCHORS = dict(activity=r'principallyengaged|primarilyengaged|engagedinthe|businessof|mainbusinessactivit|principalactivit|principalbusiness|natureofbusiness',
               segment=r'reportablesegment|operatingsegment|segmentinformation',
               turnover=r'turnovercontributed|oftotalturnover|contributingto|niccode|ofturnover',
               portfolio=r'ourbrands|brandportfolio|portfolioofbrands|brandsinclude|keybrands|leadingbrands|houseofbrands|underbrands|underthebrands')
CATEGORIES = dict(care=r'homecare|personalcare|haircare|oralcare|skincare|healthcare',
                  goods=r'fastmovingconsumergoods|fmcg|consumerproducts|consumergoods',
                  foods=r'food|beverage|nutrition|biscuits|bakery|dairy|milkproduct|confectionery|edibleoil|coffee',
                  coatings=r'decorativepaint|coatings|manufactureofpaint|paintsand|paintproducts|homedecor',
                  retail=r'retailtrade|retailing|retailbusiness|retailstores|supermarket|hypermarket|organisedretail|organizedretail',
                  restaurants=r'restaurant|quickservice|foodservice|franchise',
                  branded=r'branded|ownbrands|brandportfolio|ourbrands|portfolioofbrands')
# Brand strings are search terms only. Even a match does not establish ownership.
BRANDS = dict(HINDUSTAN_UNILEVER='surfexcel dove lifebuoy horlicks',
              DABUR='vatika realfruit redpaste hajmola odonil daburchyawanprash',
              ASIAN_PAINTS='asianpaints royale apcolite tractor',
              NESTLE_INDIA='maggi nescafe kitkat milkmaid munch cerelac',
              BRITANNIA='goodday mariegold nutrichoice tiger milkbikis fiftyfifty',
              MARICO='parachute saffola livon setwet',
              AVENUE_SUPERMARTS='dmart',JUBILANT_FOODWORKS='dominos dunkin popeyes')


def activity(pdf, issuer):
    evidence=[]
    for page in pdf:
        for panel in (['left','right'] if page.rect.width>page.rect.height else ['full']):
            clip=page.rect
            if panel=='left':clip.x1=page.rect.width/2
            if panel=='right':clip.x0=page.rect.width/2
            blocks=page.get_text('blocks',clip=clip,sort=True)
            text=''; starts=[]
            for block in blocks:
                if block[6]!=0:continue
                starts.append((len(text),round(block[1],1)))
                text+=compact(block[4])
            for kind,pattern in ANCHORS.items():
                for hit in re.finditer(pattern,text):
                    context=text[max(0,hit.start()-100):hit.end()+450]
                    tags=[k for k,v in CATEGORIES.items() if re.search(v,context)]
                    brands=[k for k in BRANDS[issuer].lower().split() if k in context]
                    if not (tags or brands):continue
                    y=next(y for pos,y in reversed(starts) if pos<=hit.start())
                    evidence.append(dict(pdfPage=page.number+1,panel=panel,blockY=y,anchor=kind,
                        categories=tags,brandTerms=brands,legalNameNearby=NAMES[issuer] in context,
                        panelSignals=[k for k in ('consolidated','standalone') if k in text]))
    return evidence


def main():
    folder=Path.home()/'Downloads'
    out=folder/'consumer_identity_crosscheck.review.json'
    root=Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
    roots={'docs':root,'corrections':(root.parent/'corrections').resolve(strict=True)}
    if out.exists() or any(out.resolve().is_relative_to(r) for r in roots.values()):
        raise ValueError('Existing or unsafe output')
    report=identities(folder)
    for r in report['records']:
        area,path=r['ref'].split('/',1)
        file=(roots[area]/path).resolve(strict=True)
        if not file.is_relative_to(roots[area]):raise ValueError('Unsafe path')
        with pymupdf.open(stream=checked(file,r['sha256']),filetype='pdf') as pdf:
            r['activityEvidence']=activity(pdf,r['issuer'])
        print(r['recordId'],r['cin'],r['isin'],len(r['activityEvidence']),'activity leads',flush=True)
    with out.open('x',encoding='utf-8') as f:
        json.dump(report,f,indent=2,ensure_ascii=False)
    print(out)


if __name__=='__main__':main()
