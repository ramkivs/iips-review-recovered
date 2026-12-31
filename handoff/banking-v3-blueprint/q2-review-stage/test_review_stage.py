import csv
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import build_review_stage as review

class ReviewStageTest(unittest.TestCase):
    def test_ledger_is_reproducible_and_never_admits_values(self):
        actual = review.build()
        expected = json.loads(Path(__file__).with_name('review-leads.json').read_text(encoding='utf-8'))
        self.assertEqual(actual, expected)
        self.assertEqual(len(actual['rows']),48)
        self.assertEqual(actual['intakeSummary']['q2PdfEntries'],11)
        self.assertEqual(actual['intakeSummary']['locallyMatchingPdfBytes'],11)
        for row in actual['rows']:
            self.assertIsNone(row['admittedValue'])
            self.assertIsNone(row['retrievedLater'])
            self.assertIsNone(row['captureDate'])
            self.assertTrue(row['maskReason'])
            claim=row['intakeManifestClaim']
            if claim:
                self.assertEqual(claim['operatorAttestedDownloadTime'],claim['runAtClaim'])
                self.assertEqual(claim['downloadTimeEvidence'],'OPERATOR_ATTESTED_NOT_INDEPENDENTLY_VERIFIED')
                self.assertEqual(claim['downloadTimeTimezone'],'NOT_SPECIFIED')
                self.assertEqual(claim['relativeToHistoricalPilot'],'RETRIEVED_LATER_IF_ATTESTATION_AND_CLOCK_ARE_CORRECT')
                self.assertEqual(claim['historicalPilotDate'],'2026-12-13')
        for row in actual['rows']:
            if row['issuer']=='SBI' and row['field'] in ('gnpa','nnpa'):
                self.assertIn('denominator unestablished', row['maskReason'])
                self.assertTrue(row['sourceRef']['path'])
            if row['field']=='marketClose':
                self.assertIsNone(row['reportedValueClaim'])
                self.assertTrue(row['retrievalClaimsNotAdmitted'])
                self.assertTrue(all(c['notAdmitted'] and c['retrievedLaterClaim'] for c in row['retrievalClaimsNotAdmitted']))

    def test_changed_assessment_digest_is_refused(self):
        source=json.loads(review.ASSESSMENT.read_text(encoding='utf-8'))
        row=next(r for r in source['rows'] if r['quarter']=='Q2FY27' and r['source_path'])
        row['source_sha256_actual']='0'*64
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'assessment.json'
            path.write_text(json.dumps(source),encoding='utf-8')
            with patch.object(review,'ASSESSMENT',path), self.assertRaisesRegex(ValueError,'differ from assessment'):
                review.build()

    def test_manifest_hash_mismatch_is_refused(self):
        with review.INTAKE.open(encoding='utf-8-sig',newline='') as f:
            reader=csv.DictReader(f)
            names=reader.fieldnames
            rows=list(reader)
        row=next(r for r in rows if r['Period']=='Q2FY27')
        row['SHA256']='0'*64
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'intake.csv'
            with path.open('w',encoding='utf-8',newline='') as f:
                writer=csv.DictWriter(f,fieldnames=names)
                writer.writeheader()
                writer.writerows(rows)
            with patch.object(review,'INTAKE',path), self.assertRaisesRegex(ValueError,'differ from manifest'):
                review.build()

    def test_duplicate_or_missing_field_is_refused(self):
        source=json.loads(review.ASSESSMENT.read_text(encoding='utf-8'))
        row=next(r for r in source['rows'] if r['quarter']=='Q2FY27')
        source['rows'].append(row)
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'assessment.json'
            path.write_text(json.dumps(source),encoding='utf-8')
            with patch.object(review,'ASSESSMENT',path), self.assertRaisesRegex(ValueError,'48 distinct'):
                review.build()

if __name__ == '__main__':
    unittest.main()
