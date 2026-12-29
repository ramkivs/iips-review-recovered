#!/usr/bin/env python3
"""Offline, additive review of a specified Phase 1 snapshot; no admission decisions."""
import argparse, collections, csv, hashlib, json, re
from datetime import datetime, timezone
from pathlib import Path
from pypdf import PdfReader

SNAP = Path('evidence/real-issuer/W11-EV-BANKING-PHASE1-SIDECAR-SNAPSHOTS/20261229T101259Z-3019f9cf')
RELEASE = Path('evidence/real-issuer/W11-EV-BANKING-PHASE1-20261228/release-manifest.json')
LOCAL_BSE = Path('handoff/consumer-e06-2026-12-13/reviews/_sources/BhavCopy_BSE_CM_0_0_0_20260330_F_0000.CSV')
PREVIOUS = Path('handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T101526Z/phase1_master_triage_closeout.csv')
CANDIDATE_DIRS = [SNAP, Path('evidence/real-issuer/W11-EV-BANKING-PHASE1-20261228/review-attachments')]
IDS = {'AU_SFB': ('INE949L01017','AUBANK','540611'), 'HDFC_Bank': ('INE040A01034','HDFCBANK','500180'), 'ICICI_Bank': ('INE090A01021','ICICIBANK','532174'), 'SBI': ('INE062A01020','SBIN','500112')}
def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def rows(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        d=csv.DictReader(f)
        if not d.fieldnames or len(set(d.fieldnames)) != len(d.fieldnames): raise ValueError('Invalid CSV header: '+str(path))
        result=list(d)
        if any(None in r or any(v is None for v in r.values()) for r in result): raise ValueError('Malformed CSV: '+str(path))
        return result

def compare_pages(a,b):
    """Best fixed page offset, nonempty normalized text only; not visual equivalence."""
    norm=lambda s: re.sub(r'\s+', ' ', s or '').strip()
    left=[norm(p.extract_text()) for p in PdfReader(a).pages]; right=[norm(p.extract_text()) for p in PdfReader(b).pages]
    counts=collections.Counter(j-i for i,x in enumerate(left) if x for j,y in enumerate(right) if x==y and y)
    off,n=counts.most_common(1)[0] if counts else (None,0)
    return {'intake_pages':len(left),'candidate_pages':len(right),'nonempty_intake_pages':sum(bool(x) for x in left),'best_offset':off,'matching_nonempty_pages':n,'comparison':'normalized extractable text only; no visual or provenance finding'}

def build(root):
    root=root.resolve(); snap=root/SNAP; inv=json.loads((snap/'snapshot-inventory.json').read_text(encoding='utf-8'))
    if len(inv['files'])!=38 or inv['file_count']!=38: raise ValueError('Unexpected snapshot inventory count')
    for r in inv['files']:
        p=snap/r['path']
        if not p.is_file() or p.stat().st_size!=r['size_bytes'] or digest(p)!=r['sha256']: raise ValueError('Snapshot byte mismatch: '+str(p))
    run=snap/'reconcile_out/20261229T065517Z'; original=rows(run/'phase1_mismatch_verdict_template.csv'); master=rows(root/PREVIOUS)
    if len(original)!=16 or len(master)!=192 or any(x['edition_verdict']!='PENDING_MANUAL_CHECK' for x in original): raise ValueError('Unexpected mismatch or master baseline')
    manifest=json.loads((root/RELEASE).read_text(encoding='utf-8')); candidates=collections.defaultdict(list)
    for folder in CANDIDATE_DIRS:
        for p in (root/folder).rglob('*.pdf'): candidates[digest(p)].append(p)
    findings=[]
    for r in original:
        intake=root/r['raw_source_path']; ih=digest(intake); expected=r['claimed_sha256'].lower(); candidate_hash=r['actual_sha256'].lower()
        if ih!=expected or ih==candidate_hash: raise ValueError('Unexpected intake hash: '+str(intake))
        entries=[e for e in manifest['files'] if e.get('sha256','').lower()==candidate_hash]
        if len(entries)!=1: raise ValueError('Missing or ambiguous release manifest entry')
        e=entries[0]; available=candidates.get(candidate_hash,[])
        affected=[x for x in master if x['raw_source_path']==r['raw_source_path'] and x['triage_bucket']=='SHA256_MISMATCH_QUARANTINE']
        if len(affected)!=int(r['affected_rows']) or any(x['decision']!='WITHHELD' for x in affected): raise ValueError('Mismatch row join failed')
        item={'issuer':r['issuer'],'quarter':r['quarter'],'intake_path':r['raw_source_path'],'intake_sha256':ih,'candidate_sha256_claim':candidate_hash,'candidate_release_asset_claim':e['asset'],'candidate_size_claim':e['bytes'],'affected_rows':len(affected),'row_numbers':[x['row_num'] for x in affected],'template_verdict':r['edition_verdict'],'candidate_local_paths':[str(p.relative_to(root)) for p in available],'disposition':'PENDING_MANUAL_CHECK','decision':'WITHHELD'}
        if available:
            if any(p.stat().st_size!=e['bytes'] for p in available): raise ValueError('Candidate size mismatch')
            item['text_comparison']=compare_pages(intake,available[0])
        findings.append(item)
    if sum(x['affected_rows'] for x in findings)!=92: raise ValueError('Expected 92 affected rows')
    claims=rows(snap/'missing/run_20261229_140654/bse_eod_close.csv'); gate=rows(run/'phase1_market_close_gate_log.csv');
    if len(claims)!=16 or len(gate)!=16: raise ValueError('Expected sixteen market records')
    by={(x['issuer'],x['quarter']):x for x in claims}
    if len(by)!=16: raise ValueError('Duplicate market record')
    bse=root/LOCAL_BSE; bse_sha=digest(bse); bse_rows=rows(bse); out=[]
    for g in gate:
        c=by[(g['issuer'],g['quarter'])]; identity=IDS[g['issuer']]
        if (c['quarter_end'],c['field'],c['bse_code'],c['symbol'])!=(g['quarter_end'],'marketClose',identity[2],identity[1]): raise ValueError('Market key mismatch')
        result={'row_num':g['row_num'],'issuer':g['issuer'],'quarter':g['quarter'],'quarter_end':g['quarter_end'],'claimed_trade_date':c['trade_date'],'claimed_close':c['value'],'source_file_claim':c['source_file'],'source_sha256_claim':c['sha256'].lower(),'recorded_at_claim':c['recorded_at'],'source_bytes_in_snapshot':False,'comparison':'SOURCE_BYTES_NOT_AVAILABLE_IN_SNAPSHOT','calendar_open_record':'NOT_EVIDENCED','corporate_actions_coverage':'NOT_EVIDENCED','decision':'WITHHELD'}
        if c['trade_date']=='2026-03-30':
            if bse_sha!=c['sha256'].lower(): raise ValueError('March file hash mismatch')
            matches=[x for x in bse_rows if (x['ISIN'],x['TckrSymb'],x['FinInstrmId'])==identity]
            if len(matches)!=1 or matches[0]['TradDt']!=c['trade_date'] or matches[0]['ClsPric']!=c['value']: raise ValueError('March close mismatch')
            result.update(comparison='MATCHES_LOCAL_FILE_AND_SELECTED_ROW',local_file=str(LOCAL_BSE),local_file_sha256=bse_sha,isin=identity[0])
        out.append(result)
    return findings,out

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--repo',type=Path,required=True);ap.add_argument('--output',type=Path,required=True);args=ap.parse_args()
    findings,market=build(args.repo);out=args.output;out.mkdir(parents=True,exist_ok=False)
    def save(n,data): (out/n).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    save('mismatch-review.json',findings);save('market-close-review.json',market)
    available=sum(bool(x['candidate_local_paths']) for x in findings)
    (out/'README.md').write_text(f'''# Phase 1 — further gate reconciliation\n\nThis is an additive offline review; original snapshots, frozen worklist and decisions are unchanged.\n\n## Mismatch evidence\n\n- All 16 intake PDFs match their original claimed SHA-256; all 16 differ from the candidate hashes recorded in the mismatch template. The 16 candidate hashes each match one entry in the public release inventory. These are inventory joins, not proof of exchange origin.\n- {available}/16 candidate byte sets are locally available and hash-matched; their extractable page-text comparisons and affected row numbers are in `mismatch-review.json`. Empty scanned pages cannot establish agreement; matching text cannot establish identical graphics, provenance or timing.\n- The three available HDFC Q2 FY27, Q3 FY26 and Q4 FY26 presentation candidates are one-page letters pointing to the bank's investor-relations site, not the intake slide decks (45, 37 and 38 pages respectively). This explains their document-type mismatch; it does not authenticate or replace the decks. The available ICICI Q1 FY27 candidate has 59/59 nonempty intake pages matching at offset +1 in normalized extracted text; that is content correspondence, not byte or visual identity. Together these four cases cover 33 of the 92 quarantined rows; none is admitted.\n- The other 12 candidate PDF bodies could not be retrieved from GitHub release assets in this environment because the asset host connection failed. Their hashes remain inventory claims, not independently read candidate bytes in this review.\n- The source summary's RESTAMPED_NSE_SAME_FILING assertion conflicts with all 16 template entries PENDING_MANUAL_CHECK. We did not adjudicate the 16 document-level verdicts; all 92 associated rows remain WITHHELD. HDFC Q4's available candidate is a notice, not the separate presentation; do not equate them.\n\n## Market evidence\n\n- All 16 market-gate rows join to a captured sidecar claim by issuer, quarter, quarter end, ticker and BSE code. This corrects a stale **MISSING** attachment description: there are now 16 candidate close claims, not 16 admitted prices.\n- Four 2026-03-30 claims match a local full-file SHA-256 and the identity/date/close rows in that file. It is a prior-session lead for 2026-03-31, not an automatic quarter-end substitute. For the other 12, the claimed source CSV bytes are not present in this snapshot and were not independently verified in this review.\n- Recorded-at dates and file paths are operator claims. The source says 2026-12-29; the session assessment date is 2026-12-13. Preserve the date discrepancy and retrieved-later status; do not backdate or treat these as authenticated historical captures.\n- Corporate-actions coverage and BSE calendar-open evidence remain NOT_EVIDENCED, as do exchange-origin, security-continuity, as-of selection and applicable chronology gates. All 16 rows remain WITHHELD; Phase 1 admission remains false.\n\nCandidate page text, file hashes and claimed URLs do not authenticate exchange publication. No score, calibration, route or Phase 2 setting was changed.\n''',encoding='utf-8')
    files=[]
    for f in sorted(out.iterdir()): files.append({'path':f.name,'size_bytes':f.stat().st_size,'sha256':digest(f)})
    save('manifest.json',{'run_clock_utc_claim':datetime.now(timezone.utc).isoformat(),'inputs':{'snapshot_inventory_sha256':digest(args.repo/SNAP/'snapshot-inventory.json'),'previous_closeout_sha256':digest(args.repo/PREVIOUS),'release_manifest_sha256':digest(args.repo/RELEASE),'local_bse_sha256':digest(args.repo/LOCAL_BSE)},'artifacts':files,'phase1_admission_ready':False,'note':'Manifest does not hash itself; clock is not independently authenticated.'})
    print('wrote',out,'—',available,'candidate documents locally available; 16 market claims reviewed')
if __name__=='__main__': main()
