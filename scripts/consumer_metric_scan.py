"""Read-only gap scan for the 12 December Consumer observations; PyMuPDF only.
No source text, absolute paths or new scores are written. Metadata pins at end.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import pymupdf

# Leads, not accepted financial values. Keep column coordinates for comparative periods.
PATTERNS = {
    'borrowings':r'borrowings?|longtermdebt|shorttermdebt|bankoverdraft',
    'maturities':r'currentmaturit', 'leases':r'leaseliabilit|leaseobligation',
    'cash':r'cashandcashequivalent', 'equity':r'totalequity|shareholdersequity',
    'tax':r'totaltax|taxexpense|incometaxexpense', 'ownersProfit':r'owners(ofthe)?(company|parent)|equityholdersoftheparent',
    'shares':r'sharesoutstanding|numberofequityshares|sharesattheend|paidupequitysharecapital',
    'volume':r'volumegrowth|underlyingvolume|growthinvolume|volumeincrease|volumedecline|\buvg\b',
    'salesGrowth':r'revenuegrowth|salesgrowth|turnovergrowth|growthinrevenue|growthinsales|\busg\b',
    'pricing':r'pricinggrowth|pricegrowth|pricecontribution|priceledgrowth|pricingimpact'
}
SCOPE={'consolidated':'consolidated','standalone':'standalone','domestic':'domestic|indiabusiness',
       'quarter':r'quarter|q[1-4]','annual':r'yearended|fullyear|12months|twelvemonths',
       'balanceSheet':'balancesheet','pnl':'statementofprofit','crore':'crore','million':'million',
       'noncurrent':'noncurrent','current':'(?<!non)current','segment':'segment','continuing':'continuingoperations',
       'discontinued':'discontinuedoperations','nil':r'nil|noborrowings|nodebt|debtfree'}

def compact(s):return re.sub('[^a-z0-9]','',s.lower())

def tags(s,patterns):
    c=compact(s)
    return [key for key,v in patterns.items() if re.search(v,c) or (r'\b' in v and re.search(v,s.lower()))]

def panel_rows(words):
    lines=[]
    for w in sorted(words,key=lambda t:t[3]):
        if not lines or w[3]-lines[-1][0][3]>2.6:lines.append([])
        lines[-1].append(w)
    raw=[' '.join(t[4] for t in sorted(row,key=lambda t:t[0])) for row in lines]
    rows=[];anchors=set()
    for i,row in enumerate(lines):
        s=raw[i];labels=tags(s,PATTERNS)
        if i and not labels:
            labels=[k for k in tags(raw[i-1]+' '+s,PATTERNS) if k not in rows[-1]['labels'] and k not in tags(raw[i-1],PATTERNS)]
        cells=[]
        for w in sorted(row,key=lambda t:t[0]):
            val=w[4].strip('₹ `').replace('−','-')
            if re.fullmatch(r'[-–—]|\(?[-+]?\d[\d,]*(?:\.\d+)?%?\)?|%',val):cells.append([round(w[2],1),val])
        rows.append(dict(row=i+1,labels=labels,signals=tags(s,SCOPE),cells=cells))
        if labels:anchors.update(range(max(0,i-2),min(len(lines),i+3)))
    return [r for i,r in enumerate(rows) if (i in anchors and (r['labels'] or r['cells'] or r['signals'])) or re.search(r'\b202[3-6]\b',raw[i]) and r['cells'] and i<25]

def scan(data,annual):
    pages=[]
    with pymupdf.open(stream=data,filetype='pdf') as pdf:
        if pdf.needs_pass:raise ValueError('Encrypted source')
        for page in pdf:
            raw=page.get_text();keys=tags(raw,PATTERNS)
            if not keys:continue
            growth=any(k in keys for k in ('volume','salesGrowth','pricing'))
            signs=tags(raw,SCOPE)
            if not growth and (not annual or ('standalone' in signs and 'consolidated' not in signs)):continue
            words=page.get_text('words');mid=page.rect.width/2
            panels={'full':words}
            if annual and page.rect.width>page.rect.height:
                panels={'left':[w for w in words if w[0]<mid],'right':[w for w in words if w[0]>=mid]}
            for panel,group in panels.items():
                rows=panel_rows(group)
                if not any(r['labels'] for r in rows):continue
                pages.append(dict(pdfPage=page.number+1,panel=panel,signals=tags(' '.join(w[4] for w in group),SCOPE),rows=rows))
    return pages

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out',type=Path,default=Path.home()/'Downloads'/'consumer_metric_leads.review.json')
    args=ap.parse_args();base=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR')
    if not base or not Path(base).is_dir():ap.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to docs')
    root=Path(base).resolve().parent
    if args.out.exists() or args.out.resolve().is_relative_to(root):ap.error('Use --out with a new file outside the archive')
    results=[]
    for ref,pin in SOURCES.items():
        path=(root/ref).resolve(strict=True)
        if not path.is_relative_to(root):ap.error('Source escaped archive')
        data=path.read_bytes()
        if hashlib.sha256(data).hexdigest()!=pin:ap.error('Changed source: '+ref)
        annual='/ANNUAL_REPORT/' in ref
        print('/'.join(ref.split('/')[1:4]),flush=True)
        results.append(dict(ref=ref,sha256=pin,leads=scan(data,annual)))
    report=dict(schema='consumer-metric-leads/1',status='LEADS_ONLY',gateCounted=False,
        warning='Row context only; scope, annual alignment, units and signs not inferred. Cells include notes and comparative years.',documents=results)
    with args.out.open('x',encoding='utf-8') as f:json.dump(report,f,ensure_ascii=False,separators=(',',':'))
    print(len(results),'PDF hashes matched. Review:',args.out)

SOURCES = {
    "docs/ASIAN_PAINTS/FY2024-25/ANNUAL_REPORT/Asian_Paints_IR_2024-25.pdf": "471b651edb68fdb43fc052a871cac50a05482249ddbc701d4393e637e14c458b",
    "docs/ASIAN_PAINTS/FY2024-25/INVESTOR_PRESENTATION/InvestorPPTQ4FY25-ver2.pdf": "dab4dc2634f9eba4c51036bc98dd7e6116c2f9fbc73a2dca1c4be82cfa685964",
    "docs/ASIAN_PAINTS/FY2024-25/RESULTS_RELEASE/SEINTIMATIONFE08052025.pdf": "723f65a63b61a49759e97385c83c5863bdd7a2e40c56b98ca758f650d6162c8b",
    "docs/ASIAN_PAINTS/FY2025-26/ANNUAL_REPORT/Asian-Paints-rev-ar-25-26.pdf": "7942f47f19840fb48002729b245fc8477a022717fbddc4cd863e5a8eb2586359",
    "docs/ASIAN_PAINTS/FY2025-26/INVESTOR_PRESENTATION/SEIntimation-Investor-Presentation.pdf": "9b8383b756a9e9d009e6314a209dc31dd16981575283601f1431f3582d0903ef",
    "docs/ASIAN_PAINTS/FY2025-26/RESULTS_RELEASE/ASIANPAINT_29052026141542_SEIntimationoutcomeFY26.pdf": "47903e3295d551b0189f7b0534a58795292b60be0c1720ed47dc3e6eaf56a837",
    "docs/BRITANNIA/FY2024-25/ANNUAL_REPORT/B_Il_Annual_Report_for_FY_2024_25_b6d95d1717.pdf": "7beb4f068f51ee4e4efca4b6146355faa8ad66eef49973a920f2649e387a5f80",
    "docs/BRITANNIA/FY2024-25/INVESTOR_PRESENTATION/Analyst_Presentation_Q4_2024_2025_1_18ab935b1c.pdf": "57beeb1ab1c55f2934f34da2cc76b862ef7a657c41b04a1a04485001e97d0626",
    "docs/BRITANNIA/FY2024-25/RESULTS_RELEASE/Intimation_of_Final_Dividend_pdf_43b8412ff2.pdf": "9219805bcdda850fc308d74051b311144f4ade3f05100e08f51bf7377066a9c3",
    "docs/BRITANNIA/FY2025-26/ANNUAL_REPORT/AR_32044_BRITANNIA_2025_2026_A_8821120_16092026190351.pdf": "5af1b6c1b6519339fc64720a7d7747d2e773263265ba67118270d1d4ada4a461",
    "docs/BRITANNIA/FY2025-26/INVESTOR_PRESENTATION/21e6984b-318e-4f78-bc7f-31476fb60d9f.pdf": "6482ddb45000183727a6ea966907b5682fbe0cf91b132193bea52292cfb8a016",
    "docs/BRITANNIA/FY2025-26/RESULTS_RELEASE/BRITANNIA1_07052026204613_Outcome.pdf": "09fac77f22888c966d3b92a6e19d3b51e07082d69b7c536b54dac91084cde8bb",
    "docs/DABUR/FY2024-25/ANNUAL_REPORT/dabur-india-annual-report-2024-25.pdf": "3767d5d09cc94e453543a4f4333187fd317ab03ac40e2122ee937436e4e85ae3",
    "docs/DABUR/FY2024-25/INVESTOR_PRESENTATION/3e9ddd06-c1f0-4744-9109-070398d0c551.pdf": "39bd0985306e407273a128df342638ff3408ad5d77c034f2a92f01ed65800ce7",
    "docs/DABUR/FY2024-25/RESULTS_RELEASE/Financial_20Results.pdf": "30d70f05eb6ce7d80ba588a62ec075a2d80a9620ea2935f878a50622bbfc13d5",
    "docs/DABUR/FY2025-26/ANNUAL_REPORT/dabur-annual-report-2025-26.pdf": "e2677edfd9cc5a5035df98140ab2b8b54ab6c463d3456dca12d9c1980c9391b3",
    "docs/DABUR/FY2025-26/INVESTOR_PRESENTATION/Investor_20Communication.pdf": "05f40b93742e2ec92fac8f7530c94dbcae3a7cb436c2a20abfe8b7ccf424ce0e",
    "docs/DABUR/FY2025-26/RESULTS_RELEASE/Results.pdf": "e38e3c13cfce797d08c556afc0050afceba5ba992d6041f20da189fa51b518ed",
    "docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/hul-integrated-annual-report-2024-25.pdf": "2f8288b1afc9dcd8771e7d0b7f3a4418992ccf2ac2a38898f3a3d44ce56b82a8",
    "docs/HINDUSTAN_UNILEVER/FY2024-25/INVESTOR_PRESENTATION/hul-mq25-results-presentation.pdf": "0485d58a5c1ea29c976ea0befbe1f71f54121edb5069a624934ba6a466ca077b",
    "docs/HINDUSTAN_UNILEVER/FY2024-25/RESULTS_RELEASE/hul-mq25-results.pdf": "b29468bb00a5f373b95c1ea4d1b5ec36c7d52ae2a3a3631bef67f106e2d6bb39",
    "docs/HINDUSTAN_UNILEVER/FY2025-26/ANNUAL_REPORT/annual-report-2025-26.pdf": "98219f80b28472d4d11c893274e0537b5098c98f34dcc30c7f905db3cb7a929b",
    "docs/HINDUSTAN_UNILEVER/FY2025-26/INVESTOR_PRESENTATION/hul-mq-26-and-fy-26-results-presentation.pdf": "1aaa879c7c41d3da690f1010c5f7e650cadadaf4d4ea0332cc5dd381442590c0",
    "docs/HINDUSTAN_UNILEVER/FY2025-26/RESULTS_RELEASE/HINDUNILVR_30042026102743_OutcomeofBoardMeeting30042026signed.pdf": "6dfddecd098fad0cdc5f992c255141601deb5db2b7a5a6053641fbb150e9decd",
    "corrections/MARICO/FY2024-25/ANNUAL_REPORT/AR_27099_MARICO_2024_2025_U_24072025194510.pdf": "c2ef1ec3e5e3bdcd165e064bdb31cc7210d35efc310b0f651a19ced87d26a4fb",
    "docs/MARICO/FY2024-25/INVESTOR_PRESENTATION/Information_Update_Q4FY25.pdf": "5ad3fc3ea19d7fb978b26a140d28d994e9664f43aaf7b1f59ebd719671a569c3",
    "docs/MARICO/FY2024-25/RESULTS_RELEASE/Media-Release-Q4FY25.pdf": "5636c062569606ec225817ce324042a5530430316e84eb2974e644f01972e4f3",
    "corrections/MARICO/FY2025-26/ANNUAL_REPORT/Marico_Annual_Report_FY26.pdf": "7ea5e097b415f4fa226d32cad95cdc6435a88c58e43c2db10d4de7b31103ec4f",
    "docs/MARICO/FY2025-26/INVESTOR_PRESENTATION/Information_Update_Q4FY26.pdf": "619140b1666a1526ddabffc12b40eefef47549d715bcfe639f91efb2e849a607",
    "docs/MARICO/FY2025-26/RESULTS_RELEASE/Information__Update__May__5_2026.pdf": "503425c8afaa861c62a5d738a31e075239bd164f8ee7d96934605d0445aa6eda",
    "docs/NESTLE_INDIA/FY2024-25/ANNUAL_REPORT/Nestlé-India-AR-2024-25.pdf": "b49092b9f95b3814fad4fc25c90615c80cca4827649ab3e994da22db1373afd4",
    "docs/NESTLE_INDIA/FY2024-25/INVESTOR_PRESENTATION/BSENSE_PPT_ANALYSTMEET_04022025.pdf": "f286e10e13be1f28d80a02b22a1ae9c0b1f6fafd53c1860f69f362dc72519e02",
    "docs/NESTLE_INDIA/FY2024-25/RESULTS_RELEASE/Final-NSEBSEOutcomew.pdf": "799fcc91d2eb3d0060fa161a418fdacd31434916a1bbbeb5400cf60ffacd1f90",
    "docs/NESTLE_INDIA/FY2025-26/ANNUAL_REPORT/65cd4ca1-41a5-4526-b920-66b4133a4e5a.pdf": "07b4c191fe120dde26d0561f7d82fc47382871a1163dea4bc4d0bb1e14bc6b1e",
    "docs/NESTLE_INDIA/FY2025-26/INVESTOR_PRESENTATION/FY2025-26 investor-presentation.pdf": "f9b930706e65b093f00356d982c25204577959537ba18ec45508d33f84214daf",
    "docs/NESTLE_INDIA/FY2025-26/RESULTS_RELEASE/NESTLEIND1_21042026142731_AFRs31032026signed.pdf": "69e16981e51740c1a380b081415d131f8496ebe098cfaec92388116329e1303f"
}

if __name__=='__main__':main()
