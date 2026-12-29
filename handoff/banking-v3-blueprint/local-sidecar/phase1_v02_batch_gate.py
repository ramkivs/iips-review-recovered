#!/usr/bin/env python3
"""Apply class-level research source selection and report exact unresolved gate rows.

Selection is not value verification, a score, or Phase 2 admission.
"""
import argparse, collections, csv, json
from pathlib import Path

PILLARS=[{'roa','roe','nim'},{'casa'},{'gnpa','nnpa'},{'cet1','car'},{'growth'},{'efficiency'},{'bookValuePerShare','marketClose'}]
COHORT={'AU_SFB':'small-finance','HDFC_Bank':'private-universal','SBI':'public-sector-universal'}
SBI={'170':('car','14.04','30','Results p1 standalone Basel III CAR; presentation p8/30 14.04 excluding 9MFY26 profits; incl. profits 15.62'), '172':('cet1','10.99','30','Results p1 standalone CET1; presentation p30 10.99 excluding 9MFY26 profits; incl. profits 12.57'), '177':('nim','2.99','8','SBI Q3 whole-bank NIM; domestic 3.12; Q4 comparative whole-bank 2.98')}
SBI_FILE='evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/SBI/Q3FY26_2025-12-31/SBI_Q3FY26_Presentation.pdf'
AU_DIR='evidence/real-issuer/W11-EV-BANKING-PHASE1-SIDECAR-SNAPSHOTS/20261229T101259Z-3019f9cf/reconcile_out/20261229T065517Z/au_pillar3_downloads'
RULES={'roa':'standalone discrete-quarter return on average assets, issuer annualisation','roe':'standalone discrete-quarter return on average equity, issuer annualisation','nim':'standalone discrete-quarter NIM, interest-earning-assets basis, geography and off-book status retained','casa':'standalone period-end CASA deposits / total deposits','gnpa':'standalone gross NPA / gross advances','nnpa':'standalone net NPA / net advances','cet1':'standalone CET1 / RWA, profit/dividend treatment retained','car':'standalone total regulatory capital / RWA, profit/dividend treatment retained','growth':'standalone year-on-year gross-advances growth','efficiency':'standalone operating expense / income definition and exclusions','bookValuePerShare':'reported standalone ordinary-share book value; numerator and denominator required','marketClose':'unadjusted BSE same ordinary share; operator-attested session and availability'}

def read(path):
 with path.open(encoding='utf-8-sig',newline='') as f:
  d=csv.DictReader(f);rows=list(d)
  if not d.fieldnames or len(d.fieldnames)!=len(set(d.fieldnames)) or any(None in x or any(v is None for v in x.values()) for x in rows):raise ValueError('Malformed CSV: '+str(path))
  return rows

def write(path,rows,fields=None):
 with path.open('w',encoding='utf-8',newline='') as f:
  w=csv.DictWriter(f,fieldnames=fields or list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)

def build(root,matrix_path,pack_path):
 source=read(matrix_path);pack=read(pack_path)
 if len(source)!=176 or len(pack)!=192 or len({r['row_num'] for r in source})!=176 or len({r['row_num'] for r in pack})!=192:raise ValueError('Unexpected input rows')
 for r in source:
  field=r['metric_family'];r['class_selection_rule']=RULES[field];r['class_selected_file']=r['selected_source_file'];r['class_selected_page_or_row']=r['selected_source_page_or_row'];r['class_selection_state']='PRIOR_SOURCE_SELECTION_RETAINED';r['value_conflict']='NONE_KNOWN_NOT_A_VERIFICATION';r['selection_limitation']='Source selection only; scope, basis, period, authenticity and eligibility remain independently gated.'
  if r['selected_source_status']=='PENDING_SOURCE_COLUMN_VERIFICATION':
   path=r['research_source_path_lead'];page=r['research_source_physical_page_lead']
   if field=='cet1' and r['bank']=='AU_SFB':
    fy='FY2025-26' if r['quarter'].endswith('FY26') else 'FY2026-27'
    path=f"{AU_DIR}/AU_SFB_{r['quarter']}_{fy}_Pillar3.pdf";page='2'
   if not path or not (root/path).is_file() or not page:raise ValueError('No local source lead for row '+r['row_num'])
   r['class_selected_file']=path;r['class_selected_page_or_row']=page;r['class_selection_state']='CLASS_SELECTED_SOURCE_LEAD_NOT_COLUMN_VERIFIED'
  if r['bank']=='HDFC_Bank' and field=='nim':
   r['class_selection_state']='HDFC_STANDALONE_IEA_RESEARCH_SELECTION';r['selection_limitation']='Select reported IEA, not total-assets NIM; retain issuer precision. Average/annualisation and cross-bank compatibility unresolved.'
  if field=='nim' and r['bank']=='SBI' and r['quarter']=='Q3FY26':r['value_conflict']='Q3_PRESENTATION_2.99_VS_Q4_COMPARATIVE_2.98'
 rows={x['row_num']:x for x in pack};new=[]
 for rid,(field,value,page,note) in SBI.items():
  r=rows[rid]
  if (r['issuer'],r['quarter'],r['field'],r['research_cell_status'])!=('SBI','Q3FY26',field,'MASKED') or not (root/SBI_FILE).is_file():raise ValueError('SBI baseline mismatch')
  remaining=[c.strip() for c in r['existing_open_gate_codes'].split('|') if c.strip()]
  if rid in ('170','172'):remaining=[c for c in remaining if c not in ('VALUE_OR_PERIOD_AMBIGUOUS_OR_MISSING','SCOPE_NOT_VERIFIED')]
  new.append({'row_num':rid,'bank':'SBI','quarter':'Q3FY26','field':field,'scenario_value':value,'unit':'PERCENT','source_file':SBI_FILE,'physical_page':page,'source_claim':note,'scenario_status':'SOURCE_SELECTED_MASK_SHAPE_ONLY_NOT_ELIGIBLE','open_gates':' | '.join(remaining),'value_conflict':'Q3_PRESENTATION_2.99_VS_Q4_COMPARATIVE_2.98' if field=='nim' else 'NONE_KNOWN_NOT_A_VERIFICATION'})
 grouped=collections.defaultdict(dict)
 for r in pack:
  if r['issuer'] in COHORT:grouped[(r['issuer'],r['quarter'])][r['field']]=r
 if len(grouped)!=12 or any(len(v)!=12 for v in grouped.values()):raise ValueError('Cohort not 3 banks x 4 quarters x 12')
 scenario=[];failures=[]
 for (bank,q),items in sorted(grouped.items()):
  visible={f for f,r in items.items() if r['research_cell_status']=='VISIBLE_UNSCORED_NOT_ELIGIBLE' or r['row_num'] in SBI};missing=set(items)-visible
  present=sum(bool(p&visible) if p!={'bookValuePerShare','marketClose'} else p<=visible for p in PILLARS)
  core={'roa','gnpa','nnpa','marketClose'}<=visible and bool({'cet1','car'}&visible)
  passed=len(visible)>=10 and present>=6 and core
  scenario.append({'bank':bank,'archetype':COHORT[bank],'quarter':q,'scenario_visible_count':str(len(visible)),'scenario_masked_fields':' | '.join(sorted(missing)),'scenario_present_pillars':str(present),'draft_mask_shape':'PASS' if passed else 'FAIL','comparable_eligible':'NOT_ESTABLISHED'})
  for field,r in sorted(items.items(),key=lambda z:int(z[1]['row_num'])):
   codes=[]
   if field in visible:
    codes.extend(c.strip() for c in r['existing_open_gate_codes'].split('|') if c.strip())
    if r['row_num'] in ('170','172'):codes=[c for c in codes if c not in ('VALUE_OR_PERIOD_AMBIGUOUS_OR_MISSING','SCOPE_NOT_VERIFIED')]
    if r['row_num']=='177':codes.append('SBI_NIM_Q3_VS_Q4_COMPARATIVE_CONFLICT')
   elif not passed:
    codes.append('MASK_CONTRIBUTES_TO_FAILED_DRAFT_MASK_SHAPE')
   if codes:failures.append({'row_num':r['row_num'],'bank':bank,'quarter':q,'field':field,'scenario_cell':'VISIBLE_LEAD_NOT_ELIGIBLE' if field in visible else 'MASKED','failing_checks':' | '.join(dict.fromkeys(codes))})
 s=next(x for x in scenario if x['bank']=='SBI' and x['quarter']=='Q3FY26')
 if (s['scenario_visible_count'],s['scenario_present_pillars'],s['draft_mask_shape'],s['scenario_masked_fields'])!=('10','6','PASS','bookValuePerShare | roe'):raise ValueError('Unexpected SBI scenario')
 return source,new,scenario,failures

def main():
 p=argparse.ArgumentParser();p.add_argument('--repo',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();root=a.repo.resolve();out=a.output.resolve()
 if not out.is_relative_to(root) or out.exists():raise ValueError('Output must be a new repository directory')
 previous=root/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T132353Z-v02-one-pass/comparability_source_selection_176.csv';pack=root/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T130435Z-locked-research/research_pack.csv'
 rows,new,scenario,failures=build(root,previous,pack);out.mkdir(parents=True)
 write(out/'batch_source_selection_176.csv',rows);write(out/'sbi_q3_source_selected_leads.csv',new);write(out/'three_archetype_mask_scenario.csv',scenario);write(out/'exact_failing_rows.csv',failures,fields=['row_num','bank','quarter','field','scenario_cell','failing_checks'])
 summary={'phase1_admission_ready':False,'phase2_admission_pass':False,'scorer_run':False,'scorer_blocker':'No implemented scorer or approved/locked metric transformations; source and eligibility gates not met.','source_selection_is_eligibility':False,'sbi_q3_scenario':'10/12; 6/7 pillars; ROE and BVPS masked; source leads not admitted','au_q3_scenario':'10/12; 5/7 pillars; funding and growth absent; shape fails','failing_cell_rows':len(failures),'cohort':COHORT,'live_qualified':False}
 (out/'gate_summary.json').write_text(json.dumps(summary,indent=2)+'\n',encoding='utf-8');print(json.dumps(summary))
if __name__=='__main__':main()
