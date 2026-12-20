import tempfile
import unittest
from dataclasses import replace
from datetime import date, timedelta
from hashlib import sha256
from pathlib import Path
from banking_eod_contract_candidate import EodMetric
from banking_eod_evidence_candidate import Manifest
from banking_eod_graph_flow_candidate import TEST_ISSUER
from banking_eod_selection_candidate import Filing
from banking_inputs_candidate import FIELDS
from banking_quarterly_eod_join_candidate import check_quarter
from lineage_graph_candidate import Node

END=date(2026,9,30); PUBLIC=date(2026,10,17); ASOF=date(2026,12,13)
VALUES={'ROA':1.4,'ROE':12.,'NIM':3.,'CASA':35.,'GNPA':2.,'NNPA':1.,'CET1':13.,'CAR':16.}
class JoinTests(unittest.TestCase):
 def setUp(self):
  t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup);self.root=Path(t.name)
  def manifest(key):
   path=key+'.txt';(self.root/path).write_text('fictional '+key)
   return Manifest(key,path,sha256((self.root/path).read_bytes()).hexdigest(),PUBLIC,'fake notice','fake permission')
  self.manifests=[manifest('bundle'),manifest('cells')]
  items=tuple(EodMetric(n,TEST_ISSUER,'STANDALONE',END,PUBLIC,unit,basis,VALUES[n],'cells',True,True) for n,(unit,basis,_,_) in FIELDS.items())
  self.filing=Filing(TEST_ISSUER,'STANDALONE',END,PUBLIC,'bundle',items)
  self.nodes=[Node(n,TEST_ISSUER,'STANDALONE',END,'PERCENT','CELL',str(VALUES[n]),'cells','row '+n) for n in FIELDS]
 def go(self,filings=None,manifests=None,graphs=None,asof=ASOF,issuer=TEST_ISSUER,pin=None):
  return check_quarter(self.root,[self.filing] if filings is None else filings,self.manifests if manifests is None else manifests,{'bundle':self.nodes} if graphs is None else graphs,issuer,asof,pin)
 def test_same_day_eod_and_freshness_boundaries(self):
  self.assertEqual(self.go(asof=PUBLIC).state,'SYNTHETIC_JOIN_ONLY')
  self.assertEqual(self.go(asof=END+timedelta(days=135)).state,'SYNTHETIC_JOIN_ONLY')
  self.assertIn('PERIOD_OUTSIDE_DESIGN_WINDOW',self.go(asof=END+timedelta(days=136)).issues)
  self.assertEqual(self.go(asof=PUBLIC-timedelta(days=1)).state,'WITHHELD')
 def test_future_revision_excluded_and_public_revision_withheld(self):
  revision=replace(self.filing,version_id='revision',published_date=ASOF+timedelta(days=1))
  self.assertEqual(self.go(filings=[self.filing,revision]).version_id,'bundle')
  self.assertIn('AMBIGUOUS_PUBLIC_VERSIONS',self.go(filings=[self.filing,revision],asof=ASOF+timedelta(days=1)).issues)
 def test_mixed_scope_and_pin(self):
  consolidated=replace(self.filing,scope='CONSOLIDATED',version_id='other')
  self.assertEqual(self.go(filings=[consolidated,self.filing],pin=END).version_id,'bundle')
  self.assertEqual(self.go(filings=[consolidated]).state,'WITHHELD')
  self.assertEqual(self.go(pin=date(2026,6,30)).state,'WITHHELD')
 def test_graph_is_bound_to_selected_version_and_values(self):
  self.assertIn('VERSION_GRAPH_MISSING',self.go(graphs={'wrong':self.nodes}).issues)
  altered=[replace(n,value='9') if n.id=='ROA' else n for n in self.nodes]
  self.assertIn('ROA:GRAPH_VALUE_MISMATCH',self.go(graphs={'bundle':altered}).issues)
 def test_future_leaf_and_bad_or_missing_permission(self):
  future=PUBLIC+timedelta(days=1)
  m=[self.manifests[0],replace(self.manifests[1],published_date=future)]
  items=tuple(replace(i,publication_date=future) for i in self.filing.items)
  self.assertEqual(self.go(filings=[replace(self.filing,items=items)],manifests=m,asof=PUBLIC).state,'WITHHELD')
  self.assertIn('ROA:PERMISSION_REF_MISSING',self.go(manifests=[self.manifests[0],replace(self.manifests[1],permission_ref='')]).issues)
 def test_digest_tamper_refused(self):
  (self.root/'cells.txt').write_text('modified')
  self.assertIn('ROA:SHA256_MISMATCH',self.go().issues)
 def test_real_issuer_and_missing_metric_are_refused(self):
  self.assertIn('SYNTHETIC_ISSUER_ONLY',self.go(issuer='HDFC BANK').issues)
  self.assertEqual(self.go(filings=[replace(self.filing,items=self.filing.items[:-1])]).state,'WITHHELD')
 def test_reused_version_and_wrong_period_refused(self):
  other=replace(self.filing,period_end=date(2026,6,30),published_date=date(2026,7,20))
  self.assertIn('VERSION_ID_AMBIGUOUS',self.go(filings=[self.filing,other]).issues)
  bad=[replace(n,period_end=date(2026,6,30)) if n.id=='ROA' else n for n in self.nodes]
  self.assertIn('ROA:PERIOD_MISMATCH',self.go(graphs={'bundle':bad}).issues)

if __name__=='__main__': unittest.main()
