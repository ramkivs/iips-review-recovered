#!/usr/bin/env python3
"""Minimal CSV -> identity pack generator (stdlib only, no network).

Reads one row per company and emits eligible-roster.json (securities carry
industryClassification: null -- populate later via prepare-industry-classification.py
apply), listing-map.json (one NSE row + one BSE row per company), and
corporate-actions.json (actions: []). Fails loudly (exit 2, writes nothing) on
blank required columns, duplicate CIN/ISIN/scrip, or a BSE scrip that is not
exactly the 6-digit BSE symbol.

Usage:
  python csv_to_identity_pack.py --csv pack.csv --out <out-dir> --roster-label "<label>"
"""
import argparse, csv, json, re, sys
from pathlib import Path

REQUIRED = ["legalName", "sector", "isin", "nseSymbol", "nseEffectiveFrom", "nseSourceRef",
            "bseScripCode", "bseEffectiveFrom", "bseSourceRef"]
ISIN_RE = re.compile(r"^[A-Z]{2}[A-Z0-9]{9}\d$")
CIN_RE = re.compile(r"^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$")
SCRIP_RE = re.compile(r"^\d{6}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

def fail(errors):
    print("REFUSED (fail-closed, nothing written):", file=sys.stderr)
    for e in errors: print(f"  - {e}", file=sys.stderr)
    return 2

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--csv", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--roster-label", required=True, help='non-empty, must not contain "synthetic"')
    args = ap.parse_args()

    errors = []
    if not args.roster_label.strip() or "synthetic" in args.roster_label.lower():
        errors.append("--roster-label must be non-empty and must not self-classify as synthetic")
    rows = []
    with open(args.csv, newline="", encoding="utf-8-sig") as fh:
        reader = csv.DictReader(fh)
        missing_cols = [c for c in REQUIRED if c not in (reader.fieldnames or [])]
        if missing_cols:
            errors.append(f"CSV header missing required column(s): {', '.join(missing_cols)}")
        for i, raw in enumerate(reader, start=2):
            row = {k: (v or "").strip() for k, v in raw.items() if k}
            rows.append((i, row))
    if not rows:
        errors.append("CSV has no data rows")

    issuers, securities, entries = [], [], []
    seen_cin, seen_isin, seen_scrip = {}, {}, {}
    for i, row in rows:
        for col in REQUIRED:
            if not row.get(col):
                errors.append(f"line {i}: required column {col} is blank")
        legal, sector, isin = row.get("legalName",""), row.get("sector",""), row.get("isin","").upper()
        cin = row.get("cin","").upper()
        eq_isin = (row.get("equityIsin") or isin).upper()
        if isin and not ISIN_RE.match(isin):
            errors.append(f"line {i}: isin {isin!r} is not a 12-char ISIN")
        if cin and not CIN_RE.match(cin):
            errors.append(f"line {i}: cin {cin!r} is not a structurally valid CIN")
        if not cin and not eq_isin:
            errors.append(f"line {i}: cin blank and no equityIsin - issuer cannot be keyed")
        if cin and cin in seen_cin: errors.append(f"line {i}: duplicate cin {cin} (also line {seen_cin[cin]})")
        if isin and isin in seen_isin: errors.append(f"line {i}: duplicate isin {isin} (also line {seen_isin[isin]})")
        seen_cin[cin] = i; seen_isin[isin] = i
        scrip = row.get("bseScripCode","")
        if scrip and not SCRIP_RE.match(scrip):
            errors.append(f"line {i}: bseScripCode {scrip!r} must be exactly 6 digits (it IS the BSE symbol)")
        if scrip and scrip in seen_scrip: errors.append(f"line {i}: duplicate bseScripCode {scrip} (also line {seen_scrip[scrip]})")
        seen_scrip[scrip] = i
        nse_series = (row.get("nseSeries") or "EQ").upper()
        bse_series = (row.get("bseSeries") or "EQ").upper()
        for col in ("nseEffectiveFrom", "bseEffectiveFrom", "effectiveTo"):
            if row.get(col) and not DATE_RE.match(row[col]):
                errors.append(f"line {i}: {col} {row[col]!r} is not YYYY-MM-DD")
        if errors:  # keep collecting blank/format errors; build nothing until clean
            continue
        if cin:
            issuer_id, basis = f"IN:CIN:{cin}", "CIN"
        else:
            issuer_id, basis = f"IN:EQISIN:{eq_isin}", "EQUITY_ISIN"
        security_id = f"IN:ISIN:{isin}"
        eff_to = row.get("effectiveTo") or None
        foreign = row.get("foreignIssuer","").upper() in ("TRUE", "1", "YES")
        issuers.append({
            "issuerId": issuer_id, "legalName": legal, "cin": cin or None,
            "equityIsin": eq_isin, "issuerKeyBasis": basis, "sector": sector,
            "subSegment": row.get("subSegment") or None, "status": row.get("issuerStatus") or "ELIGIBLE",
            "statusReason": row.get("issuerStatusReason") or None, "foreignIssuer": foreign,
        })
        securities.append({
            "securityId": security_id, "issuerId": issuer_id, "isin": isin,
            "instrumentType": "EQUITY", "status": row.get("securityStatus") or "ASSESSABLE",
            "statusReason": row.get("securityStatusReason") or None,
            "industryClassification": None,
        })
        entries.append({
            "listingId": f"IN:NSE:{row['nseSymbol'].upper()}:{nse_series}:EQUITY",
            "securityId": security_id, "issuerId": issuer_id, "exchange": "NSE",
            "symbol": row["nseSymbol"].upper(), "series": nse_series, "instrumentType": "EQUITY",
            "effectiveFrom": row["nseEffectiveFrom"], "effectiveTo": eff_to,
            "sourceRef": row["nseSourceRef"],
        })
        entries.append({
            "listingId": f"IN:BSE:{scrip}:{bse_series}:EQUITY",
            "securityId": security_id, "issuerId": issuer_id, "exchange": "BSE",
            "symbol": scrip, "series": bse_series, "instrumentType": "EQUITY",
            "effectiveFrom": row["bseEffectiveFrom"], "effectiveTo": eff_to,
            "sourceRef": row["bseSourceRef"], "bseScripCode": scrip,
        })
    if errors:
        return fail(errors)

    out = Path(args.out); out.mkdir(parents=True, exist_ok=True)
    docs = {
        "eligible-roster.json": {"schemaVersion": "IIPS_INVESTMENT_IDENTITY_V1",
                                 "rosterLabel": args.roster_label, "issuers": issuers, "securities": securities},
        "listing-map.json": {"schemaVersion": "IIPS_INVESTMENT_IDENTITY_V1", "entries": entries},
        "corporate-actions.json": {"schemaVersion": "IIPS_INVESTMENT_IDENTITY_V1", "actions": []},
    }
    for name, doc in docs.items():
        (out / name).write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {len(issuers)} issuer(s), {len(securities)} security(ies), {len(entries)} listing(s) -> {out}")
    print("Next: prepare-industry-classification.py apply (fills industryClassification),")
    print("      then validate-identity-intake.py, then provision-identity --preflight.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
