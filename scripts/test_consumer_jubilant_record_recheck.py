import contextlib,copy,io,json,unittest
from unittest.mock import patch
import consumer_jubilant_record_recheck as j
import consumer_critical_record_ledger as l

def invoke(module):
 with contextlib.redirect_stdout(io.StringIO()) as out:module.main()
 return json.loads(out.getvalue())

class JubilantRecheck(unittest.TestCase):
 def test_original_extract_and_output_are_partial_only(self):
  x=invoke(j);self.assertTrue(x['arithmeticMatches']);self.assertEqual(x['rows']['pbt']['current'],'3094.46')
  self.assertTrue(x['separatelyRecomputedOutputsMatch']);self.assertFalse(x['independentRecordAuditComplete'])
  self.assertFalse(x['classificationIndependentlyAudited']);self.assertFalse(x['gateCounted'])
 def test_changed_current_value_and_misordered_columns_refused(self):
  original=j.get
  for tamper in ('amount','years'):
   def altered(root,path,pin):
    x=copy.deepcopy(original(root,path,pin))
    if path==j.SOURCE:
     d=next(d for d in x['documents'] if d['ref'].endswith('jubilant-foodworks-annual-report-2024-25.pdf'))
     p=next(p for p in d['extractedPages'] if p['pdfPage']==75)
     if tamper=='amount':
      w=next(w for w in p['words'] if w[4]=='3,094.46' and w[0]>=1000);w[4]='4,094.46'
     else:
      years=[w for w in p['words'] if w[4] in ('2024','2025') and w[0]>=1000 and 100<w[1]<130]
      years[0][4],years[1][4]=years[1][4],years[0][4]
    return x
   with patch.object(j,'get',side_effect=altered):
    with self.assertRaises(ValueError):invoke(j)
 def test_augmented_ledger_is_neither_record_audit_nor_freeze(self):
  x=invoke(l);self.assertEqual((x['proposedSampleRecords'],x['metricValues'],x['partialNumericMatches']),(10,28,27))
  self.assertEqual(x['scopeReviewRequired'],1);self.assertEqual(x['independentRecordsAudited'],0);self.assertIsNone(x['agreementPercent'])
  self.assertFalse(x['gateCounted']);self.assertFalse(x['frozen'])
  record=next(r for r in x['records'] if r['recordId']==j.RID)
  self.assertEqual(record['inputChecks'][0]['status'],'CONDITIONAL_SCOPE_ARITHMETIC_MATCH')
  self.assertFalse(record['independentRecordAuditComplete'])
 def test_proposal_pin_tampering_refused(self):
  with patch.object(l,'PROPOSAL_PIN','0'*64):
   with self.assertRaises(ValueError):invoke(l)
if __name__=='__main__':unittest.main()
