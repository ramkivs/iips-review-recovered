#!/usr/bin/env python3
"""Create a non-scoring research pack using explicit operator masks."""
import argparse,csv,hashlib,json
from datetime import datetime,timezone
from pathlib import Path

INITIAL={'31','145','157','169','181','168','180','192','27'}
REVIEW={'97','109','121','133','170','172','177'}
NOTES={'97':'Q1 deck physical p9: Book value (₹) 492.8; page does not explicitly establish per-ordinary-share standalone basis.','109':'Q2 deck physical p9: Book value (₹) 502.3; page does not explicitly establish per-ordinary-share standalone basis.','121':'Q3 deck physical p10: Book value (₹) 451.9; page does not explicitly establish per-ordinary-share standalone basis.','133':'Q4 deck physical p9: Book value (₹) 471.2; page does not explicitly establish per-ordinary-share standalone basis.','170':'Q3 deck physical p30 reports total capital ratio 14.04 and a separate profit-inclusive ratio; compatible bank-level scope/basis not established in this quick check.','172':'Q3 deck physical p30 reports CET1 10.99 and a separate profit-inclusive ratio; compatible bank-level scope/basis not established in this quick check.','177':'Q3 deck physical p8 reports whole-bank NIM 2.99; Q4 deck physical p24 reports prior-quarter 2.98 with a general regrouping/reclassification note. No specific edition rule established.'}
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):
 with p.open(encoding='utf-8-sig',newline='') as f:
  r=csv.DictReader(f); v=list(r)
  if not r.fieldnames or len(set(r.fieldnames))!=len(r.fieldnames) or any(None in x or any(y is None for y in x.values()) for x in v):raise ValueError('Malformed CSV')
  return v

def build(run):
 manifest=json.loads((run/'manifest.json').read_bytes())
 for e in manifest['artifacts']:
  b=(run/e['path']).read_bytes()
  if len(b)!=e['size_bytes'] or sha(b)!=e['sha256']:raise ValueError('Baseline artifact mismatch')
 rows=read(run/'research_batch_rows.csv');d=json.loads((run/'admission_decision.json').read_bytes())
 if len(rows)!=192 or len({r['row_num'] for r in rows})!=192 or d['phase1_admission_ready'] is not False:raise ValueError('Unexpected baseline')
 hard=d['hard_exceptions']; ids={x['row'] for name in ('missing_non_market_financial_inputs','approximate_non_market_input','other_flagged_ambiguous_financial_inputs') for x in hard[name]}
 if ids!=INITIAL|REVIEW or INITIAL&REVIEW or any(r['decision']!='WITHHELD' or r['phase1_admission_ready'].lower()!='false' for r in rows):raise ValueError('Unexpected exceptions or decision')
 pack=[]; decisions=[]
 for r in rows:
  rid=r['row_num'];masked=rid in ids
  value='' if masked else (r['receipt_attested_close'] if r['field']=='marketClose' else r['recorded_lead'])
  if not masked and not value:raise ValueError('Unmasked row lacks research lead')
  pack.append({'row_num':rid,'issuer':r['issuer'],'fy':r['fy'],'quarter':r['quarter'],'quarter_end':r['quarter_end'],'field':r['field'],'research_cell_status':'MASKED' if masked else 'VISIBLE_UNSCORED_NOT_ELIGIBLE','research_display_value':value,'value_source':'MASKED' if masked else ('OPERATOR_BSE_CLOSE_RECEIPT' if r['field']=='marketClose' else 'PRIOR_RECORDED_LEAD'),'source_path_lead':r['raw_source_path'],'source_page_lead':r['page'],'locked_market_session':r['local_locked_session'],'existing_open_gate_codes':r['existing_open_gate_codes'],'formal_decision':'WITHHELD','phase1_admission_ready':'false'})
  if masked:
   decisions.append({'row_num':rid,'issuer':r['issuer'],'quarter':r['quarter'],'field':r['field'],'prior_lead_for_audit_only':r['recorded_lead'],'operator_decision':'MASK','basis':'OPERATOR_MASK' if rid in INITIAL else 'QUICK_REVIEW_UNRESOLVED_MASK_PER_OPERATOR','review_note':NOTES.get(rid,'Missing or approximate cell; mask without further chasing.')})
 if len(pack)!=192 or len(decisions)!=16 or len([x for x in pack if x['research_cell_status']=='VISIBLE_UNSCORED_NOT_ELIGIBLE'])!=176:raise ValueError('Pack counts incorrect')
 return pack,decisions

def writecsv(p,rows):
 with p.open('w',encoding='utf-8',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)

def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--batch-run',type=Path,required=True);ap.add_argument('--output',type=Path,required=True);a=ap.parse_args();run=a.batch_run.resolve();out=a.output.resolve()
 if out.is_relative_to(run):raise ValueError('Output must not overwrite input')
 pack,decisions=build(run);out.mkdir(parents=True,exist_ok=False)
 writecsv(out/'research_pack.csv',pack);writecsv(out/'mask_decisions.csv',decisions)
 def dump(name,x):(out/name).write_text(json.dumps(x,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
 dump('pack_summary.json',{'research_pack_status':'LOCKED_UNSCORED_REVIEW_ONLY','rows':192,'masked':16,'visible_unscored_not_eligible':176,'formal_admitted':0,'phase1_admission_ready':False,'scoring_enabled':False,'notes':['Nine masks directly requested; seven candidates masked after quick review did not establish required standalone scope, basis or edition.','Visible means a reported lead is displayed, not that scope, comparability or admission checks passed.','Receipt-attested market closes and operator batch policies are not independent provenance proof.','No neutral values, replacement zeros or score renormalisation.']})
 (out/'README.md').write_text('''# Locked unscored Banking V3 research pack\n\nThe pack contains **192 rows**: **16 masked** and **176 visible research leads**. The visible rows are not asserted clean, eligible, admitted or scoreable. All formal decisions remain WITHHELD and `phase1_admission_ready=false`.\n\nNine cells were masked as directed. Seven candidate leads were quickly reviewed and masked under the operator's fallback: ICICI quarterly deck pages label the values “Book value (₹)” without explicitly proving the required standalone ordinary-share basis; SBI Q3 capital slide separately reports profit-inclusive figures but the quick check did not establish the required bank-level scope/basis; and SBI Q3 NIM has 2.99 versus a later 2.98 comparative without a supported edition rule. See `mask_decisions.csv` for physical-page leads. No per-file follow-up is requested for this pack.\n\nThe 16 market values are receipt-attested leads. Prior operator batch defaults are carried as research policy, not independent confirmation of provenance or comparability. Source paths and page numbers are navigation leads only. The audit-only masked leads in `mask_decisions.csv` are not scoring inputs; the corresponding `research_display_value` cells are blank. No scoring, imputation, neutral-50 default or renormalisation is performed. Frozen V1, original worklist and prior snapshots remain unchanged.\n''',encoding='utf-8')
 artifacts=[{'path':p.name,'size_bytes':p.stat().st_size,'sha256':sha(p.read_bytes())} for p in sorted(out.iterdir())]
 dump('manifest.json',{'source_batch_manifest_sha256':sha((run/'manifest.json').read_bytes()),'artifacts':artifacts,'clock_utc_claim':datetime.now(timezone.utc).isoformat(),'phase1_admission_ready':False,'note':'Local clock not independently authenticated; manifest does not hash itself.'})
 print('Locked: 192 rows, 16 masked, 176 visible unscored; no admission')
if __name__=='__main__':main()
