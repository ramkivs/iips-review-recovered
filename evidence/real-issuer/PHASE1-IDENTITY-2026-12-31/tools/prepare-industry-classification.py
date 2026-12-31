#!/usr/bin/env python3
"""Prepare the operator-supplied NSE industry classification for the Phase 1 identity packs.

The identity loader does NOT read a mapping file. It expects, on every security row of each
pack's ``eligible-roster.json``, an ``industryClassification`` object::

    {"taxonomy": "NSE_INDUSTRY_CLASSIFICATION", "classificationAsOf": "YYYY-MM-DD",
     "macroEconomy": "...", "sector": "...", "industry": "...", "basicIndustry": "..."}

with the four tier *names* exactly as published in the pinned NSE taxonomy document.
Absent/null loads as UNVERIFIED and the resolver refuses assessability
(``INDUSTRY_CLASSIFICATION_UNVERIFIED``); present-but-malformed rejects the whole file.
This script is the bridge: the operator supplies only a ``Basic_Ind_Code`` (e.g. from an
NSE scrip-master extract, keyed by ISIN) plus the extract vintage date; the tier names are
taken from the taxonomy reference derived from the checksum-pinned PDF, never typed by hand.

Modes (run ``python3 prepare-industry-classification.py --help`` for flags)::

    taxonomy   Parse the pinned NSE structure PDF -> nse-taxonomy-reference.csv
               (Basic_Ind_Code -> the four tier names). Needs pdfplumber (+pypdf for the
               independent code census). Verifies the PDF sha256 pin first.
    template   Emit company-industry-mapping.template.csv: one row per pack security with
               ISIN / issuer / listings prefilled; the operator fills basicIndCode and
               classificationAsOf.
    apply      Validate the filled mapping (fail-closed: any defect => exit 2, nothing
               written), then stage updated pack directories (:eligible-roster.json with
               classifications inserted, listing-map/corporate-actions copied verbatim,
               digests.json regenerated). Review the staging dir, copy it over the pack
               dirs, and commit roster + digests together.

Standard library only, except ``taxonomy`` mode. No network access. Never writes into the
source pack directories.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path

# Pinned taxonomy document (see ../README.md): NSE Indices Ltd., July 2023, 23 pp.
TAXONOMY_PDF_NAME = "nse-industry-classification-structure-2023-07.pdf"
TAXONOMY_PDF_SHA256 = "8ae58cbd10d7dd5184d76cfec6486f91c019026c8de329432b69c54ff7235f8b"
TAXONOMY_LITERAL = "NSE_INDUSTRY_CLASSIFICATION"

SECTOR_FILES = ("eligible-roster.json", "listing-map.json", "corporate-actions.json")
ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
BASIC_CODE = re.compile(r"^IN\d{9}$")
TIER_MAX = 128  # mirrors the loader: trimmed tier names must be non-empty and <= 128 chars


def fail(errors: list[str]) -> int:
    print("REFUSED (fail-closed, nothing written):", file=sys.stderr)
    for e in errors:
        print(f"  - {e}", file=sys.stderr)
    return 2


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def is_calendar_date(value: str) -> bool:
    if not ISO_DATE.match(value):
        return False
    try:
        return date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False


# --------------------------------------------------------------------------- taxonomy mode

# Column boundaries (x-coordinates) measured from the data columns of the pinned PDF.
# They are properties of this document's typesetting; the structural checks below
# (prefix consistency + independent code census) fail loudly if they ever stop fitting.
_PDF_BOUNDS = [110, 193, 245, 321, 377, 462, 535, 630]
_PDF_HEADER_TOKENS = ("MES_Code", "Sect_Code", "Ind_Code", "Basic_Ind_Code", "Definition")
_PDF_FURNITURE = ("Classification Structure", "NSE Indices")
# Extraction artifacts of the pinned PDF, verified against its printed text.
_PDF_NAME_CORRECTIONS = {"Telecommunic ation": "Telecommunication"}


def _pdf_colof(x0: float) -> int:
    col = 0
    for i, b in enumerate(_PDF_BOUNDS):
        if x0 >= b:
            col = i + 1
    return col  # 0..7 data columns; 8 = Definition (ignored)


def parse_taxonomy_pdf(pdf_path: Path) -> tuple[list[dict[str, str]], list[str]]:
    """Parse Basic_Ind_Code -> (macroEconomy, sector, industry, basicIndustry) from the PDF."""
    import pdfplumber  # deferred: only taxonomy mode needs it

    code_re = re.compile(r"^IN\d+$")

    def tier_of(code: str) -> str | None:
        return {2: "mes", 4: "sect", 6: "ind", 9: "basic"}.get(len(code) - 2)

    mes: dict[str, list[str]] = {}
    sect: dict[str, list[str]] = {}
    ind: dict[str, list[str]] = {}
    basic: dict[str, dict] = {}
    order: list[str] = []
    cur: dict[str, str | None] = {"mes": None, "sect": None, "ind": None}

    def addname(store: dict[str, list[str]], code: str | None, txt: str) -> None:
        if code and txt:
            store.setdefault(code, []).append(txt)

    with pdfplumber.open(pdf_path) as doc:
        for page in doc.pages:
            lines: list[tuple[float, list]] = []
            for w in sorted(page.extract_words(), key=lambda w: (round(w["top"] / 2.5), w["x0"])):
                if lines and abs(w["top"] - lines[-1][0]) <= 2.5:
                    lines[-1][1].append(w)
                else:
                    lines.append([w["top"], [w]])

            def is_code_line(lw: list) -> bool:
                return any(code_re.match(w["text"]) and tier_of(w["text"]) for w in lw)

            code_tops = [t for t, lw in lines if is_code_line(lw)]
            if not code_tops:
                continue  # cover / disclaimer-only page
            lo, hi = min(code_tops) - 16, max(code_tops) + 16  # table body region of this page
            for top, lw in lines:
                if top < lo or top > hi:
                    continue
                texts = [w["text"] for w in lw]
                if any(t in _PDF_HEADER_TOKENS for t in texts):
                    continue
                if texts and all(t in ("Macro", "Economic", "Sector") for t in texts):
                    continue  # residue of the 3-line column header
                if any(f in " ".join(texts) for f in _PDF_FURNITURE):
                    continue  # running header/footer furniture
                bycol: dict[int, list[str]] = defaultdict(list)
                for w in lw:
                    c = _pdf_colof(w["x0"])
                    if c <= 7:
                        bycol[c].append(w["text"])
                seen: set[str] = set()
                for cc, nc, tier, store in (
                    (0, 1, "mes", mes),
                    (2, 3, "sect", sect),
                    (4, 5, "ind", ind),
                ):
                    cw = [t for t in bycol.get(cc, []) if code_re.match(t) and tier_of(t) == tier]
                    if cw:
                        cur[tier] = cw[0]
                        seen.add(tier)
                        addname(store, cur[tier], " ".join(bycol.get(nc, [])))
                for cc, nc, tier, store in (
                    (0, 1, "mes", mes),
                    (2, 3, "sect", sect),
                    (4, 5, "ind", ind),
                ):
                    if tier not in seen and bycol.get(nc) and cur[tier]:
                        addname(store, cur[tier], " ".join(bycol[nc]))
                bc = [t for t in bycol.get(6, []) if code_re.match(t) and tier_of(t) == "basic"]
                if bc:
                    order.append(bc[0])
                    basic.setdefault(bc[0], {"parents": dict(cur), "name": []})
                if bycol.get(7) and order:
                    basic[order[-1]]["name"].append(" ".join(bycol[7]))

    def clean(s: str) -> str:
        s = re.sub(r"\s*-\s*", "-", " ".join(s.split())).strip()
        return _PDF_NAME_CORRECTIONS.get(s, s)

    def nm(store: dict[str, list[str]], code: str | None) -> str:
        return clean(" ".join(store.get(code or "", [])))

    rows: list[dict[str, str]] = []
    problems: list[str] = []
    for b in order:
        p = basic[b]["parents"]
        expected_prefix = (
            (p["mes"][2:] if p["mes"] else "")
            + (p["sect"][4:] if p["sect"] else "")
            + (p["ind"][6:] if p["ind"] else "")
        )
        if b[2:8] != expected_prefix:
            problems.append(f"{b}: code prefix does not match parsed parents {p}")
        row = {
            "basicIndCode": b,
            "macroEconomy": nm(mes, p["mes"]),
            "sector": nm(sect, p["sect"]),
            "industry": nm(ind, p["ind"]),
            "basicIndustry": clean(" ".join(basic[b]["name"])),
        }
        rows.append(row)
        if not all(row[k] for k in ("macroEconomy", "sector", "industry", "basicIndustry")):
            problems.append(f"{b}: empty tier in {row}")
    if len({r['basicIndCode'] for r in rows}) != len(rows):
        problems.append("duplicate Basic_Ind_Code rows parsed")

    # Independent census: every IN + 9-digit code printed anywhere in the document must be parsed.
    try:
        from pypdf import PdfReader

        text = "\n".join(
            (pg.extract_text(extraction_mode="layout") or "") for pg in PdfReader(str(pdf_path)).pages
        )
        census = set(re.findall(r"\bIN\d{9}\b", text))
        mine = {r["basicIndCode"] for r in rows}
        if census != mine:
            problems.append(
                f"code census mismatch: missing={sorted(census - mine)[:5]} extra={sorted(mine - census)[:5]}"
            )
    except ImportError:
        print("warning: pypdf not installed; independent code census skipped", file=sys.stderr)
    return rows, problems


def cmd_taxonomy(args: argparse.Namespace) -> int:
    pdf = Path(args.pdf)
    errors: list[str] = []
    if not pdf.is_file():
        return fail([f"taxonomy PDF not found: {pdf}"])
    digest = sha256_hex(pdf.read_bytes())
    if digest != args.expect_sha256:
        return fail(
            [
                f"taxonomy PDF sha256 mismatch: got {digest}, pinned {args.expect_sha256}. "
                "Refusing to parse an unpinned document; update the pin deliberately if the vintage changed."
            ]
        )
    try:
        rows, problems = parse_taxonomy_pdf(pdf)
    except ImportError as e:
        return fail([f"taxonomy mode needs pdfplumber (and pypdf for the census): {e}"])
    if problems:
        errors.extend(problems)
    if errors:
        return fail(errors)
    out = Path(args.out)
    with out.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(
            fh, fieldnames=["basicIndCode", "macroEconomy", "sector", "industry", "basicIndustry"], lineterminator="\n"
        )
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows)} Basic_Ind_Code rows -> {out} (source sha256 {digest[:12]}...)")
    return 0


# --------------------------------------------------------------------------- pack plumbing

def discover_packs(packs_root: Path) -> tuple[list[str], list[str]]:
    """Sector pack = subdirectory holding the three identity files. Returns (sectors, errors)."""
    errors: list[str] = []
    if not packs_root.is_dir():
        return [], [f"packs root not found: {packs_root}"]
    sectors = sorted(
        d.name
        for d in packs_root.iterdir()
        if d.is_dir() and (d / "eligible-roster.json").is_file()
    )
    if not sectors:
        errors.append(f"no sector packs found under {packs_root}")
    for s in sectors:
        for name in SECTOR_FILES:
            if not (packs_root / s / name).is_file():
                errors.append(f"{s}: missing {name}")
    return sectors, errors


def load_pack(packs_root: Path, sector: str) -> tuple[dict, dict, dict]:
    base = packs_root / sector
    roster = json.loads((base / "eligible-roster.json").read_text(encoding="utf-8"))
    listing = json.loads((base / "listing-map.json").read_text(encoding="utf-8"))
    actions = json.loads((base / "corporate-actions.json").read_text(encoding="utf-8"))
    return roster, listing, actions


def load_reference(path: Path) -> tuple[dict[str, dict[str, str]], list[str]]:
    errors: list[str] = []
    ref: dict[str, dict[str, str]] = {}
    if not path.is_file():
        return ref, [f"taxonomy reference not found: {path} (run the `taxonomy` mode first)"]
    with path.open(newline="", encoding="utf-8") as fh:
        for i, row in enumerate(csv.DictReader(fh), start=2):
            code = (row.get("basicIndCode") or "").strip()
            tiers = {
                k: (row.get(k) or "").strip()
                for k in ("macroEconomy", "sector", "industry", "basicIndustry")
            }
            if not BASIC_CODE.match(code):
                errors.append(f"reference line {i}: basicIndCode {code!r} is not IN + 9 digits")
                continue
            if code in ref:
                errors.append(f"reference line {i}: duplicate {code}")
            for k, v in tiers.items():
                if not v or len(v) > TIER_MAX:
                    errors.append(f"reference line {i}: {k} empty or >{TIER_MAX} chars for {code}")
            ref[code] = tiers
    if not ref:
        errors.append("taxonomy reference is empty")
    return ref, errors


# --------------------------------------------------------------------------- template mode

TEMPLATE_FIELDS = [
    "sectorPack",
    "isin",
    "issuerId",
    "legalName",
    "listings",
    "securityStatus",
    "basicIndCode",
    "classificationAsOf",
]


def cmd_template(args: argparse.Namespace) -> int:
    packs_root = Path(args.packs)
    sectors, errors = discover_packs(packs_root)
    rows: list[dict[str, str]] = []
    for sector in sectors:
        try:
            roster, listing, _ = load_pack(packs_root, sector)
        except Exception as e:  # noqa: BLE001 - report and refuse, never guess
            errors.append(f"{sector}: cannot read pack: {e}")
            continue
        legal_name = {i["issuerId"]: i.get("legalName", "") for i in roster.get("issuers", [])}
        listings: dict[str, list[str]] = defaultdict(list)
        for e_ in listing.get("entries", []):
            listings[e_["securityId"]].append(f"{e_['exchange']}:{e_['symbol']}")
        for sec in roster.get("securities", []):
            rows.append(
                {
                    "sectorPack": sector,
                    "isin": sec.get("isin", ""),
                    "issuerId": sec.get("issuerId", ""),
                    "legalName": legal_name.get(sec.get("issuerId", ""), ""),
                    "listings": "; ".join(sorted(listings.get(sec.get("securityId", ""), []))),
                    "securityStatus": sec.get("status", ""),
                    "basicIndCode": "",
                    "classificationAsOf": "",
                }
            )
    if errors:
        return fail(errors)
    out = Path(args.out)
    with out.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=TEMPLATE_FIELDS, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows)} security rows -> {out}")
    print("Next: fill basicIndCode (from your NSE extract, by ISIN) and classificationAsOf")
    print("      (the extract vintage, YYYY-MM-DD) on every row you want classified, then run `apply`.")
    return 0


# --------------------------------------------------------------------------- apply mode

def cmd_apply(args: argparse.Namespace) -> int:
    packs_root = Path(args.packs)
    out_root = Path(args.out)
    errors: list[str] = []
    warnings: list[str] = []

    sectors, disc_errors = discover_packs(packs_root)
    errors.extend(disc_errors)
    reference, ref_errors = load_reference(Path(args.taxonomy))
    errors.extend(ref_errors)
    if out_root.resolve() == packs_root.resolve() or packs_root.resolve() in out_root.resolve().parents:
        errors.append("--out must not be the packs root or inside it; staging must be a separate tree")

    # Load packs and index securities.
    packs: dict[str, tuple[dict, dict, dict]] = {}
    security_index: dict[tuple[str, str], dict] = {}  # (sector, isin) -> roster security record
    for sector in sectors:
        try:
            roster, listing, actions = load_pack(packs_root, sector)
        except Exception as e:  # noqa: BLE001
            errors.append(f"{sector}: cannot read pack: {e}")
            continue
        packs[sector] = (roster, listing, actions)
        for sec in roster.get("securities", []):
            security_index[(sector, sec.get("isin", ""))] = sec

    # Read the filled mapping.
    mapping_path = Path(args.mapping)
    filled: dict[tuple[str, str], tuple[str, str]] = {}  # (sector, isin) -> (code, asOf)
    if not mapping_path.is_file():
        errors.append(f"mapping file not found: {mapping_path}")
    else:
        with mapping_path.open(newline="", encoding="utf-8") as fh:
            for i, row in enumerate(csv.DictReader(fh), start=2):
                sector = (row.get("sectorPack") or "").strip()
                isin = (row.get("isin") or "").strip().upper()
                code = (row.get("basicIndCode") or "").strip().upper()
                as_of = (row.get("classificationAsOf") or "").strip()
                key = (sector, isin)
                if key not in security_index:
                    errors.append(f"mapping line {i}: unknown security {sector}/{isin}")
                    continue
                if key in filled:
                    errors.append(f"mapping line {i}: duplicate row for {sector}/{isin}")
                    continue
                filled[key] = (code, as_of)
    for key in sorted(security_index):
        if key not in filled:
            errors.append(f"mapping is missing a row for {key[0]}/{key[1]}")

    # Validate every filled row before writing anything.
    classifications: dict[tuple[str, str], dict[str, str]] = {}
    for (sector, isin), (code, as_of) in sorted(filled.items()):
        sec = security_index.get((sector, isin))
        if sec is None:
            continue
        if not code and not as_of:
            if sec.get("status") == "ASSESSABLE":
                msg = f"{sector}/{isin}: ASSESSABLE security left unclassified (loader will refuse it at resolve time)"
                (warnings if args.allow_incomplete else errors).append(msg)
            continue  # explicit blank on a non-assessable row: stays null, by design
        if not code or not as_of:
            errors.append(f"{sector}/{isin}: basicIndCode and classificationAsOf must be filled together")
            continue
        if code not in reference:
            errors.append(f"{sector}/{isin}: Basic_Ind_Code {code} is not in the pinned taxonomy reference")
            continue
        if not is_calendar_date(as_of):
            errors.append(f"{sector}/{isin}: classificationAsOf {as_of!r} is not a real YYYY-MM-DD date")
            continue
        tiers = reference[code]
        classifications[(sector, isin)] = {
            "taxonomy": TAXONOMY_LITERAL,
            "classificationAsOf": as_of,
            **tiers,
        }

    if errors:
        return fail(errors + ([f"warning: {w}" for w in warnings] if warnings else []))
    for w in warnings:
        print(f"warning: {w}", file=sys.stderr)

    # Stage updated packs (in memory first, then write; digests computed over written bytes).
    recorded_at = args.recorded_at or date.today().isoformat()
    if not is_calendar_date(recorded_at):
        return fail([f"--recorded-at {recorded_at!r} is not a real YYYY-MM-DD date"])
    summary: list[str] = []
    for sector in sectors:
        roster, listing, actions = packs[sector]
        for sec in roster.get("securities", []):
            cls = classifications.get((sector, sec.get("isin", "")))
            if cls is not None:
                sec["industryClassification"] = cls
        staged: dict[str, bytes] = {
            "eligible-roster.json": (json.dumps(roster, indent=2, ensure_ascii=False) + "\n").encode(),
            "listing-map.json": (packs_root / sector / "listing-map.json").read_bytes(),
            "corporate-actions.json": (packs_root / sector / "corporate-actions.json").read_bytes(),
        }
        digests_path = packs_root / sector / "digests.json"
        digests = json.loads(digests_path.read_text(encoding="utf-8")) if digests_path.is_file() else {}
        digests["files"] = {
            name: {"sha256": sha256_hex(data), "bytes": len(data)} for name, data in staged.items()
        }
        digests.setdefault("schema", "PHASE1-IDENTITY-DIGESTS/1")
        digests["recordedAt"] = recorded_at
        digests["sector"] = sector
        digests["industryClassification"] = {
            "appliedFrom": str(mapping_path),
            "taxonomyReference": str(args.taxonomy),
            "classified": sum(1 for (s, _) in classifications if s == sector),
            "of": len(roster.get("securities", [])),
        }
        staged["digests.json"] = (json.dumps(digests, indent=2, ensure_ascii=False) + "\n").encode()

        dest = out_root / sector
        dest.mkdir(parents=True, exist_ok=True)
        for name, data in staged.items():
            (dest / name).write_bytes(data)
        # Self-check: pins must describe the bytes actually written.
        for name, pin in digests["files"].items():
            written = (dest / name).read_bytes()
            if len(written) != pin["bytes"] or sha256_hex(written) != pin["sha256"]:
                return fail([f"self-check failed: staged {sector}/{name} does not match its digest pin"])
        n = digests["industryClassification"]["classified"]
        total = digests["industryClassification"]["of"]
        summary.append(f"{sector}: classified {n}/{total} securities -> {dest}")

    print(f"staged updated packs under {out_root} (source packs untouched):")
    for line in summary:
        print(f"  {line}")
    print("Next: run the identity loader/tests against the staging dir, then copy each")
    print("      sector's files over the committed pack and commit roster + digests together.")
    return 0


# --------------------------------------------------------------------------- CLI

def main() -> int:
    script_dir = Path(__file__).resolve().parent
    pack_root = script_dir.parent  # tools/ lives directly under the packs root
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="mode", required=True)

    t = sub.add_parser("taxonomy", help="parse the pinned NSE PDF into a Basic_Ind_Code reference CSV")
    t.add_argument("--pdf", default=str(pack_root / TAXONOMY_PDF_NAME))
    t.add_argument("--expect-sha256", default=TAXONOMY_PDF_SHA256)
    t.add_argument("--out", default=str(script_dir / "nse-taxonomy-reference.csv"))
    t.set_defaults(fn=cmd_taxonomy)

    t = sub.add_parser("template", help="emit the to-be-filled mapping CSV (one row per pack security)")
    t.add_argument("--packs", default=str(pack_root))
    t.add_argument("--out", default=str(script_dir / "company-industry-mapping.template.csv"))
    t.set_defaults(fn=cmd_template)

    t = sub.add_parser("apply", help="validate the filled mapping and stage updated packs")
    t.add_argument("--packs", default=str(pack_root))
    t.add_argument("--taxonomy", default=str(script_dir / "nse-taxonomy-reference.csv"))
    t.add_argument("--mapping", required=True, help="the filled mapping CSV (start from `template` output)")
    t.add_argument("--out", required=True, help="staging directory (must be outside the packs root)")
    t.add_argument("--allow-incomplete", action="store_true",
                   help="permit ASSESSABLE securities to be left unclassified (warning, not error)")
    t.add_argument("--recorded-at", default=None, help="digests.json recordedAt date (default today)")
    t.set_defaults(fn=cmd_apply)

    args = ap.parse_args()
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
