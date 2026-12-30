"""Focused tests for the review-only XBRL extractor; temporary fixtures only."""

from __future__ import annotations

import csv
import hashlib
import io
import json
import os
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fill_xbrl_v2_review as review  # noqa: E402


class FillXbrlReviewTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)

    def tearDown(self) -> None:
        self.temp.cleanup()

    def test_cache_reuse_requires_matching_url_and_hash(self) -> None:
        url = "https://example.invalid/AGI.xml"
        dest = self.root / "AGI.xml"
        data = b"<xbrl:root>filed</xbrl:root>"
        dest.write_bytes(data)
        metadata = review.cache_metadata_path(dest)
        metadata.write_text(json.dumps({"url": url, "sha256": hashlib.sha256(data).hexdigest()}))
        with patch.object(review.urllib.request, "urlopen", side_effect=AssertionError("network used")):
            review.fetch(url, dest)
        metadata.write_text(json.dumps({"url": "https://example.invalid/wrong.xml", "sha256": hashlib.sha256(data).hexdigest()}))
        with self.assertRaisesRegex(RuntimeError, "CACHE_IDENTITY_MISMATCH"):
            review.fetch(url, dest)
        metadata.write_text(json.dumps({"url": url, "sha256": hashlib.sha256(data).hexdigest()}))
        dest.write_bytes(data + b"changed")
        with self.assertRaisesRegex(RuntimeError, "CACHE_IDENTITY_MISMATCH"):
            review.fetch(url, dest)
        metadata.unlink()
        with self.assertRaisesRegex(RuntimeError, "CACHE_METADATA_INVALID"):
            review.fetch(url, dest)

    def test_unknown_symbol_fails_before_creating_outputs(self) -> None:
        request = self.root / "request.csv"
        request.write_text("symbol,issuer_id\nAGI,issuer\n", encoding="cp1252")
        old_cwd = Path.cwd()
        os.chdir(self.root)
        try:
            with patch.object(sys, "argv", ["fill_xbrl_v2_review.py", str(request), "--symbols", "UNKNOWN"]):
                with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as raised:
                    review.main()
            self.assertNotEqual(raised.exception.code, 0)
            self.assertFalse((self.root / "out").exists())
        finally:
            os.chdir(old_cwd)

    def test_empty_fact_result_replaces_stale_csv_with_header(self) -> None:
        request = self.root / "request.csv"
        fields = [
            "symbol", "issuer_id", "filing_subtype_review", "rendered_variant_status",
            "metadata_xbrl_url_review_only",
        ]
        with request.open("w", encoding="cp1252", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=fields)
            writer.writeheader()
            writer.writerow({
                "symbol": "PDFONLY", "issuer_id": "issuer", "filing_subtype_review": "Original",
                "rendered_variant_status": "SEPARATE_PDF_REVIEW_ONLY", "metadata_xbrl_url_review_only": "",
            })
        out = self.root / "out"
        out.mkdir()
        stale = out / "facts_symbols.csv"
        stale.write_text("stale,value\nold,1\n")
        old_cwd = Path.cwd()
        os.chdir(self.root)
        try:
            with patch.object(sys, "argv", ["fill_xbrl_v2_review.py", str(request), "--symbols", "PDFONLY"]):
                with redirect_stdout(io.StringIO()):
                    review.main()
        finally:
            os.chdir(old_cwd)
        with stale.open(encoding="utf-8-sig", newline="") as handle:
            rows = list(csv.reader(handle))
        self.assertEqual(rows, [review.FACT_FIELDS])

    @staticmethod
    def _facts() -> dict:
        def elements(values: dict[str, str | None]) -> dict[str, list[ET.Element]]:
            result: dict[str, list[ET.Element]] = {}
            for tag, value in values.items():
                if value is None:
                    continue
                element = ET.Element(tag)
                element.text = value
                result[tag] = [element]
            return result

        annual = elements({
            "NatureOfReportStandaloneConsolidated": "CONSOLIDATED",
            "ProfitBeforeTax": "100", "Income": "150", "Expenses": "50",
            "ExceptionalItemsBeforeTax": "0", "ProfitLossForPeriod": "80", "TaxExpense": "20",
            "ShareOfProfitLossOfAssociatesAndJointVenturesAccountedForUsingEquityMethod": "0",
            "ProfitLossFromDiscontinuedOperationsAfterTax": "0",
            # Regulatory deferral is deliberately absent in the first check.
            "IncreaseDecreaseInCashAndCashEquivalents": "10",
            "CashFlowsFromUsedInOperatingActivities": "5",
            "CashFlowsFromUsedInInvestingActivities": "3",
            "CashFlowsFromUsedInFinancingActivities": "2",
            "EffectOfExchangeRateChangesOnCashAndCashEquivalents": "0",
            "WhetherResultsAreAuditedOrUnaudited": "Audited",
        })
        instant = elements({"Assets": "100", "Equity": "40", "Liabilities": "60"})
        return {"A": annual, "I": instant, "M": {"ISIN": "TESTISIN", "LevelOfRounding": "Lakhs"}}

    @staticmethod
    def _row() -> dict:
        return {
            "isin": "TESTISIN", "selected_filing_scope": "CONSOLIDATED", "source_scale_review": "LAKH",
            "metadata_xbrl_url_review_only": "https://example.invalid/INTEGRATED_FILING_INDAS.xml",
        }

    def test_missing_tie_component_is_not_replaced_by_zero(self) -> None:
        facts = self._facts()
        flags, _, _ = review.checks(facts, self._row())
        self.assertTrue(any(flag.startswith("NET_PROFIT_INCOMPLETE_MISSING(") and
                            "NetMovementInRegulatoryDeferral" in flag for flag in flags), flags)
        element = ET.Element("NetMovementInRegulatoryDeferralAccountBalancesRelatedToProfitOrLossAndTheRelatedDeferredTaxMovement")
        element.text = "0"
        facts["A"][element.tag] = [element]
        flags, _, _ = review.checks(facts, self._row())
        self.assertFalse(any(flag.startswith("NET_PROFIT_INCOMPLETE_MISSING(") for flag in flags), flags)
        self.assertFalse(any(flag.startswith("NET_PROFIT_DOES_NOT_TIE") for flag in flags), flags)

    def test_bank_checks_do_not_use_generic_balance_sheet_or_pnl(self) -> None:
        facts = self._facts()
        row = {**self._row(), "metadata_xbrl_url_review_only": "https://example.invalid/_BANKING_"}
        flags, _, _ = review.checks(facts, row)
        self.assertFalse(any(flag.startswith("BALANCE_SHEET_") for flag in flags), flags)
        self.assertFalse(any(flag.startswith("PNL_") for flag in flags), flags)

    def test_owner_placeholder_requires_an_exact_nci_zero(self) -> None:
        nci = ET.Element("ProfitOrLossAttributableToNonControllingInterests")
        nci.text = "0"
        self.assertTrue(review.zero_owner_profit_placeholder("0", "100", nci))
        self.assertFalse(review.zero_owner_profit_placeholder("0", "100", None))
        nci.text = "1"
        self.assertFalse(review.zero_owner_profit_placeholder("0", "100", nci))


if __name__ == "__main__":
    unittest.main()
