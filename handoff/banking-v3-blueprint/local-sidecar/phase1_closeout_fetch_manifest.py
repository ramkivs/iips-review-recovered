#!/usr/bin/env python3
"""Create an additive Phase 1 closeout and precise offline-fetch manifest."""
import argparse, collections, csv, datetime, hashlib, json
from pathlib import Path
SNAP=Path('evidence/real-issuer/W11-EV-BANKING-PHASE1-SIDECAR-SNAPSHOTS/20261229T101259Z-3019f9cf')
REVIEW=Path('handoff/banking-v3-blueprint/phase1-closeout-runs/gate-review-20261229T102000Z')
PRIOR=Path('handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T101526Z')
AU=Path('evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q3FY26_2025-12-31/AU_SFB_Q3FY26_PressRelease.pdf')
HDFC_ROWS={'63','66','70','75','78','82','87','90','94'}
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def read_csv(p):
    with p.open(encoding='utf-8-sig',newline='') as f:
        r=csv.DictReader(f)
        if not r.fieldnames or len(r.fieldnames)!=len(set(r.fieldnames)): raise ValueError('Invalid header: '+str(p))
        a=list(r)
        if any(None in row or any(x is None for x in row.values()) for row in a): raise ValueError('Malformed CSV: '+str(p))
        return a

def write_csv(p,rs):
    with p.open('x',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rs[0]));w.writeheader();w.writerows(rs)
def build(root):
    root=root.resolve(); snap=root/SNAP; rdir=snap/'reconcile_out/20261229T065517Z'
    inv=json.loads((snap/'snapshot-inventory.json').read_text(encoding='utf-8'))
    if inv['file_count']!=38 or len(inv['files'])!=38: raise ValueError('Unexpected snapshot inventory')
    for x in inv['files']:
        f=snap/x['path']
        if not f.is_file() or f.stat().st_size!=x['size_bytes'] or sha(f)!=x['sha256']: raise ValueError('Snapshot changed: '+str(f))
    expected={'hdfc_press_evidence_verified.csv':(3068,'366c76888085cde39c7989ab36e75bec2f0c46e7014179875f2a653dfe597e17'),'phase1_hdfc_missing_deferral_log.csv':(7550,'836102ec9f562dd11af54046848941da46f2d22b11352af72133ca65bc34afdf')}
    for name,(n,h) in expected.items():
        p=rdir/name
        if p.stat().st_size!=n or sha(p)!=h: raise ValueError('Sidecar mismatch: '+name)
    evidence=read_csv(rdir/'hdfc_press_evidence_verified.csv'); log=read_csv(rdir/'phase1_hdfc_missing_deferral_log.csv'); master=read_csv(root/PRIOR/'phase1_master_triage_closeout.csv')
    if len(evidence)!=9 or len(log)!=9 or len(master)!=192 or {r['row_num'] for r in log}!=HDFC_ROWS: raise ValueError('Invalid HDFC row set')
    lookup={(x['issuer'],x['quarter'],x['field']):x for x in evidence}
    if len(lookup)!=9: raise ValueError('Duplicate HDFC evidence')
    master_by={x['row_num']:x for x in master}
    for x in log:
        e=lookup[(x['issuer'],x['quarter'],x['field'])]; row=master_by[x['row_num']]
        if x['defer_decision']!='CONFIRMED_IN_RESULTS_FILING' or x['lead_matches_value']!='True' or x['recorded_lead']!=e['value_pct'] or x['sha256']!=e['sha256'] or row['decision']!='WITHHELD' or row['closeout_sidecar_status']!='CONFIRMED_IN_RESULTS_FILING': raise ValueError('HDFC sidecar join mismatch')
        candidates=list((snap/'missing/run_20261229_140654').rglob(e['filename']))
        if len(candidates)!=1 or sha(candidates[0])!=e['sha256'].lower(): raise ValueError('HDFC PDF byte mismatch')
    mismatch=json.loads((root/REVIEW/'mismatch-review.json').read_text(encoding='utf-8')); market=json.loads((root/REVIEW/'market-close-review.json').read_text(encoding='utf-8'))
    template=read_csv(rdir/'phase1_mismatch_verdict_template.csv'); by_path={r['raw_source_path']:r for r in template}
    if len(mismatch)!=16 or len(template)!=16 or sum(x['affected_rows'] for x in mismatch)!=92 or len(market)!=16: raise ValueError('Incorrect review counts')
    summaries=[]; requests=[]
    for x in mismatch:
        t=by_path[x['intake_path']]; candidate=x['candidate_release_asset_claim']; typ='CANDIDATE_PDF_MISSING_OFFLINE'; found=''
        if x['issuer']=='HDFC_Bank' and x['quarter'] in ('Q2FY27','Q3FY26','Q4FY26') and candidate.endswith('_Presentation_NSE.pdf'):
            typ='POINTER_LETTER_NOT_DECK'
        elif x['issuer']=='ICICI_Bank' and x['quarter']=='Q1FY27' and candidate.endswith('_Presentation_NSE.pdf'):
            if x['text_comparison']['matching_nonempty_pages']!=59 or x['text_comparison']['best_offset']!=1: raise ValueError('ICICI text parity changed')
            typ='TEXT_PARITY_EXTRA_COVER'
        elif candidate=='AU_SFB_Q3FY26_Results_NSE.pdf':
            if sha(root/AU)!=x['candidate_sha256_claim'] or (root/AU).stat().st_size!=x['candidate_size_claim']: raise ValueError('Found AU candidate hash/size mismatch')
            typ='PRESS_RELEASE_NOT_RESULTS'; found=str(AU)
        elif x['candidate_local_paths']:
            raise ValueError('Unclassified locally available candidate: '+candidate)
        if typ in ('POINTER_LETTER_NOT_DECK','TEXT_PARITY_EXTRA_COVER'):
            if not x['candidate_local_paths']: raise ValueError('Candidate missing from prior review')
            found=x['candidate_local_paths'][0]
            if sha(root/found)!=x['candidate_sha256_claim']: raise ValueError('Candidate hash changed')
        summaries.append({'issuer':x['issuer'],'quarter':x['quarter'],'candidate_filename':candidate,'candidate_expected_sha256':x['candidate_sha256_claim'],'candidate_size_bytes':x['candidate_size_claim'],'classification':typ,'candidate_found_path':found,'intake_path':x['intake_path'],'affected_rows':x['affected_rows'],'row_numbers':' '.join(x['row_numbers']),'verdict':'PENDING_MANUAL_CHECK','decision':'WITHHELD'})
        if typ=='CANDIDATE_PDF_MISSING_OFFLINE':
            requests.append({'type':'MISMATCH_CANDIDATE_PDF','filename':candidate,'issuer':x['issuer'],'quarter':x['quarter'],'trade_date':'','expected_sha256':x['candidate_sha256_claim'],'expected_size_bytes':x['candidate_size_claim'],'local_path_claim':t['resolved_local_path'],'source_url_claim':'','release_url_claim':'https://github.com/ramkivs/iips-review-recovered/releases/download/banking-phase1-20261228-185958/'+candidate,'affected_row_numbers':' '.join(x['row_numbers']),'note':'Filename, size and hash are release-inventory and original run claims; a hash match alone does not authenticate exchange provenance.'})
    group=collections.Counter(x['classification'] for x in summaries)
    if group!={'POINTER_LETTER_NOT_DECK':3,'TEXT_PARITY_EXTRA_COVER':1,'PRESS_RELEASE_NOT_RESULTS':1,'CANDIDATE_PDF_MISSING_OFFLINE':11}: raise ValueError('Unexpected mismatch classifications')
    source_claims=read_csv(snap/'missing/run_20261229_140654/bse_eod_close.csv')
    source_by={(x['issuer'],x['quarter']):x for x in source_claims}
    if len(source_by)!=16: raise ValueError('Invalid market source claims')
    missing=[x for x in market if x['comparison']=='SOURCE_BYTES_NOT_AVAILABLE_IN_SNAPSHOT']; groups=collections.defaultdict(list)
    for x in missing: groups[(x['source_file_claim'],x['source_sha256_claim'],x['claimed_trade_date'])].append(x)
    if len(missing)!=12 or len(groups)!=3: raise ValueError('Unexpected missing market files/rows')
    for (source,h,date),items in sorted(groups.items()):
        if len(items)!=4 or len({x['issuer'] for x in items})!=4 or len({x['quarter'] for x in items})!=1: raise ValueError('Unexpected BSE file mapping')
        filename=source.rsplit('\\',1)[-1]
        urls={source_by[(x['issuer'],x['quarter'])]['source_url'] for x in items}
        if len(urls)!=1: raise ValueError('Conflicting BSE URL claims')
        url=urls.pop()
        requests.append({'type':'BSE_EOD_CSV','filename':filename,'issuer':'AU_SFB; HDFC_Bank; ICICI_Bank; SBI','quarter':items[0]['quarter'],'trade_date':date,'expected_sha256':h,'expected_size_bytes':'','local_path_claim':source,'source_url_claim':url,'release_url_claim':'','affected_row_numbers':' '.join(x['row_num'] for x in items),'note':'One CSV covers four claims. Size not supplied; do not assume. Hash claim is not authenticated capture time or exchange origin.'})
    return master,log,summaries,requests,dict(group)

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--repo',required=True,type=Path);ap.add_argument('--output',required=True,type=Path);a=ap.parse_args();root=a.repo.resolve()
    master,log,mismatch,requests,groups=build(root);out=a.output;out.mkdir(parents=True,exist_ok=False)
    write_csv(out/'phase1_master_triage_closeout.csv',master);write_csv(out/'phase1_hdfc_missing_deferral_log.csv',log);write_csv(out/'phase1_mismatch_classification.csv',mismatch);write_csv(out/'local_fetch_manifest.csv',requests)
    def save(name,obj): (out/name).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    summary={'total_rows':192,'hdfc_missing_9_rows':'CONFIRMED_IN_RESULTS_FILING','hdfc_row_numbers':sorted(HDFC_ROWS,key=int),'hdfc_decision':'WITHHELD','mismatch_document_classification':groups,'mismatch_verdict':'PENDING_MANUAL_CHECK','mismatch_affected_rows':92,'market_close_claims':16,'market_claims_with_local_file_and_row_match':4,'market_claims_missing_local_source_bytes':12,'unique_missing_bse_csv_files':3,'mismatch_candidate_files_missing':11,'market_gate_disposition':'WITHHELD','corporate_actions_coverage':'NOT_EVIDENCED','calendar_open_record':'NOT_EVIDENCED','authenticated_capture_timestamps':'NOT_EVIDENCED','phase1_admission_ready':False,'source_summary_mismatch_claim':'RESTAMPED_NSE_SAME_FILING','source_template_mismatch_verdict':'PENDING_MANUAL_CHECK','conflict_resolution':'NOT_ADJUDICATED','historical_triage_buckets_retained':True}
    save('phase1_closeout_summary.json',summary)
    (out/'README.md').write_text('''# Phase 1 closeout and local-fetch list\n\n## Done\n- Rechecked the 38-file source snapshot and the two HDFC sidecar sizes and SHA-256 values. All nine rows are `CONFIRMED_IN_RESULTS_FILING` and remain `WITHHELD`; the original worklist and run remain unchanged.\n- Reclassified the 16 mismatch documents without changing their `PENDING_MANUAL_CHECK` verdict: three HDFC pointer letters, one ICICI text-parity candidate with extra cover, **one AU press-release candidate**, and 11 candidate PDFs not found on the branch. All 92 affected rows remain withheld.\n- Important correction from searching every tracked branch blob by size and hash: the candidate named `AU_SFB_Q3FY26_Results_NSE.pdf` is already present at `evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q3FY26_2025-12-31/AU_SFB_Q3FY26_PressRelease.pdf`. Its seven-page body identifies itself as a press release; the separate 16-page intake results filing identifies itself as a board-meeting outcome/results filing. Matching hash to the release inventory does not authenticate the exchange origin or make them identical documents.\n\n## Missing and why\n- The 12 unverified market **rows** refer to **three distinct CSV files**, four bank rows per file; not 12 distinct files. `local_fetch_manifest.csv` lists all three filenames, source-path and URL claims, dates, expected hashes and affected row numbers. No expected byte size was supplied.\n- Eleven candidate PDFs remain absent from the branch; their release asset names, claimed Windows paths, sizes, hashes, quarters and affected row numbers are in that same manifest. The earlier count of 12 was before finding the AU bytes under a different filename.\n- Matching these files would check byte consistency, not by itself prove the exchange download, capture time, BSE calendar, corporate actions, security continuity, or appropriate as-of selection. No claim is made that a filename or claimed Windows path is currently accessible.\n- The source summary says `RESTAMPED_NSE_SAME_FILING`, but the template says `PENDING_MANUAL_CHECK` for all 16. The discrepancy is not adjudicated. Corporate-actions coverage, calendar-open record and authenticated capture timing remain not evidenced. Phase 1 admission remains false.\n\nAll file hashes are SHA-256. Source local paths, timestamps, URLs and release-inventory hashes are claims, not independently authenticated evidence. New run timestamps use the environment clock and are not trusted timestamps. No scoring, routing, calibration or frozen V1 changes were made.\n''',encoding='utf-8')
    source=[root/SNAP/'snapshot-inventory.json',root/SNAP/'reconcile_out/20261229T065517Z/hdfc_press_evidence_verified.csv',root/SNAP/'reconcile_out/20261229T065517Z/phase1_hdfc_missing_deferral_log.csv',root/SNAP/'reconcile_out/20261229T065517Z/phase1_mismatch_verdict_template.csv',root/REVIEW/'mismatch-review.json',root/REVIEW/'market-close-review.json',root/PRIOR/'phase1_master_triage_closeout.csv',root/AU]
    def record(p): return {'path':str(p.relative_to(root)),'size_bytes':p.stat().st_size,'sha256':sha(p)}
    artifacts=[{'path':p.name,'size_bytes':p.stat().st_size,'sha256':sha(p)} for p in sorted(out.iterdir())]
    save('phase1_closeout_manifest.json',{'run_clock_utc_claim':datetime.datetime.now(datetime.timezone.utc).isoformat(),'inputs':[record(p) for p in source],'artifacts':artifacts,'phase1_admission_ready':False,'note':'This manifest does not hash itself; clock is not independently authenticated.'})
    print('Created',out,': 9 HDFC rows withheld; 11 candidate PDFs and 3 BSE CSV files listed.')
if __name__=='__main__': main()
