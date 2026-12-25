"""Offline synthetic tests for the personal-use IHCL card."""
import csv
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ihcl_soft_warning_display as display


class PersonalCardTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.manifest = self.root / 'manifest.csv'
        self.files = [self.root / 'a.csv', self.root / 'b.pdf']
        for path in self.files: path.write_bytes(b'fixture only')
        with self.manifest.open('w', newline='', encoding='utf-8') as stream:
            writer = csv.DictWriter(stream, fieldnames=['Item', 'File', 'sha256', 'size_bytes']); writer.writeheader()
            for path in self.files:
                writer.writerow({'Item': '1', 'File': path.name, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'size_bytes': path.stat().st_size})
        self.card = {'manifest_path': 'manifest.csv', 'instrument': {'symbol_nse': 'INDHOTEL', 'code_bse': '500850', 'isin': 'TEST'},
                     'operator_clock_date': '2026-12-25', 'caveats': ['Source is not proof'],
                     'artifacts': [{'artifact_id': '1', 'relative_path': p.name, 'declared_date': '2026-12-24',
                                    'capture_date': '2026-12-25', 'status': 'retrieved_later'} for p in self.files]}

    def test_duplicate_ids_are_labeled_by_filename_and_missing_data(self):
        result = display.render(self.card, '# Source', self.root)
        self.assertIn('a.csv', result); self.assertIn('b.pdf', result)
        self.assertEqual(result.count('Item 1</span>'), 2)
        self.assertIn('Item 4:', result); self.assertIn('Not in supplied card or manifest', result)
        self.assertIn('N/A', result); self.assertIn('WITHHELD', result)
        self.assertIn('2 / 2 match', result); self.assertIn('# Source', result)

    def test_hospitality_fields_are_explicitly_unextracted(self):
        result = display.render(self.card, '', self.root)
        self.assertIn('Hospitality-specific fields', result)
        for label in ('Occupancy', 'Average daily rate (ADR)', 'Revenue per available room (RevPAR)', 'BVPS / period row', 'Item 4'):
            self.assertIn(label + '</div><div class="value">N/A', result)
        self.assertIn('N/A does not mean absent from the filings', result)

    def test_real_boundary_snapshot_provenance_identity_and_caveats(self):
        here = Path(__file__).resolve().parent
        boundary = json.loads((here / 'ihcl-personal-boundary-result.json').read_text())
        card = json.loads((here / 'ihcl_sidecar_card.json').read_text(encoding='utf-8-sig'))
        root = here.parents[2]
        result = display.render(card, '', root, boundary)
        provenance = result.split('<h2>Shared wrapper · document provenance</h2>', 1)[1].split('<h2>Alongside (Unverified)</h2>', 1)[0]
        self.assertIn('Wrapper status: <strong>WITHHELD</strong>', provenance)
        self.assertIn('Formal identity join: <strong>WITHHELD</strong>', provenance)
        for value in ('IHCL-IAR-FY2026', 'IHCL-IAR-FY2025', '2026-05-11', '2026-12-04', '2025-06-12', '2026-12-07'):
            self.assertIn(value, provenance)
        self.assertEqual(provenance.count('>retrieved_later</span>'), 6)
        self.assertIn('not passed through its document checks', provenance)
        self.assertIn('MATCH is not verification', result)
        self.assertIn('not a verified listing map', result)
        self.assertIn('leiSourceUrl: MISMATCH', result)
        self.assertIn('IDENTITY_CLAIM_UNVERIFIED', result)
        self.assertIn('2026-03-31', result); self.assertIn('2026-12-25', result)
        self.assertIn('A prior-day row is reference only', result)
        self.assertIn('EQUITY_L.csv', result)
        self.assertIn('BhavCopy_BSE_CM_0_0_0_20260330_F_0000.CSV', result)
        for label in ('Occupancy', 'Average daily rate (ADR)', 'Revenue per available room (RevPAR)', 'BVPS / period row', 'Item 4'):
            self.assertIn(label + '</div><div class="value">N/A', result)

    def test_boundary_missing_or_malformed_is_visible_not_verified(self):
        for boundary in (None, [], {}, {'identity_and_document_join': []}):
            result = display.render(self.card, '', self.root, boundary)
            self.assertIn('Boundary snapshot unavailable', result)
            self.assertIn('no verification is implied', result)
            self.assertNotIn('Alongside (Unverified)', result)
            self.assertIn('Readiness unchanged · WITHHELD', result)

    def test_boundary_claims_are_escaped_and_absent_wrapper_not_invented(self):
        boundary = {'status': 'WITHHELD', 'identity_and_document_join': {
            'identity_claim_comparisons': {'<script>': {'intake_claim': '<img>', 'result': 'MISMATCH'}},
            'adapter_report': {'documents': [{'intake_id': 'id', 'archive_path': '<x>'}]}}}
        result = display.render(self.card, '', self.root, boundary)
        self.assertIn('&lt;script&gt;', result); self.assertNotIn('<script>', result)
        self.assertIn('&lt;img&gt;', result); self.assertIn('&lt;x&gt;', result)
        self.assertIn('Not confirmed in snapshot', result)
        self.assertIn('Wrapper status: <strong>Not recorded</strong>', result)

    def test_cli_missing_boundary_renders_warning(self):
        here = Path(__file__).resolve().parent
        output = self.root / 'card.html'
        subprocess.run([sys.executable, str(here / 'ihcl_soft_warning_display.py'), '--repo-root', str(self.root),
                        '--boundary', str(self.root / 'missing.json'), '--output', str(output)], check=True, capture_output=True)
        self.assertIn('Boundary snapshot unavailable', output.read_text())

    def test_missing_and_tampered_files_are_not_success(self):
        self.files[0].unlink(); self.files[1].write_bytes(b'tampered')
        result = display.render(self.card, '', self.root)
        self.assertIn('0 / 2 match', result); self.assertEqual(result.count('Mismatch or missing'), 2)

    def test_manifest_missing_is_unavailable_not_trusted(self):
        self.manifest.unlink(); self.card['all_hashes_verified'] = True
        result = display.render(self.card, '', self.root)
        self.assertEqual(result.count('Unavailable'), 2); self.assertIn('0 / 2 match', result)

    def test_duplicate_manifest_path_is_ambiguous(self):
        with self.manifest.open('a', encoding='utf-8') as stream:
            stream.write('1,a.csv,' + '0' * 64 + ',12\n')
        results = display.checks(self.card, self.root)
        self.assertEqual(results[0][1], 'Unavailable'); self.assertEqual(results[1][1], 'Matches manifest')

    def test_item_four_in_manifest_is_not_reported_absent(self):
        with self.manifest.open('a', encoding='utf-8') as stream:
            stream.write('4,other.pdf,' + '0' * 64 + ',12\n')
        result = display.render(self.card, '', self.root)
        self.assertIn('Listed in card or manifest; review source', result)
        self.assertNotIn('Not in supplied card or manifest', result)

    def test_untrusted_text_is_escaped(self):
        self.card['caveats'] = ['<script>alert(1)</script>']
        result = display.render(self.card, '<b>test</b>', self.root)
        self.assertIn('&lt;script&gt;', result); self.assertNotIn('<script>alert', result)
        self.assertIn('&lt;b&gt;test&lt;/b&gt;', result)

    def test_path_escape_refused(self):
        for path in ('../outside', '/tmp/outside', 'C:\\outside'):
            with self.assertRaises(ValueError): display.safe_path(self.root, path)

    def test_no_crash_when_artifact_properties_absent(self):
        self.card['artifacts'] = [{}]
        result = display.render(self.card, '', self.root)
        self.assertIn('Unknown file', result); self.assertIn('Unavailable', result)


if __name__ == '__main__': unittest.main()
