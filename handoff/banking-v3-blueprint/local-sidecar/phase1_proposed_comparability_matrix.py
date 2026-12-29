#!/usr/bin/env python3
"""Create a proposed source-column matrix; preserve unresolved source and basis flags."""
import argparse,csv
from decimal import Decimal,InvalidOperation
from pathlib import Path

RULE={
 'roa':'Standalone, reported discrete-quarter return on average assets; stated annualisation.',
 'roe':'Standalone, reported discrete-quarter return on average equity; stated annualisation.',
 'nim':'Standalone, quarter NIM: average interest-earning assets and on/off-book, geographic and annualisation scope.',
 'casa':'Standalone period-end CASA deposits / total deposits; geographic scope.',
 'gnpa':'Standalone gross NPA / gross advances; do not substitute customer assets.',
 'nnpa':'Standalone net NPA / net advances; do not substitute customer assets.',
 'cet1':'Standalone regulatory CET1 / RWA; profit/dividend inclusion; no Tier I substitution.',
 'car':'Standalone regulatory total capital / RWA; profit/dividend inclusion.',
 'growth':'Standalone reported year-on-year gross-advances growth; like-for-like denominator.',
 'efficiency':'Standalone quarter operating expenses / income; exclusions and core/total basis.',
 'bookValuePerShare':'Standalone quarter-end common equity per ordinary share; numerator and denominator.',
 'marketClose':'Matching ordinary-share unadjusted BSE ClsPric at approved session; accounting scope not applicable.'}

def read(path):
 with path.open(encoding='utf-8-sig',newline='') as f:
  d=csv.DictReader(f);r=list(d)
  if not d.fieldnames or len(set(d.fieldnames))!=len(d.fieldnames) or any(None in x or any(v is None for v in x.values()) for x in r):raise ValueError('Malformed CSV')
  return r

def same_number(a,b):
 try:
  x,y=Decimal(a),Decimal(b)
  return x.is_finite() and y.is_finite() and x==y
 except (InvalidOperation,ValueError):return False

def build(pack,coverage,batch):
 if len(pack)!=192 or len(coverage)!=192 or len(batch)!=192:raise ValueError('Unexpected row counts')
 ci={(r['bank'],r['quarter'],r['field']):r for r in coverage}; bi={r['row_num']:r for r in batch}
 if len(ci)!=192 or len(bi)!=192 or len({x['row_num'] for x in pack})!=192:raise ValueError('Duplicate key')
 result=[]
 for r in pack:
  if r['research_cell_status']=='MASKED':continue
  key=(r['issuer'],r['quarter'],r['field']); c=ci[key];b=bi[r['row_num']];field=r['field']
  if field not in RULE or any(b[k]!=r[k] for k in ('issuer','quarter','field')):raise ValueError('Bad row join')
  gates=r['existing_open_gate_codes'].split(' | '); issues=[]
  if field=='marketClose':
   target='ClsPric on locked session '+r['locked_market_session'];source='OPERATOR_RECEIPT_WITH_LOCAL_MARCH_CROSSCHECK' if r['locked_market_session']=='2026-03-30' else 'OPERATOR_RECEIPT';state='NOT_APPLICABLE_TO_PRICE';loc='';scope='NOT_APPLICABLE';basis='';reason=''; prior=''
   issues.append('PENDING_AS_OF_AND_PRICE_BASIS_CONTRACT')
  else:
   target=('quarter-end reported column '+r['quarter_end'] if field in ('bookValuePerShare','casa','gnpa','nnpa','cet1','car','growth') else 'reported discrete-quarter column '+r['quarter'])
   source=r['source_path_lead'];state=c['state'];loc=c['pdf_path']+'#physical-page='+c['pdf_page'];scope=c['scope'];basis=c['basis'];reason=c['reason'];prior=c['value']
   if state=='AMBIGUOUS':issues.append('PENDING_PRIOR_INVENTORY_AMBIGUOUS')
   if c['value'] and not same_number(r['research_display_value'],c['value']):issues.append('PENDING_DIFFERENT_PRIOR_VALUE_OR_BASIS')
   if 'SCOPE_NOT_VERIFIED' in gates:issues.append('PENDING_STANDALONE_SCOPE')
   if 'BASIS_COMPARABILITY_NOT_ADJUDICATED' in gates:issues.append('PENDING_DENOMINATOR_PERIOD_OR_BASIS')
   if not issues:issues.append('PENDING_FINAL_COMPARABILITY_SIGNOFF')
  result.append({'row_num':r['row_num'],'bank':r['issuer'],'metric_family':field,'quarter':r['quarter'],'quarter_end':r['quarter_end'],'research_lead':r['research_display_value'],'requested_source_column':target,'source_column_lock':'PROPOSED_NOT_VERIFIED','research_source_path_lead':source,'research_source_physical_page_lead':r['source_page_lead'] if field!='marketClose' else '', 'prior_inventory_state':state,'prior_inventory_value':prior,'prior_inventory_scope':scope,'prior_inventory_section':c['section'] if field!='marketClose' else '', 'prior_inventory_source_and_page':loc,'prior_inventory_basis':basis,'prior_inventory_reason':reason,'required_denominator_annualisation_rule':RULE[field],'pending_verification':' | '.join(issues),'formal_admission':'WITHHELD'})
 if len(result)!=176 or len({x['row_num'] for x in result})!=176:raise ValueError('Expected 176 unique visible rows')
 return result

def main():
 p=argparse.ArgumentParser(description=__doc__)
 for n in ('pack','coverage','batch','output'):p.add_argument('--'+n,type=Path,required=True)
 a=p.parse_args();r=build(read(a.pack),read(a.coverage),read(a.batch))
 if a.output.exists():raise FileExistsError(a.output)
 a.output.parent.mkdir(parents=True,exist_ok=True)
 with a.output.open('w',encoding='utf-8',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(r[0]),lineterminator='\n');w.writeheader();w.writerows(r)
 print('Wrote 176 research rows; source-column locks remain proposed pending review.')
if __name__=='__main__':main()
