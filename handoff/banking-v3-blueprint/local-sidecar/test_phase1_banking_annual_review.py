import copy
import unittest
from pathlib import Path
from unittest.mock import patch
import phase1_banking_annual_review as review

ROOT=Path(__file__).resolve().parents[3]

class AnnualReviewTests(unittest.TestCase):
 def test_four_banks_and_periods_are_fail_closed(self):
  data=review.build(ROOT)
  self.assertEqual(set(data),{'AU_SFB','HDFC_Bank','ICICI_Bank','SBI'})
  self.assertEqual([data[k]['reported_context']['reported_value'] for k in ('AU_SFB','HDFC_Bank','ICICI_Bank','SBI')],['267','365.68','471.18','512.31'])
  self.assertTrue(all(x['decision']=='WITHHELD' and x['candidate_eligible'] is False for x in data.values()))
  self.assertEqual(data['ICICI_Bank']['page_locators'],[219,447])
  self.assertEqual(data['SBI']['reported_context']['scope'],'not_established_from_excerpt')
 def test_excerpt_and_metadata_tampering_rejected(self):
  import json
  raw=json.loads((ROOT/review.EXCERPTS).read_text(encoding='utf-8'))
  bad=copy.deepcopy(raw);bad['documents'][0]['excerpts'][0]['text']+=' altered'
  with patch.object(review.json,'loads',return_value=bad),self.assertRaises(ValueError):review.build(ROOT)
  bad=copy.deepcopy(raw);bad['documents'][0]['candidate_eligible']=True
  with patch.object(review.json,'loads',return_value=bad),self.assertRaises(ValueError):review.build(ROOT)

if __name__=='__main__':unittest.main()
