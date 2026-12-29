#!/usr/bin/env python3
"""Operator-policy selection and V3 review closeout; no source-file rechecks."""
import argparse,csv,json
from collections import Counter
from decimal import Decimal,InvalidOperation
from pathlib import Path
VERSION='RESEARCH_V02_PROVISIONAL'
FIELDS={'roa','roe','nim','casa','gnpa','nnpa','cet1','car','growth','efficiency','bookValuePerShare','marketClose'}
BANKS={'AU_SFB','HDFC_Bank','ICICI_Bank','SBI'}
QUARTERS={'Q3FY26','Q4FY26','Q1FY27','Q2FY27'}

def read_csv(path):
 with path.open(encoding='utf-8-sig',newline='') as f:
  r=csv.DictReader(f);rows=list(r)
  if not r.fieldnames or len(set(r.fieldnames))!=len(r.fieldnames) or any(None in x or any(v is None for v in x.values()) for x in rows):raise ValueError('Invalid CSV shape')
  return rows

def promote(rows):
 if len(rows)!=176:raise ValueError('Expected 176 existing visible rows')
 keys=Counter((r['bank'],r['quarter'],r['metric_family']) for r in rows);ids=Counter(r['row_num'] for r in rows);out=[]
 for source in rows:
  r=dict(source);field=r['metric_family'];value=r['research_lead'];errors=[]
  if keys[(r['bank'],r['quarter'],field)]!=1 or ids[r['row_num']]!=1:errors.append('DUPLICATE_KEY')
  if r['bank'] not in BANKS or r['quarter'] not in QUARTERS or field not in FIELDS:errors.append('UNKNOWN_BANK_QUARTER_OR_FIELD')
  try:
   d=Decimal(value)
   if not d.is_finite() or (field in ('marketClose','bookValuePerShare') and d<=0) or (field not in ('marketClose','bookValuePerShare') and d<0):errors.append('INVALID_VALUE')
  except (InvalidOperation,TypeError,ValueError):errors.append('INVALID_VALUE')
  r.update({'policy_version':VERSION,'operator_policy_decision':'HARD_EXCLUDED' if errors else 'PROMOTED_FOR_PROVISIONAL_RESEARCH_REVIEW','hard_exclusion_reason':' | '.join(errors),'evidence_verification_status':'NOT_RECHECKED_NOT_CERTIFIED','formal_admission_after_promotion':'WITHHELD','live_qualified':'false'})
  out.append(r)
 return out

def build(matrix_path,scores_path,contract_path):
 rows=promote(read_csv(matrix_path));scores=json.loads(scores_path.read_text(encoding='utf-8'));contract=json.loads(contract_path.read_text(encoding='utf-8'))
 expected={(b,q) for b in ('AU_SFB','HDFC_Bank','SBI') for q in QUARTERS}
 if len(scores)!=12 or {(x.get('bank'),x.get('quarter')) for x in scores}!=expected or contract.get('scorer_version')!=VERSION or not contract.get('draft_cohort_mask_shape_all_pass_or_waived'):raise ValueError('Provisional scorer preconditions not met')
 if any(x.get('scorer_version')!=VERSION or not x.get('waived_mask_shape') or x.get('registered') is not False or x.get('phase2_admission_ready') is not False or x.get('live_qualified') is not False for x in scores):raise ValueError('Scorer is not exclusively provisional')
 au=next(x for x in scores if (x.get('bank'),x.get('quarter'))==('AU_SFB','Q3FY26'))
 if au.get('coverage_waiver')!='AU_Q3_COVERAGE_WAIVER':raise ValueError('AU waiver must be attached')
 exclusions=[r['row_num'] for r in rows if r['hard_exclusion_reason']]
 verdict={'phase2_closeout_verdict':'CONDITIONALLY_QUALIFIED_FOR_V3_REVIEW' if not exclusions else 'NOT_QUALIFIED_FOR_V3_REVIEW', 'meaning':'Operator-authorized provisional research review only; NOT formal Phase 2 admission, proof of comparability, certification or live qualification.', 'scorer_version':VERSION,'scorer_calibration':'DRAFT_UNVERIFIED_ARBITRARY_ENGINEERING_FIXTURE','matrix_policy_promoted':sum(r['operator_policy_decision']=='PROMOTED_FOR_PROVISIONAL_RESEARCH_REVIEW' for r in rows),'matrix_hard_exclusions':exclusions,'standalone_basis':'OPERATOR_POLICY_SELECTION_NOT_SOURCE_VERIFICATION','au_q3_coverage_waiver':'AU_Q3_COVERAGE_WAIVER','sbi_q3_nim':'2.99% ORIGINAL_Q3_WITH_1BP_REVISION_FLAG; 2.98% LATER_COMPARATIVE','comparable_eligible_quarters':'NOT_ESTABLISHED','formal_phase2_admission_ready':False,'phase1_admission_ready':False,'registered':False,'production_routing_changed':False,'live_qualified':False,'valuation_scored':False,'row_source_audit_performed':False,'data_collection_requested':False}
 return rows,verdict

def main():
 p=argparse.ArgumentParser();p.add_argument('--repo',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();root=a.repo.resolve();out=a.output.resolve()
 if not out.is_relative_to(root) or out.exists():raise ValueError('Output must be a new repository directory')
 matrix=root/'handoff/banking-v3-blueprint/phase1-closeout-runs/v02-batch-shape-gate/batch_source_selection_176.csv';score_dir=root/'handoff/banking-v3-blueprint/phase1-closeout-runs/v02-provisional-locked-score'
 rows,verdict=build(matrix,score_dir/'draft_score_results.json',score_dir/'draft_contract.json');out.mkdir(parents=True)
 with (out/'provisional_comparability_176.csv').open('w',newline='',encoding='utf-8') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
 (out/'phase2_closeout_verdict.json').write_text(json.dumps(verdict,indent=2)+'\n',encoding='utf-8');print(json.dumps(verdict))
if __name__=='__main__':main()
