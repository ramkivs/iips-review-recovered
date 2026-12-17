import copy,unittest
from consumer_lookback_sample_audit import H,I,P,pinned,pdf
from consumer_sample_leaf_audit import BASE,BASE_SHA,build
class LeafAuditTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.c=pinned(H/'lookback-working-candidate/consumer_lookback_candidate.json',P)
  cls.b=pinned(H/BASE,BASE_SHA);cls.i=pinned(H/'consumer-source-inventory.json',I)
 def test_original_pdfs_12_exact_matches(self):
  r=build(self.c,self.b,self.i);self.assertEqual((r['leafCount'],r['matchedLeafCount']),(12,12));self.assertTrue(all(x['difference'] in ('0','0.00') for x in r['checks']))
 def test_wrong_source_component_fails(self):
  def changed(inv,prefix,page,panel):
   text,ref=pdf(inv,prefix,page,panel)
   if page==191:text=text.replace('28,830.02','28,830.03')
   return text,ref
  with self.assertRaisesRegex(ValueError,'Leaf disagreement'):build(self.c,self.b,self.i,changed)
 def test_inconsistent_bridge_fails(self):
  base=copy.deepcopy(self.b);base['sources'][0]['bridge']['prior']['products']='1'
  with self.assertRaisesRegex(ValueError,'bridge does not reconcile'):build(self.c,base,self.i)
 def test_wrong_source_identity_fails(self):
  base=copy.deepcopy(self.b);base['sources'][0]['sha256']='bad'
  with self.assertRaisesRegex(ValueError,'Candidate source mismatch'):build(self.c,base,self.i)
if __name__=='__main__':unittest.main()
