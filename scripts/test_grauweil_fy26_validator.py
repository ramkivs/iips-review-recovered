"""Focused tests for grauweil_fy26_validator; uses only temporary fixtures."""

from __future__ import annotations

import csv
import hashlib
import io
import json
import sys
import tempfile
import unittest
import zipfile
from contextlib import redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import grauweil_fy26_validator as validator  # noqa: E402


class GrauweilValidatorTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)

    def tearDown(self) -> None:
        self.temp.cleanup()

    @staticmethod
    def _metric(
        revenue: float,
        pbt: float,
        pat: float,
        eps: float,
        equity: float,
        cfo: float,
        capex: float,
        fcf: float,
        ratio: float,
        adjusted_debt: float,
        opening_equity: float,
    ) -> dict:
        return {
            "revenue": revenue,
            "pbt": pbt,
            "pat": pat,
            "eps": eps,
            "equity": equity,
            "cfo": cfo,
            "capex": capex,
            "fcf": fcf,
            "net_debt_to_equity_adj": ratio,
            "adjusted_net_debt": adjusted_debt,
            "opening_equity": opening_equity,
        }

    def _fixture(self, *, empty: bool = False, quirks: list[str] | None = None) -> tuple[Path, Path]:
        source_bytes = b"temporary-pdf-source"
        source = self.root / "source.pdf"
        source.write_bytes(source_bytes)
        digest = hashlib.sha256(source_bytes).hexdigest()
        if empty:
            reconciliation = {
                "total_pages_with_owner_lines": 0,
                "entries": [],
                "status": "EMPTY_IN_DUMP",
            }
            summary = [{"page": 1, "owner_profit_equity_lines_count": 0, "has_owner_lines": False}]
            owner_status = "EMPTY_IN_DUMP"
            owner_pages = 0
        else:
            reconciliation = {
                "total_pages_with_owner_lines": 1,
                "entries": [{"page": 1, "lines": ["Profit for the period 15"]}],
                "status": "POPULATED",
            }
            summary = [{"page": 1, "owner_profit_equity_lines_count": 1, "has_owner_lines": True}]
            owner_status = "POPULATED"
            owner_pages = 1
        document = {
            **validator.EXPECTED_IDENTITY,
            "source_file": "source.pdf",
            "sha256": digest.upper(),
            "page_count": 1,
            "dumped_pages_count": 1,
            "owner_profit_equity_lines_reconciliation": reconciliation,
            "pages_summary": summary,
        }
        normalized = {
            "schema_version": "1.0.0",
            "documents": [document],
            "financial_metrics": {
                "unit": "INR_Lacs",
                "provenance_file": "source.pdf",
                "standalone": {
                    "FY26": self._metric(110, 20, 15, 1.5, 100, 30, 10, 20, -0.20, -20, 80),
                    "FY25": self._metric(100, 18, 14, 1.4, 80, 25, 5, 20, -0.25, -20, 70),
                },
                "consolidated": {
                    "FY26": self._metric(120, 22, 16, 1.6, 120, 35, 12, 23, -0.20, -24, 90),
                    "FY25": self._metric(110, 20, 15, 1.5, 90, 30, 8, 22, -0.25, -22.5, 75),
                },
                "known_quirks": quirks or [],
            },
        }
        normalized_path = self.root / "normalized.json"
        normalized_path.write_text(json.dumps(normalized), encoding="utf-8")
        csv_path = self.root / "documents.csv"
        with csv_path.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=validator.CSV_FIELDS)
            writer.writeheader()
            writer.writerow(
                {
                    **validator.EXPECTED_IDENTITY,
                    "source_file": "source.pdf",
                    "sha256": digest.upper(),
                    "page_count": 1,
                    "dumped_pages_count": 1,
                    "pages_with_owner_lines": owner_pages,
                    "owner_lines_status": owner_status,
                }
            )
        return normalized_path, csv_path

    def _run(self, normalized: Path, csv_path: Path, **kwargs):
        return validator.GrauweilValidator(
            normalized, csv_path, source_root=self.root, **kwargs
        ).run()

    def _patched_fixture(self) -> tuple[Path, Path]:
        normalized, csv_path = self._fixture()
        changed = json.loads(normalized.read_text())
        changed["schema_version"] = validator.PATCHED_SCHEMA_VERSION
        evidence = {
            "note": "Note 30 — Adjusted Net Debt",
            "source_file": "source.pdf",
            "page": 1,
            "original_source_file": "source.pdf",
            "original_page": 1,
            "ratio_decimal_places": validator.ADJUSTED_DEBT_RATIO_DECIMAL_PLACES,
        }
        changed["financial_metrics"][validator.ADJUSTED_DEBT_EVIDENCE_FIELD] = {
            scope: {fiscal_year: dict(evidence) for fiscal_year in validator.FISCAL_YEARS}
            for scope in validator.SCOPES
        }
        normalized.write_text(json.dumps(changed), encoding="utf-8")
        return normalized, csv_path

    @staticmethod
    def _codes(report: dict, code: str) -> list[dict]:
        return [item for item in report["findings"] if item["code"] == code]

    def test_sha256_mismatch_is_rejected(self) -> None:
        normalized, csv_path = self._fixture()
        (self.root / "source.pdf").write_bytes(b"tampered-source")
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(self._codes(report, "SHA256_MISMATCH"))
        self.assertEqual(report["provenance"][0]["status"], "MISMATCH")

    def test_empty_owner_lines_fail_closed(self) -> None:
        normalized, csv_path = self._fixture(empty=True)
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(self._codes(report, "EMPTY_OWNER_LINES"))

    def test_empty_owner_lines_override_requires_documented_reason(self) -> None:
        normalized, csv_path = self._fixture(empty=True)
        blank = self._run(
            normalized, csv_path, allow_empty_owner_lines=True, override_reason="  "
        )
        self.assertEqual(blank["status"], "FAIL")
        self.assertTrue(self._codes(blank, "OVERRIDE_REASON_REQUIRED"))
        allowed = self._run(
            normalized,
            csv_path,
            allow_empty_owner_lines=True,
            override_reason="Test-only review of the empty corrigendum dump",
        )
        self.assertFalse(self._codes(allowed, "EMPTY_OWNER_LINES"))
        self.assertTrue(self._codes(allowed, "EMPTY_OWNER_LINES_OVERRIDDEN"))
        self.assertEqual(allowed["status"], "PASS_WITH_WARNINGS")

    def test_exact_fcf_and_yoy_deltas_and_mismatch_detection(self) -> None:
        normalized, csv_path = self._fixture()
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "PASS")
        standalone = report["financial_bridges"]["scopes"]["standalone"]
        self.assertEqual(standalone["FY26"]["values"]["fcf_recomputed"], "20")
        self.assertEqual(standalone["FY25"]["values"]["fcf_recomputed"], "20")
        self.assertEqual(report["financial_bridges"]["yoy_delta"]["standalone"]["revenue"], "10")
        self.assertEqual(report["financial_bridges"]["yoy_delta"]["standalone"]["fcf"], "0")
        self.assertFalse(self._codes(report, "RECONCILIATION_MISMATCH"))

        changed = json.loads(normalized.read_text())
        changed["financial_metrics"]["standalone"]["FY26"]["cfo"] = 31
        changed["financial_metrics"]["standalone"]["yoy_delta"] = {"revenue": 999}
        normalized.write_text(json.dumps(changed))
        mismatch = self._run(normalized, csv_path)
        self.assertEqual(mismatch["status"], "FAIL")
        self.assertTrue(self._codes(mismatch, "RECONCILIATION_MISMATCH"))
        fcf_flags = [
            item for item in self._codes(mismatch, "RECONCILIATION_MISMATCH")
            if item.get("field") == "fcf"
        ]
        self.assertEqual(fcf_flags[0]["delta"], "-1")

    def test_missing_inputs_are_not_filled(self) -> None:
        normalized, csv_path = self._fixture()
        changed = json.loads(normalized.read_text())
        for scope in ("standalone", "consolidated"):
            for fiscal_year in ("FY26", "FY25"):
                changed["financial_metrics"][scope][fiscal_year].pop("adjusted_net_debt")
        changed["financial_metrics"]["standalone"]["FY25"].pop("opening_equity")
        normalized.write_text(json.dumps(changed))
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(self._codes(report, "MISSING_FIELD"))
        values = report["financial_bridges"]["scopes"]["standalone"]["FY25"]["values"]
        self.assertIsNone(values["avg_equity"])
        self.assertIsNone(values["avg_roe"])
        self.assertIsNone(values["adjusted_net_debt"])

    def test_patched_adjusted_debt_evidence_is_valid_and_uses_printed_ratio_precision(self) -> None:
        normalized, csv_path = self._patched_fixture()
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "PASS")
        self.assertEqual(report["input_schema_version"], validator.PATCHED_SCHEMA_VERSION)
        self.assertFalse(self._codes(report, "SCHEMA_ERROR"))
        self.assertFalse(self._codes(report, "RECONCILIATION_MISMATCH"))
        evidence = report["adjusted_net_debt_evidence"]["standalone"]["FY26"]
        self.assertEqual(evidence["note"], "Note 30 — Adjusted Net Debt")
        self.assertEqual(evidence["page"], 1)
        values = report["financial_bridges"]["scopes"]["standalone"]["FY26"]["values"]
        self.assertEqual(values["adjusted_net_debt"], "-20")
        self.assertEqual(values["adjusted_net_debt_to_equity_recomputed"], "-0.200000")

    def test_note_30_printed_ratio_rounding_is_not_a_mismatch(self) -> None:
        normalized, csv_path = self._patched_fixture()
        changed = json.loads(normalized.read_text())
        metric = changed["financial_metrics"]["standalone"]["FY26"]
        metric["adjusted_net_debt"] = -25021.69
        metric["equity"] = 108152.04
        metric["net_debt_to_equity_adj"] = -0.23
        normalized.write_text(json.dumps(changed), encoding="utf-8")
        report = self._run(normalized, csv_path)
        self.assertFalse(self._codes(report, "RECONCILIATION_MISMATCH"))
        values = report["financial_bridges"]["scopes"]["standalone"]["FY26"]["values"]
        self.assertEqual(values["adjusted_net_debt_to_equity_recomputed"], "-0.231357")
        self.assertEqual(values["adjusted_net_debt_to_equity"], "-0.230000")

    def test_v1_1_does_not_round_unsupported_supplied_ratio_precision_away(self) -> None:
        normalized, csv_path = self._patched_fixture()
        changed = json.loads(normalized.read_text())
        metric = changed["financial_metrics"]["standalone"]["FY26"]
        metric["adjusted_net_debt"] = -25021.69
        metric["equity"] = 108152.04
        metric["net_debt_to_equity_adj"] = -0.234
        normalized.write_text(json.dumps(changed), encoding="utf-8")
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(
            any(
                item["code"] == "RECONCILIATION_MISMATCH"
                and item.get("field") == "net_debt_to_equity_adj"
                for item in report["findings"]
            )
        )

    def test_v1_1_adjusted_debt_requires_evidence(self) -> None:
        normalized, csv_path = self._patched_fixture()
        changed = json.loads(normalized.read_text())
        del changed["financial_metrics"][validator.ADJUSTED_DEBT_EVIDENCE_FIELD]["standalone"]["FY26"]
        normalized.write_text(json.dumps(changed), encoding="utf-8")
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(
            any(
                item["code"] == "SCHEMA_ERROR"
                and item["path"].endswith("adjusted_net_debt_evidence.standalone.FY26")
                for item in report["findings"]
            )
        )

    def test_patched_evidence_rejects_bad_pages_and_looser_ratio_precision(self) -> None:
        normalized, csv_path = self._patched_fixture()
        changed = json.loads(normalized.read_text())
        evidence = changed["financial_metrics"][validator.ADJUSTED_DEBT_EVIDENCE_FIELD]
        evidence["standalone"]["FY26"]["page"] = 2
        evidence["standalone"]["FY26"]["ratio_decimal_places"] = 1
        normalized.write_text(json.dumps(changed), encoding="utf-8")
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "FAIL")
        paths = {item["path"] for item in self._codes(report, "SCHEMA_ERROR")}
        self.assertIn(
            "financial_metrics.adjusted_net_debt_evidence.standalone.FY26.page", paths
        )
        self.assertIn(
            "financial_metrics.adjusted_net_debt_evidence.standalone.FY26.ratio_decimal_places",
            paths,
        )

    def test_v1_0_does_not_accept_unknown_provenance_fields(self) -> None:
        normalized, csv_path = self._fixture()
        changed = json.loads(normalized.read_text())
        changed["financial_metrics"][validator.ADJUSTED_DEBT_EVIDENCE_FIELD] = {}
        normalized.write_text(json.dumps(changed), encoding="utf-8")
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(
            any(
                item["code"] == "SCHEMA_ERROR"
                and item["path"] == "financial_metrics"
                and "adjusted_net_debt_evidence" in item["message"]
                for item in report["findings"]
            )
        )

    def test_known_filing_quirks_are_non_blocking_warnings(self) -> None:
        quirks = [
            "Reg. 47 newspaper OCR PDF has cross-column bleed from unrelated notices",
            "2026-05-26 filing Consolidated Cash Flow header on p.24 is labeled Unaudited",
            "Consolidated SOCE p.179 (AR p.199) prints FY25 label next to FY26 PAT 16402.58",
            "Standalone Note 29 tax reconciliation (5194.45) vs P&L face (5182.68) differs by 11.77 (OCI tax)",
        ]
        normalized, csv_path = self._fixture(quirks=quirks)
        report = self._run(normalized, csv_path)
        expected = {
            "WARNING_REG_47_OCR_BLEED",
            "WARNING_CONSOLIDATED_CASH_FLOW_UNAUDITED_P24",
            "WARNING_CONSOLIDATED_SOCE_P179_LABEL",
            "WARNING_NOTE_29_PNL_OCI_TAX_DELTA",
        }
        self.assertEqual({item["code"] for item in report["findings"] if item["severity"] == "WARNING"}, expected)
        self.assertTrue(all(not item["blocking"] for item in report["findings"] if item["severity"] == "WARNING"))
        self.assertEqual(report["status"], "PASS_WITH_WARNINGS")

    def test_fy26_average_equity_uses_prior_close_without_estimating_fy25(self) -> None:
        normalized, csv_path = self._fixture()
        changed = json.loads(normalized.read_text())
        for scope in ("standalone", "consolidated"):
            for fiscal_year in ("FY26", "FY25"):
                changed["financial_metrics"][scope][fiscal_year].pop("opening_equity")
        normalized.write_text(json.dumps(changed))
        report = self._run(normalized, csv_path)
        standalone = report["financial_bridges"]["scopes"]["standalone"]
        self.assertEqual(standalone["FY26"]["values"]["avg_equity_recomputed"], "90")
        self.assertEqual(standalone["FY26"]["values"]["avg_roe_recomputed"], "0.166667")
        self.assertIsNone(standalone["FY25"]["values"]["avg_equity"])
        self.assertIsNone(standalone["FY25"]["values"]["avg_roe"])

    def test_nested_schema_fields_are_strict(self) -> None:
        normalized, csv_path = self._fixture()
        changed = json.loads(normalized.read_text())
        changed["documents"][0]["pages_summary"][0]["unexpected"] = True
        normalized.write_text(json.dumps(changed))
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(
            any(
                item["code"] == "SCHEMA_ERROR"
                and item["path"].endswith("pages_summary[0]")
                for item in report["findings"]
            )
        )

    def test_malformed_hash_fails_closed_without_crashing(self) -> None:
        normalized, csv_path = self._fixture()
        changed = json.loads(normalized.read_text())
        changed["documents"][0]["sha256"] = 123
        normalized.write_text(json.dumps(changed))
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "FAIL")
        self.assertEqual(report["provenance"][0]["status"], "REFUSED")
        self.assertTrue(self._codes(report, "SOURCE_HASH_INVALID"))

    def test_cli_override_requires_explicit_flag_and_reason(self) -> None:
        normalized, csv_path = self._fixture(empty=True)
        output = self.root / "cli-report.json"
        base = [
            "--normalized", str(normalized),
            "--documents-csv", str(csv_path),
            "--source-root", str(self.root),
            "--output", str(output),
        ]
        with redirect_stdout(io.StringIO()):
            allowed_rc = validator.main(
                base + ["--allow-empty-owner-lines", "Temporary fixture review reason"]
            )
        self.assertEqual(allowed_rc, 0)
        allowed = json.loads(output.read_text())
        self.assertEqual(allowed["status"], "PASS_WITH_WARNINGS")
        self.assertTrue(allowed["override"]["enabled"])
        self.assertEqual(allowed["override"]["reason"], "Temporary fixture review reason")

        with redirect_stdout(io.StringIO()):
            missing_reason_rc = validator.main(base + ["--allow-empty-owner-lines"])
        self.assertEqual(missing_reason_rc, 1)
        missing_reason = json.loads(output.read_text())
        self.assertEqual(missing_reason["status"], "FAIL")
        self.assertTrue(self._codes(missing_reason, "OVERRIDE_REASON_REQUIRED"))

    def test_zip_member_hash_is_verified(self) -> None:
        source_bytes = b"zip-member-pdf"
        digest = hashlib.sha256(source_bytes).hexdigest()
        archive_path = self.root / "source.zip.txt"
        with zipfile.ZipFile(archive_path, "w") as archive:
            archive.writestr("source.pdf", source_bytes)
        normalized, csv_path = self._fixture()
        # Replace the direct source with an archive-only fixture while keeping
        # the same manifest and CSV schema.
        (self.root / "source.pdf").unlink()
        normalized_data = json.loads(normalized.read_text())
        normalized_data["documents"][0]["sha256"] = digest.upper()
        normalized_data["financial_metrics"]["provenance_file"] = "source.pdf"
        normalized.write_text(json.dumps(normalized_data))
        with csv_path.open(newline="", encoding="utf-8") as handle:
            rows = list(csv.DictReader(handle))
        rows[0]["sha256"] = digest.upper()
        with csv_path.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=validator.CSV_FIELDS)
            writer.writeheader()
            writer.writerows(rows)
        report = self._run(normalized, csv_path)
        self.assertEqual(report["provenance"][0]["status"], "VERIFIED")
        self.assertEqual(report["provenance"][0]["member"], "source.pdf")
        self.assertFalse(self._codes(report, "SHA256_MISMATCH"))

    def test_csv_json_disagreement_is_rejected(self) -> None:
        normalized, csv_path = self._fixture()
        with csv_path.open(newline="", encoding="utf-8") as handle:
            rows = list(csv.DictReader(handle))
        rows[0]["page_count"] = "2"
        with csv_path.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=validator.CSV_FIELDS)
            writer.writeheader()
            writer.writerows(rows)
        report = self._run(normalized, csv_path)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(self._codes(report, "CSV_RECONCILIATION_MISMATCH"))


if __name__ == "__main__":
    unittest.main()
