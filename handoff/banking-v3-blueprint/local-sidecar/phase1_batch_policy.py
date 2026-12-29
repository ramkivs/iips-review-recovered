#!/usr/bin/env python3
"""Record operator batch defaults as local research policy, not evidence verification."""
import argparse,collections,csv,hashlib,json
from datetime import datetime,timezone
from pathlib import Path

POLICY={'POINTER_LETTER_NOT_DECK':'POINTER_ONLY_RESULTS_ANCHORED','TEXT_PARITY_EXTRA_COVER':'EQUIVALENT_EDITION','DIFFERENT_DOCUMENT_TYPE_LOCAL_BYTES_FOUND':'RESULTS_WINS','CANDIDATE_PDF_MISSING_OFFLINE':'OPERATOR_VERIFIED_EDITION'}
BANKS=('AU_SFB','HDFC_Bank','ICICI_Bank','SBI')
SESSIONS={'Q3FY26':'2025-12-31','Q4FY26':'2026-03-30','Q1FY27':'2026-06-30','Q2FY27':'2026-09-30'}
def sha(b):return hashlib.sha256(b).hexdigest()
def csvread(path):
 with path.open(encoding='utf-8-sig',newline='') as f:
  r=csv.DictReader(f)
  if not r.fieldnames or len(r.fieldnames)!=len(set(r.fieldnames)):raise ValueError('Invalid header')
  v=list(r)
  if any(None in x or any(y is None for y in x.values()) for x in v):raise ValueError('Malformed CSV')
  return v

def compute(run,market_run):
 manifest=json.loads((run/'manifest.json').read_text(encoding='utf-8'))
 for e in manifest['artifacts']:
  b=(run/e['path']).read_bytes()
  if len(b)!=e['size_bytes'] or sha(b)!=e['sha256']:raise ValueError('Prior artifact mismatch')
 mm=json.loads((market_run/'manifest.json').read_text(encoding='utf-8'))
 for e in mm['artifacts']:
  b=(market_run/e['path']).read_bytes()
  if len(b)!=e['size_bytes'] or sha(b)!=e['sha256']:raise ValueError('Market artifact mismatch')
 rows=csvread(run/'phase1_master_triage_closeout.csv'); cases=csvread(run/'mismatch_classification.csv');prices=json.loads((market_run/'bse_receipt_reconciliation.json').read_text())['rows']; summary=json.loads((run/'phase1_closeout_summary.json').read_text())
 if summary['phase1_admission_ready'] is not False or len(rows)!=192 or len(cases)!=16 or len(prices)!=16:raise ValueError('Unexpected baseline')
 if any(x['decision']!='WITHHELD' for x in rows):raise ValueError('Unexpected admission')
 if collections.Counter(x['classification'] for x in cases)!={'POINTER_LETTER_NOT_DECK':3,'TEXT_PARITY_EXTRA_COVER':1,'DIFFERENT_DOCUMENT_TYPE_LOCAL_BYTES_FOUND':1,'CANDIDATE_PDF_MISSING_OFFLINE':11}:raise ValueError('Unexpected classes')
 if len({x['row_num'] for x in rows})!=192 or set(x['issuer'] for x in rows)!=set(BANKS):raise ValueError('Duplicate row or issuer')
 receipt=json.loads((run/'manifest_check_reconciliation.json').read_text());
 if receipt['operator_reported_passes']!=14 or receipt['unique_names_joined']!=14:raise ValueError('Expected operator receipt unavailable')
 for c in cases:
  c['operator_batch_verdict']=POLICY[c['classification']];c['verdict_basis']='OPERATOR_LOCAL_RESEARCH_POLICY_NOT_INDEPENDENT_EQUIVALENCE';c['formal_evidence_decision']='NOT_VERIFIED'
 pc={(x['issuer'],x['quarter']):x for x in prices}
 if len(pc)!=16:raise ValueError('Duplicate close rows')
 for x in rows:
  x['local_identity_actions']='OPERATOR_ATTESTED_PHASE1_EXCEPTION_ONLY';x['local_timing_policy']='BATCH_OPERATOR_CAPTURE_ACCEPTED_FOR_LOCAL_RESEARCH_ONLY';x['local_locked_session']='';x['receipt_attested_close']=''
  if x['field']=='marketClose':
   z=pc[(x['issuer'],x['quarter'])];
   if z['trade_date']!=SESSIONS[x['quarter']]:raise ValueError('Unexpected session')
   x['local_locked_session']=SESSIONS[x['quarter']];x['receipt_attested_close']=z['receipt_close']
 if sum(bool(x['local_locked_session']) for x in rows)!=16:raise ValueError('Expected sixteen market rows')
 h=[x for x in rows if x['closeout_sidecar_status']=='CONFIRMED_IN_RESULTS_FILING']
 if {x['row_num'] for x in h}!={'63','66','70','75','78','82','87','90','94'}:raise ValueError('HDFC status incorrect')
 # Missing financial inputs and approximate / flagged leads stay exceptions; receipt-attested market closes are shown separately, not written into recorded_lead.
 missing=[{'row':x['row_num'],'issuer':x['issuer'],'quarter':x['quarter'],'field':x['field']} for x in rows if x['field']!='marketClose' and not x['recorded_lead'].strip()]
 approx=[{'row':x['row_num'],'issuer':x['issuer'],'quarter':x['quarter'],'field':x['field'],'recorded_lead':x['recorded_lead']} for x in rows if x['field']!='marketClose' and x['recorded_lead'].strip().startswith('~')]
 if len(missing)!=8 or len(approx)!=1:raise ValueError('Unexpected missing / approximate baseline')
 flagged=[{'row':x['row_num'],'issuer':x['issuer'],'quarter':x['quarter'],'field':x['field'],'recorded_lead':x['recorded_lead']} for x in rows if x['field']!='marketClose' and x['recorded_lead'].strip() and not x['recorded_lead'].strip().startswith('~') and 'VALUE_OR_PERIOD_AMBIGUOUS_OR_MISSING' in x['existing_open_gate_codes']]
 return rows,cases,missing,approx,flagged

def write_csv(p,rows):
 with p.open('w',encoding='utf-8',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)

def main():
 p=argparse.ArgumentParser(description=__doc__)
 for name in ('refresh','market-review','output'):p.add_argument('--'+name,type=Path,required=True)
 a=p.parse_args(); refresh=a.refresh.resolve(); market=a.market_review.resolve();out=a.output.resolve()
 if out.is_relative_to(refresh) or out.is_relative_to(market):raise ValueError('Output must not overwrite previous run')
 rows,cases,missing,approx,flagged=compute(refresh,market);out.mkdir(parents=True,exist_ok=False)
 write_csv(out/'research_batch_rows.csv',rows);write_csv(out/'mismatch_batch_verdicts.csv',cases)
 def dump(name,o):(out/name).write_text(json.dumps(o,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
 dump('batch_policy.json',{'mismatch_class_policy':POLICY,'class_verdict_note':'Operator-directed policy for research only; hash match does not independently establish edition equivalence, and pointer letters do not by themselves prove metric anchoring.','locked_sessions':SESSIONS,'session_basis':'OPERATOR_ATTESTED_AND_RECEIPT_LINKED','identity_and_corporate_actions':{b:'OPERATOR_ATTESTED_PHASE1_EXCEPTION_ONLY' for b in BANKS},'timing':'ACCEPT_BATCH_OPERATOR_CAPTURE_TIMESTAMPS_FOR_LOCAL_RESEARCH_ONLY','timing_note':'No capture timestamps are invented; this policy does not independently authenticate historical possession or publication and does not pin an EOD as-of.','hdfc_missing_9_rows':'CONFIRMED_IN_RESULTS_FILING','phase1_admission_ready':False})
 dump('admission_decision.json',{'phase1_admission_ready':False,'decision':'NOT_READY','scope':'ONE_LOCAL_RESEARCH_REEVALUATION','hard_exceptions':{'missing_non_market_financial_inputs':missing,'approximate_non_market_input':approx,'other_flagged_ambiguous_financial_inputs':flagged,'financial_scope_and_basis':'Existing financial scope and basis flags remain unadjudicated; operator batch identity/actions/timing/edition defaults do not establish financial comparability.'},'policy_note':'Four sessions and bank attestations are recorded, and 16 receipt-attested closes are displayed separately. They are not automatically admitted or written into original recorded leads.'})
 (out/'README.md').write_text('''# Batch-policy admission reevaluation\n\nDecision: **NOT READY**; `phase1_admission_ready=false`. The operator-requested class-level document dispositions, four session locks, four identity/action attestations and local-only capture-time acceptance are recorded in `batch_policy.json`. These are operator research defaults, not findings of independently authenticated provenance, scope or edition equivalence. Nine HDFC results-filing statuses remain confirmed.\n\nHard exceptions are the missing or approximate/ambiguous financial inputs and unresolved financial scope/basis in `admission_decision.json`. Existing gate flags are retained; no financial value was invented or replaced. The 16 receipt-attested close leads are shown alongside, not silently promoted into the frozen worklist. All baseline decisions remain WITHHELD. Frozen V1, worklist, historical snapshots, scoring and routing remain unchanged.\n''',encoding='utf-8')
 files=[{'path':x.name,'size_bytes':x.stat().st_size,'sha256':sha(x.read_bytes())} for x in sorted(out.iterdir())]
 dump('manifest.json',{'source_refresh_manifest_sha256':sha((refresh/'manifest.json').read_bytes()),'source_bse_review_manifest_sha256':sha((market/'manifest.json').read_bytes()),'artifacts':files,'clock_utc_claim':datetime.now(timezone.utc).isoformat(),'phase1_admission_ready':False,'note':'Does not hash itself; local clock not independently authenticated.'})
 print('NOT_READY; missing',len(missing),'approximate',len(approx),'other flagged',len(flagged))
if __name__=='__main__':main()
