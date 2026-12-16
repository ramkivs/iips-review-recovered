"""Consumer pilot evidence pipeline. Python >=3.10 + PyMuPDF. Run from repo root.
py scripts/consumer_v3_pipeline.py HINDUSTAN_UNILEVER
py scripts/consumer_v3_pipeline.py --all --fy FY2024-25 FY2025-26
Read-only inputs. One new, deterministic evidence review per issuer and period.
No gate, seal, automatic promotion, network requests or market-data assumptions.
"""
import argparse
import json
import math
import os
import re
import statistics
from pathlib import Path

import pymupdf
from consumer_v3_extract import ISSUERS, LABELS, REGISTER_DIR, load_register, scan, sha
from consumer_v3_capital import scan_capital
from consumer_v3_evidence import coordinates

METRICS = ('revenueGrowth', 'ebitdaMargin', 'marginResilience', 'priceContribution',
           'debtEbitda', 'roic', 'peRatio')


def end_year(fy):
    if not re.fullmatch(r'FY20\d\d-\d\d', fy) or (int(fy[2:6])+1)%100 != int(fy[-2:]):
        raise ValueError('Expected a fiscal year like FY2024-25')
    return int(fy[2:6])+1


def archive_document(root, issuer, d):
    year = end_year(d['fiscalYear'])
    kind = d['docType']
    if (not re.fullmatch('[A-Z_]+', kind) or d['periodEnd'] != f'{year}-03-31'
            or d['periodStart'] != f'{year-1}-04-01'):
        raise ValueError('Invalid kind or registered period')
    prefix = f"external:{issuer}/{d['fiscalYear']}/{kind}/"
    name = d['externalRef'].removeprefix(prefix)
    if not name.lower().endswith('.pdf') or re.search(r'[/\\:]', name):
        raise ValueError('Invalid external reference')
    path = (root / issuer / d['fiscalYear'] / kind / name).resolve(strict=True)
    if not path.is_relative_to(root):
        raise ValueError('Reference escapes archive')
    data = path.read_bytes()
    if (not d['isPdf'] or not data.startswith(b'%PDF-') or len(data) != d['bytes']
            or sha(data) != d['sha256']):
        raise ValueError(f"{d['fiscalYear']} {kind}: original bytes differ from register")
    return data


def leads(data, year):
    groups = {'growthPair': [], 'volume': [], 'debtDisclosure': [], 'noText': []}
    with pymupdf.open(stream=data, filetype='pdf') as pdf:
        if pdf.needs_pass:
            raise ValueError('Encrypted filing')
        for page in pdf:
            hits = coordinates(page, year)
            if hits is None:
                groups['noText'].append(page.number+1)
                continue
            terms = {t for h in hits for t in h['terms']}
            if 'VOLUME' in terms:
                groups['volume'].append(page.number+1)
                if 'SALES' in terms or 'PRICING' in terms:
                    groups['growthPair'].append(page.number+1)
            if terms & {'LONG_DEBT','MATURITIES'} or ('BORROWINGS' in terms and terms & {'NIL_LANGUAGE','NEAR_NIL_LANGUAGE'}):
                groups['debtDisclosure'].append(page.number+1)
    return groups


def verify_prior(prior, issuer, doc, digest):
    source = prior['source']
    period = prior['period']
    if not (prior['schema']=='consumer-pilot-review/1' and prior['issuer']['issuer_key']==issuer
            and prior['engineId']=='sector.consumer' and prior['calibrationVersion']=='3.0.0'
            and period['scope']=='CONSOLIDATED' and all(period[k]==doc[k] for k in ('fiscalYear','periodStart','periodEnd'))
            and source['sha256']==doc['sha256'] and source['byte_length']==doc['bytes']
            and source['external_ref']==doc['externalRef'] and source['register_digest']==digest):
        raise ValueError('Pilot identity, period, register or PDF pin conflict')


def reconcile(report, prior, issues):
    record = dict(report, values=dict(report['values']))
    if not prior:
        return record
    fy = record['fiscalYear']
    old = prior['marginHistory'].get(fy)
    if not old:
        return record
    if old['sourceSha256'] != record['sha256'] or old['periodEnd'] != record['periodEnd']:
        raise ValueError(f'{fy}: history source mismatch')
    if old['pdfPage'] != record['pdfPage']:
        issues.append(f'{fy}: prior P&L page not uniquely reproduced')
        record['values'].clear()
        return record
    for k in LABELS:
        prev = old['inputs'][k]
        value = record['values'].get(k)
        if value is not None and value != prev['value']:
            issues.append(f'{fy}: conflicting {k}; excluded')
            del record['values'][k]
        elif (value is None and prev['status']=='CONFIRMED_FROM_PDF'
              and type(prev['value']) in (int,float) and math.isfinite(prev['value'])):
            record['values'][k] = prev['value']
            record.setdefault('operatorCarryovers', []).append(k)
    return record


def calculate(series, year):
    metrics = dict.fromkeys(METRICS)
    for item in series.values():
        v = item['values']
        if not set(LABELS).issubset(v) or v['REVENUE_FROM_OPERATIONS'] <= 0:
            continue
        ebitda = v['PROFIT_BEFORE_TAX']+v['FINANCE_COSTS']+v['DEPRECIATION_AND_AMORTISATION']
        item['ebitdaINRCrores'] = ebitda
        item['marginPercent'] = 100*ebitda/v['REVENUE_FROM_OPERATIONS']
    rev = series[year]['values'].get('REVENUE_FROM_OPERATIONS')
    prev = series.get(year-1,{}).get('values',{}).get('REVENUE_FROM_OPERATIONS')
    if rev is not None and rev > 0 and prev is not None and prev > 0:
        metrics['revenueGrowth'] = 100*(rev-prev)/prev
    metrics['ebitdaMargin'] = series[year].get('marginPercent')
    margins = [series[y].get('marginPercent') for y in range(min(series),year+1) if y in series]
    if len(margins)==year-min(series)+1 and len(margins)>=3 and None not in margins:
        mean = statistics.mean(margins)
        if mean>0:
            metrics['marginResilience'] = max(0,min(1,1-statistics.pstdev(margins)/mean))
    return {k:round(v,6) if v is not None else None for k,v in metrics.items()}


def check_market(prior):
    if not prior or not prior.get('valuation'):
        return {'status':'NEEDS_MARKET_EVIDENCE'}
    v = prior['valuation']
    b, n = v['bse'], v['nseScreen']
    p, = b['prices']
    if not (p['securityId']=='IN:ISIN:'+prior['issuer']['isin'] and n['isin']==prior['issuer']['isin']
            and p['value']==n['price']['closeINR'] and p['value']>0 and p['currency']=='INR'
            and p['source'] in ('DATASET_EOD','PIT_D01') and b['csvSha256']==n['price']['csvSha256']
            and b['periodEnd']==prior['period']['periodEnd']==n['periodEndExclusive']
            and b['reportSha256']==prior['source']['sha256'] and p['asOf']==n['price']['asOf']
            and b['closingShares']==prior['capital']['closingShares']['value']>0
            and b['ownerProfitINRCrores']==prior['financialStatements']['consolidated_pnl']['profit_attributable_to_owners']>0):
        raise ValueError('Prior market evidence conflicts with identity or financials')
    ratio = round(p['value']*b['closingShares']/(10000000*b['ownerProfitINRCrores']),6)
    if ratio!=b['indicativePE']:
        raise ValueError('Prior indicative P/E failed arithmetic replay')
    return dict(status='ARITHMETIC_ONLY_NOT_R6', indicativePE=ratio, exDateScreen=n['actions']['status'],
                priceDate=p['asOf'], sourceRef=p['sourceRef'])


def pipeline(issuer, args):
    path = args.register_dir/(issuer.lower()+'.json')
    digest, reports = load_register(path,issuer)
    docs = json.loads(path.read_text(encoding='utf-8-sig'))['documents']
    if len({(d['fiscalYear'],d['docType']) for d in docs})!=len(docs):
        raise ValueError('Duplicate archive references')
    target = {end_year(fy):fy for fy in args.fy}
    annual = {end_year(d['fiscalYear']):d for d in reports}
    if set(target)-set(annual):
        raise ValueError('Missing requested annual report')
    scans, capital, pages = {}, {}, {}
    for d in docs:
        data = archive_document(args.archive,issuer,d)
        year = end_year(d['fiscalYear'])
        if year in target:
            pages[d['externalRef']] = leads(data,year)
        if d['docType']!='ANNUAL_REPORT' or not any(0<=y-year<5 for y in target):
            continue
        count, matches = scan(data,year)
        page, values = matches[0] if len(matches)==1 else (None,{})
        scans[year] = dict(fiscalYear=d['fiscalYear'],periodEnd=d['periodEnd'],sha256=d['sha256'],
                           pdfPage=page,pageCount=count,values=values)
        if year in target:
            capital[year] = scan_capital(data,year)
    for year,fy in target.items():
        folder = args.pilot_dir/f'{issuer}_{fy}'
        baseline = folder/'consumer_v3_pilot_review.json'
        prior, pin = None,None
        if baseline.exists():
            data = baseline.read_bytes()
            prior,pin = json.loads(data.decode('utf-8-sig')),sha(data)
            verify_prior(prior,issuer,annual[year],digest)
        issues=[]
        series={y:reconcile(scans[y],prior,issues) for y in sorted(scans) if y<=year}
        metrics=calculate(series,year)
        for entry in series.values():
            entry['pending'] = sorted(set(LABELS)-set(entry['values']))
        if prior:
            for key in ('revenueGrowth','ebitdaMargin','marginResilience'):
                if metrics[key]!=prior['reviewCalculations'][key]:
                    issues.append(f'{key}: prior calculation not reproduced')
        checks=['Confirm consolidated scope, annual dates, comparative restatements and candidate rows.',
                'Review page leads for same-basis volume and sales, explicit debt components and closing shares.',
                'Confirm filing cutoff, security identity, actions and R-6. No automatically admitted metrics.']
        result=dict(schema='consumer-evidence-screen/1',status='REVIEW_REQUIRED',issuer=issuer,fiscalYear=fy,
                    engineId='sector.consumer',calibrationVersion='3.0.0',registerDigest=digest,
                    archiveDocumentsMatched=len(docs),pilotReviewSha256=pin,conflicts=issues,
                    pnlHistory=list(series.values()),candidateMetrics=metrics,admittedMetrics=dict.fromkeys(METRICS),
                    marketReview=check_market(prior),capitalCandidates=capital[year],
                    evidencePages={d['docType']:dict(sha256=d['sha256'],pages=pages[d['externalRef']])
                                   for d in docs if d['fiscalYear']==fy},
                    priorChecks=prior['remainingChecks'] if prior else [],nextChecks=checks,
                    sealed=False,gateCounted=False)
        body=(json.dumps(result,indent=2,ensure_ascii=False,allow_nan=False)+'\n').encode()
        folder.mkdir(parents=True,exist_ok=True)
        out=folder/'consumer_v3_pipeline.review.json'
        if out.exists():
            if out.read_bytes()!=body:
                raise ValueError(f'{fy}: different review exists; rename it before rerunning')
        else:
            with out.open('xb') as f:
                f.write(body)
        print(f'{issuer} {fy}: {len(docs)} archive matches, {sum(v is not None for v in metrics.values())} candidate metrics, {len(issues)} conflicts. Review: {out}')


def main():
    parser=argparse.ArgumentParser(description='Consumer V3 local evidence screening, not certification')
    parser.add_argument('issuers',nargs='*')
    parser.add_argument('--all',action='store_true')
    parser.add_argument('--fy',nargs='+',default=['FY2024-25'])
    parser.add_argument('--register-dir',type=Path,default=REGISTER_DIR)
    parser.add_argument('--pilot-dir',type=Path,default=Path('pilot'))
    args=parser.parse_args()
    if args.all==bool(args.issuers) or set(args.issuers)-set(ISSUERS):
        parser.error('Use --all or issuers: '+', '.join(ISSUERS))
    root=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR')
    if not root or not Path(root).is_dir():
        parser.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to your archive root.')
    args.archive=Path(root).resolve()
    failed=False
    for issuer in ISSUERS if args.all else args.issuers:
        try:
            pipeline(issuer,args)
        except (OSError,KeyError,ValueError,TypeError,RuntimeError) as exc:
            print(issuer,'stopped:',exc.strerror if isinstance(exc,OSError) else exc)
            failed=True
    return int(failed)


if __name__=='__main__':
    raise SystemExit(main())
