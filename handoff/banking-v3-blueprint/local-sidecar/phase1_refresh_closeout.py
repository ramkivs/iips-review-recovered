#!/usr/bin/env python3
"""Create an additive, fail-closed Phase 1 closeout from explicitly named runs."""
import argparse, csv, hashlib, json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path, PureWindowsPath

def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def read_csv(p):
    with p.open(encoding='utf-8-sig', newline='') as f:
        reader=csv.DictReader(f)
        if not reader.fieldnames or len(reader.fieldnames)!=len(set(reader.fieldnames)): raise ValueError('Invalid header: '+str(p))
        out=list(reader)
        if any(None in r or any(v is None for v in r.values()) for r in out): raise ValueError('Malformed row: '+str(p))
        return out

def verify_run(path):
    m=json.loads((path/'manifest.json').read_text(encoding='utf-8'))
    for r in m['artifacts']:
        p=path/r['path']
        if not p.is_file() or p.stat().st_size!=r['size_bytes'] or sha(p)!=r['sha256']: raise ValueError('Review artifact mismatch: '+str(p))

def build(root, snapshot, previous, review):
    root=root.resolve(); snapshot=(root/snapshot).resolve(); previous=(root/previous).resolve(); review=(root/review).resolve()
    for p in (snapshot,previous,review):
        if not p.is_relative_to(root): raise ValueError('Input outside repository')
    inventory=json.loads((snapshot/'snapshot-inventory.json').read_text(encoding='utf-8'))
    if inventory['file_count']!=38 or len(inventory['files'])!=38: raise ValueError('Unexpected inventory')
    for f in inventory['files']:
        p=snapshot/f['path']
        if not p.is_file() or p.stat().st_size!=f['size_bytes'] or sha(p)!=f['sha256']: raise ValueError('Snapshot mismatch: '+str(p))
    verify_run(review)
    old=json.loads((previous/'phase1_closeout_manifest.json').read_text(encoding='utf-8'))
    for f in old['artifacts']:
        p=previous/f['path']
        if p.stat().st_size!=f['size_bytes'] or sha(p)!=f['sha256']: raise ValueError('Previous output mismatch')
    src=snapshot/'reconcile_out/20261229T065517Z'; log=read_csv(src/'phase1_hdfc_missing_deferral_log.csv'); ev=read_csv(src/'hdfc_press_evidence_verified.csv'); master=read_csv(previous/'phase1_master_triage_closeout.csv'); cases=json.loads((review/'mismatch-review.json').read_text()); market=json.loads((review/'market-close-review.json').read_text()); template=read_csv(src/'phase1_mismatch_verdict_template.csv'); claims=read_csv(snapshot/'missing/run_20261229_140654/bse_eod_close.csv')
    if (len(log),len(ev),len(master),len(cases),len(market),len(template),len(claims))!=(9,9,192,16,16,16,16): raise ValueError('Unexpected row counts')
    if {r['row_num'] for r in log}!={'63','66','70','75','78','82','87','90','94'}: raise ValueError('HDFC row mismatch')
    e={(r['issuer'],r['quarter'],r['field']):r for r in ev}
    if len(e)!=9: raise ValueError('Duplicate HDFC evidence')
    for r in log:
        x=e[(r['issuer'],r['quarter'],r['field'])]
        if r['defer_decision']!='CONFIRMED_IN_RESULTS_FILING' or r['lead_matches_value']!='True' or r['recorded_lead']!=x['value_pct'] or r['sha256']!=x['sha256']: raise ValueError('HDFC mismatch')
        pdf=list((snapshot/'missing/run_20261229_140654').rglob(x['filename']))
        if len(pdf)!=1 or sha(pdf[0])!=x['sha256'].lower(): raise ValueError('HDFC PDF mismatch')
    overlays=[r for r in master if r['closeout_sidecar_status']=='CONFIRMED_IN_RESULTS_FILING']
    if {r['row_num'] for r in overlays}!={r['row_num'] for r in log} or any(r['decision']!='WITHHELD' or r['phase1_admission_ready'].lower()!='false' for r in master): raise ValueError('Unexpected master status')
    template_by={r['raw_source_path']:r for r in template}; classified=[]; fetch=[]
    if len(template_by)!=16: raise ValueError('Duplicate template path')
    for c in cases:
        t=template_by[c['intake_path']]; name=c['candidate_release_asset_claim']; local=c['candidate_local_paths']; digest=c['candidate_sha256_claim']
        if t['edition_verdict']!='PENDING_MANUAL_CHECK' or t['actual_sha256'].lower()!=digest: raise ValueError('Mismatch template changed')
        if local:
            if not all(sha(root/p)==digest for p in local): raise ValueError('Candidate local bytes changed')
            if c['issuer']=='HDFC_Bank' and c['quarter'] in ('Q2FY27','Q3FY26','Q4FY26') and c['text_comparison']['candidate_pages']==1: kind='POINTER_LETTER_NOT_DECK'
            elif name=='ICICI_Bank_Q1FY27_Presentation_NSE.pdf' and c['text_comparison']['matching_nonempty_pages']==59 and c['text_comparison']['best_offset']==1: kind='TEXT_PARITY_EXTRA_COVER'
            else: raise ValueError('Unexpected available candidate')
        elif name=='AU_SFB_Q3FY26_Results_NSE.pdf':
            p=root/'evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q3FY26_2025-12-31/AU_SFB_Q3FY26_PressRelease.pdf'
            if not p.is_file() or sha(p)!=digest or p.stat().st_size!=c['candidate_size_claim']: raise ValueError('Discovered AU candidate mismatch')
            local=[str(p.relative_to(root))]; kind='DIFFERENT_DOCUMENT_TYPE_LOCAL_BYTES_FOUND'
        else:
            kind='CANDIDATE_PDF_MISSING_OFFLINE'
            fetch.append({'type':'MISMATCH_PDF','filename':name,'expected_sha256':digest,'expected_size_bytes':str(c['candidate_size_claim']),'target_quarters':c['quarter'],'target_issuers':c['issuer'],'source_path_claim':t['resolved_local_path'],'source_url_claim':'','release_page':'https://github.com/ramkivs/iips-review-recovered/releases/tag/banking-phase1-20261228-185958','affected_rows':str(c['affected_rows'])})
        classified.append({'issuer':c['issuer'],'quarter':c['quarter'],'intake_path':c['intake_path'],'candidate_filename':name,'candidate_sha256':digest,'candidate_local_paths':' | '.join(local),'classification':kind,'affected_rows':str(c['affected_rows']),'row_numbers':' '.join(c['row_numbers']),'manual_verdict':'PENDING_MANUAL_CHECK','decision':'WITHHELD'})
    counts=Counter(x['classification'] for x in classified)
    if counts!={'POINTER_LETTER_NOT_DECK':3,'TEXT_PARITY_EXTRA_COVER':1,'DIFFERENT_DOCUMENT_TYPE_LOCAL_BYTES_FOUND':1,'CANDIDATE_PDF_MISSING_OFFLINE':11}: raise ValueError('Unexpected category totals')
    for date in ('2025-12-31','2026-06-30','2026-09-30'):
        batch=[r for r in claims if r['trade_date']==date]
        if len(batch)!=4 or len({r['source_file'] for r in batch})!=1 or len({r['sha256'] for r in batch})!=1: raise ValueError('BSE file groups inconsistent')
        x=batch[0]; fetch.append({'type':'BSE_EOD_CSV','filename':PureWindowsPath(x['source_file']).name,'expected_sha256':x['sha256'].lower(),'expected_size_bytes':'','target_quarters':x['quarter'],'target_issuers':'AU_SFB | HDFC_Bank | ICICI_Bank | SBI','source_path_claim':x['source_file'],'source_url_claim':x['source_url'],'release_page':'','affected_rows':'4'})
    return {'snapshot':snapshot,'previous':previous,'review':review,'src':src,'hdfc_log':log,'master':master,'classified':classified,'fetch':fetch,'market':market,'counts':dict(counts)}

def csv_write(path,rows):
    with path.open('w',encoding='utf-8',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)

def main():
    a=argparse.ArgumentParser(description=__doc__)
    for arg in ('repo','snapshot','previous','review','output'): a.add_argument('--'+arg,type=Path,required=True)
    args=a.parse_args(); d=build(args.repo,args.snapshot,args.previous,args.review); out=args.output.resolve(); root=args.repo.resolve()
    if not out.is_relative_to(root) or any(out.is_relative_to(d[k]) for k in ('snapshot','previous','review')): raise ValueError('Output must be separate from inputs inside repository')
    out.mkdir(parents=True,exist_ok=False)
    csv_write(out/'phase1_master_triage_closeout.csv',d['master']);csv_write(out/'hdfc_missing_deferral_log.csv',d['hdfc_log']);csv_write(out/'mismatch_classification.csv',d['classified']);csv_write(out/'local_fetch_manifest.csv',d['fetch'])
    summary={'run_clock_utc_claim':datetime.now(timezone.utc).isoformat(),'total_rows':192,'hdfc_missing_9_rows':'CONFIRMED_IN_RESULTS_FILING','hdfc_decision':'WITHHELD','mismatch_classifications':d['counts'],'mismatch_manual_verdict':'PENDING_MANUAL_CHECK','market_close_claims':16,'market_claims_matched_local_file':4,'market_claims_source_file_missing_locally':12,'distinct_bse_files_missing_locally':3,'mismatch_candidate_pdfs_missing_locally':11,'corporate_actions_coverage':'NOT_EVIDENCED','calendar_open_record':'NOT_EVIDENCED','phase1_admission_ready':False}
    def dump(n,x): (out/n).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    dump('phase1_closeout_summary.json',summary)
    (out/'README.md').write_text('''# Phase 1 closeout — additive run\n\n## Done\n\n- Nine HDFC missing-document rows are CONFIRMED_IN_RESULTS_FILING and remain WITHHELD. This refresh builds on the prior closeout; it does not change the original 20261229T065517Z snapshot or the frozen worklist.\n- Classified all 16 mismatch files while preserving PENDING_MANUAL_CHECK for each and WITHHELD on affected rows. Three HDFC candidates are pointer letters, and one ICICI candidate has 59/59 normalized extracted pages matching with an extra cover.\n- Investigated the current branch: the AU Q3 FY26 candidate hash matches the existing intake file `AU_SFB_Q3FY26_PressRelease.pdf`. It is a 7-page press-release filing, whereas the original 16-page results filing starts with a board-outcome letter. This is a different-document-type lead, not a resolved edition or authenticated filing join. It covers two mismatch rows.\n\n## Missing and why\n\n- **Three distinct BSE CSV files**, not twelve: each file covers four banks, making twelve claims. The March file is already present and checked. `local_fetch_manifest.csv` lists the three exact filenames, claimed paths, hashes and quarters.\n- **Eleven candidate PDF bodies**, not twelve: one of the twelve was found on this branch as described above. The manifest gives exact asset names, expected sizes/hashes and claimed Windows paths. These hashes and paths are source-inventory claims; an exchange-archive file with a different hash must not be silently substituted.\n- Calendar-open proof, corporate-action/security continuity, source authentication and capture timing remain open. A local copy/hash match alone cannot close these gates. Source clocks and dissemination dates are claims; the assessment-date discrepancy is preserved.\n\n## Status\n\nAll nine HDFC rows, 92 mismatch rows and 16 market rows remain WITHHELD. The mismatch source summary says RESTAMPED_NSE_SAME_FILING, but all 16 templates say PENDING_MANUAL_CHECK; no verdict was invented. `phase1_admission_ready` remains false; scoring, routing, calibration and frozen V1 are unchanged. The manifest excludes its own hash.\n''',encoding='utf-8')
    files=[{'path':f.name,'size_bytes':f.stat().st_size,'sha256':sha(f)} for f in sorted(out.iterdir())]
    sources=[d['snapshot']/'snapshot-inventory.json',d['src']/'hdfc_press_evidence_verified.csv',d['src']/'phase1_hdfc_missing_deferral_log.csv',d['src']/'phase1_mismatch_verdict_template.csv',d['previous']/'phase1_closeout_manifest.json',d['review']/'manifest.json',root/'evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q3FY26_2025-12-31/AU_SFB_Q3FY26_PressRelease.pdf']
    dump('manifest.json',{'inputs':[{'path':str(p.relative_to(root)),'size_bytes':p.stat().st_size,'sha256':sha(p)} for p in sources],'artifacts':files,'phase1_admission_ready':False,'clock_note':'Run clock is a local claim, not a trusted timestamp; manifest does not hash itself.'})
    print('Created',out)
if __name__=='__main__': main()
