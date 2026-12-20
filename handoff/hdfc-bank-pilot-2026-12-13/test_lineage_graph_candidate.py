import tempfile
import unittest
from dataclasses import replace
from datetime import date, datetime
from hashlib import sha256
from pathlib import Path
from lineage_graph_candidate import Node, Source, validate

END=date(2026,9,30); PUB=date(2026,10,17); ASOF=date(2026,12,13)
class GraphTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup); self.root=Path(self.tmp.name)
  p=self.root/'fiction.txt';p.write_text('fictional document')
  self.source=Source('doc','fiction.txt',sha256(p.read_bytes()).hexdigest(),PUB,'fictional notice','fictional permission')
  self.nodes=[Node('interest','fictional','STANDALONE',END,'CRORE','CELL','30','doc','p1 row1'),Node('cost','fictional','STANDALONE',END,'CRORE','CELL','10','doc','p1 row2'),Node('net','fictional','STANDALONE',END,'CRORE','DIFFERENCE','20',inputs=('interest','cost')),Node('assets','fictional','STANDALONE',END,'CRORE','CELL','1000','doc','p2 row1'),Node('ratio','fictional','STANDALONE',END,'PERCENT','RATIO_PERCENT','2',inputs=('net','assets'))]
 def run_graph(self,nodes=None,sources=None,roots=None,asof=ASOF):return validate(self.root,[self.source] if sources is None else sources,self.nodes if nodes is None else nodes,['ratio'] if roots is None else roots,'fictional',END,asof)
 def alter(self,nodeid,**changes):return [replace(n,**changes) if n.id==nodeid else n for n in self.nodes]
 def test_complete_fictional_graph(self):
  r=self.run_graph();self.assertEqual(r.state,'SYNTHETIC_GRAPH_ONLY');self.assertEqual(r.ordered_nodes,('interest','cost','net','assets','ratio'))
 def test_future_source_not_hidden_inside_calculation(self):
  r=self.run_graph(sources=[replace(self.source,published=date(2026,12,14))]);self.assertIn('interest:NOT_YET_PUBLIC',r.issues)
 def test_cell_value_or_arithmetic_change_detected(self):
  self.assertIn('net:ARITHMETIC_MISMATCH',self.run_graph(nodes=self.alter('net',value='21')).issues)
  self.assertIn('ratio:ARITHMETIC_MISMATCH',self.run_graph(nodes=self.alter('assets',value='500')).issues)
 def test_unauthenticated_ids_not_equivalent_to_source(self):
  self.assertIn('interest:SOURCE_MISSING',self.run_graph(nodes=self.alter('interest',source_id='none')).issues)
  self.assertIn('interest:LOCATOR_MISSING',self.run_graph(nodes=self.alter('interest',locator='')).issues)
  self.assertIn('interest:PERMISSION_REF_MISSING',self.run_graph(sources=[replace(self.source,permission_ref='')]).issues)
 def test_bytes_and_path(self):
  (self.root/'fiction.txt').write_text('modified');self.assertIn('interest:SHA256_MISMATCH',self.run_graph().issues)
  self.assertIn('interest:FILE_UNAVAILABLE_OR_UNSAFE',self.run_graph(sources=[replace(self.source,path='../escape')]).issues)
 def test_scope_period_unit_refuse(self):
  self.assertIn('interest:SCOPE_MISMATCH',self.run_graph(nodes=self.alter('interest',scope='CONSOLIDATED')).issues)
  self.assertIn('interest:PERIOD_MISMATCH',self.run_graph(nodes=self.alter('interest',period_end=date(2026,6,30))).issues)
  self.assertIn('net:INPUT_UNIT_MISMATCH',self.run_graph(nodes=self.alter('cost',unit='RUPEE')).issues)
 def test_cycles_missing_duplicate_refuse(self):
  self.assertIn('DEPENDENCY_CYCLE',self.run_graph(nodes=self.alter('net',inputs=('ratio','cost'))).issues)
  self.assertIn('unknown:NODE_MISSING',self.run_graph(nodes=self.alter('net',inputs=('unknown','cost'))).issues)
  self.assertIn('DUPLICATE_OR_EMPTY_NODE_ID',self.run_graph(nodes=self.nodes+[self.nodes[0]]).issues)
 def test_same_cell_conflicting_value_refuse(self):
  changed=self.alter('cost',locator='p1 row1');self.assertIn('cost:CELL_CONFLICT',self.run_graph(nodes=changed).issues)
 def test_zero_and_finiteness(self):
  self.assertIn('ratio:ZERO_DENOMINATOR',self.run_graph(nodes=self.alter('assets',value='0')).issues)
  self.assertIn('interest:VALUE_INVALID',self.run_graph(nodes=self.alter('interest',value='NaN')).issues)
 def test_same_day_end_of_day_and_unknown_date(self):
  self.assertEqual(self.run_graph(asof=PUB).state,'SYNTHETIC_GRAPH_ONLY')
  self.assertIn('interest:PUBLICATION_UNKNOWN',self.run_graph(sources=[replace(self.source,published=None)]).issues)
  with self.assertRaises(ValueError): self.run_graph(asof=datetime(2026,12,13))
 def test_only_requested_roots_are_checked(self):
  r=self.run_graph(nodes=self.nodes+[replace(self.nodes[0],id='unreferenced',source_id='missing')]);self.assertEqual(r.state,'SYNTHETIC_GRAPH_ONLY');self.assertNotIn('unreferenced',r.ordered_nodes)

if __name__=='__main__':unittest.main()
