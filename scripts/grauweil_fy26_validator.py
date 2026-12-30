#!/usr/bin/env python3
"""Strict, offline validation for the supplied Grauer & Weil FY26 review inputs.

The validator reads but never writes the normalized JSON, reconciled CSV, PDFs,
or ZIP archives.  It returns a JSON report and exits non-zero when any blocking
finding is present.  Financial formulas are explicit; missing inputs are never
replaced with zero, estimates, or values inferred from a supplied ratio.

Examples:
  python scripts/grauweil_fy26_validator.py \
    --normalized /tmp/arena-coding-uploads/grauweil_fy26_normalized.json \
    --documents-csv /tmp/arena-coding-uploads/grauweil_fy26_documents_reconciled.csv \
    --source-root /tmp/arena-coding-uploads \
    --output outputs/iid-grauweil-fy26-validation-2026-12-26/validation-report.json

ALLOW_EMPTY_OWNER_LINES is deliberately not enabled by default.  It can be
enabled only with a non-empty reason, either with:
  --allow-empty-owner-lines "documented reason"
or with ALLOW_EMPTY_OWNER_LINES=1 and ALLOW_EMPTY_OWNER_LINES_REASON="reason".
The report records the flag and reason whenever an override is used.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import re
import sys
import zipfile
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP, getcontext
from pathlib import Path
from typing import Any

getcontext().prec = 40

EXPECTED_IDENTITY = {
    "issuer": "Grauer & Weil (India) Limited",
    "bse_scrip": "505710",
    "cin": "L74999MH1957PLC010975",
}
SCHEMA_VERSION = "1.0.0"
PATCHED_SCHEMA_VERSION = "1.1"
SUPPORTED_SCHEMA_VERSIONS = {SCHEMA_VERSION, PATCHED_SCHEMA_VERSION}
UNIT = "INR_Lacs"
SCOPES = ("standalone", "consolidated")
FISCAL_YEARS = ("FY26", "FY25")
BASE_FIELDS = (
    "revenue",
    "pbt",
    "pat",
    "eps",
    "equity",
    "cfo",
    "capex",
    "fcf",
    "net_debt_to_equity_adj",
)
OPTIONAL_NUMERIC_FIELDS = (
    "opening_equity",
    "adjusted_net_debt",
    "avg_equity",
    "avg_roe",
    "end_roe",
)
RATIO_FIELDS = {"avg_roe", "end_roe", "adjusted_net_debt_to_equity"}
RATIO_QUANTUM = Decimal("0.000001")
# Note 30 prints adjusted net debt / equity to two decimal places.  A v1.1
# evidence record may not declare a looser precision to hide a mismatch.
ADJUSTED_DEBT_RATIO_QUANTUM = Decimal("0.01")
ADJUSTED_DEBT_RATIO_DECIMAL_PLACES = 2
ADJUSTED_DEBT_EVIDENCE_FIELD = "adjusted_net_debt_evidence"
ADJUSTED_DEBT_EVIDENCE_FIELDS = {
    "note",
    "source_file",
    "page",
    "original_source_file",
    "original_page",
    "ratio_decimal_places",
}
SHA256_RE = re.compile(r"^[0-9a-fA-F]{64}$")
INTEGER_RE = re.compile(r"^(0|[1-9][0-9]*)$")
ROOT_FIELDS = {"schema_version", "documents", "financial_metrics"}
DOCUMENT_FIELDS = {
    "issuer",
    "bse_scrip",
    "cin",
    "source_file",
    "sha256",
    "page_count",
    "dumped_pages_count",
    "owner_profit_equity_lines_reconciliation",
    "pages_summary",
}
CSV_FIELDS = [
    "issuer",
    "bse_scrip",
    "cin",
    "source_file",
    "sha256",
    "page_count",
    "dumped_pages_count",
    "pages_with_owner_lines",
    "owner_lines_status",
]
OWNER_RECONCILIATION_FIELDS = {
    "total_pages_with_owner_lines",
    "entries",
    "status",
}
OWNER_ENTRY_FIELDS = {"page", "lines"}
PAGE_SUMMARY_FIELDS = {
    "page",
    "owner_profit_equity_lines_count",
    "has_owner_lines",
}
METRICS_ROOT_FIELDS = {
    "unit",
    "provenance_file",
    "standalone",
    "consolidated",
    "known_quirks",
    "consolidated_minus_standalone",
}
SCOPE_FIELDS = {"FY26", "FY25", "yoy_delta"}
METRIC_FIELDS = set(BASE_FIELDS) | set(OPTIONAL_NUMERIC_FIELDS)


def _reject_constant(value: str) -> None:
    raise ValueError(f"non-finite JSON number: {value}")


def _object_without_duplicates(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def load_json(path: Path) -> Any:
    """Load JSON without binary floating-point coercion or duplicate keys."""
    with Path(path).open(encoding="utf-8") as handle:
        return json.load(
            handle,
            parse_float=Decimal,
            parse_constant=_reject_constant,
            object_pairs_hook=_object_without_duplicates,
        )


def jsonable(value: Any) -> Any:
    """Convert Decimals to lossless strings for the JSON report."""
    if isinstance(value, Decimal):
        return format(value, "f")
    if isinstance(value, Path):
        return str(value)
    if isinstance(value, dict):
        return {str(key): jsonable(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [jsonable(item) for item in value]
    return value


def decimal_text(value: Decimal | None) -> str | None:
    if value is None:
        return None
    return format(value, "f")


def ratio_text(value: Decimal | None) -> str | None:
    if value is None:
        return None
    return format(value.quantize(RATIO_QUANTUM, rounding=ROUND_HALF_UP), "f")


def ratio_equal(
    left: Decimal, right: Decimal, quantum: Decimal = RATIO_QUANTUM
) -> bool:
    return left.quantize(quantum, rounding=ROUND_HALF_UP) == right.quantize(
        quantum, rounding=ROUND_HALF_UP
    )


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _is_int(value: Any) -> bool:
    return type(value) is int


def _is_nonempty_string(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _as_decimal(value: Any) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, (int, float, Decimal)):
        raise ValueError("expected a JSON number")
    try:
        result = value if isinstance(value, Decimal) else Decimal(str(value))
    except (InvalidOperation, ValueError) as exc:
        raise ValueError("invalid decimal") from exc
    if not result.is_finite():
        raise ValueError("non-finite decimal")
    return result


class Findings:
    """Collect blocking errors and non-blocking warnings without losing detail."""

    def __init__(self) -> None:
        self.items: list[dict[str, Any]] = []
        self._missing_keys: set[tuple[str, str]] = set()

    def add(
        self,
        code: str,
        severity: str,
        path: str,
        message: str,
        *,
        blocking: bool | None = None,
        **details: Any,
    ) -> None:
        if blocking is None:
            blocking = severity == "ERROR"
        item = {
            "code": code,
            "severity": severity,
            "blocking": bool(blocking),
            "path": path,
            "message": message,
        }
        item.update({key: value for key, value in details.items() if value is not None})
        self.items.append(item)

    def error(self, code: str, path: str, message: str, **details: Any) -> None:
        self.add(code, "ERROR", path, message, blocking=True, **details)

    def warning(self, code: str, path: str, message: str, **details: Any) -> None:
        self.add(code, "WARNING", path, message, blocking=False, **details)

    def info(self, code: str, path: str, message: str, **details: Any) -> None:
        self.add(code, "INFO", path, message, blocking=False, **details)

    def missing(self, path: str, field: str, message: str) -> None:
        key = (path, field)
        if key in self._missing_keys:
            return
        self._missing_keys.add(key)
        self.error("MISSING_FIELD", path, message, field=field)

    def mismatch(
        self,
        path: str,
        field: str,
        expected: Decimal,
        actual: Decimal,
        message: str = "reconciled value differs from the exact recomputation",
    ) -> None:
        self.error(
            "RECONCILIATION_MISMATCH",
            path,
            message,
            field=field,
            expected=decimal_text(expected),
            actual=decimal_text(actual),
            delta=decimal_text(actual - expected),
            delta_direction="actual - expected",
        )

    @property
    def failed(self) -> bool:
        return any(item["severity"] == "ERROR" and item["blocking"] for item in self.items)

    @property
    def status(self) -> str:
        if self.failed:
            return "FAIL"
        if any(item["severity"] == "WARNING" for item in self.items):
            return "PASS_WITH_WARNINGS"
        return "PASS"


class GrauweilValidator:
    def __init__(
        self,
        normalized_path: str | Path,
        documents_csv_path: str | Path,
        *,
        source_root: str | Path = ".",
        source_map_path: str | Path | None = None,
        allow_empty_owner_lines: bool = False,
        override_reason: str | None = None,
    ) -> None:
        self.normalized_path = Path(normalized_path).resolve()
        self.documents_csv_path = Path(documents_csv_path).resolve()
        self.source_root = Path(source_root).resolve()
        self.source_map_path = Path(source_map_path).resolve() if source_map_path else None
        self.allow_empty_owner_lines = allow_empty_owner_lines
        self.override_reason = override_reason
        self.findings = Findings()
        self.normalized: dict[str, Any] = {}
        self.schema_version = SCHEMA_VERSION
        self.adjusted_debt_evidence: dict[str, dict[str, dict[str, Any]]] = {
            scope: {} for scope in SCOPES
        }
        self.documents: list[dict[str, Any]] = []
        self.doc_by_name: dict[str, dict[str, Any]] = {}
        self.metrics: dict[str, Any] = {}
        self.metric_values: dict[str, dict[str, dict[str, Decimal | None]]] = {
            scope: {} for scope in SCOPES
        }
        self.provenance: list[dict[str, Any]] = []
        self.csv_reconciliation: dict[str, Any] = {"status": "NOT_RUN", "rows": 0}
        self.bridges: dict[str, dict[str, Any]] = {scope: {} for scope in SCOPES}
        self.raw_bridges: dict[str, dict[str, dict[str, Decimal | None]]] = {
            scope: {} for scope in SCOPES
        }
        self.yoy: dict[str, dict[str, Decimal | None]] = {scope: {} for scope in SCOPES}
        self.scope_deltas: dict[str, dict[str, Decimal | None]] = {}
        self.source_map: dict[str, dict[str, Any]] = {}

    def run(self) -> dict[str, Any]:
        self._check_override_reason()
        try:
            loaded = load_json(self.normalized_path)
            if not isinstance(loaded, dict):
                raise ValueError("normalized JSON root must be an object")
            self.normalized = loaded
        except (OSError, ValueError, json.JSONDecodeError) as exc:
            self.findings.error(
                "INPUT_JSON_INVALID", str(self.normalized_path), str(exc)
            )
            return self._report()

        self._validate_root()
        self.documents = self.normalized.get("documents", [])
        if isinstance(self.documents, list):
            self._validate_documents()
        else:
            self.documents = []
        self.metrics = self.normalized.get("financial_metrics", {})
        if isinstance(self.metrics, dict):
            self._validate_metrics_schema()
        else:
            self.findings.error(
                "SCHEMA_ERROR", "financial_metrics", "must be an object"
            )
            self.metrics = {}
        self._validate_csv()
        self._validate_provenance()
        self._validate_owner_gate()
        self._validate_known_quirks()
        self._compute_bridges()
        return self._report()

    def _check_override_reason(self) -> None:
        if self.override_reason and not self.allow_empty_owner_lines:
            self.findings.error(
                "OVERRIDE_REASON_WITHOUT_FLAG",
                "ALLOW_EMPTY_OWNER_LINES",
                "a reason was supplied without the explicit override flag",
            )
        if self.allow_empty_owner_lines and not (self.override_reason or "").strip():
            self.findings.error(
                "OVERRIDE_REASON_REQUIRED",
                "ALLOW_EMPTY_OWNER_LINES",
                "the override flag requires a non-empty reason",
            )

    def _validate_root(self) -> None:
        unknown = set(self.normalized) - ROOT_FIELDS
        if unknown:
            self.findings.error(
                "SCHEMA_ERROR", "", f"unknown normalized root fields: {sorted(unknown)}"
            )
        for field in ROOT_FIELDS:
            if field not in self.normalized:
                self.findings.error("SCHEMA_ERROR", field, "required root field is missing")
        input_schema = self.normalized.get("schema_version")
        if input_schema not in SUPPORTED_SCHEMA_VERSIONS:
            self.findings.error(
                "SCHEMA_ERROR",
                "schema_version",
                f"expected {SCHEMA_VERSION} or {PATCHED_SCHEMA_VERSION}",
                actual=input_schema,
            )
        else:
            self.schema_version = input_schema
        if not isinstance(self.normalized.get("documents"), list):
            self.findings.error("SCHEMA_ERROR", "documents", "must be an array")
        if not self.normalized.get("documents"):
            self.findings.error("SCHEMA_ERROR", "documents", "must not be empty")

    def _validate_documents(self) -> None:
        for index, document in enumerate(self.documents):
            path = f"documents[{index}]"
            if not isinstance(document, dict):
                self.findings.error("SCHEMA_ERROR", path, "document must be an object")
                continue
            unknown = set(document) - DOCUMENT_FIELDS
            if unknown:
                self.findings.error(
                    "SCHEMA_ERROR", path, f"unknown document fields: {sorted(unknown)}"
                )
            for field in DOCUMENT_FIELDS:
                if field not in document:
                    self.findings.error("SCHEMA_ERROR", f"{path}.{field}", "required field is missing")
            for field, expected in EXPECTED_IDENTITY.items():
                if document.get(field) != expected:
                    self.findings.error(
                        "SCHEMA_ERROR",
                        f"{path}.{field}",
                        f"expected {expected}",
                        actual=document.get(field),
                    )
            source_file = document.get("source_file")
            if not _is_nonempty_string(source_file) or Path(source_file).name != source_file:
                self.findings.error(
                    "SCHEMA_ERROR", f"{path}.source_file", "must be a non-empty basename"
                )
            elif source_file in self.doc_by_name:
                self.findings.error(
                    "SCHEMA_ERROR", f"{path}.source_file", "duplicate source_file"
                )
            else:
                self.doc_by_name[source_file] = document
            declared_hash = document.get("sha256")
            if not isinstance(declared_hash, str) or not SHA256_RE.fullmatch(declared_hash):
                self.findings.error(
                    "SCHEMA_ERROR", f"{path}.sha256", "must be a 64-character SHA-256 hex digest"
                )
            page_count = document.get("page_count")
            dumped_count = document.get("dumped_pages_count")
            if not _is_int(page_count) or page_count < 0:
                self.findings.error(
                    "SCHEMA_ERROR", f"{path}.page_count", "must be a non-negative integer"
                )
            if not _is_int(dumped_count) or dumped_count < 0:
                self.findings.error(
                    "SCHEMA_ERROR",
                    f"{path}.dumped_pages_count",
                    "must be a non-negative integer",
                )
            if _is_int(page_count) and _is_int(dumped_count) and dumped_count > page_count:
                self.findings.error(
                    "SCHEMA_ERROR",
                    f"{path}.dumped_pages_count",
                    "cannot exceed page_count",
                )
            self._validate_owner_reconciliation(document, path)
            self._validate_pages_summary(document, path)

    def _validate_owner_reconciliation(self, document: dict[str, Any], path: str) -> None:
        reconciliation = document.get("owner_profit_equity_lines_reconciliation")
        owner_path = f"{path}.owner_profit_equity_lines_reconciliation"
        if not isinstance(reconciliation, dict):
            self.findings.error("SCHEMA_ERROR", owner_path, "must be an object")
            return
        unknown = set(reconciliation) - OWNER_RECONCILIATION_FIELDS
        if unknown:
            self.findings.error(
                "SCHEMA_ERROR", owner_path, f"unknown fields: {sorted(unknown)}"
            )
        required = OWNER_RECONCILIATION_FIELDS
        for field in sorted(required):
            if field not in reconciliation:
                self.findings.error("SCHEMA_ERROR", f"{owner_path}.{field}", "required field is missing")
        status = reconciliation.get("status")
        if status not in {"EMPTY_IN_DUMP", "POPULATED"}:
            self.findings.error(
                "SCHEMA_ERROR", f"{owner_path}.status", "unsupported status", actual=status
            )
        entries = reconciliation.get("entries")
        total = reconciliation.get("total_pages_with_owner_lines")
        if not isinstance(entries, list):
            self.findings.error("SCHEMA_ERROR", f"{owner_path}.entries", "must be an array")
            entries = []
        if not _is_int(total) or total < 0:
            self.findings.error(
                "SCHEMA_ERROR",
                f"{owner_path}.total_pages_with_owner_lines",
                "must be a non-negative integer",
            )
            total = -1
        if status == "EMPTY_IN_DUMP" and (entries or total != 0):
            self.findings.error(
                "SCHEMA_ERROR",
                owner_path,
                "EMPTY_IN_DUMP requires zero pages and no entries",
            )
        if status == "POPULATED" and (not entries or total <= 0):
            self.findings.error(
                "SCHEMA_ERROR", owner_path, "POPULATED requires entries and a positive page count"
            )
        if total >= 0 and total != len(entries):
            self.findings.error(
                "SCHEMA_ERROR",
                f"{owner_path}.total_pages_with_owner_lines",
                "must equal the number of entries",
            )
        entry_pages: set[int] = set()
        for entry_index, entry in enumerate(entries):
            entry_path = f"{owner_path}.entries[{entry_index}]"
            if not isinstance(entry, dict):
                self.findings.error("SCHEMA_ERROR", entry_path, "must be an object")
                continue
            unknown_entry = set(entry) - OWNER_ENTRY_FIELDS
            if unknown_entry:
                self.findings.error(
                    "SCHEMA_ERROR", entry_path, f"unknown fields: {sorted(unknown_entry)}"
                )
            if not _is_int(entry.get("page")):
                self.findings.error("SCHEMA_ERROR", entry_path, "must contain an integer page")
                continue
            page = entry["page"]
            if page in entry_pages:
                self.findings.error("SCHEMA_ERROR", entry_path, "duplicate entry page")
            entry_pages.add(page)
            lines = entry.get("lines")
            if not isinstance(lines, list) or not lines or not all(
                _is_nonempty_string(line) for line in lines
            ):
                self.findings.error(
                    "SCHEMA_ERROR", f"{entry_path}.lines", "must be a non-empty string array"
                )
        summaries = document.get("pages_summary")
        if isinstance(summaries, list):
            marked_pages = {
                summary.get("page")
                for summary in summaries
                if isinstance(summary, dict) and summary.get("has_owner_lines") is True
            }
            if entry_pages != marked_pages:
                self.findings.error(
                    "SCHEMA_ERROR",
                    owner_path,
                    "entry pages must exactly match pages marked has_owner_lines",
                )
            if total >= 0 and total != len(marked_pages):
                self.findings.error(
                    "SCHEMA_ERROR",
                    f"{owner_path}.total_pages_with_owner_lines",
                    "must equal the number of pages marked has_owner_lines",
                )

    def _validate_pages_summary(self, document: dict[str, Any], path: str) -> None:
        summaries = document.get("pages_summary")
        summary_path = f"{path}.pages_summary"
        if not isinstance(summaries, list):
            self.findings.error("SCHEMA_ERROR", summary_path, "must be an array")
            return
        dumped_count = document.get("dumped_pages_count")
        if _is_int(dumped_count) and len(summaries) != dumped_count:
            self.findings.error(
                "SCHEMA_ERROR", summary_path, "length must equal dumped_pages_count"
            )
        seen: set[int] = set()
        reconciliation = document.get("owner_profit_equity_lines_reconciliation") or {}
        entries = reconciliation.get("entries") if isinstance(reconciliation, dict) else []
        entries_by_page = {
            entry.get("page"): entry
            for entry in entries
            if isinstance(entry, dict) and _is_int(entry.get("page"))
        } if isinstance(entries, list) else {}
        for index, summary in enumerate(summaries):
            item_path = f"{summary_path}[{index}]"
            if not isinstance(summary, dict):
                self.findings.error("SCHEMA_ERROR", item_path, "must be an object")
                continue
            unknown_summary = set(summary) - PAGE_SUMMARY_FIELDS
            if unknown_summary:
                self.findings.error(
                    "SCHEMA_ERROR", item_path, f"unknown fields: {sorted(unknown_summary)}"
                )
            for field in ("page", "owner_profit_equity_lines_count", "has_owner_lines"):
                if field not in summary:
                    self.findings.error("SCHEMA_ERROR", f"{item_path}.{field}", "required field is missing")
            page = summary.get("page")
            count = summary.get("owner_profit_equity_lines_count")
            has_lines = summary.get("has_owner_lines")
            if not _is_int(page) or page <= 0:
                self.findings.error("SCHEMA_ERROR", f"{item_path}.page", "must be a positive integer")
            elif page in seen:
                self.findings.error("SCHEMA_ERROR", f"{item_path}.page", "duplicate page")
            else:
                seen.add(page)
            if not _is_int(count) or count < 0:
                self.findings.error(
                    "SCHEMA_ERROR", f"{item_path}.owner_profit_equity_lines_count", "must be non-negative"
                )
            if not isinstance(has_lines, bool):
                self.findings.error("SCHEMA_ERROR", f"{item_path}.has_owner_lines", "must be boolean")
            if _is_int(count) and isinstance(has_lines, bool) and has_lines != (count > 0):
                self.findings.error(
                    "SCHEMA_ERROR", item_path, "has_owner_lines must agree with the line count"
                )
            entry = entries_by_page.get(page)
            if entry is not None:
                lines = entry.get("lines")
                if _is_int(count) and isinstance(lines, list) and count != len(lines):
                    self.findings.error(
                        "SCHEMA_ERROR", item_path, "line count does not match the owner entry"
                    )
                if has_lines is not True:
                    self.findings.error(
                        "SCHEMA_ERROR", item_path, "owner entry page must be marked has_owner_lines"
                    )
            elif has_lines is True:
                self.findings.error(
                    "SCHEMA_ERROR", item_path, "marked page has no owner entry"
                )

    def _validate_metrics_schema(self) -> None:
        metrics = self.metrics
        allowed_root_fields = set(METRICS_ROOT_FIELDS)
        if self.schema_version == PATCHED_SCHEMA_VERSION:
            allowed_root_fields.add(ADJUSTED_DEBT_EVIDENCE_FIELD)
        unknown = set(metrics) - allowed_root_fields
        if unknown:
            self.findings.error(
                "SCHEMA_ERROR", "financial_metrics", f"unknown fields: {sorted(unknown)}"
            )
        for field in METRICS_ROOT_FIELDS - {"consolidated_minus_standalone"}:
            if field not in metrics:
                self.findings.error("SCHEMA_ERROR", f"financial_metrics.{field}", "required field is missing")
        if metrics.get("unit") != UNIT:
            self.findings.error(
                "SCHEMA_ERROR", "financial_metrics.unit", f"expected {UNIT}", actual=metrics.get("unit")
            )
        provenance_file = metrics.get("provenance_file")
        if not _is_nonempty_string(provenance_file) or provenance_file not in self.doc_by_name:
            self.findings.error(
                "SCHEMA_ERROR",
                "financial_metrics.provenance_file",
                "must name a document in the normalized manifest",
                actual=provenance_file,
            )
        quirks = metrics.get("known_quirks")
        if not isinstance(quirks, list) or not all(isinstance(item, str) for item in quirks):
            self.findings.error(
                "SCHEMA_ERROR", "financial_metrics.known_quirks", "must be a string array"
            )
        for scope in SCOPES:
            scope_data = metrics.get(scope)
            scope_path = f"financial_metrics.{scope}"
            if not isinstance(scope_data, dict):
                self.findings.error("SCHEMA_ERROR", scope_path, "must be an object")
                continue
            unknown_scope = set(scope_data) - SCOPE_FIELDS
            if unknown_scope:
                self.findings.error(
                    "SCHEMA_ERROR", scope_path, f"unknown scope fields: {sorted(unknown_scope)}"
                )
            supplied_yoy = scope_data.get("yoy_delta", {})
            if not isinstance(supplied_yoy, dict):
                self.findings.error("SCHEMA_ERROR", f"{scope_path}.yoy_delta", "must be an object")
            for fiscal_year in FISCAL_YEARS:
                year_path = f"{scope_path}.{fiscal_year}"
                record = scope_data.get(fiscal_year)
                if not isinstance(record, dict):
                    self.findings.missing(year_path, fiscal_year, "required fiscal-year record is missing")
                    self.metric_values[scope][fiscal_year] = {field: None for field in BASE_FIELDS}
                    continue
                unknown_metric = set(record) - METRIC_FIELDS
                if unknown_metric:
                    self.findings.error(
                        "SCHEMA_ERROR", year_path, f"unknown metric fields: {sorted(unknown_metric)}"
                    )
                values: dict[str, Decimal | None] = {}
                for field in BASE_FIELDS:
                    if field not in record:
                        self.findings.missing(
                            f"{year_path}.{field}", field, "required bridge input is missing"
                        )
                        values[field] = None
                        continue
                    try:
                        values[field] = _as_decimal(record[field])
                    except ValueError as exc:
                        self.findings.error(
                            "SCHEMA_ERROR", f"{year_path}.{field}", str(exc), actual=record[field]
                        )
                        values[field] = None
                for field in OPTIONAL_NUMERIC_FIELDS:
                    if field not in record:
                        values[field] = None
                        continue
                    try:
                        values[field] = _as_decimal(record[field])
                    except ValueError as exc:
                        self.findings.error(
                            "SCHEMA_ERROR", f"{year_path}.{field}", str(exc), actual=record[field]
                        )
                        values[field] = None
                self.metric_values[scope][fiscal_year] = values

        self._validate_adjusted_debt_evidence()

    def _validate_adjusted_debt_evidence(self) -> None:
        """Validate the optional v1.1 Note 30 evidence without admitting other mappings.

        The source PDFs are verified independently by `_validate_provenance`.  Here we
        bind each adjusted-debt amount to both the revised and original page references
        and require the source's printed ratio precision.  No owner/equity/JPL field is
        made valid by this evidence.
        """
        if self.schema_version != PATCHED_SCHEMA_VERSION:
            return
        if ADJUSTED_DEBT_EVIDENCE_FIELD not in self.metrics:
            evidence_root: Any = {}
        else:
            evidence_root = self.metrics[ADJUSTED_DEBT_EVIDENCE_FIELD]
        if not isinstance(evidence_root, dict):
            self.findings.error(
                "SCHEMA_ERROR",
                f"financial_metrics.{ADJUSTED_DEBT_EVIDENCE_FIELD}",
                "must be an object keyed by scope and fiscal year",
            )
            return
        unknown_scopes = set(evidence_root) - set(SCOPES)
        if unknown_scopes:
            self.findings.error(
                "SCHEMA_ERROR",
                f"financial_metrics.{ADJUSTED_DEBT_EVIDENCE_FIELD}",
                f"unknown scopes: {sorted(unknown_scopes)}",
            )
        for scope in SCOPES:
            scope_evidence = evidence_root.get(scope, {})
            scope_path = f"financial_metrics.{ADJUSTED_DEBT_EVIDENCE_FIELD}.{scope}"
            if not isinstance(scope_evidence, dict):
                self.findings.error("SCHEMA_ERROR", scope_path, "must be an object")
                continue
            unknown_years = set(scope_evidence) - set(FISCAL_YEARS)
            if unknown_years:
                self.findings.error(
                    "SCHEMA_ERROR", scope_path, f"unknown fiscal years: {sorted(unknown_years)}"
                )
            scope_metrics = self.metrics.get(scope, {})
            for fiscal_year in FISCAL_YEARS:
                year_metrics = scope_metrics.get(fiscal_year, {}) if isinstance(scope_metrics, dict) else {}
                adjusted_debt = (
                    year_metrics.get("adjusted_net_debt")
                    if isinstance(year_metrics, dict)
                    else None
                )
                path = f"{scope_path}.{fiscal_year}"
                if fiscal_year not in scope_evidence:
                    if adjusted_debt is not None:
                        self.findings.error(
                            "SCHEMA_ERROR",
                            path,
                            "v1.1 adjusted_net_debt requires Note 30 source evidence",
                        )
                    continue
                item = scope_evidence[fiscal_year]
                if not isinstance(item, dict):
                    self.findings.error("SCHEMA_ERROR", path, "evidence must be an object")
                    continue
                if adjusted_debt is None:
                    self.findings.error(
                        "SCHEMA_ERROR",
                        path,
                        "adjusted-net-debt evidence requires a numeric adjusted_net_debt input",
                    )
                    continue
                before = len(self.findings.items)
                unknown_fields = set(item) - ADJUSTED_DEBT_EVIDENCE_FIELDS
                if unknown_fields:
                    self.findings.error(
                        "SCHEMA_ERROR", path, f"unknown evidence fields: {sorted(unknown_fields)}"
                    )
                for field in sorted(ADJUSTED_DEBT_EVIDENCE_FIELDS - set(item)):
                    self.findings.error("SCHEMA_ERROR", f"{path}.{field}", "required evidence field is missing")
                note = item.get("note")
                if not _is_nonempty_string(note) or "note 30" not in note.lower():
                    self.findings.error(
                        "SCHEMA_ERROR", f"{path}.note", "must identify Note 30 source evidence"
                    )

                def check_source(source_field: str, page_field: str) -> None:
                    source_file = item.get(source_field)
                    document = self.doc_by_name.get(source_file) if _is_nonempty_string(source_file) else None
                    if (
                        not _is_nonempty_string(source_file)
                        or Path(source_file).name != source_file
                        or document is None
                    ):
                        self.findings.error(
                            "SCHEMA_ERROR",
                            f"{path}.{source_field}",
                            "must name a document in the normalized manifest",
                            actual=source_file,
                        )
                        return
                    page = item.get(page_field)
                    page_count = document.get("page_count")
                    if not _is_int(page) or page <= 0:
                        self.findings.error(
                            "SCHEMA_ERROR", f"{path}.{page_field}", "must be a positive integer page"
                        )
                    elif not _is_int(page_count) or page > page_count:
                        self.findings.error(
                            "SCHEMA_ERROR",
                            f"{path}.{page_field}",
                            "page exceeds the manifest document page count",
                            actual=page,
                            page_count=page_count,
                        )

                check_source("source_file", "page")
                check_source("original_source_file", "original_page")
                ratio_places = item.get("ratio_decimal_places")
                if not _is_int(ratio_places) or ratio_places != ADJUSTED_DEBT_RATIO_DECIMAL_PLACES:
                    self.findings.error(
                        "SCHEMA_ERROR",
                        f"{path}.ratio_decimal_places",
                        f"Note 30 prints this ratio to {ADJUSTED_DEBT_RATIO_DECIMAL_PLACES} decimal places; no looser precision is accepted",
                        actual=ratio_places,
                    )
                if len(self.findings.items) == before:
                    self.adjusted_debt_evidence[scope][fiscal_year] = item

    def _validate_csv(self) -> None:
        result: dict[str, Any] = {"status": "FAIL", "rows": 0, "mismatches": []}
        self.csv_reconciliation = result
        try:
            with self.documents_csv_path.open(newline="", encoding="utf-8-sig") as handle:
                reader = csv.DictReader(handle)
                headers = reader.fieldnames or []
                if len(headers) != len(set(headers)):
                    self.findings.error("SCHEMA_ERROR", "documents CSV", "duplicate header names")
                missing_headers = [field for field in CSV_FIELDS if field not in headers]
                unknown_headers = [field for field in headers if field not in CSV_FIELDS]
                if missing_headers or unknown_headers:
                    self.findings.error(
                        "SCHEMA_ERROR",
                        "documents CSV",
                        "header does not match the strict schema",
                        missing=missing_headers,
                        unknown=unknown_headers,
                    )
                rows = list(reader)
        except (OSError, UnicodeError, csv.Error) as exc:
            self.findings.error("INPUT_CSV_INVALID", str(self.documents_csv_path), str(exc))
            return
        result["rows"] = len(rows)
        if len(rows) != len(self.documents):
            self.findings.error(
                "CSV_RECONCILIATION_MISMATCH",
                "documents CSV",
                "row count differs from normalized documents",
                expected=len(self.documents),
                actual=len(rows),
            )
        csv_by_name: dict[str, dict[str, str]] = {}
        for index, row in enumerate(rows):
            path = f"documents CSV row {index + 2}"
            if None in row:
                self.findings.error("SCHEMA_ERROR", path, "row has extra columns")
            source_file = row.get("source_file")
            if not _is_nonempty_string(source_file):
                self.findings.error("SCHEMA_ERROR", path, "source_file is required")
                continue
            if source_file in csv_by_name:
                self.findings.error("SCHEMA_ERROR", path, "duplicate source_file")
                continue
            csv_by_name[source_file] = row
            document = self.doc_by_name.get(source_file)
            if document is None:
                self.findings.error(
                    "CSV_RECONCILIATION_MISMATCH", path, "CSV source_file is absent from normalized JSON"
                )
                continue
            for field, expected in EXPECTED_IDENTITY.items():
                if row.get(field) != expected:
                    self.findings.error(
                        "CSV_RECONCILIATION_MISMATCH",
                        path,
                        f"{field} differs from normalized JSON",
                        expected=expected,
                        actual=row.get(field),
                    )
            document_hash = document.get("sha256")
            csv_hash = row.get("sha256") or ""
            if not isinstance(document_hash, str) or csv_hash.lower() != document_hash.lower():
                self.findings.error(
                    "CSV_RECONCILIATION_MISMATCH", path, "SHA-256 differs from normalized JSON"
                )
            for csv_field, json_field in (
                ("page_count", "page_count"),
                ("dumped_pages_count", "dumped_pages_count"),
                ("pages_with_owner_lines", "total_pages_with_owner_lines"),
            ):
                raw = row.get(csv_field, "")
                if not INTEGER_RE.fullmatch(raw or ""):
                    self.findings.error("SCHEMA_ERROR", path, f"{csv_field} must be a non-negative integer")
                    continue
                reconciliation = document.get("owner_profit_equity_lines_reconciliation") or {}
                expected = document.get(json_field) if json_field in document else reconciliation.get(json_field)
                if int(raw) != expected:
                    self.findings.error(
                        "CSV_RECONCILIATION_MISMATCH",
                        path,
                        f"{csv_field} differs from normalized JSON",
                        expected=expected,
                        actual=int(raw),
                    )
            expected_status = (document.get("owner_profit_equity_lines_reconciliation") or {}).get("status")
            if row.get("owner_lines_status") != expected_status:
                self.findings.error(
                    "CSV_RECONCILIATION_MISMATCH", path, "owner_lines_status differs from normalized JSON"
                )
        for source_file in self.doc_by_name:
            if source_file not in csv_by_name:
                self.findings.error(
                    "CSV_RECONCILIATION_MISMATCH",
                    "documents CSV",
                    "normalized document is absent from CSV",
                    source_file=source_file,
                )
        result["status"] = "PASS" if not any(
            item["path"].startswith("documents CSV") or item["path"].startswith("documents CSV row")
            for item in self.findings.items
        ) else "FAIL"

    def _load_source_map(self) -> None:
        if not self.source_map_path:
            return
        try:
            loaded = load_json(self.source_map_path)
            entries = loaded.get("sources") if isinstance(loaded, dict) else None
            if not isinstance(entries, list):
                raise ValueError("source map must contain a sources array")
            for entry in entries:
                if not isinstance(entry, dict) or not _is_nonempty_string(entry.get("source_file")):
                    raise ValueError("each source map entry requires source_file")
                source_file = entry["source_file"]
                if source_file in self.source_map:
                    raise ValueError(f"duplicate source map entry: {source_file}")
                self.source_map[source_file] = entry
        except (OSError, ValueError, json.JSONDecodeError) as exc:
            self.findings.error("SOURCE_MAP_INVALID", str(self.source_map_path), str(exc))
            self.source_map = {}

    def _resolve_path(self, raw_path: Any, source_file: str) -> tuple[Path | None, str | None]:
        if not _is_nonempty_string(raw_path):
            return None, "SOURCE_FILE_MISSING"
        try:
            candidate = Path(raw_path)
            if not candidate.is_absolute():
                candidate = self.source_root / candidate
            candidate = candidate.resolve()
        except (OSError, RuntimeError, ValueError):
            return None, "SOURCE_PATH_INVALID"
        try:
            candidate.relative_to(self.source_root)
        except ValueError:
            return None, "SOURCE_PATH_OUTSIDE_ROOT"
        if not candidate.is_file():
            return None, "SOURCE_FILE_MISSING"
        return candidate, None

    def _automatic_source_path(self, source_file: str) -> tuple[Path | None, str | None]:
        candidates = [self.source_root / source_file]
        if source_file.endswith(".pdf"):
            base = source_file[:-4]
            candidates.extend(
                self.source_root / (base + suffix) for suffix in (".zip.txt", ".zip")
            )
        for candidate in candidates:
            if candidate.is_file():
                # Resolve and confine automatic lookups just like explicit
                # source-map paths; a symlink must not escape the source root.
                return self._resolve_path(str(candidate), source_file)
        return None, "SOURCE_FILE_MISSING"

    def _verify_one_source(self, document: dict[str, Any]) -> dict[str, Any]:
        source_file = document.get("source_file")
        declared_value = document.get("sha256")
        if not _is_nonempty_string(source_file) or Path(source_file).name != source_file:
            result = {
                "source_file": source_file if isinstance(source_file, str) else None,
                "declared_sha256": None,
                "path": None,
                "member": None,
                "status": "REFUSED",
            }
            self.provenance.append(result)
            self.findings.error(
                "SOURCE_FILE_INVALID", "source", "source_file must be a safe basename"
            )
            return result
        if not isinstance(declared_value, str) or not SHA256_RE.fullmatch(declared_value):
            result = {
                "source_file": source_file,
                "declared_sha256": declared_value.lower() if isinstance(declared_value, str) else None,
                "path": None,
                "member": None,
                "status": "REFUSED",
            }
            self.provenance.append(result)
            self.findings.error(
                "SOURCE_HASH_INVALID",
                f"source {source_file}",
                "a valid SHA-256 digest is required before source verification",
            )
            return result
        declared = declared_value.lower()
        entry = self.source_map.get(source_file)
        if entry is not None:
            mapped_hash = entry.get("sha256")
            if mapped_hash is not None and str(mapped_hash).lower() != declared:
                self.findings.error(
                    "MANIFEST_SHA256_MISMATCH",
                    f"source map {source_file}",
                    "source map hash differs from normalized manifest",
                    expected=declared,
                    actual=str(mapped_hash).lower(),
                )
            path, error = self._resolve_path(entry.get("path"), source_file)
            member_name = entry.get("member")
        else:
            path, error = self._automatic_source_path(source_file)
            member_name = None
        result: dict[str, Any] = {
            "source_file": source_file,
            "declared_sha256": declared,
            "path": str(path) if path else None,
            "member": member_name,
            "status": "MISSING" if error else "UNVERIFIED",
        }
        self.provenance.append(result)
        if error or path is None:
            self.findings.error(
                error or "SOURCE_FILE_MISSING",
                f"source {source_file}",
                "source file is unavailable or unsafe",
                source_file=source_file,
            )
            result["status"] = "MISSING" if error == "SOURCE_FILE_MISSING" else "REFUSED"
            return result
        try:
            is_archive = zipfile.is_zipfile(path)
            if is_archive:
                with zipfile.ZipFile(path) as archive:
                    infos = [info for info in archive.infolist() if not info.is_dir()]
                    selected: list[zipfile.ZipInfo] = []
                    if member_name is not None:
                        selected = [info for info in infos if info.filename == member_name]
                        if not selected:
                            self.findings.error(
                                "SOURCE_MEMBER_MISSING",
                                f"source {source_file}",
                                "declared ZIP member is absent",
                                member=member_name,
                            )
                    else:
                        exact = [info for info in infos if info.filename == source_file]
                        if exact:
                            selected = exact
                        else:
                            for info in infos:
                                if hashlib.sha256(archive.read(info)).hexdigest().lower() == declared:
                                    selected.append(info)
                        if len(selected) > 1:
                            self.findings.error(
                                "SOURCE_MEMBER_AMBIGUOUS",
                                f"source {source_file}",
                                "multiple ZIP members match the declared hash",
                            )
                            selected = []
                    if len(selected) != 1 and member_name is None:
                        if not selected:
                            self.findings.error(
                                "SOURCE_MEMBER_MISSING",
                                f"source {source_file}",
                                "no unique ZIP member matches the declared PDF hash",
                            )
                        result["status"] = "REFUSED"
                        return result
                    if len(selected) != 1:
                        result["status"] = "REFUSED"
                        return result
                    info = selected[0]
                    actual = hashlib.sha256(archive.read(info)).hexdigest().lower()
                    result["member"] = info.filename
                    result["actual_sha256"] = actual
                    result["bytes"] = info.file_size
                    result["archive_sha256"] = sha256_file(path)
                    if actual != declared:
                        result["status"] = "MISMATCH"
                        self.findings.error(
                            "SHA256_MISMATCH",
                            f"source {source_file} member {info.filename}",
                            "ZIP member SHA-256 does not match the normalized manifest",
                            expected=declared,
                            actual=actual,
                        )
                    else:
                        result["status"] = "VERIFIED"
            else:
                if member_name is not None:
                    self.findings.error(
                        "SCHEMA_ERROR", f"source {source_file}", "member is only valid for ZIP sources"
                    )
                    result["status"] = "REFUSED"
                    return result
                actual = sha256_file(path)
                result["actual_sha256"] = actual
                result["bytes"] = path.stat().st_size
                if actual.lower() != declared:
                    result["status"] = "MISMATCH"
                    self.findings.error(
                        "SHA256_MISMATCH",
                        f"source {source_file}",
                        "source PDF SHA-256 does not match the normalized manifest",
                        expected=declared,
                        actual=actual.lower(),
                    )
                else:
                    result["status"] = "VERIFIED"
        except Exception as exc:
            # Archives are untrusted inputs and can expose codec, CRC, EOF, or
            # format errors. Never crash or silently accept such a source.
            result["status"] = "REFUSED"
            self.findings.error("SOURCE_READ_FAILED", f"source {source_file}", str(exc))
        return result

    def _validate_provenance(self) -> None:
        self._load_source_map()
        known_names = set(self.doc_by_name)
        for source_file in self.source_map:
            if source_file not in known_names:
                self.findings.error(
                    "SOURCE_MAP_UNKNOWN_DOCUMENT",
                    f"source map {source_file}",
                    "source map entry is absent from normalized JSON",
                )
        for document in self.documents:
            if isinstance(document, dict) and _is_nonempty_string(document.get("source_file")):
                self._verify_one_source(document)

    def _validate_owner_gate(self) -> None:
        for index, document in enumerate(self.documents):
            if not isinstance(document, dict):
                continue
            reconciliation = document.get("owner_profit_equity_lines_reconciliation") or {}
            if not isinstance(reconciliation, dict) or reconciliation.get("status") != "EMPTY_IN_DUMP":
                continue
            path = f"documents[{index}].owner_profit_equity_lines_reconciliation.status"
            source_file = document.get("source_file", "")
            if not self.allow_empty_owner_lines:
                self.findings.error(
                    "EMPTY_OWNER_LINES",
                    path,
                    "EMPTY_IN_DUMP is blocking unless ALLOW_EMPTY_OWNER_LINES has a documented reason",
                    source_file=source_file,
                )
            elif not (self.override_reason or "").strip():
                # _check_override_reason emits the precise error; do not silently
                # turn the empty dump into an accepted document here.
                continue
            else:
                self.findings.warning(
                    "EMPTY_OWNER_LINES_OVERRIDDEN",
                    path,
                    "empty owner lines accepted only under the documented override",
                    source_file=source_file,
                    flag="ALLOW_EMPTY_OWNER_LINES",
                    reason=self.override_reason,
                )

    def _validate_known_quirks(self) -> None:
        quirks = self.metrics.get("known_quirks", [])
        if not isinstance(quirks, list):
            return
        for index, quirk in enumerate(quirks):
            if not isinstance(quirk, str):
                continue
            text = quirk.lower()
            path = f"financial_metrics.known_quirks[{index}]"
            code = None
            if "reg. 47" in text or ("ocr" in text and "bleed" in text):
                code = "WARNING_REG_47_OCR_BLEED"
            elif "cash flow" in text and "unaudited" in text and ("p.24" in text or "p. 24" in text):
                code = "WARNING_CONSOLIDATED_CASH_FLOW_UNAUDITED_P24"
            elif "soce" in text and "179" in text and "label" in text:
                code = "WARNING_CONSOLIDATED_SOCE_P179_LABEL"
            elif "note 29" in text and "11.77" in text and "oci" in text:
                code = "WARNING_NOTE_29_PNL_OCI_TAX_DELTA"
            if code is None:
                self.findings.warning(
                    "WARNING_UNRECOGNIZED_FILING_QUIRK",
                    path,
                    "unrecognized filing quirk retained without coercion",
                    quirk=quirk,
                )
            else:
                self.findings.warning(
                    code,
                    path,
                    "known filing quirk retained as a non-blocking warning",
                    quirk=quirk,
                    coercion="NONE",
                )

    def _value(self, scope: str, fiscal_year: str, field: str) -> Decimal | None:
        return self.metric_values.get(scope, {}).get(fiscal_year, {}).get(field)

    def _compute_bridges(self) -> None:
        if not self.metrics:
            return
        for scope in SCOPES:
            for fiscal_year in FISCAL_YEARS:
                values = dict(self.metric_values.get(scope, {}).get(fiscal_year, {}))
                raw = dict(values)
                path = f"financial_metrics.{scope}.{fiscal_year}"
                cfo = values.get("cfo")
                capex = values.get("capex")
                fcf = values.get("fcf")
                if cfo is not None and capex is not None:
                    recomputed = cfo - capex
                    values["fcf_recomputed"] = recomputed
                    raw["fcf_recomputed"] = recomputed
                    if fcf is not None and fcf != recomputed:
                        self.findings.mismatch(f"{path}.fcf", "fcf", recomputed, fcf)
                # Average equity uses explicit opening/closing observations only.
                # FY26 may use the supplied FY25 close; FY25 requires an opening
                # observation and is otherwise left missing.
                opening = values.get("opening_equity")
                if fiscal_year == "FY26" and opening is None:
                    opening = self._value(scope, "FY25", "equity")
                if fiscal_year == "FY26" and values.get("opening_equity") is not None:
                    prior_close = self._value(scope, "FY25", "equity")
                    if prior_close is not None and opening != prior_close:
                        self.findings.mismatch(
                            f"{path}.opening_equity", "opening_equity", prior_close, opening
                        )
                ending = values.get("equity")
                pat = values.get("pat")
                supplied_average = values.get("avg_equity")
                average = None
                if opening is not None and ending is not None:
                    average = (opening + ending) / Decimal("2")
                    values["avg_equity_recomputed"] = average
                    raw["avg_equity_recomputed"] = average
                    if supplied_average is not None and supplied_average != average:
                        self.findings.mismatch(
                            f"{path}.avg_equity", "avg_equity", average, supplied_average
                        )
                elif supplied_average is not None:
                    average = supplied_average
                else:
                    self.findings.missing(
                        f"{path}.avg_equity",
                        "avg_equity",
                        "opening equity is required to compute average equity; no estimate substituted",
                    )
                values["avg_equity"] = average
                raw["avg_equity"] = average
                if pat is not None and average is not None:
                    if average == 0:
                        self.findings.error(
                            "RECONCILIATION_MISMATCH",
                            f"{path}.avg_roe",
                            "average ROE has a zero denominator",
                            field="avg_roe",
                        )
                    else:
                        computed = pat / average
                        values["avg_roe_recomputed"] = computed
                        raw["avg_roe_recomputed"] = computed
                        supplied = values.get("avg_roe")
                        if supplied is not None and not ratio_equal(computed, supplied):
                            self.findings.mismatch(
                                f"{path}.avg_roe", "avg_roe", computed, supplied
                            )
                        values["avg_roe"] = computed
                        raw["avg_roe"] = computed
                else:
                    self.findings.missing(
                        f"{path}.avg_roe",
                        "avg_roe",
                        "PAT and average equity are required; average ROE is not estimated",
                    )
                if pat is not None and ending is not None:
                    if ending == 0:
                        self.findings.error(
                            "RECONCILIATION_MISMATCH",
                            f"{path}.end_roe",
                            "end ROE has a zero denominator",
                            field="end_roe",
                        )
                    else:
                        computed = pat / ending
                        values["end_roe_recomputed"] = computed
                        raw["end_roe_recomputed"] = computed
                        supplied = values.get("end_roe")
                        if supplied is not None and not ratio_equal(computed, supplied):
                            self.findings.mismatch(
                                f"{path}.end_roe", "end_roe", computed, supplied
                            )
                        values["end_roe"] = computed
                        raw["end_roe"] = computed
                else:
                    self.findings.missing(
                        f"{path}.end_roe",
                        "end_roe",
                        "PAT and ending equity are required; end ROE is not estimated",
                    )
                adjusted_debt = values.get("adjusted_net_debt")
                supplied_ratio = values.get("net_debt_to_equity_adj")
                if adjusted_debt is None:
                    self.findings.missing(
                        f"{path}.adjusted_net_debt",
                        "adjusted_net_debt",
                        "adjusted net debt is required for independent ratio verification; the supplied ratio is not reverse-engineered",
                    )
                computed_ratio = None
                if adjusted_debt is not None and ending is not None:
                    if ending == 0:
                        self.findings.error(
                            "RECONCILIATION_MISMATCH",
                            f"{path}.net_debt_to_equity_adj",
                            "adjusted net debt/equity has a zero denominator",
                            field="net_debt_to_equity_adj",
                        )
                    else:
                        computed_ratio = adjusted_debt / ending
                        values["adjusted_net_debt_to_equity_recomputed"] = computed_ratio
                        raw["adjusted_net_debt_to_equity_recomputed"] = computed_ratio
                        evidence = self.adjusted_debt_evidence.get(scope, {}).get(fiscal_year)
                        if supplied_ratio is None:
                            ratio_matches = False
                        elif evidence is not None:
                            # Round only the recomputation to the printed precision.  An
                            # over-precise supplied ratio must not be rounded into agreement.
                            ratio_matches = (
                                computed_ratio.quantize(
                                    ADJUSTED_DEBT_RATIO_QUANTUM, rounding=ROUND_HALF_UP
                                )
                                == supplied_ratio
                            )
                        else:
                            ratio_matches = ratio_equal(computed_ratio, supplied_ratio)
                        if supplied_ratio is not None and not ratio_matches:
                            self.findings.mismatch(
                                f"{path}.net_debt_to_equity_adj",
                                "net_debt_to_equity_adj",
                                computed_ratio,
                                supplied_ratio,
                            )
                if supplied_ratio is not None:
                    values["adjusted_net_debt_to_equity"] = supplied_ratio
                    raw["adjusted_net_debt_to_equity"] = supplied_ratio
                elif computed_ratio is not None:
                    values["adjusted_net_debt_to_equity"] = computed_ratio
                    raw["adjusted_net_debt_to_equity"] = computed_ratio
                else:
                    self.findings.missing(
                        f"{path}.adjusted_net_debt_to_equity",
                        "adjusted_net_debt_to_equity",
                        "neither the ratio nor its adjusted-net-debt inputs are available",
                    )
                self.bridges[scope][fiscal_year] = {"values": values}
                self.raw_bridges[scope][fiscal_year] = raw

        fields = list(BASE_FIELDS) + [
            "avg_equity",
            "avg_roe",
            "end_roe",
            "adjusted_net_debt_to_equity",
        ]
        for scope in SCOPES:
            scope_data = self.metrics.get(scope, {})
            supplied_yoy = scope_data.get("yoy_delta", {}) if isinstance(scope_data, dict) else {}
            for field in fields:
                current = self._raw_value(scope, "FY26", field)
                previous = self._raw_value(scope, "FY25", field)
                path = f"financial_metrics.{scope}.yoy_delta.{field}"
                if current is None or previous is None:
                    self.findings.missing(
                        path, field, "both FY26 and FY25 values are required for the YoY delta"
                    )
                    self.yoy[scope][field] = None
                    continue
                delta = current - previous
                self.yoy[scope][field] = delta
                if field in supplied_yoy:
                    try:
                        supplied = _as_decimal(supplied_yoy[field])
                    except ValueError:
                        self.findings.error(
                            "SCHEMA_ERROR", f"{path}", "supplied YoY delta must be numeric"
                        )
                    else:
                        matches = ratio_equal(delta, supplied) if field in RATIO_FIELDS else delta == supplied
                        if not matches:
                            self.findings.mismatch(path, field, delta, supplied)

        for fiscal_year in FISCAL_YEARS:
            self.scope_deltas[fiscal_year] = {}
            for field in fields:
                standalone = self._raw_value("standalone", fiscal_year, field)
                consolidated = self._raw_value("consolidated", fiscal_year, field)
                path = f"financial_metrics.consolidated_minus_standalone.{fiscal_year}.{field}"
                if standalone is None or consolidated is None:
                    self.findings.missing(
                        path, field, "both scope values are required for the scope delta"
                    )
                    self.scope_deltas[fiscal_year][field] = None
                    continue
                self.scope_deltas[fiscal_year][field] = consolidated - standalone
        supplied_scope_deltas = self.metrics.get("consolidated_minus_standalone", {})
        if isinstance(supplied_scope_deltas, dict):
            for fiscal_year, deltas in supplied_scope_deltas.items():
                if not isinstance(deltas, dict):
                    self.findings.error(
                        "SCHEMA_ERROR",
                        f"financial_metrics.consolidated_minus_standalone.{fiscal_year}",
                        "must be an object",
                    )
                    continue
                for field, supplied in deltas.items():
                    actual = self.scope_deltas.get(fiscal_year, {}).get(field)
                    if actual is None:
                        continue
                    try:
                        supplied_decimal = _as_decimal(supplied)
                    except ValueError:
                        self.findings.error(
                            "SCHEMA_ERROR",
                            f"financial_metrics.consolidated_minus_standalone.{fiscal_year}.{field}",
                            "supplied scope delta must be numeric",
                        )
                        continue
                    matches = ratio_equal(actual, supplied_decimal) if field in RATIO_FIELDS else actual == supplied_decimal
                    if not matches:
                        self.findings.mismatch(
                            f"financial_metrics.consolidated_minus_standalone.{fiscal_year}.{field}",
                            field,
                            actual,
                            supplied_decimal,
                        )

    def _raw_value(self, scope: str, fiscal_year: str, field: str) -> Decimal | None:
        return self.raw_bridges.get(scope, {}).get(fiscal_year, {}).get(field)

    def _report(self) -> dict[str, Any]:
        # Keep full-precision calculations in the report as strings.  Ratio
        # display fields are rounded only for presentation, never used to fill
        # a missing source input.
        bridges = jsonable(self.bridges)
        yoy = jsonable(self.yoy)
        scope_deltas = jsonable(self.scope_deltas)
        for scope in SCOPES:
            for fiscal_year in FISCAL_YEARS:
                values = bridges.get(scope, {}).get(fiscal_year, {}).get("values", {})
                for field in RATIO_FIELDS:
                    if field in values and values[field] is not None:
                        values[field] = ratio_text(self._raw_value(scope, fiscal_year, field))
                for field in ("avg_roe_recomputed", "end_roe_recomputed", "adjusted_net_debt_to_equity_recomputed"):
                    if field in values and values[field] is not None:
                        values[field] = ratio_text(self._raw_value(scope, fiscal_year, field))
        for scope in SCOPES:
            for field in RATIO_FIELDS:
                if field in yoy.get(scope, {}) and yoy[scope][field] is not None:
                    yoy[scope][field] = ratio_text(self.yoy[scope][field])
        for fiscal_year in FISCAL_YEARS:
            for field in RATIO_FIELDS:
                if field in scope_deltas.get(fiscal_year, {}) and scope_deltas[fiscal_year][field] is not None:
                    scope_deltas[fiscal_year][field] = ratio_text(self.scope_deltas[fiscal_year][field])
        errors = [item for item in self.findings.items if item["severity"] == "ERROR"]
        warnings = [item for item in self.findings.items if item["severity"] == "WARNING"]
        report = {
            "schema_version": SCHEMA_VERSION,
            "input_schema_version": self.schema_version,
            "status": self.findings.status,
            "identity": EXPECTED_IDENTITY,
            "inputs": {
                "normalized": {
                    "path": str(self.normalized_path),
                    "sha256": sha256_file(self.normalized_path) if self.normalized_path.is_file() else None,
                },
                "documents_csv": {
                    "path": str(self.documents_csv_path),
                    "sha256": sha256_file(self.documents_csv_path) if self.documents_csv_path.is_file() else None,
                },
            },
            "override": {
                "flag": "ALLOW_EMPTY_OWNER_LINES",
                "enabled": self.allow_empty_owner_lines,
                "reason": self.override_reason or None,
            },
            "provenance": self.provenance,
            "adjusted_net_debt_evidence": self.adjusted_debt_evidence,
            "csv_reconciliation": self.csv_reconciliation,
            "financial_bridges": {
                "unit": self.metrics.get("unit") if isinstance(self.metrics, dict) else None,
                "yoy_direction": "FY26 - FY25",
                "scope_delta_direction": "CONSOLIDATED - STANDALONE",
                "ratio_display_precision": str(RATIO_QUANTUM),
                "ratio_comparison": "supplied ratios compared after ROUND_HALF_UP to 0.000001; v1.1 Note 30 adjusted-debt/equity ratios use the source's explicit 0.01 precision; source values unchanged",
                "derived_values_policy": "Recomputed values are diagnostics only; normalized inputs are never rewritten. Missing source inputs remain missing.",
                "yoy_delta_basis": "FY26 - FY25; base metrics use supplied values and avg/end ROE use recomputed values when available",
                "scope_delta_basis": "CONSOLIDATED - STANDALONE; base metrics use supplied values and avg/end ROE use recomputed values when available",
                "scopes": bridges,
                "yoy_delta": yoy,
                "consolidated_minus_standalone": scope_deltas,
            },
            "findings": jsonable(self.findings.items),
            "finding_counts": {
                "errors": len(errors),
                "warnings": len(warnings),
                "blocking": sum(1 for item in self.findings.items if item["blocking"]),
            },
            "diff_summary": {
                "input_files_modified": False,
                "historical_fixtures_modified": False,
                "financial_values_admitted": False,
                "canonical_financial_values_admitted": False,
                "adjusted_net_debt_source_patch_applied": bool(self.adjusted_debt_evidence),
                "unapproved_owner_mapping_or_jpl_items_admitted": False,
                "change": "Isolated validator/report only; no historical fixture was edited",
            },
        }
        return jsonable(report)


def _environment_flag(name: str) -> tuple[bool, str | None]:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return False, None
    normalized = raw.strip().lower()
    if normalized in {"1", "true", "yes", "on"}:
        return True, None
    if normalized in {"0", "false", "no", "off"}:
        return False, None
    raise ValueError(f"{name} must be 0/1 or true/false")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--normalized", required=True, help="normalized JSON input")
    parser.add_argument("--documents-csv", required=True, help="reconciled document CSV input")
    parser.add_argument("--source-root", default=".", help="root for source PDFs/ZIP archives")
    parser.add_argument("--source-map", help="optional explicit source-map JSON")
    parser.add_argument("--output", help="write the full JSON report to this path")
    parser.add_argument(
        "--allow-empty-owner-lines",
        "--ALLOW_EMPTY_OWNER_LINES",
        nargs="?",
        const="",
        default=None,
        metavar="REASON",
        help="override EMPTY_IN_DUMP only with a non-empty documented reason",
    )
    parser.add_argument(
        "--allow-empty-owner-lines-reason",
        default=None,
        help="reason for ALLOW_EMPTY_OWNER_LINES (required when using the flag)",
    )
    args = parser.parse_args(argv)
    if args.output:
        output_path = Path(args.output).resolve()
        protected_inputs = {
            Path(args.normalized).resolve(),
            Path(args.documents_csv).resolve(),
        }
        if output_path in protected_inputs:
            parser.error("--output must not overwrite the normalized JSON or documents CSV")
    try:
        environment_flag, _ = _environment_flag("ALLOW_EMPTY_OWNER_LINES")
    except ValueError as exc:
        parser.error(str(exc))
    flag_argument = args.allow_empty_owner_lines
    allow = environment_flag or flag_argument is not None
    reason = args.allow_empty_owner_lines_reason
    if reason is None and flag_argument:
        reason = flag_argument
    if reason is None:
        reason = os.environ.get("ALLOW_EMPTY_OWNER_LINES_REASON")
    validator = GrauweilValidator(
        args.normalized,
        args.documents_csv,
        source_root=args.source_root,
        source_map_path=args.source_map,
        allow_empty_owner_lines=allow,
        override_reason=reason,
    )
    report = validator.run()
    if args.output:
        output = Path(args.output)
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    summary = {
        "status": report["status"],
        "finding_counts": report["finding_counts"],
        "output": args.output,
    }
    print(json.dumps(summary, indent=2))
    return 1 if report["status"] == "FAIL" else 0


if __name__ == "__main__":
    sys.exit(main())
