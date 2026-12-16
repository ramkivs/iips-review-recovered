"""Read-only Consumer identity and activity leads. No PDF prose, no classification decisions."""
import hashlib
import json
import os
from pathlib import Path
import re
import unicodedata

import pymupdf

PIN = 'ad8bb7faed505a5a7b6192438d2aa2d194227e9468ec0e96b44184fcda2e1cab'
NAMES = dict(HINDUSTAN_UNILEVER='hindustanunilever', DABUR='daburindia',
             ASIAN_PAINTS='asianpaints', NESTLE_INDIA='nestleindia',
             BRITANNIA='britanniaindustries', MARICO='marico',
             AVENUE_SUPERMARTS='avenuesupermarts', JUBILANT_FOODWORKS='jubilantfoodworks')
CIN = re.compile(r'[LU]\d{5}[A-Z]{2}(?:18|19|20)\d{2}[A-Z]{3}\d{6}')
ISIN = re.compile(r'INE[A-Z0-9]{8}\d')
SIGNALS = {
    'principalActivity':r'principalbusiness|principalactivit|natureofbusiness|primarilyengaged|engagedinthe|mainbusinessactivit',
    'reportingSegment':r'operatingsegment|reportablesegment|segmentinformation|segmentreporting',
    'corporateInfo':r'corporateinformation|generalinformation|corporateidentity|corporateidentification|registeredoffice',
    'consolidated':r'consolidatedfinancialstatements', 'standalone':r'standalonefinancialstatements',
    'brands':r'ourbrands|portfolioofbrands|brandportfolio|leadingbrands|multiplebrands|houseofbrands|keybrands',
    'branded':r'brandedproducts|brandedgoods|ownbrands|brandedconsumer',
    'consumerGoods':r'fastmovingconsumergoods|fmcg|consumergoods|consumerproducts',
    'care':r'personalcare|homecare|oralcare|haircare|skincare',
    'foods':r'foodproducts|foodandbeverage|foodsandbeverage|packagedfood|nutritionproducts|biscuits|bakery|edibleoils',
    'paint':r'paints|coatings|decorativepaint|homedecor',
    'retail':r'retailing|retailbusiness|retailtrade|organisedretail|organizedretail|retailstores',
    'stores':r'supermarkets?|hypermarkets?|chainofstores|dmartstores',
    'restaurant':r'restaurants?|quickservice|foodservice|qsr', 'franchise':r'franchise',
}


def scan(pdf, issuer):
    name = re.compile(NAMES[issuer]+r'(?:limited|ltd)')
    identifiers, pages, legal = {}, [], []
    for page in pdf:
        number = page.number+1
        raw = unicodedata.normalize('NFKD', page.get_text('text', sort=True)).encode('ascii','ignore').decode()
        text = re.sub('[^a-z0-9]', '', raw.lower())
        matches = list(name.finditer(text))
        if matches:
            legal.append(number)
        for kind, pattern in [('CIN',CIN), ('ISIN',ISIN)]:
            for hit in pattern.finditer(text.upper()):
                left = text[max(0,hit.start()-90):hit.start()]
                nearby = any(abs(m.start()-hit.start())<350 for m in matches)
                label = ('isin' in left if kind=='ISIN' else
                         bool(re.search(r'cin|corporateidentification|corporateidentity', left)))
                identifiers.setdefault(hit.group(),[]).append(dict(pdfPage=number,kind=kind,
                                                                  issuerNameNearby=nearby,labelNearby=label))
        tags = [k for k,v in SIGNALS.items() if re.search(v,text)]
        if not tags:
            continue
        activity = [t for t in tags if t not in ('principalActivity','reportingSegment','corporateInfo','consolidated','standalone')]
        if activity and (matches or len(activity)>=2 or 'principalActivity' in tags or 'reportingSegment' in tags):
            pages.append(dict(pdfPage=number,issuerName=bool(matches),signals=tags))
    # Presence alone is not attribution: subsidiary CINs and debt ISINs also occur.
    return dict(legalNamePages=legal,identifierCandidates=identifiers,activityPages=pages,
                hasNamedCinLead=any(h['kind']=='CIN' and h['issuerNameNearby'] and h['labelNearby']
                                    for hits in identifiers.values() for h in hits))


def main():
    downloads = Path.home()/'Downloads'
    out = downloads/'consumer_identity_scan.review.json'
    root = Path(os.environ['IIPS_EVIDENCE_ARCHIVE_DIR']).resolve(strict=True)
    roots = {'docs':root,'corrections':(root.parent/'corrections').resolve(strict=True)}
    if out.exists() or any(out.resolve().is_relative_to(r) for r in roots.values()):
        raise ValueError('Existing or unsafe output; preserve prior reports')
    data = (downloads/'consumer_corrected_pool.review.json').read_bytes()
    if hashlib.sha256(data).hexdigest()!=PIN:
        raise ValueError('Expected original corrected pool bytes')
    pool = json.loads(data)
    records = []
    for o in pool['observations']:
        issuer, fy = o['issuer'], o['fiscalYear']
        (ref,pin), = [(k,v) for k,v in pool['sourcePins'].items()
                      if k.split('/')[1:4]==[issuer,fy,'ANNUAL_REPORT']]
        area,relative = ref.split('/',1)
        file = (roots[area]/relative).resolve(strict=True)
        if not file.is_relative_to(roots[area]):
            raise ValueError('Unsafe source path')
        data = file.read_bytes()
        if hashlib.sha256(data).hexdigest()!=pin:
            raise ValueError('Changed PDF: '+ref)
        with pymupdf.open(stream=data,filetype='pdf') as pdf:
            leads = scan(pdf,issuer)
        records.append(dict(recordId=o['recordId'],ref=ref,sha256=pin,**leads))
        print(issuer,fy,'named CIN lead:',leads['hasNamedCinLead'],'activity pages:',len(leads['activityPages']),flush=True)
    report = dict(schema='consumer-identity-scan/1',poolPin=PIN,gateCounted=False,
                  status='CANDIDATES_ONLY',records=records)
    with out.open('x',encoding='utf-8') as f:
        json.dump(report,f,indent=2,ensure_ascii=False)
    print(out)


if __name__=='__main__':
    main()
