"""Build an audit-only 192-row evidence-preparation worklist from the explorer.

No fetching, store access, data mutation, candidate admission or scoring.
"""
import argparse
import csv
import json
from pathlib import Path

FIELDS=('issuer','financial_year','quarter','quarter_end','field','lead_value_as_recorded','unit_claim',
        'assessment_decision','candidate_eligible','existing_source_path','existing_source_sha256',
        'source_hash_check','physical_pdf_page','page_check','extra_candidate_pdf_url_claim',
        'publication_date_claim','observation_date_claim','intake_run_at_claim',
        'market_reference_session_claim','market_reference_close_claim','market_capture_sha256_claim',
        'existing_context','needs_to_resolve','existing_open_gate_codes')


def need(row):
 field=row['field']; bank=row['issuer']; quarter=row['quarter']
 common='Verify filing-announcement-to-document bytes, issuer/period, issuer publication and actual observation against the pinned as-of; do not backdate.'
 if field=='marketClose':
  return ('Choose and record the required as-of and exchange; verify the original exchange EOD close row, trade session, same security/share class, unadjusted basis, listing/action coverage and exchange calendar. '
          'Existing quarter-date and ceiling-date records are separate references, not admitted prices. No as-of is inferred.')
 if field=='bookValuePerShare':
  extra={'AU_SFB':'Verify standalone scope, fully-paid ordinary share class, issuer BVPS numerator and exact period-end denominator; Q2 290 is provisional.',
         'HDFC_Bank':'Verify standalone chart and precise per-share basis, numerator, denominator and bonus/split treatment; Q2 draft 395 conflicts with standalone chart 379 (395 consolidated).',
         'ICICI_Bank':'Verify that this quarter’s Book value (₹) is per ordinary share and standalone; tie FY26 glossary numerator and denominator to the period and source.',
         'SBI':'Find an explicitly reported standalone BVPS for this quarter and its issuer numerator/share denominator; do not calculate. FY26 annual 512.31 is Q4 context only, not an automatic input.'}[bank]
  return common+' '+extra
 if field=='cet1' and bank=='AU_SFB':
  return common+' Obtain/verify the listed quarter-specific Pillar III PDF bytes and physical DF-2 page; confirm CET I (not Tier I), RWA and profit/dividend scope.'
 context=row.get('field_methodology_review') or {}
 msg=common+' '+context.get('target_definition','Verify issuer-reported scope, unit and source basis.')+' '+context.get('issuer_specific_note','')
 if row['value_evidence_state'] in ('MISSING','AMBIGUOUS_VALUE','NON_NUMERIC_OR_APPROXIMATE'):
  msg+=' Locate a clearly reported discrete-quarter value if available; do not interpolate, substitute a comparative or infer digits.'
 return msg


def build(data, pillar):
 rows=data['rows']; mapping={(x['quarter'],x['field']):x for x in pillar['rows']}
 if len(rows)!=192 or len({(r['issuer'],r['quarter'],r['field']) for r in rows})!=192:raise ValueError('unexpected row set')
 if any(r['candidate_eligible'] for r in rows):raise ValueError('worklist expects the current unadmitted review snapshot')
 out=[]
 for r in rows:
  q=r['quarter']; bank=r['issuer']; ref=r.get('windows_quarter_date_reference_not_admitted') or {}; p=ref.get('source_row_claim') or {}
  annual=r.get('annual_fy26_bvps_context_not_admitted') or {}; context=annual.get('reported_context') or {}
  if bank=='SBI' and q=='Q4FY26' and r['field']=='bookValuePerShare':
   extra='SBI FY26 annual report p177 reports ₹512.31 at 2026-03-31; separate unadmitted context; scope and basis open.'
  elif context:extra='FY26 annual report context: '+str(context.get('reported_value'))+' '+str(context.get('unit'))+'; not an admitted replacement.'
  elif r['field']=='marketClose' and ref:extra='Operator-exported BSE reference; capture blob not supplied; local file only independently checked for March 30 and December 24.'
  elif r['field']=='cet1' and bank=='AU_SFB':extra='Issuer-hosted Pillar III parsed text lead exists; raw bytes, physical page, chronology and basis not yet verified.'
  else:extra='Existing reviewed local intake or corroboration is a lead, not proof of eligibility.'
  pdf_url=mapping.get((q,'cet1'),{}).get('source_pdf_url','') if bank=='AU_SFB' and r['field']=='cet1' else ''
  out.append({'issuer':bank,'financial_year':'FY2025-26' if q.endswith('FY26') else 'FY2026-27', 'quarter':q,'quarter_end':r['quarter_end_claim'],
   'field':r['field'],'lead_value_as_recorded':r['value_claim'],'unit_claim':r['unit_claim'], 'assessment_decision':r['decision'],
   'candidate_eligible':str(r['candidate_eligible']).lower(),'existing_source_path':r['source_path'],'existing_source_sha256':r['source_sha256_actual'],
   'source_hash_check':r['local_hash_check'],'physical_pdf_page':r['physical_page'],'page_check':r['page_check'],'extra_candidate_pdf_url_claim':pdf_url,
   'publication_date_claim':r['publication_date_claim'],'observation_date_claim':r['observation_date_claim'],'intake_run_at_claim':r['intake_run_at_claim'],
   'market_reference_session_claim':ref.get('event_date'),'market_reference_close_claim':p.get('ClsPric'),'market_capture_sha256_claim':ref.get('capture_sha256_claim'),
   'existing_context':extra,'needs_to_resolve':need(r),'existing_open_gate_codes':' | '.join(r['open_requirements'])})
 return out


def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--repo',type=Path,required=True);ap.add_argument('--output',type=Path,required=True);args=ap.parse_args()
 root=args.repo.resolve(); src=root/'handoff/banking-v3-blueprint/phase1-row-assessment/assessment.json';pillar=root/'handoff/banking-v3-blueprint/PHASE-1-AU-PILLAR3-SOURCED.json'
 data=json.loads(src.read_text(encoding='utf-8')); p=json.loads(pillar.read_text(encoding='utf-8'));out=build(data,p)
 with args.output.open('x',encoding='utf-8',newline='') as f:
  writer=csv.DictWriter(f,fieldnames=FIELDS);writer.writeheader();writer.writerows(out)
 print('Wrote',len(out),'review-only rows:',args.output)

if __name__=='__main__':main()
