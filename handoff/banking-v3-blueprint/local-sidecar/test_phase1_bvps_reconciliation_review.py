import copy
import json
import unittest
from pathlib import Path
from unittest.mock import patch
import phase1_bvps_reconciliation_review as review

ROOT=Path(__file__).resolve().parents[3]

class BvpsReconciliationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.evidence=json.loads((ROOT/review.READBACK).read_text(encoding='utf-8'))
        cls.contract=json.loads((ROOT/review.CONTRACT).read_text(encoding='utf-8'))

    def test_actual_historical_readback_and_exclusion(self):
        result=review.validate(ROOT); evidence=result['readback']
        self.assertEqual(evidence['source_relative_path'],'claims-drafts/bvps-q2fy27-drafts.json')
        self.assertEqual(evidence['source_sha256_claim'],'8547fb911077ef63d096fa56caa73f0aab2d27781743f55bfcada3553cb8ae48')
        self.assertFalse(evidence['current_store_read'])
        self.assertFalse(evidence['source_original_bytes_supplied'])
        by_subject={r['subject']:r for r in evidence['records_exact_as_reported']}
        self.assertEqual([(s,by_subject[s]['value']) for s in ('HDFC_Bank','AU_SFB','JSWENERGY')],[('HDFC_Bank',395),('AU_SFB',290),('JSWENERGY',138.02)])
        self.assertNotIn('JSWENERGY',result['contract']['review_status_by_bank'])
        self.assertIn('quarantine',result['contract']['out_of_scope_treatment']['JSWENERGY'])

    def test_all_banks_and_gates_are_withheld(self):
        c=review.validate(ROOT)['contract']
        self.assertEqual(set(c['review_status_by_bank']),review.BANKS)
        self.assertTrue(all(x['status']=='WITHHELD' for x in c['review_status_by_bank'].values()))
        self.assertEqual(c['market_preconditions'],{'corporate_actions_coverage':'not_evidenced','calendar_open_record':'not_evidenced'})
        self.assertFalse(c['policy_or_engine_change'])

    def test_changed_draft_rejected(self):
        changed=copy.deepcopy(self.evidence);changed['records_exact_as_reported'][0]['value']=379
        with patch.object(review.json,'loads',side_effect=[changed,self.contract]),self.assertRaises(ValueError):review.validate(ROOT)
        changed=copy.deepcopy(self.evidence);changed['current_store_read']=True
        with patch.object(review.json,'loads',side_effect=[changed,self.contract]),self.assertRaises(ValueError):review.validate(ROOT)

    def test_promoted_missing_bank_and_market_gate_rejected(self):
        c=copy.deepcopy(self.contract);c['review_status_by_bank']['ICICI_Bank']['status']='AVAILABLE'
        with patch.object(review.json,'loads',side_effect=[self.evidence,c]),self.assertRaises(ValueError):review.validate(ROOT)
        c=copy.deepcopy(self.contract);c['review_status_by_bank']['SBI']['status']='AVAILABLE'
        with patch.object(review.json,'loads',side_effect=[self.evidence,c]),self.assertRaises(ValueError):review.validate(ROOT)
        c=copy.deepcopy(self.contract);c['market_preconditions']['calendar_open_record']='evidenced'
        with patch.object(review.json,'loads',side_effect=[self.evidence,c]),self.assertRaises(ValueError):review.validate(ROOT)

if __name__=='__main__':unittest.main()
