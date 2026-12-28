import csv
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import phase1_market_crosscheck as m


class CrosscheckTests(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.first = Path(self.t.name) / 'first.json'
        self.second = Path(self.t.name) / 'second.csv'
        self.rows = []
        for sym in sorted(m.SYMBOLS):
            r = dict.fromkeys(m.FIELDS, '')
            r.update(TradDt=m.DATE, BizDt=m.DATE, TckrSymb=sym, SctySrs='EQ', ClsPric='1')
            self.rows.append(r)
        self.first.write_text(json.dumps({'rows': [{'third_party_row': r.copy()} for r in self.rows]}))

    def tearDown(self):
        self.t.cleanup()

    def write(self):
        with self.second.open('w', newline='') as f:
            w = csv.DictWriter(f, fieldnames=m.FIELDS)
            w.writeheader(); w.writerows(self.rows)
        return hashlib.sha256(self.second.read_bytes()).hexdigest()

    def compare(self):
        with patch.object(m, 'SECOND_SHA256', self.write()):
            return m.compare(self.first, self.second)

    def test_match_is_ineligible(self):
        r = self.compare()['rows']
        self.assertEqual(len(r), 4)
        self.assertTrue(all(not x['mismatch_fields'] and not x['candidate_eligible'] for x in r))

    def test_disagreement_is_reported(self):
        self.rows[0]['ClsPric'] = '2'
        self.assertEqual(self.compare()['rows'][0]['mismatch_fields'], ['ClsPric'])

    def test_duplicate_fails(self):
        self.rows.append(self.rows[0].copy())
        with self.assertRaisesRegex(ValueError, 'duplicate'):
            self.compare()

    def test_missing_fails(self):
        self.rows.pop()
        with self.assertRaisesRegex(ValueError, 'missing selected'):
            self.compare()

    def test_hash_mismatch_fails(self):
        self.write()
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            m.compare(self.first, self.second)


if __name__ == '__main__':
    unittest.main()
