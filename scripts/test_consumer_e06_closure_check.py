import copy,sys,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from consumer_e06_closure_check import load,evaluate,reconcile
class ClosureTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.d=load()
 def test_real_result_blocks_and_individual_mappings(self):
  r=evaluate(self.d);a=r['rawAudit'];self.assertFalse(r['frozen']);self.assertEqual(r['gateStatus'],'NOT_ENTERED');self.assertEqual((a['rawComparisons'],a['previousOneToOneMappedOccurrences'],a['additionalLeafChecks'],a['oneToOneMappedOccurrences'],a['unmappedComparisons']),(57,41,12,53,16));self.assertEqual(len(a['individualChecks']),57);self.assertEqual(len(a['individualLeafChecks']),12);self.assertFalse(any('Less than 20%' in b for b in r['blockers']))
 def test_tampered_leaf_fails(self):
  d=copy.deepcopy(self.d);d['consumer-sample-leaf-audit.json']['checks'][0]['sourceRawValue']='1'
  with self.assertRaisesRegex(ValueError,'Leaf disagreement'):evaluate(d)
 def test_duplicate_leaf_fails(self):
  d=copy.deepcopy(self.d);a=d['consumer-sample-leaf-audit.json']['checks'];a[1]=copy.deepcopy(a[0])
  with self.assertRaisesRegex(ValueError,'Duplicate'):evaluate(d)
 def test_wrong_leaf_source_fails(self):
  d=copy.deepcopy(self.d);d['consumer-sample-leaf-audit.json']['checks'][0]['source']['sha256']='bad'
  with self.assertRaisesRegex(ValueError,'citation mismatch'):evaluate(d)
 def test_missing_leaf_not_accepted(self):
  d=copy.deepcopy(self.d);d['consumer-sample-leaf-audit.json']['checks'].pop()
  with self.assertRaisesRegex(ValueError,'Incomplete leaf'):evaluate(d)
 def test_bad_term_fails(self):
  a=copy.deepcopy(self.d['consumer-lookback-sample-independent-check.json']);a['normalizedSourceTermComparisons'][0]['sourceValue']='999';
  with self.assertRaisesRegex(ValueError,'disagreement'):reconcile(a,self.d['consumer-formula-input-inventory.json'])
 def test_mapped_term_requires_exact_match(self):
  a=copy.deepcopy(self.d['consumer-lookback-sample-independent-check.json']);c=next(x for x in a['normalizedSourceTermComparisons'] if x['term'].endswith(':pbt'));c['sourceValue']=str(__import__('decimal').Decimal(c['candidateValue'])+__import__('decimal').Decimal('0.00000000001'))
  with self.assertRaisesRegex(ValueError,'not an exact match'):reconcile(a,self.d['consumer-formula-input-inventory.json'])
 def test_duplicate_term_fails(self):
  a=copy.deepcopy(self.d['consumer-lookback-sample-independent-check.json']);a['normalizedSourceTermComparisons'][1]=a['normalizedSourceTermComparisons'][0]
  with self.assertRaisesRegex(ValueError,'Duplicate'):reconcile(a,self.d['consumer-formula-input-inventory.json'])
 def test_ledger_disagreement_fails(self):
  d=copy.deepcopy(self.d);d['consumer-population-estimate-ledger.json']['checks'][0]['arithmetic']='MISMATCH'
  with self.assertRaisesRegex(ValueError,'ledger incomplete'):evaluate(d)
 def test_file_missing_fails_closed(self):
  with tempfile.TemporaryDirectory() as tmp:
   with self.assertRaises(FileNotFoundError):load(Path(tmp))
 def test_wrong_hash_fails_closed(self):
  with tempfile.TemporaryDirectory() as tmp:
   p=Path(tmp)/'lookback-working-candidate/consumer_lookback_candidate.json';p.parent.mkdir();p.write_text('{}')
   with self.assertRaisesRegex(ValueError,'SHA-256 mismatch'):load(Path(tmp))
if __name__=='__main__':unittest.main()
