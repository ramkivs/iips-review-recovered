import tempfile
import unittest
from dataclasses import replace
from datetime import date
from hashlib import sha256
from pathlib import Path
from banking_eod_contract_candidate import EodMetric
from banking_eod_graph_flow_candidate import TEST_ISSUER,check_flow
from banking_inputs_candidate import FIELDS
from lineage_graph_candidate import Node,Source
END=date(2026,9,30);PUB=date(2026,10,17);ASOF=date(2026,12,13)
VALUES={'ROA':1.4,'ROE':12.,'NIM':3.,'CASA':35.,'GNPA':2.,'NNPA':1.,'CET1':13.,'CAR':16.}
class FlowTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
  f=self.root/'fake.txt';f.write_text('fictional source only')
  self.source=Source('fake','fake.txt',sha256(f.read_bytes()).hexdigest(),PUB,'notice','permission')
  self.metrics=[EodMetric(n,TEST_ISSUER,'STANDALONE',END,PUB,unit,basis,VALUES[n],'fake',True,True) for n,(unit,basis,_,_) in FIELDS.items()]
  self.nodes=[Node(n,TEST_ISSUER,'STANDALONE',END,'PERCENT','CELL',str(VALUES[n]),'fake','row '+n) for n in FIELDS]
 def go(self,nodes=None,metrics=None,sources=None,issuer=TEST_ISSUER):return check_flow(self.root,[self.source] if sources is None else sources,self.nodes if nodes is None else nodes,self.metrics if metrics is None else metrics,issuer,END,ASOF)
 def test_complete_fixture_only(self):self.assertEqual(self.go().state,'SYNTHETIC_REPORTED_CELL_LINKAGE_ONLY')
 def test_source_value_and_date_mismatch_refuse(self):
  self.assertIn('ROA:GRAPH_VALUE_MISMATCH',self.go(nodes=[replace(n,value='2') if n.id=='ROA' else n for n in self.nodes]).issues)
  self.assertIn('ROA:SOURCE_MISMATCH',self.go(metrics=[replace(m,source_id='other') if m.field=='ROA' else m for m in self.metrics]).issues)
  self.assertIn('ROA:PUBLICATION_DATE_MISMATCH',self.go(metrics=[replace(m,publication_date=date(2026,10,18)) if m.field=='ROA' else m for m in self.metrics]).issues)
 def test_missing_root_and_bad_basis_refuse(self):
  self.assertIn('ROA:NODE_MISSING',self.go(nodes=self.nodes[1:]).issues)
  self.assertIn('NIM:BASIS_UNVERIFIED_OR_MISMATCH',self.go(metrics=[replace(m,basis='TOTAL_ASSETS') if m.field=='NIM' else m for m in self.metrics]).issues)
 def test_real_issuer_and_derived_root_refused(self):
  self.assertIn('SYNTHETIC_ISSUER_ONLY',self.go(issuer='HDFC BANK').issues)
  self.assertIn('ROA:REPORTED_CELL_REQUIRED',self.go(nodes=[replace(n,kind='SUM',source_id='',locator='',inputs=('ROE','NIM')) if n.id=='ROA' else n for n in self.nodes]).issues)
 def test_tamper_and_rights_refuse(self):
  (self.root/'fake.txt').write_text('changed');self.assertIn('ROA:SHA256_MISMATCH',self.go().issues)
  self.assertIn('ROA:PERMISSION_REF_MISSING',self.go(sources=[replace(self.source,permission_ref='')]).issues)

if __name__=='__main__':unittest.main()
