"""Focused tests for the 63-issuer review normalization helpers."""

from __future__ import annotations

import sys
import unittest
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import iid_63_issuer_review as review  # noqa: E402


class Iid63IssuerReviewTests(unittest.TestCase):
    def test_xml_rounding_scale_is_not_a_decimals_multiplier(self) -> None:
        raw = Decimal("136447800000")
        self.assertEqual(review.decimal_text(raw / review.SCALE_FACTOR["CRORE"]), "13644.78")
        self.assertEqual(review.precision_increment("-5"), Decimal("100000"))
        self.assertTrue(review.precision_ok(raw, "-5"))
        self.assertFalse(review.precision_ok(raw + 1, "-5"))
        self.assertTrue(review.precision_ok(Decimal("0.28"), "INF"))

    def test_context_selection_excludes_quarter_and_dimensional_facts(self) -> None:
        document = b"""<xbrli:xbrl xmlns:xbrli='http://www.xbrl.org/2003/instance' xmlns:sei='urn:test'>
          <xbrli:context id='quarter'><xbrli:period><xbrli:startDate>2026-01-01</xbrli:startDate><xbrli:endDate>2026-03-31</xbrli:endDate></xbrli:period></xbrli:context>
          <xbrli:context id='annual'><xbrli:period><xbrli:startDate>2025-04-01</xbrli:startDate><xbrli:endDate>2026-03-31</xbrli:endDate></xbrli:period></xbrli:context>
          <xbrli:context id='dimensional'><xbrli:entity><xbrli:segment><xbrli:explicitMember>breakdown</xbrli:explicitMember></xbrli:segment></xbrli:entity><xbrli:period><xbrli:startDate>2025-04-01</xbrli:startDate><xbrli:endDate>2026-03-31</xbrli:endDate></xbrli:period></xbrli:context>
          <xbrli:context id='instant'><xbrli:period><xbrli:instant>2026-03-31</xbrli:instant></xbrli:period></xbrli:context>
          <sei:RevenueFromOperations contextRef='quarter'>1</sei:RevenueFromOperations>
          <sei:RevenueFromOperations contextRef='annual'>136447800000</sei:RevenueFromOperations>
          <sei:RevenueFromOperations contextRef='dimensional'>2</sei:RevenueFromOperations>
          <sei:FixedAssets contextRef='instant'>121970500000</sei:FixedAssets>
          <xbrli:unit id='INR'><xbrli:measure>iso4217:INR</xbrli:measure></xbrli:unit>
          <sei:LevelOfRounding>Crores</sei:LevelOfRounding>
        </xbrli:xbrl>"""
        parsed = review.parse_xml(document)
        annual = review.selected_elements(parsed, "PNL", "RevenueFromOperations")
        self.assertEqual(len(annual), 1)
        self.assertEqual(annual[0].get("contextRef"), "annual")
        self.assertEqual(annual[0].text, "136447800000")
        self.assertEqual(parsed["metadata"]["LevelOfRounding"], "Crores")
        self.assertEqual(len(review.selected_elements(parsed, "BS", "FixedAssets")), 1)

    def test_rendered_money_scale_and_eps_are_distinct(self) -> None:
        rendered = {
            "primary": {"values": {"REVENUE_FROM_OPERATIONS": "1364478.00", "EPS_BASIC": "0.28"}, "sourceScale": "LAKH"},
            "hash_ok": True, "conflict": False,
        }
        money = review.rendered_crosscheck(
            {}, {"field": "REVENUE_FROM_OPERATIONS", "statement": "PNL", "decimals": "-5"},
            Decimal("136447800000"), "INR", rendered, [], [],
        )
        self.assertEqual(money["status"], "EXACT_MATCH_AFTER_RENDERED_LAKH_SCALE")
        self.assertEqual(money["difference_inr"], "0")
        eps = review.rendered_crosscheck(
            {}, {"field": "EPS_BASIC", "statement": "PNL", "decimals": "INF"},
            Decimal("0.28"), "INRPerShare", rendered, [], [],
        )
        self.assertEqual(eps["status"], "EXACT_MATCH_UNSCALED")
        self.assertEqual(eps["unit"], "INR_PER_SHARE")
        self.assertEqual(eps["difference_inr"], "")

    def test_rendered_zero_is_precision_review_not_canonical_zero(self) -> None:
        rendered = {
            "primary": {"values": {"NET_PROFIT": "0.00"}, "sourceScale": "LAKH"},
            "hash_ok": True, "conflict": False,
        }
        result = review.rendered_crosscheck(
            {}, {"field": "NET_PROFIT", "statement": "PNL", "decimals": "-5"},
            Decimal(0), "INR", rendered, [], [],
        )
        self.assertTrue(result["status"].startswith("ZERO_PRECISION_REVIEW"), result)

    def test_sign_rule_distinguishes_signed_and_positive_magnitude_fields(self) -> None:
        self.assertTrue(review.sign_violation("INCOME_TAX_PAID", Decimal("-1")))
        self.assertFalse(review.sign_violation("NET_PROFIT", Decimal("-1")))
        self.assertFalse(review.sign_violation("SHARES_OUTSTANDING", Decimal("-1")))
        self.assertFalse(review.sign_violation("INCOME_TAX_PAID", None))

    def test_selected_revision_metadata_and_remark_are_retained(self) -> None:
        request = {
            "selected_seq_id": "195065", "filing_subtype_review": "Revision", "selected_filing_scope": "CONSOLIDATED",
            "metadata_xbrl_url_review_only": "https://example.invalid/xbrl.xml", "rendered_url_review_only": "https://example.invalid/rendered.html",
            "filed_at_review": "21-09-2026 18:06",
        }
        metadata = [{
            "seq_Id": "195065", "type_Sub": "Revision", "consolidated": "Consolidated",
            "xbrl": request["metadata_xbrl_url_review_only"], "ixbrl": request["rendered_url_review_only"],
            "qe_Date": "31-MAR-2026", "creation_Date": "21-Sep-2026 18:06:21", "revision_Remark": "Exchange communication",
        }]
        status, row, mismatches = review.metadata_reconciliation(request, metadata)
        self.assertEqual(status, "MATCH_SELECTED_METADATA")
        self.assertEqual(mismatches, [])
        self.assertEqual(row["revision_Remark"], "Exchange communication")
        metadata[0]["xbrl"] = "https://example.invalid/wrong.xml"
        status, _, mismatches = review.metadata_reconciliation(request, metadata)
        self.assertIn("XBRL_URL", status)
        self.assertTrue(mismatches)


if __name__ == "__main__":
    unittest.main()
