import csv
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location('phase1_input_review', HERE / 'phase1_input_review.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
REPO = HERE.resolve().parents[2]


def write_csv(path, columns, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=columns); w.writeheader(); w.writerows(rows)


class Phase1InputReviewTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.root = Path(self.tmp.name)
        self.source = 'evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/Test/Q1/Test.pdf'
        path = self.root/self.source; path.parent.mkdir(parents=True); path.write_bytes(b'synthetic source')
        self.rows = []
        for field in m.FIELDS:
            missing = field == 'marketClose'
            self.rows.append({'bank':'Test','quarter':'Q1','field':field,
                'state':'MISSING' if missing else 'AMBIGUOUS' if field=='nim' else 'AVAILABLE',
                'value':'' if missing else '1.5','unit':'' if missing else 'PERCENT',
                'scope':'STANDALONE','pdf_path':'' if missing else self.source,'pdf_page':'' if missing else '2',
                'section':'synthetic lead','basis':'unverified basis','reason':'not independently verified'})
        self.manifest = [{'Issuer':'Test','Period':'Q1','QuarterEnd':'2026-06-30','File':r'G:\Test\Test.pdf',
                          'SHA256':m.sha_file(path).upper(),'RunAt':'2026-12-24T10:00:00'}]
        self.backfill = []
        self.save()

    def tearDown(self): self.tmp.cleanup()

    def save(self):
        write_csv(self.root/m.INVENTORY, sorted(m.REQUIRED_COVERAGE), self.rows)
        write_csv(self.root/m.INTAKE, ['Issuer','Period','QuarterEnd','File','SHA256','RunAt'], self.manifest)
        write_csv(self.root/m.BACKFILL, ['bank','quarter','field','pdf_path','physical_page','publication_date_claim',
                  'publication_date_evidence','observation_date_claim','pinned_as_of_eod','additional_caveat','manifest_run_at_note'],self.backfill)

    def test_states_and_hash_do_not_promote(self):
        report=m.build(self.root,'2026-12-13');self.assertEqual(report['observation_count'],12)
        entries={x['field']:x for x in report['observations']}
        self.assertEqual(entries['roa']['phase1_state'],'REPORTED_LEAD_WITHHELD')
        self.assertEqual(entries['nim']['phase1_state'],'AMBIGUOUS_WITHHELD')
        self.assertEqual(entries['marketClose']['phase1_state'],'MISSING')
        self.assertTrue(entries['roa']['source']['hash_matches_intake_claim'])
        self.assertIn('MANIFEST_RUN_CLAIM_AFTER_AS_OF',entries['roa']['exceptions'])
        self.assertIsNone(entries['roa']['date_claims']['publication_date_claim'])
        self.assertTrue(all(not x['candidate_eligible'] for x in entries.values()))
        self.assertEqual(report['research_gate'],'NOT_ASSESSED_COMPARABILITY_AND_ARCHETYPES_UNPROVEN')

    def test_changed_hash_and_later_period_are_visible(self):
        self.manifest[0]['SHA256']='f'*64;self.manifest[0]['Period']='Q2';self.save()
        report=m.build(self.root,'2026-12-13');item=next(x for x in report['observations'] if x['field']=='roa')
        self.assertFalse(item['source']['hash_matches_intake_claim'])
        self.assertIn('SOURCE_PERIOD_DIFFERS_FROM_TARGET',item['exceptions'])
        self.assertIn('SOURCE_HASH_MISMATCH_OR_MISSING',item['exceptions'])
        self.assertIn('PERIOD_END_MISSING_OR_AMBIGUOUS',item['exceptions'])

    def test_duplicate_or_missing_field_refused(self):
        self.rows.append(dict(self.rows[0]));self.save()
        with self.assertRaises(ValueError):m.build(self.root,'2026-12-13')
        self.rows.pop();self.rows.pop();self.save()
        with self.assertRaises(ValueError):m.build(self.root,'2026-12-13')

    def test_path_escape_and_invalid_date_refused(self):
        self.rows[0]['pdf_path']='../../outside.pdf';self.save()
        with self.assertRaises(ValueError):m.build(self.root,'2026-12-13')
        with self.assertRaises(ValueError):m.build(self.root,'2026-02-30')

    def test_backfill_date_claim_only_for_exact_locator(self):
        row=self.rows[0]
        self.backfill=[{'bank':row['bank'],'quarter':row['quarter'],'field':row['field'],'pdf_path':row['pdf_path'],
             'physical_page':row['pdf_page'],'publication_date_claim':'2026-07-20','publication_date_evidence':'board date claim only',
             'observation_date_claim':'2026-12-13','pinned_as_of_eod':'2026-12-24','additional_caveat':'unverified','manifest_run_at_note':'chronology unresolved'}]
        self.save();item=next(x for x in m.build(self.root,'2026-12-13')['observations'] if x['field']==row['field'])
        self.assertEqual(item['date_claims']['publication_date_claim'],'2026-07-20')
        self.assertEqual(item['date_claims']['publication_date_evidence_claim'],'board date claim only')
        self.assertFalse(item['candidate_eligible'])
        self.backfill[0]['physical_page']='3';self.save();item=next(x for x in m.build(self.root,'2026-12-13')['observations'] if x['field']==row['field'])
        self.assertIsNone(item['date_claims']['publication_date_claim'])

    def test_existing_corpus_is_not_promoted(self):
        report=m.build(REPO,'2026-12-13')
        self.assertEqual(report['observation_count'],192)
        self.assertEqual(report['inventory_counts'],{'AVAILABLE':123,'AMBIGUOUS':53,'MISSING':16})
        self.assertEqual(report['bank_quarter_count'],16)
        self.assertTrue(all(not x['candidate_eligible'] for x in report['observations']))
        icici=[x for x in report['observations'] if x['issuer']=='ICICI_Bank' and x['quarter']=='Q4FY26' and 'SOURCE_PERIOD_DIFFERS_FROM_TARGET' in x['exceptions']]
        self.assertEqual(len(icici),2)
        self.assertTrue(all(x['source']['source_period_claim']=='Q1FY27' for x in icici))
        self.assertEqual(sum(x['phase1_state']=='MISSING' for x in report['observations']),16)
        hdfc_nim=[x for x in report['observations'] if x['issuer']=='HDFC_Bank' and x['field']=='nim']
        self.assertEqual(len(hdfc_nim),4)
        self.assertTrue(all('TOTAL_ASSETS_NIM_NOT_CANDIDATE_IEA_BASIS' in x['exceptions'] for x in hdfc_nim))
        self.assertTrue(all('UNRESOLVED_GAP' in x['operator_context'] for x in report['observations'] if x['issuer']=='SBI' and x['field']=='bookValuePerShare'))


if __name__ == '__main__': unittest.main()
