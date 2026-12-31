#!/usr/bin/env python3
"""Prepare BSE scrip listings for the Phase 1 identity packs.

The identity loader refuses assessability for a BSE listing whose governed ``bseScripCode``
is absent (``BSE_SCRIP_UNVERIFIED``), and a pack security with no BSE listing at all simply
cannot resolve BSE observations. This tool admits the missing BSE rows: the operator supplies,
per security, the six-digit BSE scrip code, the BSE trading group (``A``/``B`` — recorded as
provenance), the governed series, the exchange listing-page URL evidencing the code, and the
staging-anchor date. It appends one ``ListingMapEntry`` per filled row::

    {"listingId": "IN:BSE:<code>:<series>:EQUITY", "securityId": "IN:ISIN:<isin>",
     "issuerId": "...", "exchange": "BSE", "symbol": "<code>", "series": "<series>",
     "instrumentType": "EQUITY", "effectiveFrom": "<date>", "effectiveTo": null,
     "sourceRef": "BSE listing page <url> ...", "bseScripCode": "<code>"}

Governed-series convention (owner decision, 2026-12-31): ``series: "EQ"`` for consistency
with the nine BSE rows already admitted in these packs (``IN:BSE:500209:EQ:EQUITY`` and the
eight consumer rows), with the BSE group letter recorded in ``sourceRef`` as provenance.
The loader's BSE series vocabulary is ``{A, B, EQ}`` (``contracts/ids.ts``); a non-``EQ``
series is accepted with a warning, never silently.

Modes::

    template   Emit bse-scrip-mapping.template.csv: one row per pack security that has no
               BSE listing yet (legalName / NSE symbol / status prefilled; scrip columns blank).
               The shipped template in this directory is prefilled with the operator-supplied
               codes and BSE listing-page URLs (2026-12-31 admission).
    apply      Validate the filled mapping (fail-closed: any defect => exit 2, nothing written),
               append the BSE entries, stage updated pack directories with regenerated
               digests.json pins. Review staging, copy listing-map.json + digests.json over
               the pack dirs, commit together.

Standard library only. No network access. Never writes into the source pack directories.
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

SECTOR_FILES = ("eligible-roster.json", "listing-map.json", "corporate-actions.json")
ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
SCRIP_CODE = re.compile(r"^\d{6}$")
BSE_GROUP = re.compile(r"^[A-Z]$")
BSE_SERIES = {"A", "B", "EQ"}  # contracts/ids.ts BSE_LISTING_SERIES
GOVERNED_BSE_SERIES = "EQ"  # admission convention of the existing nine BSE rows in these packs

TEMPLATE_FIELDS = [
    "sectorPack",
    "isin",
    "issuerId",
    "legalName",
    "nseSymbol",
    "securityStatus",
    "scripCode",
    "bseGroup",
    "series",
    "sourceUrl",
    "effectiveFrom",
]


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


# --------------------------------------------------------------------------- pack plumbing

def discover_packs(packs_root: Path) -> tuple[list[str], list[str]]:
    """Sector pack = subdirectory holding the three identity files. Returns (sectors, errors)."""
    errors: list[str] = []
    if not packs_root.is_dir():
        return [], [f"packs root not found: {packs_root}"]
    sectors = sorted(
        d.name for d in packs_root.iterdir() if d.is_dir() and (d / "eligible-roster.json").is_file()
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


def securities_without_bse(
    roster: dict, listing: dict
) -> list[tuple[dict, str]]:
    """(security record, first NSE symbol or '') for securities with no BSE listing entry."""
    bse_security_ids = {
        e["securityId"] for e in listing.get("entries", []) if e.get("exchange") == "BSE"
    }
    nse_symbol: dict[str, str] = {}
    for e in listing.get("entries", []):
        if e.get("exchange") == "NSE":
            nse_symbol.setdefault(e["securityId"], e.get("symbol", ""))
    return [
        (sec, nse_symbol.get(sec.get("securityId", ""), ""))
        for sec in roster.get("securities", [])
        if sec.get("securityId") not in bse_security_ids
    ]


# --------------------------------------------------------------------------- template mode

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
        for sec, nse_sym in securities_without_bse(roster, listing):
            rows.append(
                {
                    "sectorPack": sector,
                    "isin": sec.get("isin", ""),
                    "issuerId": sec.get("issuerId", ""),
                    "legalName": legal_name.get(sec.get("issuerId", ""), ""),
                    "nseSymbol": nse_sym,
                    "securityStatus": sec.get("status", ""),
                    "scripCode": "",
                    "bseGroup": "",
                    "series": "",
                    "sourceUrl": "",
                    "effectiveFrom": "",
                }
            )
    if errors:
        return fail(errors)
    out = Path(args.out)
    with out.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=TEMPLATE_FIELDS, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows)} security rows lacking a BSE listing -> {out}")
    print("Next: fill scripCode (6 digits), bseGroup (A/B), series (EQ), sourceUrl (BSE listing")
    print("      page evidencing the code) and effectiveFrom (staging anchor date), then run `apply`.")
    return 0


# --------------------------------------------------------------------------- apply mode

def cmd_apply(args: argparse.Namespace) -> int:
    packs_root = Path(args.packs)
    out_root = Path(args.out)
    errors: list[str] = []
    warnings: list[str] = []

    sectors, disc_errors = discover_packs(packs_root)
    errors.extend(disc_errors)
    if out_root.resolve() == packs_root.resolve() or packs_root.resolve() in out_root.resolve().parents:
        errors.append("--out must not be the packs root or inside it; staging must be a separate tree")

    packs: dict[str, tuple[dict, dict, dict]] = {}
    lacking: dict[tuple[str, str], dict] = {}  # (sector, isin) -> security record (no BSE listing)
    existing_listing_ids: set[str] = set()
    for sector in sectors:
        try:
            roster, listing, actions = load_pack(packs_root, sector)
        except Exception as e:  # noqa: BLE001
            errors.append(f"{sector}: cannot read pack: {e}")
            continue
        packs[sector] = (roster, listing, actions)
        existing_listing_ids.update(e.get("listingId", "") for e in listing.get("entries", []))
        for sec, _sym in securities_without_bse(roster, listing):
            lacking[(sector, sec.get("isin", ""))] = sec

    accessed_on = args.accessed_on or date.today().isoformat()
    if not is_calendar_date(accessed_on):
        errors.append(f"--accessed-on {accessed_on!r} is not a real YYYY-MM-DD date")
    default_effective = args.effective_from or ""
    if default_effective and not is_calendar_date(default_effective):
        errors.append(f"--effective-from {default_effective!r} is not a real YYYY-MM-DD date")

    mapping_path = Path(args.mapping)
    filled: dict[tuple[str, str], dict[str, str]] = {}
    seen_codes: dict[str, tuple[str, str]] = {}
    if not mapping_path.is_file():
        errors.append(f"mapping file not found: {mapping_path}")
    else:
        with mapping_path.open(newline="", encoding="utf-8") as fh:
            for i, row in enumerate(csv.DictReader(fh), start=2):
                sector = (row.get("sectorPack") or "").strip()
                isin = (row.get("isin") or "").strip().upper()
                key = (sector, isin)
                code = (row.get("scripCode") or "").strip()
                group = (row.get("bseGroup") or "").strip().upper()
                series = (row.get("series") or "").strip().upper() or GOVERNED_BSE_SERIES
                url = (row.get("sourceUrl") or "").strip()
                eff = (row.get("effectiveFrom") or "").strip() or default_effective
                if key in filled:
                    errors.append(f"mapping line {i}: duplicate row for {sector}/{isin}")
                    continue
                if key not in lacking:
                    if any(s == sector and sec.get("isin") == isin for s, (r, _l, _a) in packs.items() for sec in r.get("securities", [])):
                        errors.append(f"mapping line {i}: {sector}/{isin} already has a BSE listing; refusing to add a second")
                    else:
                        errors.append(f"mapping line {i}: unknown security {sector}/{isin}")
                    continue
                filled[key] = {
                    "scripCode": code, "bseGroup": group, "series": series,
                    "sourceUrl": url, "effectiveFrom": eff,
                }
                if not code and not group and not url and not eff:
                    continue  # explicit blank: skip (only valid for non-ASSESSABLE, checked below)
                if not code or not group or not url or not eff:
                    errors.append(
                        f"mapping line {i}: {sector}/{isin}: scripCode, bseGroup, sourceUrl and "
                        "effectiveFrom must be filled together (or all left blank to skip)"
                    )
                    continue
                if not SCRIP_CODE.match(code):
                    errors.append(f"mapping line {i}: {sector}/{isin}: scripCode {code!r} is not six digits")
                if not BSE_GROUP.match(group):
                    errors.append(f"mapping line {i}: {sector}/{isin}: bseGroup {group!r} is not a single BSE group letter")
                if series not in BSE_SERIES:
                    errors.append(f"mapping line {i}: {sector}/{isin}: series {series!r} is not in the BSE vocabulary {sorted(BSE_SERIES)}")
                elif series != GOVERNED_BSE_SERIES:
                    warnings.append(f"mapping line {i}: {sector}/{isin}: series {series} differs from the governed BSE EQ admission convention")
                if not url.startswith("https://"):
                    errors.append(f"mapping line {i}: {sector}/{isin}: sourceUrl must be an https URL")
                if not is_calendar_date(eff):
                    errors.append(f"mapping line {i}: {sector}/{isin}: effectiveFrom {eff!r} is not a real YYYY-MM-DD date")
                if code in seen_codes:
                    errors.append(f"mapping line {i}: scripCode {code} already used for {seen_codes[code]}")
                else:
                    seen_codes[code] = key
                listing_id = f"IN:BSE:{code}:{series}:EQUITY"
                if listing_id in existing_listing_ids:
                    errors.append(f"mapping line {i}: listingId {listing_id} already exists in a pack")

    # Completeness: every ASSESSABLE security lacking a BSE listing needs a filled row.
    additions: dict[tuple[str, str], dict[str, str]] = {}
    for key, sec in sorted(lacking.items()):
        row = filled.get(key)
        is_blank = row is None or not row["scripCode"]
        if is_blank:
            if key not in filled:
                msg = f"mapping has no row for {key[0]}/{key[1]}"
            else:
                msg = f"{key[0]}/{key[1]} left blank"
            if sec.get("status") == "ASSESSABLE":
                (warnings if args.allow_incomplete else errors).append(
                    f"{msg}; ASSESSABLE security has no BSE listing (BSE observations will refuse BSE_SCRIP_UNVERIFIED)"
                )
            continue
        additions[key] = row
    for key in filled:
        if key not in lacking:
            pass  # already reported above

    if errors:
        return fail(errors + ([f"warning: {w}" for w in warnings] if warnings else []))
    for w in warnings:
        print(f"warning: {w}", file=sys.stderr)

    # Stage updated packs.
    recorded_at = args.recorded_at or date.today().isoformat()
    if not is_calendar_date(recorded_at):
        return fail([f"--recorded-at {recorded_at!r} is not a real YYYY-MM-DD date"])
    summary: list[str] = []
    for sector in sectors:
        roster, listing, actions = packs[sector]
        for (sec_sector, isin), row in sorted(additions.items()):
            if sec_sector != sector:
                continue
            sec = lacking[(sec_sector, isin)]
            code = row["scripCode"]
            convention = (
                "governed series EQ per governed BSE EQ admission convention (BSE group recorded here as provenance)"
                if row["series"] == GOVERNED_BSE_SERIES
                else "governed series as declared in the operator mapping"
            )
            source_ref = (
                f"BSE listing page {row['sourceUrl']} (operator-supplied, accessed {accessed_on}): "
                f"BSE stock code {code}, BSE Group {row['bseGroup']}, ISIN {isin}; {convention}. "
                f"effectiveFrom={row['effectiveFrom']} is the staging anchor date (evidence-verified active), "
                "not a claimed listing date."
            )
            listing["entries"].append(
                {
                    "listingId": f"IN:BSE:{code}:{row['series']}:EQUITY",
                    "securityId": sec["securityId"],
                    "issuerId": sec["issuerId"],
                    "exchange": "BSE",
                    "symbol": code,
                    "series": row["series"],
                    "instrumentType": "EQUITY",
                    "effectiveFrom": row["effectiveFrom"],
                    "effectiveTo": None,
                    "sourceRef": source_ref,
                    "bseScripCode": code,
                }
            )
        staged: dict[str, bytes] = {
            "eligible-roster.json": (packs_root / sector / "eligible-roster.json").read_bytes(),
            "listing-map.json": (json.dumps(listing, indent=2, ensure_ascii=False) + "\n").encode(),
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
        total_bse = sum(1 for e in listing["entries"] if e.get("exchange") == "BSE")
        digests["bseListings"] = {
            "appliedFrom": str(mapping_path),
            "accessedOn": accessed_on,
            "added": sum(1 for (s, _) in additions if s == sector),
            "totalBseListings": total_bse,
        }
        staged["digests.json"] = (json.dumps(digests, indent=2, ensure_ascii=False) + "\n").encode()

        dest = out_root / sector
        dest.mkdir(parents=True, exist_ok=True)
        for name, data in staged.items():
            (dest / name).write_bytes(data)
        for name, pin in digests["files"].items():
            written = (dest / name).read_bytes()
            if len(written) != pin["bytes"] or sha256_hex(written) != pin["sha256"]:
                return fail([f"self-check failed: staged {sector}/{name} does not match its digest pin"])
        added = digests["bseListings"]["added"]
        summary.append(f"{sector}: added {added} BSE listing(s), {total_bse} BSE total -> {dest}")

    print(f"staged updated packs under {out_root} (source packs untouched):")
    for line in summary:
        print(f"  {line}")
    print("Next: run the identity loader/tests against the staging dir, then copy each")
    print("      sector's listing-map.json + digests.json over the committed pack and commit together.")
    return 0


# --------------------------------------------------------------------------- CLI

def main() -> int:
    script_dir = Path(__file__).resolve().parent
    pack_root = script_dir.parent  # tools/ lives directly under the packs root
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="mode", required=True)

    t = sub.add_parser("template", help="emit the to-be-filled BSE mapping CSV (securities lacking a BSE listing)")
    t.add_argument("--packs", default=str(pack_root))
    t.add_argument("--out", default=str(script_dir / "bse-scrip-mapping.template.csv"))
    t.set_defaults(fn=cmd_template)

    t = sub.add_parser("apply", help="validate the filled mapping and stage packs with BSE listings added")
    t.add_argument("--packs", default=str(pack_root))
    t.add_argument("--mapping", required=True, help="the filled mapping CSV (start from `template` output)")
    t.add_argument("--out", required=True, help="staging directory (must be outside the packs root)")
    t.add_argument("--allow-incomplete", action="store_true",
                   help="permit ASSESSABLE securities to be left without a BSE listing (warning, not error)")
    t.add_argument("--effective-from", default=None, help="default staging-anchor date for rows leaving it blank")
    t.add_argument("--accessed-on", default=None, help="date the BSE listing pages were accessed (default today)")
    t.add_argument("--recorded-at", default=None, help="digests.json recordedAt date (default today)")
    t.set_defaults(fn=cmd_apply)

    args = ap.parse_args()
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
