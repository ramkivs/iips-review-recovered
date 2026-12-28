import csv
import json
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
import phase1_source_receipts as r

class ReceiptTests(unittest.TestCase):
    def test_rejects_unsafe_urls(self):
        self.assertTrue(r.approved_url('https://nsearchives.nseindia.com/corporate/test.pdf'))
        for u in ('http://nsearchives.nseindia.com/corporate/test.pdf',
                  'https://nsearchives.nseindia.com.evil.test/corporate/test.pdf',
                  'https://user@nsearchives.nseindia.com/corporate/test.pdf',
                  'https://nsearchives.nseindia.com/corporate/test.pdf?x=1',
                  'https://nsearchives.nseindia.com/other/test.pdf',
                  'https://nsearchives.nseindia.com/corporate/../test.pdf'):
            self.assertFalse(r.approved_url(u))

    def test_local_fixture_and_no_admission(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp); manifest = root / r.MANIFEST; manifest.parent.mkdir(parents=True)
            local = root / r.RAW / 'SBI/Q1FY27_2026-06-30/test.pdf'; local.parent.mkdir(parents=True)
            data = b'%PDF-1.4\ntest'; local.write_bytes(data)
            row = {'Issuer':'SBI','Period':'Q1FY27','QuarterEnd':'2026-06-30', 'DocType':'Results',
                   'File':'G:\\test.pdf', 'SHA256':r.sha256(data),
                   'CandidateUrls':'https://nsearchives.nseindia.com/corporate/test.pdf'}
            with manifest.open('w', newline='') as f:
                w = csv.DictWriter(f, fieldnames=row.keys()); w.writeheader(); w.writerow(row)
            result = r.acquire(root, root/'out', fetch=lambda url:(data, {'http_status':200}),
                               clock=lambda:datetime(2026,12,13,tzinfo=timezone.utc))
            record = result['rows'][0]
            self.assertTrue(record['captured_matches_local'])
            self.assertFalse(record['filing_attachment_link_verified'])
            self.assertFalse(record['capture_time_trusted'])
            self.assertFalse(record['candidate_eligible'])
            self.assertEqual(json.loads((root/'out/receipts.json').read_text())['rows'], result['rows'])
            with self.assertRaises(FileExistsError):
                r.acquire(root, root/'out', fetch=lambda url:(data, {}))

    def test_real_manifest_candidates(self):
        root=Path(__file__).resolve().parents[3]
        items = r.candidates(root)
        self.assertEqual(len(items), 14)
        self.assertTrue(all(r.approved_url(x['candidate_url']) for x in items))
        self.assertTrue(all((root/x['local_path']).is_file() for x in items))

if __name__ == '__main__':
    unittest.main()
