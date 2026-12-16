import copy,csv,io,json,unittest
from decimal import Decimal
from consumer_emami_pe_crosscheck import load,only_page,parse_filing,market
REF='docs/EMAMI/FY2024-25/RESULTS_RELEASE/emami-fr-q4-2024-25.pdf'
class EmamiPE(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  r=json.loads(load('consumer_valuation_results.review.json'));f=json.loads(load('consumer_staged_focused_pages.review.json'))
  _,cls.statement=only_page(r['documents'],REF,13);_,cls.cover=only_page(f['documents'],REF,1)
  cls.rows=list(csv.DictReader(io.StringIO(load('BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV').decode('utf-8-sig'))))
 def test_filed_amounts_and_price(self):
  p=parse_filing(self.statement,self.cover);self.assertEqual(p['ownersEarningsLakh'],Decimal(80646));self.assertEqual(p['shares'],Decimal(436500000))
  price=market(self.rows,'INE548C01032','531162','EMAMILTD')
  self.assertLess(price*p['shares']/(p['ownersEarningsLakh']*100000),32)
 def test_reordered_columns_rejected(self):
  bad=self.statement.replace('31.03.2025       31.12.2024','31.12.2024       31.03.2025',1)
  with self.assertRaisesRegex(ValueError,'column sequence'):parse_filing(bad,self.cover)
 def test_mismatched_report_share_count_rejected(self):
  bad=self.cover.replace('43,65,00,000 equity shares','43,65,00,001 equity shares')
  with self.assertRaisesRegex(ValueError,'share count mismatch'):parse_filing(self.statement,bad)
 def test_wrong_or_duplicate_market_security_rejected(self):
  with self.assertRaisesRegex(ValueError,'identity mismatch'):market(self.rows,'INE548C01032','531163','EMAMILTD')
  rows=copy.deepcopy(self.rows);rows.append(next(r for r in rows if r['ISIN']=='INE548C01032'))
  with self.assertRaisesRegex(ValueError,'ambiguous ISIN'):market(rows,'INE548C01032','531162','EMAMILTD')
 def test_duplicate_or_missing_document_refused(self):
  with self.assertRaisesRegex(ValueError,'document'):only_page([],REF,13)
  d={'ref':REF,'extractedPages':[{'pdfPage':13,'text':'x'},{'pdfPage':13,'text':'y'}]}
  with self.assertRaisesRegex(ValueError,'page'):only_page([d],REF,13)
if __name__=='__main__':unittest.main()
