import json
import unittest
from pathlib import Path
from phase1_preparation_worklist import build

class WorklistTests(unittest.TestCase):
 def test_all_rows_fail_closed_and_exceptions_are_explicit(self):
  root=Path(__file__).resolve().parents[3]
  data=json.loads((root/'handoff/banking-v3-blueprint/phase1-row-assessment/assessment.json').read_text())
  pillar=json.loads((root/'handoff/banking-v3-blueprint/PHASE-1-AU-PILLAR3-SOURCED.json').read_text())
  out=build(data,pillar);self.assertEqual(len(out),192)
  self.assertTrue(all(x['candidate_eligible']=='false' for x in out))
  by={(r['issuer'],r['quarter'],r['field']):r for r in out}
  self.assertEqual(by['SBI','Q4FY26','bookValuePerShare']['lead_value_as_recorded'],None)
  self.assertIn('512.31',by['SBI','Q4FY26','bookValuePerShare']['existing_context'])
  self.assertIn('395',by['HDFC_Bank','Q2FY27','bookValuePerShare']['needs_to_resolve'])
  self.assertTrue(all(by['AU_SFB',q,'cet1']['extra_candidate_pdf_url_claim'] for q in ('Q3FY26','Q4FY26','Q1FY27','Q2FY27')))
  self.assertEqual(by['AU_SFB','Q4FY26','marketClose']['market_reference_session_claim'],'2026-03-30')
  self.assertNotIn('2026-03-31',by['AU_SFB','Q4FY26','marketClose']['needs_to_resolve'])
 def test_unexpected_eligible_row_rejected(self):
  root=Path(__file__).resolve().parents[3];d=json.loads((root/'handoff/banking-v3-blueprint/phase1-row-assessment/assessment.json').read_text());p=json.loads((root/'handoff/banking-v3-blueprint/PHASE-1-AU-PILLAR3-SOURCED.json').read_text());d['rows'][0]['candidate_eligible']=True
  with self.assertRaises(ValueError):build(d,p)

if __name__=='__main__':unittest.main()
