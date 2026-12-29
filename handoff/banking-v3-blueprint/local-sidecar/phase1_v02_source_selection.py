#!/usr/bin/env python3
"""Add observed source selections without promoting unverified standalone claims."""
import argparse,collections,csv,json
from pathlib import Path

NIM={'57':('Q1FY27','3.4','3.26','13'),'69':('Q2FY27','3.32','3.16','3'),'81':('Q3FY26','3.5','3.35','13'),'93':('Q4FY26','3.5','3.38','13')}
HDFC={'63','66','70','75','78','82','87','90','94'}
PILLARS=[{'roa','roe','nim'},{'casa'},{'gnpa','nnpa'},{'cet1','car'},{'growth'},{'efficiency'},{'bookValuePerShare','marketClose'}]
def read(path):
 with path.open(encoding='utf-8-sig',newline='') as f:
  r=csv.DictReader(f);rows=list(r)
  if not r.fieldnames or len(set(r.fieldnames))!=len(r.fieldnames) or any(None in x or any(v is None for v in x.values()) for x in rows):raise ValueError('Malformed CSV')
  return rows

def build(root,matrix,batch,pack,snapshot):
 rows=read(matrix);b=read(batch);allpack=read(pack)
 if len(rows)!=176 or len(b)!=192 or len(allpack)!=192:raise ValueError('Unexpected baseline count')
 by={x['row_num']:x for x in b}
 if len(by)!=192 or len({x['row_num'] for x in rows})!=176:raise ValueError('Duplicate baseline rows')
 for r in rows:
  rid=r['row_num'];x=by[rid]
  if (r['bank'],r['quarter'],r['metric_family'])!=(x['issuer'],x['quarter'],x['field']):raise ValueError('Baseline join failed')
  r.update(target_scope_contract='NOT_APPLICABLE_TO_MARKET_PRICE' if r['metric_family']=='marketClose' else 'STANDALONE',target_quarter_column='LOCKED_BY_OPERATOR_POLICY',selected_source_status='PENDING_SOURCE_COLUMN_VERIFICATION',selected_source_file='',selected_source_page_or_row='',selected_source_column='',basis_qualification='PENDING_VERIFICATION',formal_decision='WITHHELD')
  if rid in NIM:
   q,lead,other,page=NIM[rid]
   if r['bank']!='HDFC_Bank' or r['quarter']!=q or r['research_lead']!=lead or r['prior_inventory_value']!=other or r['metric_family']!='nim':raise ValueError('HDFC NIM baseline mismatch')
   path=root/r['research_source_path_lead']
   if not path.is_file():raise ValueError('HDFC source missing')
   r.update(selected_source_status='SELECTED_VISUALLY_STANDALONE_IEA_NOT_ADMITTED',selected_source_file=r['research_source_path_lead'],selected_source_page_or_row=page,selected_source_column='STANDALONE NIM (IEA), '+q,basis_qualification='PENDING_IEA_DEFINITION_ANNUALISATION_AND_CROSS_BANK_COMPARABILITY')
   r['pending_verification']=r['pending_verification'].replace('PENDING_DIFFERENT_PRIOR_VALUE_OR_BASIS','EXPLAINED_DIFFERENT_DENOMINATOR_NOT_A_NUMERICAL_EDITION_CONFLICT').replace('PENDING_STANDALONE_SCOPE','STANDALONE_LABEL_OBSERVED')
  elif rid in HDFC:
   filename=x['closeout_source_filename'];matches=list(snapshot.rglob(filename)) if filename else []
   if len(matches)!=1 or x['closeout_sidecar_status']!='CONFIRMED_IN_RESULTS_FILING':raise ValueError('HDFC filing source unavailable')
   r.update(selected_source_status='SELECTED_PRIOR_CONFIRMED_FILING_NOT_ADMITTED',selected_source_file=str(matches[0].relative_to(root)),selected_source_page_or_row=x['closeout_source_physical_pages'],selected_source_column=r['quarter']+' '+r['metric_family']+' reported result/news release',basis_qualification='PENDING_METRIC_BASIS_AND_FORMAL_QUALIFICATION')
  elif r['metric_family']=='marketClose':
   r.update(selected_source_status='SELECTED_OPERATOR_RECEIPT_SESSION_NOT_ADMITTED',selected_source_file='handoff/banking-v3-blueprint/phase1-closeout-runs/20261229T113455Z-bse-receipts/bse_bhavcopy_bank_closes.csv',selected_source_page_or_row=r['bank']+' / '+r['quarter'],selected_source_column='ClsPric '+x['local_locked_session'],basis_qualification='PENDING_ASOF_PRICE_BASIS_AND_FORMAL_QUALIFICATION')
 counts=collections.Counter(x['selected_source_status'] for x in rows)
 if counts!={'PENDING_SOURCE_COLUMN_VERIFICATION':147,'SELECTED_OPERATOR_RECEIPT_SESSION_NOT_ADMITTED':16,'SELECTED_PRIOR_CONFIRMED_FILING_NOT_ADMITTED':9,'SELECTED_VISUALLY_STANDALONE_IEA_NOT_ADMITTED':4}:raise ValueError('Unexpected source selection counts')
 grouped=collections.defaultdict(dict)
 for r in allpack:grouped[(r['issuer'],r['quarter'])][r['field']]=r
 if len(grouped)!=16:raise ValueError('Expected sixteen bank-quarters')
 coverage=[]
 for (bank,quarter),items in sorted(grouped.items()):
  if len(items)!=12:raise ValueError('Expected twelve fields')
  visible={f for f,r in items.items() if r['research_cell_status']=='VISIBLE_UNSCORED_NOT_ELIGIBLE'};masked=set(items)-visible
  present=sum(bool(p&visible) if p!={'bookValuePerShare','marketClose'} else p<=visible for p in PILLARS)
  shape=len(visible)>=10 and present>=6 and {'roa','gnpa','nnpa','marketClose'}<=visible and bool({'cet1','car'}&visible)
  coverage.append({'bank':bank,'quarter':quarter,'visible_unscored_cells':str(len(visible)),'masked_cells':str(len(masked)),'masked_fields':' | '.join(sorted(masked)),'draft_pillars_present':str(present),'draft_mask_shape_only':'PASS' if shape else 'FAIL','comparable_eligible_quarter':'NOT_ESTABLISHED','formal_admission':'WITHHELD'})
 sbi=next(x for x in coverage if x['bank']=='SBI' and x['quarter']=='Q3FY26')
 if (sbi['visible_unscored_cells'],sbi['masked_cells'],sbi['draft_mask_shape_only'])!=('7','5','FAIL'):raise ValueError('SBI Q3 invariant failed')
 return rows,coverage

def write(path,rows):
 with path.open('w',encoding='utf-8',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)

def main():
 p=argparse.ArgumentParser(description=__doc__)
 for n in ('repo','matrix','batch','pack','snapshot','output'):p.add_argument('--'+n,type=Path,required=True)
 a=p.parse_args();root=a.repo.resolve();rows,coverage=build(root,a.matrix,a.batch,a.pack,a.snapshot.resolve());out=a.output.resolve()
 if not out.is_relative_to(root) or out.exists():raise ValueError('Output must be a new in-repo directory')
 out.mkdir(parents=True);write(out/'comparability_source_selection_176.csv',rows);write(out/'archetype_quarter_mask_shape.csv',coverage)
 (out/'FINDINGS.md').write_text('''# Banking v0.2 one-pass findings\n\n## HDFC NIM — four differences explained\n\nQ3 FY26, Q4 FY26 and Q1 FY27 presentation physical p13 each show separate **standalone NIM (IEA)** bars, visually read as 3.5%, 3.5% and 3.4%, respectively (one decimal as printed). Their physical p3 figures 3.35%, 3.38% and 3.26% explicitly say based on **total assets**. Q2 FY27 presentation physical p3 states 3.32% IEA and 3.16% total assets. These are different denominator series, not proof of a conflicting edition. The four IEA source columns are selected for research; average-IEA definition, annualisation and cross-bank comparability remain open. No rounding or replacement is performed.\n\n## SBI Q3 FY26 — source review\n\nThe count is **5 masked and 7 visible, not 7 eligible**. Presentation p30 reports CAR 14.04% and CET1 10.99% at December 2025; its separate note says including nine-month profits CAR 15.62% and CET1 12.57%. The chart does not explicitly label standalone regulatory scope or establish the entire comparable RWA/profit basis. Do not silently pick a basis or remove the masks. Presentation p8 reports whole-bank quarterly NIM 2.99%; the Q4 presentation p24 reports Q3 comparative 2.98% with a general regrouping/reclassification note. No specific edition resolution or compatible denominator was established. Presentation p28's ROE row is blank in the Q3 quarter column and shows 20.68% for **nine months**, not a discrete-quarter value. A quarter-end SBI Q3 BVPS was not identified in the reviewed results/presentation text. ROE and BVPS were not calculated or inferred. All five Q3 masks remain.\n\n## 176 columns and coverage\n\nThe standalone target and quarter/session selection are fixed as policy. Source selections are recorded only where supported: four HDFC IEA chart/text columns, nine previously confirmed HDFC filing anchors, and 16 operator-receipted market closes. The remaining **147** source columns remain PENDING_VERIFICATION; marking them standalone without checking would invent evidence. All 176 rows remain WITHHELD. Source selection does not establish admission or financial comparability.\n\n`archetype_quarter_mask_shape.csv` distinguishes visible cells from eligible cells. SBI Q3 fails the draft mask shape, and no bank-quarter is established comparable/eligible from the pack alone. The three-archetype/four-comparable-quarter gate is **not met**; `phase1_admission_ready=false`.\n\nNo raw inputs, original worklist, frozen V1 or previous snapshot was changed. No new scoring, calibration, routing, timestamp backdating, source-hash loop or calendar re-check was performed.\n''',encoding='utf-8')
 (out/'gate_decision.json').write_text(json.dumps({'phase1_admission_ready':False,'three_archetypes_four_comparable_quarters':'NOT_ESTABLISHED','sbi_q3_visible':7,'sbi_q3_masked':5,'source_columns_selected':29,'source_columns_pending':147,'formal_admitted_rows':0,'scoring_enabled':False},indent=2)+'\n',encoding='utf-8')
 print('176 target columns; 29 source selections, 147 pending; SBI Q3 5 masked / 7 visible; admission false')
if __name__=='__main__':main()
