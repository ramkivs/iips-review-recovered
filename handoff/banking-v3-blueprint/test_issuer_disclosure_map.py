"""Focused, offline validation tests; altered documents exist only in memory."""
import copy
import json
from pathlib import Path
import unittest

import validate_issuer_disclosure_map as validator


class DisclosureMapTests(unittest.TestCase):
    def setUp(self):
        self.doc = json.loads(validator.MAP.read_text(encoding='utf-8'))

    def test_committed_map_and_source_hashes_match(self):
        self.assertEqual(validator.validate(self.doc), 6)

    def test_promotion_is_explicitly_false_for_every_row(self):
        for i in range(6):
            with self.subTest(row=i):
                doc = copy.deepcopy(self.doc)
                doc['entries'][i]['promotion_eligible'] = True
                with self.assertRaises(ValueError): validator.validate(doc)
                del doc['entries'][i]['promotion_eligible']
                with self.assertRaises(ValueError): validator.validate(doc)

    def test_sbi_domestic_cannot_be_relabelled_total(self):
        row = next(r for r in self.doc['entries'] if r['issuer'] == 'SBI')
        for basis in ('total_deposits', 'total_deposits_candidate', 'unconfirmed', ''):
            with self.subTest(basis=basis):
                row['denominator_basis'] = basis
                with self.assertRaises(ValueError): validator.validate(self.doc)

    def test_hdfc_and_au_candidate_bases_cannot_be_approved(self):
        for issuer in ('HDFC_Bank', 'AU_SFB'):
            with self.subTest(issuer=issuer):
                doc = copy.deepcopy(self.doc)
                row = next(r for r in doc['entries'] if r['issuer'] == issuer)
                row['denominator_basis'] = 'total_deposits'
                with self.assertRaises(ValueError): validator.validate(doc)

    def test_missing_basis_or_forged_sha_fails(self):
        doc = copy.deepcopy(self.doc); del doc['entries'][0]['denominator_basis']
        with self.assertRaises(ValueError): validator.validate(doc)
        doc = copy.deepcopy(self.doc); doc['entries'][0]['source']['sha256'] = '0' * 64
        with self.assertRaises(ValueError): validator.validate(doc)

    def test_unknown_or_duplicate_key_and_silent_state_fail(self):
        doc = copy.deepcopy(self.doc); doc['entries'][1] = copy.deepcopy(doc['entries'][0])
        with self.assertRaises(ValueError): validator.validate(doc)
        doc = copy.deepcopy(self.doc); doc['entries'][0]['inventory_status'] = 'AVAILABLE'
        with self.assertRaises(ValueError): validator.validate(doc)
        doc = copy.deepcopy(self.doc); doc['entries'][0]['ready'] = True
        with self.assertRaises(ValueError): validator.validate(doc)


if __name__ == '__main__':
    unittest.main()
