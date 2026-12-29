import copy
import importlib.util
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

MODULE_PATH = Path(__file__).with_name('phase0_claim_staging.py')
spec = importlib.util.spec_from_file_location('phase0_claim_staging', MODULE_PATH)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

MOCK_EVALUATOR = '''import argparse,json,pathlib,sqlite3
p=argparse.ArgumentParser()
for name in ('root','subject','output-dir','bvps-value','bvps-locator'):p.add_argument('--'+name)
a=p.parse_args()
db=sqlite3.connect(pathlib.Path(a.root)/'db/research.db');db.execute('insert into evaluations values (1)');db.commit();db.close()
out=pathlib.Path(a.output_dir);out.mkdir(parents=True,exist_ok=True)
card={'subject':a.subject,'operator_claims':[],'identity_claims':[{'claim':'same'}], 'market_close_rows':[{'event_date':'x','retrieved_date':'y','tier':'retrieved_later','capture_sha256':'c','locator':'row'}], 'gaps':[{'area':'bvps_equity_denominator_proof','status':'not_evidenced'}]}
if a.bvps_value:card['operator_claims'].append({'kind':'bvps_reported_value','value':a.bvps_value,'locator':a.bvps_locator,'tier':'operator_supplied_claim'})
(out/'card.json').write_text(json.dumps(card),encoding='utf8')
(out/'card.md').write_text('# synthetic card\\n',encoding='utf8')
'''


class ClaimStageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.r = Path(self.temp.name)
        self.store = self.r/'store'; self.store.mkdir()
        self.backup = self.r/'backup'; (self.backup/'db').mkdir(parents=True)
        self.orig_hash = m.DB_HASH
        self.orig_evaluators = copy.deepcopy(m.EVALUATORS)
        db = self.backup/'db/research.db'
        con = sqlite3.connect(db); con.execute('create table evaluations (x integer)'); con.commit(); con.close()
        m.DB_HASH = m.digest(db)
        for kind in m.EVALUATORS:
            path = self.backup/'scripts'/f'{kind}.py'; path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(MOCK_EVALUATOR, encoding='utf8')
            m.EVALUATORS[kind] = ('scripts/'+kind+'.py', m.digest(path))
        draft = []
        for subject, (_, out, rel, value) in m.SUBJECTS.items():
            if rel:
                path = self.store/rel; path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(f'# {subject} research card - non-production\n- bvps_reported_value: {value} locator=exact locator for {subject} tier=operator_supplied_claim\n- bvps_equity_denominator_proof: not evidenced - open\n', encoding='utf8')
                if subject in m.ORIGINALS:
                    draft.append({'subject':subject,'area':'bvps_reported_value','value':value,'tier':'operator_supplied_claim', 'denominator_gap_action':'keep_open (bvps_equity_denominator_proof)','caveat':'preserve me'})
            card = {'subject':subject,'operator_claims':[],'identity_claims':[{'claim':'same'}], 'market_close_rows':[{'event_date':'x','retrieved_date':'y','tier':'retrieved_later','capture_sha256':'c','locator':'row'}], 'gaps':[{'area':'bvps_equity_denominator_proof','status':'not_evidenced'}]}
            path=self.backup/out/'card.json';path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(card),encoding='utf8')
        (self.store/m.DRAFT).write_text(json.dumps(draft), encoding='utf8')
        self.sources = {str(p):m.digest(p) for root in (self.store,self.backup) for p in root.rglob('*') if p.is_file()}

    def tearDown(self):
        m.DB_HASH=self.orig_hash; m.EVALUATORS=self.orig_evaluators; self.temp.cleanup()

    def test_full_selected_bundle_and_repeatability(self):
        first=self.r/'one'; second=self.r/'two'
        m.prepare(self.store,self.backup,first);m.prepare(self.store,self.backup,second)
        manifest,proposal,refs=m.verify(first)
        self.assertEqual(proposal,m.verify(second)[1])
        self.assertEqual(len(proposal),6)
        self.assertEqual({x['subject'] for x in proposal},{*m.SUBJECTS}-{'IHCL'})
        self.assertEqual([x for x in proposal if x['subject']=='SBI'][0]['status'],'UNRESOLVED_GAP')
        for x in proposal:
            if x['subject'] in m.ORIGINALS:
                self.assertEqual(x['caveat'],'preserve me')
                self.assertEqual(x['operator_card_reference']['locator_as_recorded'],refs[x['subject']]['locator'])
        self.assertEqual(m.evaluate(first,self.r/'evaluation.json',self.store,self.backup),4)
        report=json.loads((self.r/'evaluation.json').read_text())
        self.assertEqual(report['status'],'UNKNOWN_REVIEW_REQUIRED')
        self.assertTrue(all(x['checks']['second_run_semantically_identical'] for x in report['subjects'].values()))
        self.assertTrue(all(report['subjects'][s]['checks']['denominator_gap_open'] for s in m.SUBJECTS if s!='IHCL'))
        m.restore(first,self.r/'restored',self.store,self.backup)
        self.assertEqual(m.verify(self.r/'restored')[1],proposal)
        self.assertEqual(self.sources,{str(p):m.digest(p) for root in (self.store,self.backup) for p in root.rglob('*') if p.is_file()})

    def test_protected_paths_and_no_overwrite(self):
        with self.assertRaises(ValueError):m.prepare(self.store,self.backup,self.store/'bad')
        bundle=self.r/'bundle';m.prepare(self.store,self.backup,bundle)
        with self.assertRaises(ValueError):m.prepare(self.store,self.backup,bundle)
        with self.assertRaises(ValueError):m.restore(bundle,self.backup/'bad',self.store,self.backup)
        with self.assertRaises(ValueError):m.evaluate(bundle,bundle/'bad.json',self.store,self.backup)

    def test_duplicate_claims_and_tampered_bundle_fail(self):
        path=self.store/m.SUBJECTS['AU_SFB'][2];text=path.read_text();line=next(x for x in text.splitlines() if x.startswith('- bvps_reported_value:'));path.write_text(text+line+'\n')
        with self.assertRaises(ValueError):m.prepare(self.store,self.backup,self.r/'bad')
        self.assertFalse((self.r/'bad').exists())
        path.write_text(text);bundle=self.r/'bundle';m.prepare(self.store,self.backup,bundle)
        (bundle/m.PROPOSAL).write_text('[]')
        with self.assertRaises(ValueError):m.verify(bundle)

    def test_backup_wal_and_hash_change_rejected(self):
        wal=self.backup/'db/research.db-wal';wal.write_text('x')
        with self.assertRaises(ValueError):m.prepare(self.store,self.backup,self.r/'bad')
        wal.unlink();(self.backup/'scripts/banking.py').write_text('changed')
        with self.assertRaises(ValueError):m.prepare(self.store,self.backup,self.r/'bad')

    def test_store_file_tree_snapshot_and_restore(self):
        (self.store/'db').mkdir(); db=self.store/'db/research.db'
        con=sqlite3.connect(db);con.execute('create table t(x)');con.close()
        with self.assertRaises(ValueError):m.snapshot_store(self.store,self.backup,self.r/'tree',False)
        self.assertFalse((self.r/'tree').exists())
        count=m.snapshot_store(self.store,self.backup,self.r/'tree',True)
        self.assertEqual(count,len(m.tree_files(self.store)))
        m.snapshot_verify(self.r/'tree')
        m.snapshot_restore(self.r/'tree',self.r/'recovered',self.store,self.backup)
        self.assertEqual(m.tree_files(self.r/'recovered'),m.tree_files(self.store))
        for rel in m.tree_files(self.store):
            self.assertEqual(m.digest(self.store/rel),m.digest(self.r/'recovered'/rel))
        (self.r/'tree/store'/m.DRAFT).write_text('modified')
        with self.assertRaises(ValueError):m.snapshot_verify(self.r/'tree')

    def test_store_tree_rejects_journal(self):
        (self.store/'db').mkdir(); db=self.store/'db/research.db'
        con=sqlite3.connect(db);con.execute('create table t(x)');con.close()
        (self.store/'db/research.db-journal').write_text('unsafe')
        with self.assertRaises(ValueError):m.snapshot_store(self.store,self.backup,self.r/'tree',True)
        self.assertFalse((self.r/'tree').exists())

    def test_one_pass_workflow_restores_before_evaluation(self):
        import shutil
        (self.store/'db').mkdir()
        shutil.copyfile(self.backup/'db/research.db',self.store/'db/research.db')
        before={str(p):m.digest(p) for root in (self.store,self.backup) for p in root.rglob('*') if p.is_file()}
        with self.assertRaises(ValueError):m.run_all(self.store,self.backup,self.r/'workspace',False)
        self.assertFalse((self.r/'workspace').exists())
        code=m.run_all(self.store,self.backup,self.r/'workspace',True)
        self.assertEqual(code,4)
        report=json.loads((self.r/'workspace/run-summary.json').read_text())
        self.assertEqual(report['status'],'UNKNOWN_REVIEW_REQUIRED')
        m.snapshot_verify(self.r/'workspace/store-snapshot')
        m.verify(self.r/'workspace/restored-evaluation-bundle')
        self.assertEqual(before,{str(p):m.digest(p) for root in (self.store,self.backup) for p in root.rglob('*') if p.is_file()})

    def test_legacy_locators_preserved_in_card_and_require_review(self):
        for subject in ('AU_SFB','HDFC_Bank'):
            out=m.SUBJECTS[subject][1]
            path=self.backup/out/'card.json'
            card=json.loads(path.read_text())
            card['operator_claims']=[{'kind':'bvps_reported_value', 'value':m.SUBJECTS[subject][3],
                'tier':'operator_supplied_claim','locator':'different earlier locator','note':'retain exactly'}]
            path.write_text(json.dumps(card),encoding='utf8')
        old=self.r/'legacy-bundle';m.prepare(self.store,self.backup,old)
        legacy,_=m.proposed(old/'store')
        proposal_path=old/m.PROPOSAL
        proposal_path.write_text(json.dumps(legacy,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        manifest_path=old/m.MANIFEST;manifest=json.loads(manifest_path.read_text())
        manifest['files'][m.PROPOSAL]={'sha256':m.digest(proposal_path),'bytes':proposal_path.stat().st_size}
        manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        m.verify(old,allow_legacy=True)
        with self.assertRaises(ValueError):m.verify(old)
        original_manifest=m.digest(manifest_path)
        new=self.r/'upgraded';report=self.r/'upgrade-report.json'
        cards=self.r/'derived-cards'
        self.assertEqual(m.upgrade_and_evaluate(old,new,report,self.store,self.backup,cards),4)
        result=json.loads(report.read_text())
        for subject in ('AU_SFB','HDFC_Bank'):
            self.assertEqual(result['subjects'][subject]['status'],'UNKNOWN_PRIOR_CLAIM_ONLY_IN_PROVENANCE')
            self.assertFalse(result['subjects'][subject]['prior_claims_present_in_raw_evaluator_card'])
            self.assertTrue(result['subjects'][subject]['checks']['prior_claims_preserved_in_derived_card'])
            card=json.loads((cards/subject/'card.json').read_text())
            raw=json.loads((cards/subject/'raw-evaluator-card.json').read_text())
            self.assertEqual(card['operator_claims'],raw['operator_claims'])
            self.assertEqual(len(card['operator_claims']),1)
            self.assertEqual(card['operator_claim_provenance']['baseline_card_provenance']['operator_claims_as_recorded'][0]['locator'],'different earlier locator')
            self.assertIn('different earlier locator',(cards/subject/'card.md').read_text())
            self.assertNotIn('operator_claim_provenance',raw)
            entry=next(x for x in m.verify(new)[1] if x['subject']==subject)
            prior=entry['baseline_card_provenance']['operator_claims_as_recorded'][0]
            self.assertEqual(prior['locator'],'different earlier locator')
            self.assertEqual(prior['note'],'retain exactly')
        self.assertEqual(m.digest(manifest_path),original_manifest)
        self.assertEqual(result['subjects']['SBI']['status'],'UNKNOWN_SBI_BASELINE_MARKER')
        self.assertEqual(result['subjects']['IHCL']['status'],'PASS_CHECKED_FIELDS')

    def test_prior_conflicting_value_is_failure_not_reconciled(self):
        subject='AU_SFB';out=m.SUBJECTS[subject][1]
        path=self.backup/out/'card.json';card=json.loads(path.read_text())
        card['operator_claims']=[{'kind':'bvps_reported_value','value':'999','tier':'operator_supplied_claim','locator':'earlier'}]
        path.write_text(json.dumps(card))
        bundle=self.r/'bundle';m.prepare(self.store,self.backup,bundle)
        code=m.evaluate(bundle,self.r/'report.json',self.store,self.backup,self.r/'cards')
        self.assertEqual(code,3)
        result=json.loads((self.r/'report.json').read_text())
        self.assertEqual(result['subjects'][subject]['status'],'FAIL')
        self.assertFalse(result['subjects'][subject]['checks']['prior_claim_kind_value_tier_compatible'])
        self.assertTrue(result['subjects'][subject]['checks']['prior_claims_preserved_in_derived_card'])

    def test_original_claim_conflict_rejected(self):
        p=self.store/m.DRAFT;draft=json.loads(p.read_text());draft[0]['tier']='verified';p.write_text(json.dumps(draft))
        with self.assertRaises(ValueError):m.prepare(self.store,self.backup,self.r/'bad')


if __name__ == '__main__':
    unittest.main()
