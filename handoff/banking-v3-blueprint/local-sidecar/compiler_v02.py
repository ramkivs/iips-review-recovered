#!/usr/bin/env python3
"""Isolated v0.2 retrospective research compiler; never scores or certifies."""
import argparse,copy,datetime,importlib.util,json,pathlib,sys

_here=pathlib.Path(__file__).resolve().parent
_spec=importlib.util.spec_from_file_location('banking_research_v01',_here/'compiler.py')
v01=importlib.util.module_from_spec(_spec);_spec.loader.exec_module(v01)
VERSION='banking-local-sidecar/0.2.0-research'
IST=datetime.timezone(datetime.timedelta(hours=5,minutes=30))
def market_day(t):return t.astimezone(IST).date()

def timestamp(s):
    if not isinstance(s,str) or 'T' not in s:return None
    try:
        x=datetime.datetime.fromisoformat(s.replace('Z','+00:00'))
        return x if x.tzinfo is not None and x.utcoffset() is not None else None
    except (ValueError,OverflowError):return None

def capture(d,asof):
    """Return (valid, later, date); preserve exact timestamp or date-only precision."""
    if not isinstance(d,dict) or d.get('capture_provenance')!='OPERATOR_ATTESTED':return False,False,None
    precision=d.get('capture_precision');value=d.get('capture_timestamp')
    if precision=='TIMESTAMP':
        t=timestamp(value)
        if not t or (d.get('capture_date') is not None and d['capture_date']!=t.date().isoformat()):return False,False,None
        later=t>asof;day=t.date().isoformat()
    elif precision=='DATE' and value is None and v01.date(d.get('capture_date')):
        day=d['capture_date'];later=v01.date(day)>market_day(asof)
    else:return False,False,None
    if type(d.get('retrieved_later')) is not bool or d['retrieved_later']!=later:return False,False,None
    return True,later,day

def late_bvps_ok(descriptor,root,obs,asof,mode):
    """Revalidate the complete BVPS join before relaxing only late observation date."""
    if mode!='RETROSPECTIVE_RESEARCH' or not asof:return False
    valid,later,day=capture(descriptor,asof)
    if not valid or not later:return False
    _,blob=v01.materialize(descriptor,pathlib.Path(root),'bvps')
    try:
        records=json.loads(blob.decode('utf-8-sig')) if blob is not None else []
        b=v01.unique(records,'join_key',obs.get('bvps_join_key')) if isinstance(records,list) else None
        period=v01.date(obs.get('period_end')); pub=v01.date(b.get('publication_date')) if b else None; observed=v01.date(b.get('observation_date')) if b else None
        return bool(b and period and pub and observed and b.get('issuer')==obs['issuer'] and b.get('security_id')==obs['security_id'] and b.get('share_class')=='ORDINARY' and b.get('period_end')==obs['period_end'] and b.get('scope')==obs['scope'] and v01.dec(b.get('value')) and b.get('currency')=='INR' and b.get('basis')=='COMMON_BOOK_EQUITY_PER_ORDINARY_SHARE' and v01.text(b.get('source_ref')) and v01.text(b.get('locator')) and v01.HEX.fullmatch(str(b.get('sha256',''))) and period<=pub<=market_day(asof)<observed and observed==v01.date(day))
    except (ValueError,UnicodeError,TypeError,AttributeError):return False

def compile_data(conf,root):
    if not isinstance(conf,dict) or not isinstance(conf.get('requests'),list):raise ValueError('requests must be a list')
    source=copy.deepcopy(conf);adapted=copy.deepcopy(conf); requests=adapted['requests']; info={}
    for r in requests:
        if not isinstance(r,dict):raise ValueError('invalid request')
        key=(r.get('issuer'),r.get('quarter')); asof=timestamp(r.get('as_of_timestamp')); session=v01.date(r.get('session_close_date'));period=v01.date(r.get('period_end'));pub=timestamp(r.get('financial_publication_timestamp'))
        codes=set();mode=r.get('evidence_mode');purpose=r.get('purpose')
        if not asof:codes.add('AS_OF_TIMESTAMP_INVALID_OR_MISSING')
        if not session:codes.add('SESSION_CLOSE_DATE_INVALID_OR_MISSING')
        if not period:codes.add('PERIOD_END_MISSING_OR_INVALID')
        if r.get('scope')!='STANDALONE':codes.add('STANDALONE_SCOPE_REQUIRED')
        if r.get('session_policy') not in ('OPERATOR_ATTESTED_PRIOR_OPEN_SESSION','EXPLICIT_OPEN_SESSION'):codes.add('SESSION_POLICY_REQUIRED')
        if mode not in ('RETROSPECTIVE_RESEARCH','STRICT_POINT_IN_TIME'):codes.add('EVIDENCE_MODE_INVALID')
        if purpose not in ('SESSION_REFERENCE','VALUATION'):codes.add('PURPOSE_INVALID')
        if asof and period and market_day(asof)<period:codes.add('AS_OF_BEFORE_PERIOD_END')
        if asof and session and session>market_day(asof):codes.add('SESSION_AFTER_AS_OF')
        if not pub:codes.add('FINANCIAL_PUBLICATION_TIMESTAMP_REQUIRED')
        elif asof and pub>asof:codes.add('FINANCIAL_PUBLICATION_AFTER_AS_OF')
        if pub and period and market_day(pub)<period:codes.add('FINANCIAL_PUBLICATION_BEFORE_PERIOD_END')
        fc=r.get('financial_capture');ok,later,day=capture(fc,asof) if asof else (False,False,None)
        if not ok:codes.add('FINANCIAL_CAPTURE_INVALID_OR_UNTAGGED')
        elif pub:
            if fc['capture_precision']=='TIMESTAMP' and timestamp(fc['capture_timestamp'])<pub:codes.add('FINANCIAL_CAPTURE_BEFORE_PUBLICATION')
            if fc['capture_precision']=='DATE' and v01.date(day)<market_day(pub):codes.add('FINANCIAL_CAPTURE_BEFORE_PUBLICATION')
        if ok and later and mode!='RETROSPECTIVE_RESEARCH':codes.add('FINANCIAL_CAPTURE_AFTER_AS_OF')
        if ok and fc['capture_precision']=='DATE' and mode=='STRICT_POINT_IN_TIME':codes.add('DATE_ONLY_CAPTURE_NOT_POINT_IN_TIME')
        if purpose=='VALUATION' and pub and session and session<market_day(pub):codes.add('PRICE_PRECEDES_FINANCIAL_PUBLICATION')
        if purpose=='VALUATION' and pub and session and session==market_day(pub):codes.add('SAME_DAY_PUBLICATION_SESSION_ORDER_UNRESOLVED')
        r['as_of']=market_day(asof).isoformat() if asof else None;r['market_date']=session.isoformat() if session else None
        info[key]={'codes':codes,'asof':asof,'session':session,'period':period,'publication':pub,'mode':mode,'purpose':purpose,'financial_capture':fc}
    # v0.1 remains the authority for dataset, close, identity and join checks.
    for descriptor in adapted.get('feeds',[])+[adapted.get(k) for k in ('security_master','calendar','corporate_actions','bvps')]:
        if isinstance(descriptor,dict) and descriptor.get('capture_precision')=='TIMESTAMP' and timestamp(descriptor.get('capture_timestamp')):
            descriptor['capture_date']=timestamp(descriptor['capture_timestamp']).date().isoformat()
    manifest,entries,_=v01.compile_data(adapted,pathlib.Path(root))
    feeds={x['feed_id']:x for x in source.get('feeds',[]) if isinstance(x,dict) and 'feed_id' in x}
    actions=source.get('corporate_actions');_,action_blob=v01.materialize(actions,pathlib.Path(root),'corporate_actions')
    try:action_rows=json.loads(action_blob.decode('utf-8-sig')) if action_blob is not None else None
    except (ValueError,UnicodeError):action_rows=None
    _,bvps_blob=v01.materialize(source.get('bvps'),pathlib.Path(root),'bvps')
    try:bvps_rows=json.loads(bvps_blob.decode('utf-8-sig')) if bvps_blob is not None else None
    except (ValueError,UnicodeError):bvps_rows=None
    exceptions=[]
    for obs in entries:
        key=(obs['issuer'],obs['quarter']);i=info[key];codes=set(obs['exception_codes'])|i['codes'];asof=i['asof'];session=i['session'];period=i['period'];feed=feeds.get(obs['feed_id']);mode=i['mode']
        if asof and session and session<=market_day(asof):codes.discard('MARKET_DATE_AS_OF_MISMATCH')
        ok,later,day=capture(feed,asof) if asof else (False,False,None)
        feed_later=later
        if not ok:codes.add('FEED_CAPTURE_INVALID_OR_UNTAGGED')
        market_pub=timestamp((feed or {}).get('publication_timestamp'))
        if mode=='STRICT_POINT_IN_TIME' and not market_pub:codes.add('MARKET_PUBLICATION_TIMESTAMP_REQUIRED')
        if (feed or {}).get('publication_timestamp') is not None and not market_pub:codes.add('MARKET_PUBLICATION_TIMESTAMP_INVALID')
        if market_pub and session and market_day(market_pub)!=session:codes.add('MARKET_PUBLICATION_SESSION_MISMATCH')
        if market_pub and asof and market_pub>asof:codes.add('MARKET_PUBLICATION_AFTER_AS_OF')
        if market_pub and ok and feed.get('capture_precision')=='TIMESTAMP' and timestamp(feed.get('capture_timestamp'))<market_pub:codes.add('MARKET_CAPTURE_BEFORE_PUBLICATION')
        if ok and later and mode=='RETROSPECTIVE_RESEARCH':codes.discard('CAPTURE_AFTER_AS_OF')
        if ok and later and mode=='STRICT_POINT_IN_TIME':codes.add('FEED_CAPTURE_AFTER_AS_OF')
        if ok and feed.get('capture_precision')=='DATE' and mode=='STRICT_POINT_IN_TIME':codes.add('DATE_ONLY_CAPTURE_NOT_POINT_IN_TIME')
        # v0.1's action interval is period->market and is unsafe when session precedes period.
        if session and period and session<period:
            found=[x for x in action_rows or [] if isinstance(x,dict) and x.get('security_id')==obs['security_id'] and v01.date(x.get('covered_from')) and v01.date(x.get('covered_through')) and x['covered_from']<=session.isoformat() and x['covered_through']>=period.isoformat() and x.get('status')=='VERIFIED_NO_ACTION' and v01.text(x.get('check_reference'))]
            if len(found)!=1:codes.add('CORPORATE_ACTION_COVERAGE_BETWEEN_SESSION_AND_PERIOD_UNVERIFIED')
        for name in ('security_master','calendar','corporate_actions','bvps'):
            descriptor=source.get(name);valid,late,_=capture(descriptor,asof) if asof else (False,False,None)
            if not valid:codes.add(name.upper()+'_CAPTURE_INVALID_OR_UNTAGGED')
            elif late and mode=='RETROSPECTIVE_RESEARCH':codes.discard(name.upper()+'_CAPTURE_AFTER_AS_OF')
            elif late and mode=='STRICT_POINT_IN_TIME':codes.add(name.upper()+'_CAPTURE_AFTER_AS_OF')
            elif descriptor.get('capture_precision')=='DATE' and mode=='STRICT_POINT_IN_TIME':codes.add(name.upper()+'_DATE_ONLY_NOT_POINT_IN_TIME')
        if 'BVPS_JOIN_OR_PROVENANCE_UNRESOLVED' in codes and late_bvps_ok(source.get('bvps'),root,obs,asof,mode):
            codes.discard('BVPS_JOIN_OR_PROVENANCE_UNRESOLVED')
        brec=v01.unique(bvps_rows,'join_key',obs.get('bvps_join_key')) if isinstance(bvps_rows,list) else None
        if brec and i['publication'] and brec.get('publication_date')!=market_day(i['publication']).isoformat():codes.add('BVPS_FINANCIAL_PUBLICATION_DATE_MISMATCH')
        original=next(x for x in source['requests'] if (x['issuer'],x['quarter'])==key)
        obs.update({'compiler_version':VERSION,'as_of_timestamp':original.get('as_of_timestamp'),'session_close_date':original.get('session_close_date'),'financial_publication_timestamp':original.get('financial_publication_timestamp'),'financial_capture':original.get('financial_capture'),'feed_publication_timestamp':(feed or {}).get('publication_timestamp'),'feed_capture_timestamp':(feed or {}).get('capture_timestamp'),'feed_capture_precision':(feed or {}).get('capture_precision'),'retrieved_later':feed_later,'dataset_capture_provenance':{k:{f:(source.get(k) or {}).get(f) for f in ('capture_date','capture_timestamp','capture_precision','capture_provenance','retrieved_later')} for k in ('security_master','calendar','corporate_actions','bvps')},'evidence_mode':mode,'purpose':i['purpose'],'independent_authentication':False,'live_qualified':False,'phase1_admission_ready':False,'valuation_eligible':False,'status':'WITHHELD' if codes else 'RETROSPECTIVE_RESEARCH_ONLY' if mode=='RETROSPECTIVE_RESEARCH' else 'CONDITIONAL_RESEARCH_ONLY','exception_codes':sorted(codes)})
        exceptions.extend({'issuer':obs['issuer'],'quarter':obs['quarter'],'code':c} for c in sorted(codes))
    manifest.update({'compiler_version':VERSION,'live_qualified':False,'phase1_admission_ready':False,'legacy_checks':'v0.1 checks retained except explicitly revalidated session and tagged late-capture date rules','limitation':'Late BVPS join is accepted only after full identity, source and date revalidation in retrospective mode; no scoring or certification.'})
    return manifest,entries,exceptions

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--input',type=pathlib.Path,required=True);ap.add_argument('--output-dir',type=pathlib.Path,required=True);args=ap.parse_args()
    try:
        inp=args.input.resolve();out=args.output_dir.resolve()
        if out==inp.parent or inp.is_relative_to(out):raise ValueError('output must be a separate new directory')
        config=v01.load_input(inp);m,obs,exc=compile_data(config,inp.parent);out.mkdir(parents=True,exist_ok=False)
        for name,data in [('manifest.json',m),('observations.json',obs),('exceptions.json',exc)]:v01.writejson(out/name,data)
        print(json.dumps({'requests':len(obs),'withheld':sum(x['status']=='WITHHELD' for x in obs),'phase1_admission_ready':False}))
    except (OSError,ValueError,TypeError,KeyError,json.JSONDecodeError) as e:print('Input error: '+str(e),file=sys.stderr);return 2
    return 0
if __name__=='__main__':raise SystemExit(main())
