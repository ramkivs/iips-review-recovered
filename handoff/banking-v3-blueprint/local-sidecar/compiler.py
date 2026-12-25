#!/usr/bin/env python3
"""Offline, fail-closed research sidecar. Never scores or accesses a network."""
import argparse,csv,datetime,hashlib,io,json,pathlib,re,sys
from decimal import Decimal,InvalidOperation

VERSION='banking-local-sidecar/0.1.0'
HEX=re.compile(r'^[0-9a-f]{64}$')

def date(s):
    if not isinstance(s,str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}',s): return None
    try: return datetime.date.fromisoformat(s)
    except ValueError: return None

def dec(s):
    if not isinstance(s,str) or not re.fullmatch(r'\d{1,18}(?:\.\d{1,8})?',s): return None
    try:
        n=Decimal(s)
        return s if n>0 else None
    except InvalidOperation: return None

def text(x): return isinstance(x,str) and bool(x.strip())
def unique(items,key,value):
    a=[x for x in items if isinstance(x,dict) and x.get(key)==value]
    return a[0] if len(a)==1 else None

def load_input(path):
    with open(path,encoding='utf-8') as f: return json.load(f)

def materialize(d,root,kind):
    """Returns supplied descriptor and computed hash; input paths must remain under input root."""
    meta={'kind':kind,'version':None,'path':None,'sha256':None,'provider':None,'locator':None,'capture_date':None,'status':'MISSING'}
    if not isinstance(d,dict): return meta,None
    for k in ['version','path','provider','locator','capture_date','document_date','publication_date','basis','currency','exchange','segment','record_kind']:
        if k in d: meta[k]=d[k]
    if not text(d.get('path')): return meta,None
    try:
        base=root.resolve(); path=(base/d['path']).resolve(); path.relative_to(base)
        if not path.is_file(): meta['status']='FILE_NOT_FOUND';return meta,None
        blob=path.read_bytes();meta['sha256']=hashlib.sha256(blob).hexdigest();meta['status']='LOADED'
        return meta,blob
    except (OSError,ValueError,TypeError): meta['status']='INVALID_PATH';return meta,None

def compile_data(conf, root):
    if not isinstance(conf,dict) or not isinstance(conf.get('requests'),list): raise ValueError('requests must be a list')
    req=conf['requests']; ids=[(x.get('issuer'),x.get('quarter')) for x in req if isinstance(x,dict)]
    if len(ids)!=len(req) or any(not text(i) or not text(q) for i,q in ids) or len(set(ids))!=len(ids): raise ValueError('requests need unique issuer/quarter')
    feeds=conf.get('feeds',[])
    if not isinstance(feeds,list) or any(not isinstance(x,dict) or not text(x.get('feed_id')) for x in feeds) or len({x['feed_id'] for x in feeds})!=len(feeds): raise ValueError('feeds must have unique nonempty feed_id values')
    feed_data={}
    for fed in feeds:
        meta,blob=materialize(fed,root,'market_feed')
        meta['feed_id']=fed['feed_id']
        records=[]
        if blob is not None:
            try:
                reader=csv.DictReader(io.StringIO(blob.decode('utf-8-sig'),newline=''))
                if reader.fieldnames is None or len(set(reader.fieldnames))!=len(reader.fieldnames): raise ValueError('invalid CSV header')
                required={'TradDt','ISIN','TckrSymb','FinInstrmId','ClsPric','Src','Sgmt'}
                if not required.issubset(reader.fieldnames): raise ValueError('missing required CSV columns')
                for index,row in enumerate(reader,1):
                    if None in row: raise ValueError('malformed CSV row')
                    records.append((index,row))
            except (UnicodeError,ValueError,csv.Error):meta['status']='INVALID_FEED';records=[]
        feed_data[fed['feed_id']]=(fed,meta,records)
    datasets={};dataset_meta={}
    for key in ('security_master','calendar','corporate_actions','bvps'):
        m,b=materialize(conf.get(key),root,key);dataset_meta[key]=m;datasets[key]=None
        if b is not None:
            try:
                obj=json.loads(b.decode('utf-8-sig'))
                if isinstance(obj,list) and all(isinstance(z,dict) for z in obj): datasets[key]=obj
                else:m['status']='INVALID_DATASET'
            except (UnicodeError,ValueError):m['status']='INVALID_DATASET'
    entries=[];exceptions=[]
    for r in sorted(req,key=lambda x:(x['issuer'],x['quarter'])):
        codes=set(); add=codes.add
        fed,meta,records=feed_data.get(r.get('feed_id'),(None,{'status':'MISSING'},[]))
        issuer=r['issuer']; quarter=r['quarter']; period=r.get('period_end'); asof=r.get('as_of'); market=r.get('market_date'); scope=r.get('scope')
        if not date(period):add('PERIOD_END_MISSING_OR_INVALID')
        if scope not in ('STANDALONE','CONSOLIDATED'):add('SCOPE_MISSING_OR_INVALID')
        if not date(asof):add('AS_OF_MISSING_OR_INVALID')
        if not date(market):add('MARKET_DATE_MISSING_OR_INVALID')
        if date(asof) and date(market) and asof!=market:add('MARKET_DATE_AS_OF_MISMATCH')
        if date(period) and date(asof) and date(asof)<date(period):add('AS_OF_BEFORE_PERIOD_END')
        if meta['status']!='LOADED':add('MARKET_FEED_UNAVAILABLE')
        if not isinstance(fed,dict) or not text(fed.get('feed_id')):add('FEED_ID_MISSING')
        if not isinstance(fed,dict) or not text(fed.get('provider')) or not text(fed.get('locator')):add('FEED_PROVENANCE_MISSING')
        if not isinstance(fed,dict) or not date(fed.get('capture_date')):add('FEED_CAPTURE_DATE_MISSING_OR_INVALID')
        if not isinstance(fed,dict) or not date(fed.get('publication_date')):add('PUBLICATION_DATE_MISSING_OR_INVALID')
        if isinstance(fed,dict) and fed.get('document_date') is not None and not date(fed['document_date']):add('DOCUMENT_DATE_INVALID')
        if isinstance(fed,dict) and date(fed.get('publication_date')) and date(market) and fed['publication_date']!=market:add('PUBLICATION_DATE_MARKET_DATE_MISMATCH')
        if isinstance(fed,dict) and date(fed.get('publication_date')) and date(fed.get('capture_date')) and fed['capture_date']<fed['publication_date']:add('CAPTURE_BEFORE_PUBLICATION')
        if isinstance(fed,dict) and date(fed.get('capture_date')) and date(asof) and fed['capture_date']>asof:add('CAPTURE_AFTER_AS_OF')
        if isinstance(fed,dict) and date(fed.get('document_date')) and date(fed.get('publication_date')) and fed['document_date']>fed['publication_date']:add('DOCUMENT_AFTER_PUBLICATION')
        if not isinstance(fed,dict) or fed.get('basis')!='RAW_UNADJUSTED':add('PRICE_BASIS_UNKNOWN_OR_NOT_RAW')
        if not isinstance(fed,dict) or fed.get('currency')!='INR':add('CURRENCY_MISSING_OR_NOT_INR')
        if not isinstance(fed,dict) or not text(fed.get('exchange')) or not text(fed.get('segment')):add('EXCHANGE_OR_SEGMENT_MISSING')
        if not isinstance(fed,dict) or fed.get('record_kind')!='SOURCED_MARKET_CLOSE':add('SOURCE_KIND_INVALID')
        for key,code in [('security_master','SECURITY_MASTER_UNAVAILABLE'),('calendar','CALENDAR_UNAVAILABLE'),('corporate_actions','CORPORATE_ACTIONS_UNAVAILABLE'),('bvps','BVPS_DATASET_UNAVAILABLE')]:
            d=conf.get(key);m=dataset_meta[key]
            if datasets[key] is None or not isinstance(d,dict) or not text(d.get('version')) or not text(d.get('provider')) or not text(d.get('locator')) or not date(d.get('capture_date')):add(code)
            if isinstance(d,dict) and date(d.get('capture_date')) and date(asof) and d['capture_date']>asof:add(key.upper()+'_CAPTURE_AFTER_AS_OF')
        sec=None;security_id=r.get('security_id');listing_id=r.get('listing_id')
        if not text(security_id) or not text(listing_id):add('SECURITY_OR_LISTING_ID_MISSING')
        if datasets['security_master'] is not None and text(listing_id):
            sec=unique(datasets['security_master'],'listing_id',listing_id)
            if not sec or sec.get('security_id')!=security_id or sec.get('issuer')!=issuer or sec.get('share_class')!='ORDINARY' or not text(sec.get('exchange')) or not text(sec.get('ticker')) or not text(sec.get('instrument_id')):add('SECURITY_MASTER_JOIN_UNRESOLVED');sec=None
        elif datasets['security_master'] is not None:add('SECURITY_MASTER_JOIN_UNRESOLVED')
        if datasets['calendar'] is not None:
            cs=[x for x in datasets['calendar'] if sec and x.get('exchange')==sec['exchange'] and x.get('date')==market]
            if len(cs)!=1 or cs[0].get('status')!='OPEN':add('CALENDAR_COVERAGE_OR_OPEN_SESSION_UNVERIFIED')
        if datasets['corporate_actions'] is not None:
            cs=[x for x in datasets['corporate_actions'] if x.get('security_id')==security_id and date(x.get('covered_from')) and date(x.get('covered_through')) and date(period) and date(market) and x['covered_from']<=period and x['covered_through']>=market]
            if len(cs)!=1 or cs[0].get('status')!='VERIFIED_NO_ACTION' or not text(cs[0].get('check_reference')):add('CORPORATE_ACTION_COVERAGE_OR_CHECK_UNRESOLVED')
        key=r.get('bvps_join_key');brec=unique(datasets['bvps'] or [], 'join_key',key) if text(key) else None
        if not text(key):add('BVPS_JOIN_KEY_MISSING')
        if datasets['bvps'] is not None:
            if not brec or brec.get('issuer')!=issuer or brec.get('security_id')!=security_id or brec.get('share_class')!='ORDINARY' or brec.get('period_end')!=period or brec.get('scope')!=scope or not dec(brec.get('value')) or brec.get('currency')!='INR' or brec.get('basis')!='COMMON_BOOK_EQUITY_PER_ORDINARY_SHARE' or not text(brec.get('source_ref')) or not text(brec.get('locator')) or not HEX.fullmatch(str(brec.get('sha256',''))) or not date(brec.get('publication_date')) or not date(brec.get('observation_date')) or not date(asof) or not date(period) or not(period<=brec['publication_date']<=brec['observation_date']<=asof):add('BVPS_JOIN_OR_PROVENANCE_UNRESOLVED')
        candidates=[(i,x) for i,x in records if sec and x.get('ISIN')==security_id and x.get('TckrSymb')==sec.get('ticker') and x.get('FinInstrmId')==sec.get('instrument_id') and x.get('Src')==sec.get('exchange') and isinstance(fed,dict) and x.get('Src')==fed.get('exchange') and x.get('Sgmt')==fed.get('segment') and x.get('TradDt')==market]
        row=None;ix=None
        if len(candidates)==1:ix,row=candidates[0]
        else:add('EOD_CLOSE_MISSING_OR_NOT_UNIQUE')
        close=dec(row.get('ClsPric')) if row else None
        if row and close is None:add('EOD_CLOSE_INVALID')
        obs={'issuer':issuer,'quarter':quarter,'period_end':period,'scope':scope,'feed_id':r.get('feed_id'),'security_id':security_id,'listing_id':listing_id,'market_date':market,'as_of':asof,'document_date':fed.get('document_date') if isinstance(fed,dict) else None,'publication_date':fed.get('publication_date') if isinstance(fed,dict) else None,'observation_date':fed.get('capture_date') if isinstance(fed,dict) else None,'reported_close':close,'source_record_locator':f'CSV data record {ix}' if ix else None,'basis':fed.get('basis') if isinstance(fed,dict) else None,'currency':fed.get('currency') if isinstance(fed,dict) else None,'bvps_join_key':key,'status':'WITHHELD' if codes else 'CONDITIONAL_RESEARCH_READY','exception_codes':sorted(codes)}
        entries.append(obs)
        for c in sorted(codes):exceptions.append({'issuer':issuer,'quarter':quarter,'code':c})
    return {'compiler_version':VERSION,'market_feeds':[feed_data[k][1] for k in sorted(feed_data)],'datasets':dataset_meta,'request_count':len(req)},entries,exceptions

def writejson(path,obj): path.write_text(json.dumps(obj,ensure_ascii=False,indent=2,sort_keys=True)+'\n',encoding='utf-8')
def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--input',required=True);ap.add_argument('--output-dir',required=True);args=ap.parse_args()
    inp=pathlib.Path(args.input).resolve();out=pathlib.Path(args.output_dir).resolve()
    try:
        config=load_input(inp);manifest,obs,exc=compile_data(config,inp.parent)
        # Output path is separate from input and must not overwrite a source file.
        out.mkdir(parents=True,exist_ok=True)
        targets=[out/x for x in ('manifest.json','observations.json','exceptions.json')]
        protected={inp}
        for d in list(config.get('feeds',[]))+[config.get(k) for k in ('security_master','calendar','corporate_actions','bvps')]:
            if isinstance(d,dict) and text(d.get('path')):protected.add((inp.parent/d['path']).resolve())
        if any(t.resolve() in protected for t in targets):raise ValueError('output would overwrite input')
        counts={c:sum(e['code']==c for e in exc) for c in sorted({e['code'] for e in exc})}
        manifest['input_sha256']=hashlib.sha256(inp.read_bytes()).hexdigest()
        manifest['ready_count']=sum(o['status']=='CONDITIONAL_RESEARCH_READY' for o in obs);manifest['withheld_count']=len(obs)-manifest['ready_count']
        writejson(targets[0],manifest);writejson(targets[1],obs);writejson(targets[2],{'counts':counts,'exceptions':exc})
        print(json.dumps({'requests':len(obs),'ready':manifest['ready_count'],'withheld':manifest['withheld_count'],'exception_counts':counts},sort_keys=True))
    except (OSError,ValueError,TypeError,json.JSONDecodeError) as e:
        print('Input error: '+str(e),file=sys.stderr);return 2
    return 0
if __name__=='__main__':raise SystemExit(main())
