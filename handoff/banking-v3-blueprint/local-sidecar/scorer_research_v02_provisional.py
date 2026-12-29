#!/usr/bin/env python3
"""Frozen provisional research scorer snapshot; unregistered, non-production.

Not a Phase 1 eligibility compiler, live scoring engine, or investment signal.
"""
import argparse,csv,json
from collections import defaultdict
from decimal import Decimal,InvalidOperation,localcontext
from pathlib import Path

VERSION='RESEARCH_V02_PROVISIONAL'
FIELDS={'roa','roe','nim','casa','gnpa','nnpa','cet1','car','growth','efficiency','bookValuePerShare','marketClose'}
COHORT={'AU_SFB':'small-finance','HDFC_Bank':'private-universal','SBI':'public-sector-universal'}
QUARTERS={'Q3FY26','Q4FY26','Q1FY27','Q2FY27'}
# Engineering fixtures only: deliberately arbitrary, not calibrated investment thresholds.
BOUNDS={'roa':('0','3',False),'roe':('0','25',False),'nim':('0','8',False),'casa':('0','60',False),'gnpa':('0','10',True),'nnpa':('0','5',True),'cet1':('0','25',False),'car':('0','30',False),'growth':('0','40',False),'efficiency':('0','100',True)}
PILLARS={'profitability':({'roa','roe','nim'},Decimal(20)),'funding':({'casa'},Decimal(10)),'asset_quality':({'gnpa','nnpa'},Decimal(15)),'capital':({'cet1','car'},Decimal(15)),'growth':({'growth'},Decimal(15)),'efficiency':({'efficiency'},Decimal(10)),'valuation':({'bookValuePerShare','marketClose'},Decimal(15))}
PROMOTE={'170':('car','14.04'),'172':('cet1','10.99'),'177':('nim','2.99')}

def read(path):
 with path.open(encoding='utf-8-sig',newline='') as f:
  r=csv.DictReader(f);rows=list(r)
  if not r.fieldnames or len(set(r.fieldnames))!=len(r.fieldnames) or any(None in x or any(v is None for v in x.values()) for x in rows):raise ValueError('Malformed CSV')
  return rows

def number(value):
 try:d=Decimal(value)
 except (InvalidOperation,TypeError,ValueError):raise ValueError('Invalid numeric input')
 if not d.is_finite():raise ValueError('Non-finite numeric input')
 return d

def score(cells,bank,quarter):
 if set(cells)!=FIELDS:raise ValueError('Expected exactly 12 fields')
 if bank not in COHORT or quarter not in QUARTERS:raise ValueError('Unknown cohort member')
 vals={k:(number(v) if v is not None else None) for k,v in cells.items()}
 if any(v is not None and v<0 for v in vals.values()):raise ValueError('Negative input unsupported by draft fixture')
 if vals['gnpa'] is not None and vals['nnpa'] is not None and vals['nnpa']>vals['gnpa']:raise ValueError('NNPA exceeds GNPA')
 if vals['car'] is not None and vals['cet1'] is not None and vals['cet1']>vals['car']:raise ValueError('CET1 exceeds CAR')
 present={k for k,v in vals.items() if v is not None}; raw_pillars={name for name,(fs,_) in PILLARS.items() if (fs<=present if name=='valuation' else bool(fs&present))}
 core={'roa','gnpa','nnpa','marketClose'}<=present and bool({'cet1','car'}&present)
 standard=len(present)>=10 and len(raw_pillars)>=6 and core
 waived=bank=='AU_SFB' and quarter=='Q3FY26' and len(present)>=10 and raw_pillars=={'profitability','asset_quality','capital','efficiency','valuation'} and {'casa','growth'}.isdisjoint(present) and core
 # Without a verified post-publication close and issuer-reported BVPS provenance,
 # valuation NEVER contributes to these scores, even if both leads are visible.
 weights={name:weight for name,(fs,weight) in PILLARS.items() if name!='valuation' and fs&present}
 if not weights:raise ValueError('No available score components')
 total=sum(weights.values()); contributions={};scores={};effective={}
 with localcontext() as ctx:
  ctx.prec=28
  for pillar,w in weights.items():
   components=sorted(PILLARS[pillar][0]&present); share=w/total/Decimal(len(components))
   for f in components:
    lo,hi,reverse=BOUNDS[f];lo=Decimal(lo);hi=Decimal(hi)
    x=max(Decimal(0),min(Decimal(1),(vals[f]-lo)/(hi-lo)))
    if reverse:x=Decimal(1)-x
    scores[f]=str(x*100);effective[f]=str(share);contributions[f]=x*100*share
  computed=sum(contributions.values())
  result=str(computed.quantize(Decimal('0.01'))) if (standard or waived) else None
 return {'bank':bank,'quarter':quarter,'scorer_version':VERSION,'draft_score':result,'score_unit':'ARBITRARY_0_TO_100_ENGINEERING_FIXTURE_NOT_INVESTMENT_SIGNAL','transform_calibration':'DRAFT_UNVERIFIED','visible_count':len(present),'visible_fields':sorted(present),'masked_fields':sorted(FIELDS-present),'mask_reasons':{f:'MASKED_OR_NOT_REPORTED_DO_NOT_INFER' for f in sorted(FIELDS-present)},'input_values_as_unverified_leads':{f:(str(vals[f]) if vals[f] is not None else None) for f in sorted(FIELDS)},'nominal_weights':{name:str(weight) for name,(_,weight) in PILLARS.items()},'effective_component_weights':effective,'component_scores':scores,'valuation_contribution':'WITHHELD_NOT_ZERO_OBSERVATION','valuation_reason':'POST_PUBLICATION_PRICE_AND_BVPS_PROVENANCE_NOT_ESTABLISHED','standard_mask_shape':standard,'coverage_waiver':'AU_Q3_COVERAGE_WAIVER' if waived else None,'waived_mask_shape':standard or waived,'score_pillars':sorted(weights),'nim_revision_flag':('1bp_revision_flag: Q3 2.99%, later Q4 comparative 2.98%' if bank=='SBI' and quarter=='Q3FY26' else None),'source_eligibility':'NOT_ESTABLISHED','phase1_admission_ready':False,'phase2_admission_ready':False,'live_qualified':False,'registered':False}

def run(pack):
 rows=read(pack);by=defaultdict(dict);ids=set()
 for r in rows:
  rid=r['row_num']
  if rid in ids:raise ValueError('Duplicate row number')
  ids.add(rid);bank=r['issuer'];quarter=r['quarter'];field=r['field']
  if bank not in COHORT:continue
  if quarter not in QUARTERS or field not in FIELDS or field in by[(bank,quarter)]:raise ValueError('Invalid or duplicate bank-quarter-field')
  if r['research_cell_status'] not in ('VISIBLE_UNSCORED_NOT_ELIGIBLE','MASKED'):raise ValueError('Unknown research cell status')
  value=r['research_display_value'] if r['research_cell_status']=='VISIBLE_UNSCORED_NOT_ELIGIBLE' else None
  if rid in PROMOTE:
   expected,value=PROMOTE[rid]
   if bank!='SBI' or quarter!='Q3FY26' or field!=expected or r['research_cell_status']!='MASKED':raise ValueError('Unexpected SBI baseline')
  by[(bank,quarter)][field]=value
 if len(by)!=12 or any(set(fs)!=FIELDS for fs in by.values()):raise ValueError('Expected three archetypes x four quarters x twelve fields')
 results=[score(cells,*key) for key,cells in sorted(by.items())]
 return results

def diff(previous,results):
 old={(r['bank'],r['quarter']):r for r in read(previous)};changes=[]
 for r in results:
  key=(r['bank'],r['quarter']);before=old[key]['draft_mask_shape'];after='PASS' if r['standard_mask_shape'] else 'WAIVED_PASS' if r['coverage_waiver'] else 'FAIL'
  if before!=after:changes.append({'bank':key[0],'quarter':key[1],'check':'DRAFT_MASK_SHAPE_ONLY','before':before,'after':after,'reason':r['coverage_waiver'] or 'scenario shape changed'})
 changes.extend([{'bank':'SBI','quarter':'Q3FY26','check':'NIM_SOURCE_PRECEDENCE','before':'Q3_2.99_VS_Q4_2.98_UNRESOLVED','after':'Q3_2.99_SELECTED_WITH_1BP_REVISION_FLAG','reason':'research-only original-period presentation precedence; later comparative retained'}, {'bank':'COHORT','quarter':'ALL','check':'DRAFT_COHORT_MASK_SHAPE','before':'FAIL','after':'WAIVED_PASS' if all(r['waived_mask_shape'] for r in results) else 'FAIL','reason':'only research source-lead shape; AU Q3 waiver is required'}, {'bank':'COHORT','quarter':'ALL','check':'DRAFT_SCORER_EXECUTION','before':'NOT_RUN','after':'RUN_DRAFT_UNVERIFIED','reason':'arbitrary transforms; valuation excluded; non-production only'}, {'bank':'COHORT','quarter':'ALL','check':'PHASE2_FORMAL_ADMISSION','before':'NOT_ESTABLISHED','after':'NOT_ESTABLISHED','reason':'waiver and source selections do not establish comparable eligible inputs or authenticated chronology'}])
 return changes

def main():
 p=argparse.ArgumentParser();p.add_argument('--repo',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();root=a.repo.resolve();out=a.output.resolve()
 if not out.is_relative_to(root) or out.exists():raise ValueError('Output must be a new repository directory')
 pack=root/'handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T130435Z-locked-research/research_pack.csv';old=root/'handoff/banking-v3-blueprint/phase1-closeout-runs/v02-batch-shape-gate/three_archetype_mask_scenario.csv'
 results=run(pack);changes=diff(old,results)
 meta={'scorer_version':VERSION,'mode':'RESEARCH_ONLY_UNREGISTERED_NON_PRODUCTION','transforms_and_calibration':'DRAFT_UNVERIFIED','sbi_q3_nim_rule':'original Q3 filing 2.99% with 1bp_revision_flag; later Q4 comparative 2.98%','AU_Q3_COVERAGE_WAIVER':'Only AU Q3; allow the exact two masked funding/growth fields and 5 raw-lead pillars for hypothetical mask shape, never eligibility; valuation remains excluded from actual score','draft_cohort_mask_shape_all_pass_or_waived':all(r['waived_mask_shape'] for r in results),'formal_phase2_gate':'NOT_ESTABLISHED','phase1_admission_ready':False,'phase2_admission_ready':False,'registered':False,'live_qualified':False,'no_valuation_or_price_to_book_scored':True,'scores_are_not_investment_signals':True,'transform_bounds':BOUNDS}
 out.mkdir(parents=True);(out/'draft_score_results.json').write_text(json.dumps(results,indent=2)+'\n',encoding='utf-8');(out/'draft_contract.json').write_text(json.dumps(meta,indent=2)+'\n',encoding='utf-8')
 with (out/'phase2_gate_diff.csv').open('w',encoding='utf-8',newline='') as f:
  w=csv.DictWriter(f,fieldnames=['bank','quarter','check','before','after','reason'],lineterminator='\n');w.writeheader();w.writerows(changes)
 print(json.dumps({'draft_quarters':len(results),'draft_shape_all_pass_or_waived':meta['draft_cohort_mask_shape_all_pass_or_waived'],'formal_phase2_gate':meta['formal_phase2_gate']}))
if __name__=='__main__':main()
