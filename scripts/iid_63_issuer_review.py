#!/usr/bin/env python3
"""Build the 63-issuer FY2026 XML review without admitting or installing values.

The inputs are the preserved request, supplied extractor CSVs, XML ZIP, rendered
 extracts, and rendered validation evidence. The output is deliberately review-only:
raw XML text, normalized review values, technical candidate values, and canonical
values are separate columns. No network or dataset writer is used.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import sys
import tempfile
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from datetime import datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fill_xbrl_v2_review as extractor  # noqa: E402

START, END = extractor.START, extractor.END
FIELD_ORDER = list(extractor.FIELDS)
ADMISSION = "REVIEW_ONLY_NOT_ADMITTED_NOT_INSTALLED"
SCALE_BY_LABEL = {
    "RUPEES": "UNIT", "THOUSANDS": "THOUSAND", "LAKHS": "LAKH",
    "MILLIONS": "MILLION", "CRORES": "CRORE",
}
SCALE_FACTOR = {
    "UNIT": Decimal(1), "THOUSAND": Decimal(1_000), "LAKH": Decimal(100_000),
    "MILLION": Decimal(1_000_000), "CRORE": Decimal(10_000_000),
}
EXPECTED_UNIT = {
    "EPS_BASIC": "INRPerShare", "EPS_DILUTED": "INRPerShare",
    "SHARES_OUTSTANDING": "COUNT",
}
RENDERED_FIELD_ALIASES = {
    # This alias is explicitly present in the recovered rendered extract schema.
    "DEPRECIATION_AND_AMORTISATION": "DEPRECIATION_DEPLETION_AND_AMORTISATION_EXPENSE",
}
# Explicit SIGNED members in contracts/lineItems.ts. All other money fields in the
# 50-field request are positive-magnitude inputs; COUNT is not sign-constrained.
SIGNED_FIELDS = {
    "CHANGES_IN_INVENTORIES", "PROFIT_BEFORE_TAX", "TAX_EXPENSE", "NET_PROFIT",
    "NET_PROFIT_ATTRIBUTABLE_TO_OWNERS", "EPS_BASIC", "EPS_DILUTED", "TOTAL_EQUITY",
    "EQUITY_ATTRIBUTABLE_TO_OWNERS", "NON_CONTROLLING_INTEREST", "OPERATING_CASH_FLOW",
    "INVESTING_CASH_FLOW", "FINANCING_CASH_FLOW",
}
PERIOD_CSV_COLUMNS = [
    "issuer_id", "period_type", "fiscal_year", "period_start", "period_end",
    "statement_scope", "taxonomy", "basis", "filing_ref", "filed_at", "source_scale",
    "normalization_version",
]


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def read_csv(path: Path, encoding: str) -> list[dict[str, str]]:
    with path.open(encoding=encoding, newline="") as handle:
        return list(csv.DictReader(handle))


def write_csv(path: Path, rows: list[dict], fieldnames: list[str]) -> None:
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def local(tag: str) -> str:
    return tag.split("}")[-1]


def decimal_value(text: str) -> Decimal | None:
    try:
        return Decimal(text.replace(",", "").strip())
    except (InvalidOperation, AttributeError):
        return None


def decimal_text(value: Decimal) -> str:
    if value == 0:
        return "0"
    text = format(value, "f")
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text


def iso_date(text: str) -> str:
    for fmt in ("%d-%m-%Y %H:%M", "%d-%m-%Y", "%d-%b-%Y %H:%M:%S", "%d-%b-%Y"):
        try:
            return datetime.strptime(text, fmt).date().isoformat()
        except ValueError:
            pass
    return ""


def parse_xml(data: bytes) -> dict:
    root = ET.fromstring(data)
    contexts: dict[str, dict] = {}
    for context in root.findall(extractor.INST + "context"):
        values = {local(e.tag): (e.text or "").strip() for e in context.iter()}
        contexts[context.get("id", "")] = {
            "id": context.get("id", ""),
            "start": values.get("startDate", ""),
            "end": values.get("endDate", ""),
            "instant": values.get("instant", ""),
            "dimensional": any(local(e.tag) in ("explicitMember", "typedMember") for e in context.iter()),
        }
    annual = {
        key for key, context in contexts.items()
        if not context["dimensional"] and context["start"] == START and context["end"] == END
    }
    instant = {
        key for key, context in contexts.items()
        if not context["dimensional"] and context["instant"] == END
    }
    facts: dict[str, dict[str, list[ET.Element]]] = {"A": {}, "I": {}}
    for element in root:
        ref = element.get("contextRef")
        for kind, ids in (("A", annual), ("I", instant)):
            if ref in ids:
                facts[kind].setdefault(local(element.tag), []).append(element)
    units = {}
    for unit in root.findall(extractor.INST + "unit"):
        units[unit.get("id", "")] = "/".join(
            (e.text or "").strip() for e in unit.iter() if local(e.tag) == "measure"
        )
    metadata = {
        tag: (root.findtext(f"{{*}}{tag}") or "").strip()
        for tag in ("ISIN", "LevelOfRounding")
    }
    return {
        "root": root, "contexts": contexts, "annual": annual, "instant": instant,
        "facts": facts, "units": units, "metadata": metadata,
    }


def selected_elements(xml: dict, statement: str, tag: str) -> list[ET.Element]:
    if not tag:
        return []
    kind = "I" if statement == "BS" else "A"
    return xml["facts"][kind].get(tag, [])


def precision_increment(decimals: str) -> Decimal | None:
    if decimals == "INF":
        return None
    try:
        exponent = int(decimals)
    except (TypeError, ValueError):
        return Decimal(0)
    return Decimal(10) ** (-exponent)


def precision_ok(value: Decimal, decimals: str) -> bool:
    increment = precision_increment(decimals)
    if increment is None:
        return True
    if increment == 0:
        return False
    return value % increment == 0


def expected_unit(field: str, supplied_unit: str) -> str:
    return EXPECTED_UNIT.get(field, "INR")


def sign_violation(field: str, value: Decimal | None) -> bool:
    return value is not None and value < 0 and field not in SIGNED_FIELDS and field != "SHARES_OUTSTANDING"


def metadata_reconciliation(request: dict, metadata_rows: list[dict]) -> tuple[str, dict, list[str]]:
    if not metadata_rows:
        return ("PDF_ONLY_NO_METADATA_ROWS" if not request["metadata_xbrl_url_review_only"]
                else "NO_SELECTED_METADATA_ROW"), {}, ["NO_METADATA_ROWS"]
    selected = [row for row in metadata_rows if str(row.get("seq_Id", "")) == request["selected_seq_id"]]
    if len(selected) != 1:
        return f"SELECTED_METADATA_ROW_COUNT_{len(selected)}", {}, ["SELECTED_SEQ_NOT_UNIQUE"]
    row = selected[0]
    mismatches = []
    comparisons = (
        ("type_Sub", request["filing_subtype_review"], "SUBTYPE"),
        ("consolidated", request["selected_filing_scope"], "SCOPE"),
        ("xbrl", request["metadata_xbrl_url_review_only"], "XBRL_URL"),
        ("ixbrl", request["rendered_url_review_only"], "RENDERED_URL"),
    )
    for key, expected, label in comparisons:
        if (row.get(key) or "").strip().upper() != expected.strip().upper():
            mismatches.append(f"{label}:{row.get(key, '')!r}!={expected!r}")
    if iso_date(row.get("qe_Date", "")) != END:
        mismatches.append(f"PERIOD_END:{row.get('qe_Date', '')!r}")
    if iso_date(row.get("creation_Date", "")) != iso_date(request["filed_at_review"]):
        mismatches.append("FILED_DATE")
    return ("MATCH_SELECTED_METADATA" if not mismatches else "METADATA_MISMATCH(" + ";".join(mismatches) + ")"), row, mismatches


def reconcile_rendered(
    request: dict,
    primary: dict | None,
    alternate: dict | None,
    evidence_root: Path,
) -> dict:
    result = {
        "status": "NO_RENDERED_NSE_ROW", "hash_ok": False, "conflict": False,
        "primary_file": "", "primary_file_sha256": "", "primary_extract_sha256": "",
        "alternate_file": "", "alternate_file_sha256": "", "alternate_extract_sha256": "",
        "primary": primary or {}, "alternate": alternate or {}, "variant_hashes": {},
    }
    if primary is None:
        return result
    primary_file = evidence_root / primary.get("renderedFile", "")
    primary_hash = sha256_file(primary_file) if primary_file.is_file() else ""
    declared_hash = primary.get("sourceSha256", "")
    manifest_hash = primary.get("manifestRenderedSha256", "")
    alternate_file = ""
    alternate_hash = ""
    variant_hashes = {}
    for relative in request.get("rendered_variant_files", "").split("|"):
        if not relative or relative == "NONE_NO_FY2026_NSE_ROW":
            continue
        path = evidence_root / relative
        digest = sha256_file(path) if path.is_file() else ""
        variant_hashes[relative] = digest
        if relative != primary.get("renderedFile", "") and "alternate" in relative:
            alternate_file, alternate_hash = relative, digest
    alternate_extract_hash = alternate.get("sourceSha256", "") if alternate else ""
    result.update({
        "primary_file": primary.get("renderedFile", ""), "primary_file_sha256": primary_hash,
        "primary_extract_sha256": declared_hash, "alternate_file": alternate_file,
        "alternate_file_sha256": alternate_hash, "alternate_extract_sha256": alternate_extract_hash,
        "variant_hashes": variant_hashes,
    })
    hash_ok = bool(primary_hash) and primary_hash == declared_hash == manifest_hash
    if alternate_file:
        hash_ok = hash_ok and bool(alternate_hash) and alternate_hash == alternate_extract_hash
    conflict = request.get("rendered_variant_status", "").startswith("CONFLICTING_VERSIONS")
    if alternate_file and alternate_hash and primary_hash != alternate_hash:
        conflict = True
    if alternate_extract_hash and declared_hash != alternate_extract_hash:
        conflict = True
    if not hash_ok:
        status = "RENDERED_HASH_MISMATCH"
    elif conflict:
        status = "CONFLICTING_VERSIONS_BOTH_PRESERVED; NO_VERSION_PREFERRED"
    else:
        status = "SINGLE_PRESERVED_VERSION; HASH_MATCHES_EXTRACT"
    result.update(status=status, hash_ok=hash_ok, conflict=conflict)
    return result


def rendered_value_for_field(extract: dict, field: str, statement: str) -> tuple[str, str, str]:
    if statement != "PNL":
        return "", "", "NOT_APPLICABLE_RENDERED_PNL_ONLY"
    rendered_field = RENDERED_FIELD_ALIASES.get(field, field)
    value = extract.get("values", {}).get(rendered_field, "")
    if not value:
        return "", rendered_field, "NOT_TRANSCRIBED"
    return value, rendered_field, "RENDERED_VALUE_PRESENT"


def rendered_crosscheck(
    request: dict,
    fact: dict,
    raw_value: Decimal | None,
    raw_unit: str,
    rendered: dict,
    rendered_checks: list[dict],
    rendered_anomalies: list[dict],
) -> dict:
    primary = rendered["primary"]
    rendered_scale = primary.get("sourceScale", "LAKH")
    value, rendered_field, presence = rendered_value_for_field(primary, fact["field"], fact["statement"])
    alternate_value, alternate_field, alternate_presence = rendered_value_for_field(rendered.get("alternate", {}), fact["field"], fact["statement"])
    result = {
        "value": value, "field": rendered_field, "presence": presence,
        "alternate_value": alternate_value, "alternate_field": alternate_field, "alternate_presence": alternate_presence,
        "alternate_extract_sha256": rendered.get("alternate_extract_sha256", ""),
        "unit": ("INR_PER_SHARE" if fact["field"] in ("EPS_BASIC", "EPS_DILUTED") else rendered_scale) if value and fact["statement"] == "PNL" else "",
        "difference_inr": "", "status": "NOT_AVAILABLE", "checks": rendered_checks,
        "anomalies": rendered_anomalies,
    }
    if rendered["conflict"]:
        result["status"] = "CONFLICTING_RENDERED_VERSIONS_NOT_RESOLVED"
        return result
    if not rendered["hash_ok"]:
        result["status"] = "RENDERED_HASH_NOT_VERIFIED"
        return result
    if not value or raw_value is None:
        result["status"] = presence
        return result
    try:
        shown = Decimal(value.replace(",", ""))
    except InvalidOperation:
        result["status"] = "RENDERED_VALUE_NOT_NUMERIC"
        return result
    if raw_unit == "INR":
        if rendered_scale not in SCALE_FACTOR:
            result["status"] = "UNKNOWN_RENDERED_SCALE"
            return result
        shown_inr = shown * SCALE_FACTOR[rendered_scale]
        difference = raw_value - shown_inr
        result["difference_inr"] = decimal_text(difference)
        result["status"] = f"EXACT_MATCH_AFTER_RENDERED_{rendered_scale}_SCALE" if difference == 0 else "DIFF_RETAINED"
    else:
        # EPS and counts are not multiplied by the filing's general money scale.
        difference = raw_value - shown
        result["difference_inr"] = ""
        result["status"] = "EXACT_MATCH_UNSCALED" if difference == 0 else "DIFF_RETAINED_UNSCALED"
    if raw_value == 0 and fact.get("decimals", "") not in ("", "INF"):
        result["status"] = "ZERO_PRECISION_REVIEW_" + result["status"]
    return result


def gate_fields(request: dict, sector_population_found: bool) -> dict:
    if request["sector_gate"] == "GOVERNED_SECTOR_POPULATION_REQUIRED":
        sector_status = "IPD_SECTOR_POPULATION_EXPORT_NOT_FOUND; GATE_UNRESOLVED" if not sector_population_found else "IPD_EXPORT_PRESENT_BUT_NOT_VALIDATED_FOR_THIS_REVIEW"
    else:
        sector_status = "ROW_SECTOR_PRESENT; DATASET_LEVEL_GATE_STILL_UNRESOLVED"
    return {
        "roster_gate_status": "ROSTER_IDENTITY_REVIEW_ONLY; NO_LIVE_ROSTER_ADMISSION",
        "sector_gate_status": request["sector_gate"],
        "sector_population_status": sector_status,
        "installer_gate_status": "NOT_RUN; NO_VERIFIED_COMPLETE_CANDIDATE_PACKAGE",
        "pdf_gate_status": ("PDF_ONLY_NO_MACHINE_READABLE_XBRL" if request["symbol"] in ("GRAUWEIL", "JPL")
                            else request["pdf_url_state"]),
    }


def request_evidence_hashes(request: dict) -> dict[str, str]:
    return dict(
        part.split("=", 1) for part in request.get("evidence_sha256", "").split("; ") if "=" in part
    )


def issuer_base(request: dict, sector_population_found: bool) -> dict:
    evidence = request_evidence_hashes(request)
    row = {
        "request_row_number": "", "symbol": request["symbol"], "issuer_id": request["issuer_id"],
        "legal_name": request["legal_name"], "isin": request["isin"], "cin": request["cin"],
        "cin_status": request["cin_status"], "required_period": request["required_period"],
        "required_scopes": request["required_scopes"], "selected_filing_scope": request["selected_filing_scope"],
        "scope_status": request["scope_status"], "filing_subtype_review": request["filing_subtype_review"],
        "selected_seq_id": request["selected_seq_id"], "filed_at_review": request["filed_at_review"],
        "filed_at_status": request["filed_at_status"],
        "metadata_xbrl_url_review_only": request["metadata_xbrl_url_review_only"],
        "rendered_url_review_only": request["rendered_url_review_only"],
        "rendered_variant_files": request["rendered_variant_files"],
        "rendered_variant_status": request["rendered_variant_status"],
        "pdf_url_state": request["pdf_url_state"], "pdf_url_review_only": request["pdf_url_review_only"],
        "request_rendered_extracts_sha256": evidence.get("RENDERED_EXTRACTS_SHA256", ""),
        "request_candidate_json_sha256": evidence.get("CANDIDATE_JSON_SHA256", ""),
        "request_primary_html_sha256": evidence.get("HTML_SHA256", evidence.get("PRIMARY_HTML_SHA256", "")),
        "request_alternate_html_sha256": evidence.get("ALTERNATE_HTML_SHA256", ""),
        "source_scale_review": request["source_scale_review"],
        "admission_status": request["admission_status"], "canonical_values_accepted": "0",
    }
    row.update(gate_fields(request, sector_population_found))
    return row


def make_checklist(summary: dict, output: Path) -> str:
    counts = summary["counts"]
    sector_text = (
        "no IPD-exported `sector-population.json` was found in the reviewed workspace/upload trees"
        if not summary["sector_population_file_found"]
        else "an IPD export is present but was not validated for this review"
    )
    return f"""# 63-issuer annual-report/XML review — installation checklist

## Current state

- **{ADMISSION}**. No canonical value was accepted, no dataset was installed, and no portfolio or Windows data root was written.
- The field evidence and scoped diff contain **{counts['field_rows']}** rows at the original grain. The issuer disposition file contains **{counts['request_rows']}** rows, including the two PDF-only issuers.
- The technical candidate is review-only and partial; it is not an installation package. Canonical value columns in the disposition and diff files are blank throughout; the technical CSV contains no canonical values.
- Raw XML member names and SHA-256 hashes are in `raw_xml_manifest.csv`; raw element text and context attributes remain in `field_dispositions_3050.csv`.

## Review outputs

- `all_value_review_normalization.csv`: every supplied field row, with raw and normalized review values kept separate.
- `scoped_technical_candidate.csv`: technically filtered review values only; **not for installation**.
- `scoped_diff_3050.csv`: supplied extract versus that review candidate for every original field key; this is not a live-dataset diff.
- `field_dispositions_3050.csv`: exact field, scope, statement, revision, scale, rendered-provenance, gate, and admission dispositions.
- `issuer_dispositions_63.csv`: all request rows, including PDF-only GRAUWEIL and JPL.
- `raw_xml_manifest.csv` and `run_summary.json`: source identity, counts, and output hashes.

## Remaining gates — do not bypass

1. Resolve the governed sector population export and exact roster-count agreement. Current request states include {counts['governed_sector_required']} governed-population-required rows and {counts['row_sector_present']} row-sector-present rows; {sector_text}.
2. Resolve GRAUWEIL and JPL as PDF-only sources. Do not infer an XML instance, a filing date, or a selected scope. GRAUWEIL's exact filing time and JPL's filing/publication date remain unresolved.
3. Reconcile the {counts['no_tag_mapping']} `NO_TAG_MAPPING`, {counts['not_reported']} `NOT_REPORTED`, {counts['zero_placeholder']} `ZERO_PLACEHOLDER`, and {counts['conflicts_with_published']} `CONFLICTS_WITH_PUBLISHED` field rows. Blank and missing values are not zero.
4. Resolve the hardened missing-input flags ({counts['new_missing_input_issuers']} issuers), all rendered non-PASS checks, the seven conflicting rendered-version issuers, and the {counts['request_nonpreferred_rendered_pack_references']} request rows whose recorded extract hash references the non-preferred alternate pack. Do not prefer either rendered version or pack without evidence.
5. Preserve the XML rounding label for review scaling. The request/XML scale mismatches affect {counts['scale_mismatch_issuers']} issuers; `decimals` is precision only and is never a multiplier. Rounded zero facts are not canonical zeros. Preserve and resolve the {counts['sign_rule_violation_fields']} contract sign-rule warnings without flipping signs.
6. Complete all applicable PNL, BS, and CF statements and validate the roster identity, selected scope, revision, filing date, and source hashes. The two extra rendered extracts for INFY and RATEGAIN are outside this request and were not used.
7. Build a separate complete, verified candidate package only after the gates above are resolved. The technical CSV in this directory must not be passed to the installer.

## Commands for the owner

Regenerate these review artifacts without network or dataset writes:

```bash
cd /home/user/iips-review-recovered
python scripts/iid_63_issuer_review.py \\
  --uploads /tmp/arena-coding-uploads \\
  --evidence-root outputs/iid-financial-evidence-source-2026-12-26 \\
  --output outputs/iid-63-issuer-review-2026-12-26 --overwrite
```

Run the focused checks (not the full suite):

```bash
cd /home/user/iips-review-recovered
python -m unittest scripts/test_fill_xbrl_v2_review.py scripts/test_iid_63_issuer_review.py -v
cd iips-platform && npm run typecheck
cd ../frontend && npm run typecheck && npm run build
```

The owner runs the full-suite gate and reports its result; it was not run by this review:

```bash
cd /home/user/iips-review-recovered/frontend
npm run test:ci
node .ci/assert-tests.js .vitest-report.json
```

For the platform suites, the owner should run and retain the TAP summaries and guards used by CI:

```bash
cd /home/user/iips-review-recovered/iips-platform
npm run test:unit
npm run test:integration
npm run test:iid
npm run test:regression
```

Only after a complete verified package exists, the installer syntax is:

```bash
cd /home/user/iips-review-recovered/iips-platform
npx tsx src/investment/cli/install-verified-dataset.ts \\
  --candidate-dir <verified-candidate-root> --data-dir <owner-data-root> \\
  --expect-version sha256:<64-lowercase-hex>
```

That command is intentionally **not run** for this review. The candidate directory above must be a complete verified dataset package, not `scoped_technical_candidate.csv`.
"""


def generate(uploads: Path, evidence_root: Path, output: Path, overwrite: bool = False) -> dict:
    if output.exists() and any(output.iterdir()) and not overwrite:
        raise FileExistsError(f"refusing to overwrite non-empty review directory: {output}")
    output.mkdir(parents=True, exist_ok=True)
    request_path = uploads / "iid-63-issuers-data-request-2026-12-26.csv"
    facts_path = uploads / "facts_all.csv"
    status_path = uploads / "status_all.csv"
    zip_path = uploads / "63issuersrawxml.zip.txt"
    rendered_path = uploads / "rendered-extracts.json"
    rendered_alternate_path = uploads / "rendered-extracts-2.json"
    validation_path = uploads / "extract-validation.json"
    anomaly_path = uploads / "anomaly-reconciliation.json"
    request = read_csv(request_path, "cp1252")
    facts = read_csv(facts_path, "utf-8-sig")
    statuses = read_csv(status_path, "utf-8-sig")
    if len(request) != 63 or len(facts) != 3050 or len(statuses) != 63:
        raise ValueError(f"unexpected input counts: request={len(request)}, facts={len(facts)}, status={len(statuses)}")
    request_by_symbol = {row["symbol"]: row for row in request}
    status_by_symbol = {row["symbol"]: row for row in statuses}
    if len(request_by_symbol) != 63 or len(status_by_symbol) != 63:
        raise ValueError("duplicate request or status symbol")
    for row in facts:
        req = request_by_symbol.get(row["symbol"])
        if req is None or req["issuer_id"] != row["issuer_id"] or req["metadata_xbrl_url_review_only"] != row["filing_url"]:
            raise ValueError(f"fact identity/URL mismatch: {row['symbol']}/{row['field']}")
        if row["scope"] != req["selected_filing_scope"] or row["period_end"] != END:
            raise ValueError(f"fact scope/period mismatch: {row['symbol']}/{row['field']}")
    rendered = json.loads(rendered_path.read_text(encoding="utf-8"))["extracts"]
    rendered_alternate = json.loads(rendered_alternate_path.read_text(encoding="utf-8"))["extracts"]
    primary_by_symbol = {row["symbol"]: row for row in rendered}
    alternate_by_symbol = {row["symbol"]: row for row in rendered_alternate}
    validation = json.loads(validation_path.read_text(encoding="utf-8"))["checks"]
    anomalies = json.loads(anomaly_path.read_text(encoding="utf-8"))["entries"]
    checks_by_symbol_field: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for check in validation:
        symbol, _, target = check["check"].partition(".")
        checks_by_symbol_field[(symbol, target)].append(check)
    anomaly_by_symbol_field: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for entry in anomalies:
        symbol, _, target = entry["check"].partition(".")
        anomaly_by_symbol_field[(symbol, target)].append(entry)
    checks_by_symbol: dict[str, list[dict]] = defaultdict(list)
    for check in validation:
        checks_by_symbol[check["check"].split(".", 1)[0]].append(check)
    metadata_by_symbol = {}
    for req in request:
        path = evidence_root / "metadata" / f"{req['symbol']}.json"
        metadata_by_symbol[req["symbol"]] = json.loads(path.read_text(encoding="utf-8")).get("data", []) if path.is_file() else []
    sector_search_roots = [output.parent, uploads, Path("iips-platform")]
    sector_population_found = any(
        root.exists() and any(root.rglob("sector-population.json"))
        for root in sector_search_roots
    ) or Path("sector-population.json").is_file()
    issuers: dict[str, dict] = {}
    raw_manifest = []
    field_records: list[dict] = []
    input_hashes = {path.name: sha256_file(path) for path in (request_path, facts_path, status_path, zip_path, rendered_path, rendered_alternate_path, validation_path, anomaly_path)}
    primary_pack_sha256 = input_hashes[rendered_path.name]
    alternate_pack_sha256 = input_hashes[rendered_alternate_path.name]
    with tempfile.TemporaryDirectory(prefix="iid-63-xml-") as temporary, ZipFile(zip_path) as archive:
        temp_root = Path(temporary)
        members = {Path(info.filename).stem: info for info in archive.infolist() if not info.is_dir()}
        if len(members) != 61:
            raise ValueError(f"expected 61 XML members, found {len(members)}")
        for request_index, req in enumerate(request, 1):
            symbol = req["symbol"]
            issuer = issuer_base(req, sector_population_found)
            issuer["request_row_number"] = str(request_index)
            issuers[symbol] = issuer
            info = members.get(symbol)
            if info is None or not req["metadata_xbrl_url_review_only"].startswith("http"):
                issuer.update({
                    "xml_member": "", "xml_sha256": "", "xml_rounding_label": "", "xml_rounding_scale": "",
                    "scale_reconciliation_status": "NO_XML_SOURCE", "metadata_reconciliation_status": "PDF_ONLY_NO_METADATA_ROWS",
                    "metadata_revision_remark": "", "rendered_version_status": "NO_RENDERED_NSE_ROW",
                    "rendered_primary_file": "", "rendered_primary_file_sha256": "", "rendered_primary_extract_sha256": "",
                    "rendered_alternate_file": "", "rendered_alternate_file_sha256": "", "rendered_alternate_extract_sha256": "",
                    "rendered_primary_pack_sha256": primary_pack_sha256, "rendered_alternate_pack_sha256": alternate_pack_sha256,
                    "request_rendered_extract_hash_status": "NO_RENDERED_EXTRACT_REFERENCE",
                    "request_html_hash_status": "PDF_ONLY_NO_RENDERED_NSE_ROW", "provenance_gate_status": "PDF_ONLY_SOURCE_UNRESOLVED",
                    "supplied_status": status_by_symbol[symbol]["status"], "supplied_flags": status_by_symbol[symbol]["flags"],
                    "hardened_flags": "", "new_hardened_flags": "", "field_row_count": "0",
                    "technical_candidate_status": "PDF_ONLY_NO_XML_FIELD_ROWS",
                    "technical_exclusion_reasons": "PDF_ONLY_SOURCE; NO_XML_OR_RENDERED_NSE_ROW; NO_DATE_OR_SCOPE_INFERENCE",
                    "candidate_field_count": "0", "disposition": ADMISSION,
                })
                continue
            data = archive.read(info)
            xml_path = temp_root / f"{symbol}.xml"
            xml_path.write_bytes(data)
            xml = parse_xml(data)
            rounding_label = xml["metadata"]["LevelOfRounding"]
            xml_scale = SCALE_BY_LABEL.get(rounding_label.upper(), "")
            safe_parsed = extractor.parse(str(xml_path))
            hardened_flags, _, _ = extractor.checks(safe_parsed, req)
            metadata_status, metadata_row, metadata_mismatches = metadata_reconciliation(req, metadata_by_symbol[symbol])
            rendered_info = reconcile_rendered(req, primary_by_symbol.get(symbol), alternate_by_symbol.get(symbol), evidence_root)
            evidence = request_evidence_hashes(req)
            request_rendered_hash = evidence.get("RENDERED_EXTRACTS_SHA256", "")
            if request_rendered_hash == primary_pack_sha256:
                request_rendered_hash_status = "MATCHES_PRIMARY_EXTRACT_PACK"
            elif request_rendered_hash == alternate_pack_sha256:
                request_rendered_hash_status = "REQUEST_REFERENCE_MATCHES_NON_PREFERRED_ALTERNATE_PACK; PRIMARY_PACK_DIFFERS"
            else:
                request_rendered_hash_status = "REQUEST_RENDERED_EXTRACT_HASH_MISMATCH"
            expected_primary_html = evidence.get("HTML_SHA256", evidence.get("PRIMARY_HTML_SHA256", ""))
            expected_alternate_html = evidence.get("ALTERNATE_HTML_SHA256", "")
            html_mismatches = []
            if not expected_primary_html or expected_primary_html != rendered_info["primary_file_sha256"]:
                html_mismatches.append("PRIMARY_HTML")
            if expected_alternate_html and expected_alternate_html != rendered_info["alternate_file_sha256"]:
                html_mismatches.append("ALTERNATE_HTML")
            request_html_status = "MATCHES_REQUEST_HTML_REFERENCES" if not html_mismatches else "HTML_HASH_MISMATCH(" + ",".join(html_mismatches) + ")"
            if request_rendered_hash_status != "MATCHES_PRIMARY_EXTRACT_PACK" or html_mismatches:
                provenance_gate_status = "UNRESOLVED_REQUEST_RENDERED_PROVENANCE"
            else:
                provenance_gate_status = "REQUEST_PRIMARY_PACK_REFERENCE_REVIEWED"
            scale_status = "MATCH" if req["source_scale_review"] == xml_scale else f"REQUEST_{req['source_scale_review']}_XML_{xml_scale or 'UNKNOWN'}_USE_XML_FOR_REVIEW"
            issuer.update({
                "xml_member": info.filename, "xml_sha256": sha256_bytes(data), "xml_rounding_label": rounding_label,
                "xml_rounding_scale": xml_scale, "scale_reconciliation_status": scale_status,
                "metadata_reconciliation_status": metadata_status,
                "metadata_revision_remark": metadata_row.get("revision_Remark", ""),
                "metadata_revised_date": metadata_row.get("revised_Date", ""),
                "metadata_creation_date": metadata_row.get("creation_Date", ""),
                "rendered_version_status": rendered_info["status"],
                "rendered_primary_file": rendered_info["primary_file"],
                "rendered_primary_file_sha256": rendered_info["primary_file_sha256"],
                "rendered_primary_extract_sha256": rendered_info["primary_extract_sha256"],
                "rendered_alternate_file": rendered_info["alternate_file"],
                "rendered_alternate_file_sha256": rendered_info["alternate_file_sha256"],
                "rendered_alternate_extract_sha256": rendered_info["alternate_extract_sha256"],
                "rendered_primary_pack_sha256": primary_pack_sha256, "rendered_alternate_pack_sha256": alternate_pack_sha256,
                "request_rendered_extract_hash_status": request_rendered_hash_status,
                "request_html_hash_status": request_html_status, "provenance_gate_status": provenance_gate_status,
                "supplied_status": status_by_symbol[symbol]["status"],
                "supplied_flags": status_by_symbol[symbol]["flags"],
                "hardened_flags": "; ".join(hardened_flags),
                "new_hardened_flags": "; ".join(flag for flag in hardened_flags if flag not in status_by_symbol[symbol]["flags"].split("; ")),
                "field_row_count": "50", "technical_candidate_status": "PENDING",
                "technical_exclusion_reasons": "", "candidate_field_count": "0",
                "disposition": ADMISSION,
            })
            issuer["_rendered"] = rendered_info
            issuer["_metadata_mismatches"] = metadata_mismatches
            issuer["_blockers"] = []
            if metadata_status != "MATCH_SELECTED_METADATA":
                issuer["_blockers"].append(metadata_status)
            if not rendered_info["hash_ok"]:
                issuer["_blockers"].append("RENDERED_HASH_MISMATCH")
            if rendered_info["conflict"]:
                issuer["_blockers"].append("RENDERED_VERSION_CONFLICT")
            symbol_checks = checks_by_symbol.get(symbol, [])
            nonpass = sorted({check["state"] for check in symbol_checks if check["state"] != "PASS"})
            if not symbol_checks or nonpass:
                issuer["_blockers"].append("RENDERED_CHECKS_NOT_ALL_PASS(" + (",".join(nonpass) or "NO_CHECKS") + ")")
            if not xml_scale:
                issuer["_blockers"].append("UNKNOWN_XML_ROUNDING_SCALE")
            if not iso_date(req["filed_at_review"]):
                issuer["_blockers"].append("FILED_AT_UNKNOWN")
            for flag in hardened_flags:
                if flag.startswith("SCALE_LABEL_MISMATCH"):
                    # The review scale is explicitly reconciled to the XML label above.
                    continue
                issuer["_blockers"].append(flag)
            raw_manifest.append({
                "symbol": symbol, "issuer_id": req["issuer_id"], "zip_member": info.filename,
                "xml_sha256": sha256_bytes(data), "filing_url": req["metadata_xbrl_url_review_only"],
                "xml_rounding_label": rounding_label, "xml_rounding_scale": xml_scale,
                "annual_context_count": len(xml["annual"]), "instant_context_count": len(xml["instant"]),
                "selected_fact_count": sum(len(values) for values in xml["facts"]["A"].values()) + sum(len(values) for values in xml["facts"]["I"].values()),
                "metadata_reconciliation_status": metadata_status, "hardened_flags": "; ".join(hardened_flags),
            })
            issuer["_xml"] = xml
            issuer["_request"] = req
        # Build the original 3,050 field rows in their supplied order.
        for fact_index, fact in enumerate(facts, 1):
            symbol = fact["symbol"]
            issuer = issuers[symbol]
            req = issuer["_request"]
            xml = issuer["_xml"]
            elements = selected_elements(xml, fact["statement"], fact["xbrl_tag"])
            element = elements[0] if elements else None
            raw_error = ""
            raw_status = "NO_CONFIRMED_TAG" if not fact["xbrl_tag"] else "NO_EXACT_TAG_IN_SELECTED_CONTEXT"
            raw_text = ""
            raw_decimal = None
            raw_unit = ""
            raw_inr = ""
            raw_context = ""
            raw_context_start = raw_context_end = raw_context_instant = ""
            raw_dimensional = ""
            raw_decimals = ""
            raw_unit_ref = ""
            raw_unit_measure = ""
            raw_nil = ""
            unit_mismatch = False
            raw_matching_count = str(len(elements))
            if len({(e.text or "").strip() for e in elements}) > 1:
                raw_error = "CONFLICTING_RAW_ELEMENT_VALUES"
                raw_status = raw_error
            elif element is not None:
                raw_text = (element.text or "").strip()
                raw_decimal = decimal_value(raw_text)
                raw_decimals = element.get("decimals", "")
                raw_unit_ref = element.get("unitRef", "")
                raw_unit_measure = xml["units"].get(raw_unit_ref, "")
                raw_unit = fact["unit"]
                required_unit = expected_unit(fact["field"], raw_unit)
                measure_upper = raw_unit_measure.upper()
                if required_unit == "INR" and "ISO4217:INR" not in measure_upper:
                    unit_mismatch = True
                elif required_unit == "INRPerShare" and ("ISO4217:INR" not in measure_upper or "SHARES" not in measure_upper):
                    unit_mismatch = True
                raw_context = element.get("contextRef", "")
                context = xml["contexts"].get(raw_context, {})
                raw_context_start = context.get("start", "")
                raw_context_end = context.get("end", "")
                raw_context_instant = context.get("instant", "")
                raw_dimensional = str(context.get("dimensional", True)).upper()
                raw_nil = str(any(local(key) == "nil" and (value or "").lower() == "true" for key, value in element.attrib.items())).upper()
                if raw_unit == "INR":
                    raw_inr = raw_text
                if fact["status"] == "REPORTED":
                    if raw_decimal is None or raw_text != fact["value"]:
                        raw_error = "REPORTED_VALUE_DOES_NOT_MATCH_RAW_XML"
                    elif raw_unit != expected_unit(fact["field"], raw_unit) or unit_mismatch:
                        raw_error = "UNIT_MISMATCH"
                    elif raw_nil == "TRUE":
                        raw_error = "NIL_FACT_NOT_ZERO"
                    elif not precision_ok(raw_decimal, raw_decimals):
                        raw_error = "PRECISION_INCREMENT_MISMATCH"
                    else:
                        raw_status = "MATCH_SELECTED_ANNUAL_OR_INSTANT_CONTEXT"
                elif fact["status"] in ("ZERO_PLACEHOLDER", "CONFLICTS_WITH_PUBLISHED"):
                    raw_status = "RAW_ELEMENT_RECOVERED_BUT_SUPPLIED_VALUE_WITHHELD"
                elif fact["status"] == "NOT_REPORTED":
                    raw_error = "TAG_PRESENT_BUT_SUPPLIED_NOT_REPORTED"
                    raw_status = raw_error
            elif fact["status"] == "REPORTED":
                raw_error = "REPORTED_TAG_MISSING_FROM_SELECTED_CONTEXT"
                raw_status = raw_error
            elif fact["status"] == "NOT_REPORTED":
                raw_status = "NO_EXACT_TAG_IN_SELECTED_CONTEXT"
            elif fact["status"] == "NO_TAG_MAPPING":
                raw_status = "NO_CONFIRMED_TAG; ALTERNATE_SCAN_IS_NOT_A_MAPPING"
            else:
                raw_error = "RAW_ELEMENT_MISSING_FOR_WITHHELD_STATUS"
                raw_status = raw_error
            if raw_error:
                issuer["_blockers"].append(f"{symbol}.{fact['field']}:{raw_error}")
            xml_scale = issuer["xml_rounding_scale"]
            review_value = review_unit = review_inr = ""
            if raw_decimal is not None and fact["status"] in ("REPORTED", "ZERO_PLACEHOLDER", "CONFLICTS_WITH_PUBLISHED") and not raw_error:
                if raw_unit == "INR":
                    if not xml_scale:
                        raw_error = "UNKNOWN_XML_ROUNDING_SCALE"
                        issuer["_blockers"].append(f"{symbol}.{fact['field']}:UNKNOWN_XML_ROUNDING_SCALE")
                    else:
                        review_value = decimal_text(raw_decimal / SCALE_FACTOR[xml_scale])
                        review_unit = xml_scale
                        review_inr = decimal_text(raw_decimal)
                else:
                    review_value = decimal_text(raw_decimal)
                    review_unit = "INR_PER_SHARE" if raw_unit == "INRPerShare" else "COUNT"
                    review_inr = ""
            sign_warning = sign_violation(fact["field"], raw_decimal)
            if sign_warning:
                issuer["_blockers"].append(f"{symbol}.{fact['field']}:SIGN_RULE_VIOLATION")
            alternate = ""
            if fact["status"] == "NO_TAG_MAPPING" and fact["field"] == "PROPERTY_PLANT_AND_EQUIPMENT":
                candidates = selected_elements(xml, "BS", "FixedAssets")
                alternate = " | ".join(
                    f"FixedAssets(context={e.get('contextRef', '')};value={(e.text or '').strip()};decimals={e.get('decimals', '')};unitRef={e.get('unitRef', '')})"
                    for e in candidates
                )
            rendered_field_name = RENDERED_FIELD_ALIASES.get(fact["field"], fact["field"])
            if fact["statement"] == "PNL":
                checks = checks_by_symbol_field.get((symbol, fact["field"]), []) or checks_by_symbol_field.get((symbol, rendered_field_name), [])
                anomaly_entries = anomaly_by_symbol_field.get((symbol, fact["field"]), []) or anomaly_by_symbol_field.get((symbol, rendered_field_name), [])
            else:
                checks = []
                anomaly_entries = []
            crosscheck = rendered_crosscheck(req, fact, raw_decimal, raw_unit, issuer["_rendered"], checks, anomaly_entries)
            record = {
                "fact_row_number": str(fact_index), "request_row_number": issuer["request_row_number"],
                "symbol": symbol, "issuer_id": fact["issuer_id"], "statement": fact["statement"],
                "field": fact["field"], "field_index": str(FIELD_ORDER.index(fact["field"]) + 1),
                "scope": fact["scope"], "period_start": START, "period_end": fact["period_end"],
                "statement_classification": ("BANKING" if extractor.is_bank(req) else "NBFC" if extractor.is_nbfc(req) else "GENERAL") + f";{fact['statement']};" + ("INSTANT" if fact["statement"] == "BS" else "DURATION"),
                "supplied_status": fact["status"], "supplied_value": fact["value"], "supplied_unit": fact["unit"],
                "supplied_decimals": fact["decimals"], "supplied_xbrl_tag": fact["xbrl_tag"],
                "raw_xml_member": issuer["xml_member"], "raw_xml_sha256": issuer["xml_sha256"],
                "raw_xml_element": fact["xbrl_tag"], "raw_xml_context_id": raw_context,
                "raw_xml_context_start": raw_context_start, "raw_xml_context_end": raw_context_end,
                "raw_xml_context_instant": raw_context_instant, "raw_xml_context_dimensional": raw_dimensional,
                "raw_xml_text": raw_text, "raw_xml_value_inr": raw_inr, "raw_xml_unit": raw_unit,
                "raw_xml_unit_ref": raw_unit_ref, "raw_xml_unit_measure": raw_unit_measure,
                "raw_xml_decimals": raw_decimals, "raw_xml_nil": raw_nil,
                "raw_xml_matching_element_count": raw_matching_count, "raw_xml_evidence_status": raw_status,
                "raw_xml_error": raw_error, "alternate_tag_candidates_not_mapped": alternate,
                "xml_rounding_label": issuer["xml_rounding_label"], "xml_rounding_scale": xml_scale,
                "request_source_scale": req["source_scale_review"], "scale_reconciliation_status": issuer["scale_reconciliation_status"],
                "precision_increment_inr": decimal_text(precision_increment(raw_decimals)) if raw_decimals and raw_unit == "INR" else "",
                "zero_precision_status": ("ROUNDED_ZERO_NOT_EXACT" if raw_decimal == 0 and raw_decimals not in ("", "INF") else "NONZERO_OR_UNSCALED" if raw_decimal is not None else "NO_RAW_VALUE"),
                "contract_sign_status": "SIGN_RULE_VIOLATION" if sign_warning else "OK_OR_NOT_APPLICABLE",
                "review_normalized_value": review_value, "review_normalized_unit": review_unit,
                "review_normalized_value_inr": review_inr,
                "rendered_version_status": issuer["rendered_version_status"],
                "request_rendered_extract_hash_status": issuer["request_rendered_extract_hash_status"],
                "request_html_hash_status": issuer["request_html_hash_status"], "provenance_gate_status": issuer["provenance_gate_status"],
                "rendered_primary_file": issuer["rendered_primary_file"],
                "rendered_primary_file_sha256": issuer["rendered_primary_file_sha256"],
                "rendered_alternate_file": issuer["rendered_alternate_file"],
                "rendered_alternate_file_sha256": issuer["rendered_alternate_file_sha256"],
                "rendered_value": crosscheck["value"], "rendered_field": crosscheck["field"],
                "rendered_alternate_value": crosscheck["alternate_value"], "rendered_alternate_field": crosscheck["alternate_field"],
                "rendered_alternate_presence": crosscheck["alternate_presence"], "rendered_alternate_extract_sha256": crosscheck["alternate_extract_sha256"],
                "rendered_unit": crosscheck["unit"], "rendered_crosscheck_status": crosscheck["status"],
                "rendered_crosscheck_difference_inr": crosscheck["difference_inr"],
                "rendered_check_state": ";".join(check["state"] for check in checks) or "NO_FIELD_CHECK",
                "rendered_check_detail": " | ".join(check.get("detail", "") for check in checks),
                "rendered_anomaly_state": ";".join(entry.get("reviewState", entry.get("state", "")) for entry in anomaly_entries),
                "rendered_anomaly_detail": " | ".join(entry.get("detail", "") for entry in anomaly_entries),
                "metadata_reconciliation_status": issuer["metadata_reconciliation_status"],
                "revision_disposition": ("REVISION_SELECTED; REMARK_RETAINED; EARLIER_VERSION_NOT_ADMITTED" if req["filing_subtype_review"] == "Revision" else "ORIGINAL_SELECTED" if req["filing_subtype_review"] == "Original" else "UNRESOLVED_PDF_ONLY"),
                "supplied_flags": issuer["supplied_flags"], "hardened_flags": issuer["hardened_flags"],
                "new_hardened_flags": issuer["new_hardened_flags"],
                "roster_gate_status": issuer["roster_gate_status"], "sector_gate_status": issuer["sector_gate_status"],
                "sector_population_status": issuer["sector_population_status"], "installer_gate_status": issuer["installer_gate_status"],
                "pdf_gate_status": issuer["pdf_gate_status"], "admission_status": ADMISSION,
                "canonical_value": "", "canonical_value_status": "NOT_ADMITTED", "canonical_values_accepted": "0",
                "candidate_value": "", "candidate_unit": "", "candidate_value_inr": "",
                "technical_candidate_status": "PENDING", "candidate_exclusion_reason": "",
                "_issuer": issuer, "_fact": fact, "_raw_decimal": raw_decimal, "_raw_unit": raw_unit,
                "_review_value": review_value, "_review_unit": review_unit, "_review_inr": review_inr,
                "_raw_error": raw_error,
            }
            field_records.append(record)
    # Finalize issuer-level technical gates only after every raw row has been checked.
    for symbol, issuer in issuers.items():
        if issuer.get("_xml") is None:
            continue
        blockers = list(dict.fromkeys(issuer["_blockers"]))
        issuer["_blockers"] = blockers
        issuer["technical_candidate_status"] = "TECHNICAL_REVIEW_CANDIDATE_NOT_ADMITTED" if not blockers else "EXCLUDED_TECHNICAL_GATE"
        issuer["technical_exclusion_reasons"] = "; ".join(blockers)
    # Candidate values are all-or-nothing at issuer level, then field-level for missing/zero evidence.
    for record in field_records:
        issuer = record["_issuer"]
        fact = record["_fact"]
        reasons = []
        if issuer["technical_candidate_status"] != "TECHNICAL_REVIEW_CANDIDATE_NOT_ADMITTED":
            reasons.append("ISSUER_TECHNICAL_GATE")
        if record["_raw_error"]:
            reasons.append(record["_raw_error"])
        if fact["status"] != "REPORTED":
            reasons.append(fact["status"])
        raw_decimal = record["_raw_decimal"]
        if raw_decimal == 0:
            reasons.append("ZERO_NOT_CANONICAL")
        if record["_raw_unit"] == "INR" and raw_decimal is not None and not precision_ok(raw_decimal, fact["decimals"]):
            reasons.append("PRECISION_INCREMENT_MISMATCH")
        if record["contract_sign_status"] == "SIGN_RULE_VIOLATION":
            reasons.append("SIGN_RULE_VIOLATION")
        eligible = not reasons and record["_review_value"] != ""
        if eligible:
            record["candidate_value"] = record["_review_value"]
            record["candidate_unit"] = record["_review_unit"]
            record["candidate_value_inr"] = record["_review_inr"]
            record["technical_candidate_status"] = "TECHNICAL_CANDIDATE_VALUE_NOT_ADMITTED"
            record["candidate_exclusion_reason"] = ""
            record["field_disposition"] = "TECHNICAL_CANDIDATE_VALUE_NOT_ADMITTED"
        else:
            record["technical_candidate_status"] = "EXCLUDED_FROM_TECHNICAL_CANDIDATE"
            record["candidate_exclusion_reason"] = ";".join(dict.fromkeys(reasons)) or "NO_REVIEW_VALUE"
            if record["_raw_error"]:
                record["field_disposition"] = "ERROR_RAW_XML_MISMATCH"
            elif fact["status"] == "NO_TAG_MAPPING":
                record["field_disposition"] = "NO_TAG_MAPPING_NO_VALUE"
            elif fact["status"] == "NOT_REPORTED":
                record["field_disposition"] = "NOT_REPORTED_NO_ZERO_FILL"
            elif fact["status"] == "ZERO_PLACEHOLDER":
                record["field_disposition"] = "ZERO_PLACEHOLDER_NOT_ADMITTED"
            elif fact["status"] == "CONFLICTS_WITH_PUBLISHED":
                record["field_disposition"] = "CONFLICT_WITH_PUBLISHED_NOT_ADMITTED"
            elif raw_decimal == 0:
                record["field_disposition"] = "ROUNDED_OR_FILED_ZERO_NOT_CANONICAL"
            elif record["contract_sign_status"] == "SIGN_RULE_VIOLATION":
                record["field_disposition"] = "REVIEW_ONLY_SIGN_RULE_VIOLATION"
            else:
                record["field_disposition"] = "REVIEW_ONLY_NOT_IN_TECHNICAL_CANDIDATE"
        issuer["candidate_field_count"] = str(int(issuer["candidate_field_count"]) + int(eligible))
    # Candidate wide CSV is parser-shaped but deliberately not a dataset installation input.
    candidate_rows = []
    for symbol, issuer in issuers.items():
        if issuer["technical_candidate_status"] != "TECHNICAL_REVIEW_CANDIDATE_NOT_ADMITTED":
            continue
        req = issuer["_request"]
        row = {
            "issuer_id": req["issuer_id"], "period_type": "ANNUAL", "fiscal_year": "2026",
            "period_start": START, "period_end": END, "statement_scope": req["selected_filing_scope"],
            "taxonomy": "INDAS", "basis": "AS_FILED", "filing_ref": f"NSE-{req['selected_seq_id']}",
            "filed_at": iso_date(req["filed_at_review"]), "source_scale": issuer["xml_rounding_scale"],
            "normalization_version": "iid-63-review/1.0.0",
        }
        row.update({field: "" for field in FIELD_ORDER})
        for record in field_records:
            if record["symbol"] == symbol and record["candidate_value"]:
                row[record["field"]] = record["candidate_value"]
        candidate_rows.append(row)
    # Public CSV schemas. Internal Python objects are never serialized.
    normalized_fields = [
        "fact_row_number", "request_row_number", "symbol", "issuer_id", "statement", "field", "scope",
        "supplied_status", "supplied_value", "supplied_unit", "supplied_decimals", "raw_xml_member", "raw_xml_sha256",
        "raw_xml_element", "raw_xml_context_id", "raw_xml_text", "raw_xml_value_inr", "raw_xml_unit", "raw_xml_decimals",
        "xml_rounding_label", "xml_rounding_scale", "review_normalized_value", "review_normalized_unit", "review_normalized_value_inr",
        "zero_precision_status", "contract_sign_status", "provenance_gate_status", "rendered_alternate_value", "candidate_value", "candidate_unit", "candidate_value_inr", "canonical_value",
        "canonical_value_status", "canonical_values_accepted", "admission_status", "field_disposition", "candidate_exclusion_reason",
    ]
    disposition_fields = [
        "fact_row_number", "request_row_number", "symbol", "issuer_id", "statement", "field", "field_index", "scope",
        "period_start", "period_end", "statement_classification", "supplied_status", "supplied_value", "supplied_unit",
        "supplied_decimals", "supplied_xbrl_tag", "raw_xml_member", "raw_xml_sha256", "raw_xml_element", "raw_xml_context_id",
        "raw_xml_context_start", "raw_xml_context_end", "raw_xml_context_instant", "raw_xml_context_dimensional", "raw_xml_text",
        "raw_xml_value_inr", "raw_xml_unit", "raw_xml_unit_ref", "raw_xml_unit_measure", "raw_xml_decimals", "raw_xml_nil",
        "raw_xml_matching_element_count", "raw_xml_evidence_status", "raw_xml_error", "alternate_tag_candidates_not_mapped",
        "xml_rounding_label", "xml_rounding_scale", "request_source_scale", "scale_reconciliation_status", "precision_increment_inr",
        "zero_precision_status", "contract_sign_status", "review_normalized_value", "review_normalized_unit", "review_normalized_value_inr",
        "rendered_version_status", "request_rendered_extract_hash_status", "request_html_hash_status", "provenance_gate_status",
        "rendered_primary_file", "rendered_primary_file_sha256", "rendered_alternate_file", "rendered_alternate_file_sha256",
        "rendered_value", "rendered_field", "rendered_alternate_value", "rendered_alternate_field", "rendered_alternate_presence", "rendered_alternate_extract_sha256",
        "rendered_unit", "rendered_crosscheck_status", "rendered_crosscheck_difference_inr", "rendered_check_state", "rendered_check_detail", "rendered_anomaly_state",
        "rendered_anomaly_detail", "metadata_reconciliation_status", "revision_disposition", "supplied_flags", "hardened_flags",
        "new_hardened_flags", "roster_gate_status", "sector_gate_status", "sector_population_status", "installer_gate_status",
        "pdf_gate_status", "admission_status", "canonical_value", "canonical_value_status", "canonical_values_accepted",
        "candidate_value", "candidate_unit", "candidate_value_inr", "technical_candidate_status", "candidate_exclusion_reason",
        "field_disposition",
    ]
    diff_fields = [
        "diff_scope", "fact_row_number", "request_row_number", "symbol", "issuer_id", "statement", "field", "scope",
        "supplied_status", "supplied_value", "supplied_unit", "supplied_decimals", "contract_sign_status", "review_normalized_value", "review_normalized_unit",
        "candidate_value", "candidate_unit", "candidate_value_inr", "change_type", "candidate_exclusion_reason", "raw_xml_sha256",
        "canonical_value", "canonical_values_accepted", "admission_status",
    ]
    issuer_fields = [
        "request_row_number", "symbol", "issuer_id", "legal_name", "isin", "cin", "cin_status", "required_period", "required_scopes",
        "selected_filing_scope", "scope_status", "filing_subtype_review", "selected_seq_id", "filed_at_review", "filed_at_status",
        "metadata_xbrl_url_review_only", "rendered_url_review_only", "rendered_variant_files", "rendered_variant_status", "pdf_url_state",
        "pdf_url_review_only", "request_rendered_extracts_sha256", "request_candidate_json_sha256", "request_primary_html_sha256", "request_alternate_html_sha256",
        "xml_member", "xml_sha256", "xml_rounding_label", "xml_rounding_scale", "source_scale_review",
        "scale_reconciliation_status", "metadata_reconciliation_status", "metadata_revision_remark", "metadata_revised_date", "metadata_creation_date",
        "rendered_version_status", "rendered_primary_file", "rendered_primary_file_sha256", "rendered_primary_extract_sha256",
        "rendered_alternate_file", "rendered_alternate_file_sha256", "rendered_alternate_extract_sha256",
        "rendered_primary_pack_sha256", "rendered_alternate_pack_sha256", "request_rendered_extract_hash_status", "request_html_hash_status", "provenance_gate_status",
        "supplied_status", "supplied_flags",
        "hardened_flags", "new_hardened_flags", "field_row_count", "reported_count", "rounded_zero_count", "not_reported_count",
        "no_tag_mapping_count", "zero_placeholder_count", "conflict_count", "rendered_check_counts", "technical_candidate_status", "technical_exclusion_reasons",
        "candidate_field_count", "roster_gate_status", "sector_gate_status", "sector_population_status", "installer_gate_status", "pdf_gate_status",
        "admission_status", "canonical_values_accepted", "disposition",
    ]
    # Add the exact per-issuer field counts to the issuer disposition rows.
    for issuer in issuers.values():
        records = [record for record in field_records if record["symbol"] == issuer["symbol"]]
        issuer["reported_count"] = str(sum(record["supplied_status"] == "REPORTED" for record in records))
        issuer["rounded_zero_count"] = str(sum(record["supplied_status"] == "REPORTED" and record["_raw_decimal"] == 0 for record in records))
        issuer["not_reported_count"] = str(sum(record["supplied_status"] == "NOT_REPORTED" for record in records))
        issuer["no_tag_mapping_count"] = str(sum(record["supplied_status"] == "NO_TAG_MAPPING" for record in records))
        issuer["zero_placeholder_count"] = str(sum(record["supplied_status"] == "ZERO_PLACEHOLDER" for record in records))
        issuer["conflict_count"] = str(sum(record["supplied_status"] == "CONFLICTS_WITH_PUBLISHED" for record in records))
        issuer["rendered_check_counts"] = json.dumps(dict(Counter(
            check["state"] for check in checks_by_symbol.get(issuer["symbol"], [])
        )), sort_keys=True)
    normalized_rows = [{key: record.get(key, "") for key in normalized_fields} for record in field_records]
    disposition_rows = [{key: record.get(key, "") for key in disposition_fields} for record in field_records]
    diff_rows = []
    for record in field_records:
        diff_rows.append({
            "diff_scope": "SUPPLIED_FACTS_VS_SCOPED_TECHNICAL_REVIEW_CANDIDATE_NOT_LIVE_DATASET",
            **{key: record.get(key, "") for key in diff_fields if key != "diff_scope"},
            "change_type": ("TECHNICAL_REVIEW_VALUE_INCLUDED_NOT_ADMITTED" if record["candidate_value"] else "EXCLUDED_FROM_TECHNICAL_CANDIDATE"),
        })
    issuer_rows = [{key: issuer.get(key, "") for key in issuer_fields} for issuer in issuers.values()]
    # Write the data artifacts first; the summary records their hashes.
    write_csv(output / "all_value_review_normalization.csv", normalized_rows, normalized_fields)
    write_csv(output / "field_dispositions_3050.csv", disposition_rows, disposition_fields)
    write_csv(output / "scoped_diff_3050.csv", diff_rows, diff_fields)
    write_csv(output / "scoped_technical_candidate.csv", candidate_rows, PERIOD_CSV_COLUMNS + FIELD_ORDER)
    write_csv(output / "issuer_dispositions_63.csv", issuer_rows, issuer_fields)
    write_csv(output / "raw_xml_manifest.csv", raw_manifest, [
        "symbol", "issuer_id", "zip_member", "xml_sha256", "filing_url", "xml_rounding_label", "xml_rounding_scale",
        "annual_context_count", "instant_context_count", "selected_fact_count", "metadata_reconciliation_status", "hardened_flags",
    ])
    status_counts = Counter(row["supplied_status"] for row in field_records)
    request_status_counts = Counter(row["status"] for row in statuses)
    candidate_values = sum(bool(row["candidate_value"]) for row in field_records)
    summary = {
        "schema": "IID-63-ISSUER-REVIEW/1", "status": ADMISSION,
        "review_date": "2026-12-26", "network_used": False, "dataset_write": False, "portfolio_write": False,
        "windows_write": False, "canonical_values_accepted": 0, "sector_population_file_found": sector_population_found,
        "input_sha256": input_hashes,
        "counts": {
            "request_rows": len(request), "xml_issuers": len(raw_manifest), "pdf_only_issuers": len(request) - len(raw_manifest),
            "field_rows": len(field_records), "status_rows": dict(sorted(request_status_counts.items())),
            "field_statuses": dict(sorted(status_counts.items())),
            "no_tag_mapping": status_counts["NO_TAG_MAPPING"], "not_reported": status_counts["NOT_REPORTED"],
            "zero_placeholder": status_counts["ZERO_PLACEHOLDER"], "conflicts_with_published": status_counts["CONFLICTS_WITH_PUBLISHED"],
            "technical_candidate_issuers": len(candidate_rows), "technical_candidate_values": candidate_values,
            "governed_sector_required": sum(row["sector_gate"] == "GOVERNED_SECTOR_POPULATION_REQUIRED" for row in request),
            "row_sector_present": sum(row["sector_gate"] == "ROW_SECTOR_PRESENT; DATASET_LEVEL_GATE_STILL_APPLIES" for row in request),
            "scale_mismatch_issuers": sum(row["scale_reconciliation_status"] != "MATCH" for row in issuers.values() if row.get("_xml") is not None),
            "new_missing_input_issuers": sum("INCOMPLETE_MISSING" in row["new_hardened_flags"] for row in issuers.values()),
            "sign_rule_violation_fields": sum(record["contract_sign_status"] == "SIGN_RULE_VIOLATION" for record in field_records),
            "rendered_conflict_issuers": sum(bool(row.get("_rendered", {}).get("conflict")) for row in issuers.values()),
            "request_nonpreferred_rendered_pack_references": sum(row.get("request_rendered_extract_hash_status", "").startswith("REQUEST_REFERENCE_MATCHES_NON_PREFERRED") for row in issuers.values()),
            "rendered_extra_non_request_symbols": sorted(set(primary_by_symbol) - set(request_by_symbol)),
        },
        "scope_note": "The scoped diff compares supplied facts with the technical review candidate, not a live or Windows dataset. PDF-only issuers have issuer-level rows but no fabricated XML field rows.",
        "outputs": {},
    }
    checklist = make_checklist(summary, output)
    (output / "installation_checklist.md").write_text(checklist, encoding="utf-8")
    for path in sorted(output.iterdir()):
        if path.is_file() and path.name != "run_summary.json":
            summary["outputs"][path.name] = {"sha256": sha256_file(path), "bytes": path.stat().st_size}
    (output / "run_summary.json").write_text(json.dumps(summary, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    return summary


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--uploads", type=Path, default=Path("/tmp/arena-coding-uploads"))
    parser.add_argument("--evidence-root", type=Path, default=Path("outputs/iid-financial-evidence-source-2026-12-26"))
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()
    summary = generate(args.uploads, args.evidence_root, args.output, args.overwrite)
    print(json.dumps({"status": summary["status"], "counts": summary["counts"]}, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
