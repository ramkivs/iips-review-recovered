#!/usr/bin/env python3
"""Validate operator-staged identity source dirs BEFORE provision-identity runs.

Fail-closed local pre-check for Phase 1 identity-pack intake (the eight scaffold
sectors and any future backfill). Reads one or more identity source directories
(each holding eligible-roster.json / listing-map.json / corporate-actions.json),
checks the NSE 4-tier industry-classification join and the BSE scrip join plus the
structural rules the runtime loader enforces, and cross-checks across sources the
way provision-identity's merge will (duplicate issuer/security/ISIN/listing/action
claims refuse even when identical). Optionally (--published-dir) refuses if the
candidate sources would DROP any issuer/security/listing already published in the
operator identity dir — provision publishes the merged set whole, so a source list
missing a previously admitted pack would otherwise silently shrink coverage.

This is a pre-check, not a replacement: provision-identity --preflight remains the
authoritative gate. Exit 0 = no errors (warnings may still print), exit 2 = refused.

Standard library only. No network. Never writes anything.

    python validate-identity-intake.py --source <dir> [--source <dir> ...] \
        [--taxonomy nse-taxonomy-reference.csv] \
        [--published-dir H:\\IIPS\\runtime\\iips-data\\investment\\identity] \
        [--as-of YYYY-MM-DD]
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
from datetime import date
from pathlib import Path

SCHEMA = "IIPS_INVESTMENT_IDENTITY_V1"
SECTOR_FILES = ("eligible-roster.json", "listing-map.json", "corporate-actions.json")
ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
CIN_RE = re.compile(r"^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$")
ISIN_RE = re.compile(r"^[A-Z]{2}[A-Z0-9]{9}\d$")
SCRIP_RE = re.compile(r"^\d{6}$")
SYMBOL_RE = re.compile(r"^[A-Z0-9&\-]{1,32}$")
SECURITY_STATUSES = {"ASSESSABLE", "OUT_OF_SCOPE", "INELIGIBLE"}
ISSUER_STATUSES = {"ELIGIBLE", "EXCLUDED"}
NSE_SERIES = {"EQ", "BE", "BZ", "N1", "W1", "SM", "IT", "MT"}
BSE_SERIES = {"A", "B", "EQ"}
INSTRUMENT_TYPES = {
    "EQUITY", "PREFERENCE", "DEBENTURE", "ETF", "MF_UNIT",
    "REIT_INVIT", "WARRANT", "RIGHTS_ENTITLEMENT", "OTHER",
}
ACTION_TYPES = {
    "SPLIT", "BONUS", "CONSOLIDATION", "RIGHTS", "BUYBACK_TENDER",
    "BUYBACK_OPEN_MARKET", "MERGER", "DEMERGER", "SYMBOL_CHANGE",
    "NAME_CHANGE", "DELISTING", "PREFERENCE_REDEMPTION", "CAPITAL_REDUCTION",
}
# Canonical SectorName union (iips-platform/src/investment/contracts/operatingMetrics.ts).
SECTOR_NAMES = {
    "Banking", "Insurance", "Capital Markets", "Healthcare", "Hospitality",
    "Energy", "Utilities", "Consumer", "Industrials", "Technology",
    "Telecom", "Auto", "Materials",
}


def is_calendar_date(value: object) -> bool:
    if not isinstance(value, str) or not ISO_DATE.match(value):
        return False
    try:
        return date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False


def is_valid_isin(value: object) -> bool:
    """Mirrors contracts/ids.ts: format + Luhn check digit over the expanded body."""
    if not isinstance(value, str):
        return False
    isin = value.strip().upper()
    if not ISIN_RE.match(isin):
        return False
    expanded = "".join(
        ch if ch.isdigit() else str(ord(ch) - 55) for ch in isin[:11]
    )
    total = 0
    double = True
    for ch in reversed(expanded):
        d = int(ch)
        if double:
            d *= 2
            if d > 9:
                d -= 9
        double = not double
        total += d
    return (10 - (total % 10)) % 10 == int(isin[11])


def is_valid_cin(value: object) -> bool:
    return isinstance(value, str) and bool(CIN_RE.match(value.strip().upper()))


def non_empty_str(value: object) -> bool:
    return isinstance(value, str) and value.strip() != ""


def load_json(path: Path, errors: list[str]) -> dict | None:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001 - report and refuse, never guess
        errors.append(f"{path}: unreadable / not JSON ({e})")
        return None
    if not isinstance(data, dict):
        errors.append(f"{path}: root is not a JSON object")
        return None
    return data


def load_taxonomy_refs(path: Path, errors: list[str]) -> set[tuple[str, str, str, str]]:
    """Set of (macroEconomy, sector, industry, basicIndustry) tier tuples in the reference."""
    refs: set[tuple[str, str, str, str]] = set()
    if not path.is_file():
        errors.append(f"taxonomy reference not found: {path}")
        return refs
    with path.open(newline="", encoding="utf-8") as fh:
        for i, row in enumerate(csv.DictReader(fh), start=2):
            tiers = tuple(
                (row.get(k) or "").strip()
                for k in ("macroEconomy", "sector", "industry", "basicIndustry")
            )
            if not all(tiers):
                errors.append(f"taxonomy reference line {i}: empty tier value")
                continue
            refs.add(tiers)  # type: ignore[arg-type]
    return refs


class Intake:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []
        # Cross-source claims (provision merge refuses duplicates even when identical).
        self.issuer_claims: dict[str, str] = {}
        self.security_claims: dict[str, str] = {}
        self.isin_claims: dict[str, str] = {}
        self.listing_claims: dict[tuple[str, str, str | None], str] = {}
        self.action_claims: dict[str, str] = {}
        self.scrip_claims: dict[str, str] = {}
        self.all_issuer_ids: set[str] = set()
        self.all_security_ids: set[str] = set()
        self.all_listing_ids: set[str] = set()
        self.counts = {"issuers": 0, "securities": 0, "listings": 0, "actions": 0, "bseListings": 0, "classifiedAssessable": 0}

    def err(self, msg: str) -> None:
        self.errors.append(msg)

    def warn(self, msg: str) -> None:
        self.warnings.append(msg)

    # ------------------------------------------------------------------ one source dir
    def check_source(self, src: Path, tier_refs: set[tuple[str, str, str, str]]) -> None:
        where = str(src)
        if not src.is_dir():
            self.err(f"{where}: source directory does not exist or is not a directory")
            return
        paths = {name: src / name for name in SECTOR_FILES}
        missing = [name for name, p in paths.items() if not p.is_file()]
        if missing:
            self.err(f"{where}: missing identity file(s): {', '.join(missing)}")
            return
        roster = load_json(paths["eligible-roster.json"], self.errors)
        listing = load_json(paths["listing-map.json"], self.errors)
        actions_doc = load_json(paths["corporate-actions.json"], self.errors)
        if roster is None or listing is None or actions_doc is None:
            return
        for name, doc in (("eligible-roster.json", roster), ("listing-map.json", listing), ("corporate-actions.json", actions_doc)):
            if doc.get("schemaVersion") != SCHEMA:
                self.err(f"{where}/{name}: schemaVersion {doc.get('schemaVersion')!r} != {SCHEMA!r}")
        self.check_digests(src)

        label = roster.get("rosterLabel")
        if not non_empty_str(label):
            self.err(f"{where}: rosterLabel is required and must be non-empty")
        elif re.search(r"synthetic", label, re.IGNORECASE):
            self.err(f"{where}: rosterLabel self-classifies as synthetic ({label!r}); provision-identity refuses synthetic sources")
        elif re.search(r"scaffold|not admitted", label, re.IGNORECASE):
            self.warn(f"{where}: rosterLabel marks this source as scaffold/not-admitted ({label!r})")

        issuers = roster.get("issuers")
        securities = roster.get("securities")
        entries = listing.get("entries")
        actions = actions_doc.get("actions") if "actions" in actions_doc else None
        if not isinstance(issuers, list) or not issuers:
            self.err(f"{where}: issuers must be a non-empty array (empty placeholder rosters are not operational identity data)")
            issuers = []
        if not isinstance(securities, list) or not securities:
            self.err(f"{where}: securities must be a non-empty array (empty placeholder rosters are not operational identity data)")
            securities = []
        if not isinstance(entries, list) or not entries:
            self.err(f"{where}: listing entries must be a non-empty array (empty placeholder listing maps are not operational identity data)")
            entries = []
        if not isinstance(actions, list):
            self.err(f"{where}: corporate-actions.json must declare an actions array ([] = no action evidenced in reviewed sources)")
            actions = []

        issuer_by_id = self.check_issuers(where, issuers)
        security_by_id = self.check_securities(where, securities, issuer_by_id, tier_refs)
        self.check_listings(where, entries, security_by_id)
        self.check_actions(where, actions, set(issuer_by_id))
        self.counts["issuers"] += len(issuers)
        self.counts["securities"] += len(securities)
        self.counts["listings"] += len(entries)
        self.counts["actions"] += len(actions)
        self.counts["bseListings"] += sum(1 for e in entries if isinstance(e, dict) and e.get("exchange") == "BSE")

    def check_digests(self, src: Path) -> None:
        path = src / "digests.json"
        if not path.is_file():
            return  # digests.json is an evidence-pack pin file; provision does not read it
        digests = load_json(path, self.errors)
        if digests is None:
            return
        files = digests.get("files")
        if isinstance(files, dict):
            for name, pin in files.items():
                target = src / name
                if not target.is_file() or not isinstance(pin, dict):
                    continue
                data = target.read_bytes()
                if pin.get("bytes") != len(data) or pin.get("sha256") != hashlib.sha256(data).hexdigest():
                    self.err(f"{src}/digests.json: pin for {name} does not match the file bytes (regenerate digests after any edit)")

    # ------------------------------------------------------------------ roster rows
    def check_issuers(self, where: str, issuers: list) -> dict[str, dict]:
        by_id: dict[str, dict] = {}
        seen_cins: dict[str, str] = {}
        seen_eq_isins: dict[str, str] = {}
        for i, raw in enumerate(issuers):
            subj = f"{where} issuers[{i}]"
            if not isinstance(raw, dict):
                self.err(f"{subj}: issuer record must be a JSON object")
                continue
            issuer_id = raw.get("issuerId")
            if not non_empty_str(issuer_id):
                self.err(f"{subj}: issuerId is required")
                continue
            subj = f"{where} issuer {issuer_id}"
            issuer_id = issuer_id.strip().upper()
            if issuer_id in by_id:
                self.err(f"{subj}: duplicate issuerId within source")
                continue
            cin = raw.get("cin")
            equity_isin = raw.get("equityIsin")
            if issuer_id.startswith("IN:CIN:"):
                cin_part = issuer_id[len("IN:CIN:"):]
                if not is_valid_cin(cin) or cin.strip().upper() != cin_part:
                    self.err(f"{subj}: CIN-keyed issuer requires a structurally valid cin equal to the issuerId suffix")
                elif cin_part in seen_cins:
                    self.err(f"{subj}: CIN {cin_part} already claimed by {seen_cins[cin_part]}")
                else:
                    seen_cins[cin_part] = issuer_id
            elif issuer_id.startswith("IN:EQISIN:"):
                isin_part = issuer_id[len("IN:EQISIN:"):]
                if not is_valid_isin(equity_isin) or equity_isin.strip().upper() != isin_part:
                    self.err(f"{subj}: equity-ISIN-keyed issuer requires a valid equityIsin equal to the issuerId suffix")
            else:
                self.err(f"{subj}: issuerId must be IN:CIN:<cin> or IN:EQISIN:<isin>")
            if non_empty_str(equity_isin):
                eq = equity_isin.strip().upper()
                if not is_valid_isin(eq):
                    self.err(f"{subj}: equityIsin {eq!r} is not a valid ISIN (check digit)")
                elif eq in seen_eq_isins and seen_eq_isins[eq] != issuer_id:
                    self.err(f"{subj}: equity ISIN {eq} already claimed by {seen_eq_isins[eq]}")
                else:
                    seen_eq_isins[eq] = issuer_id
            if not non_empty_str(raw.get("legalName")):
                self.err(f"{subj}: legalName is required (the loader would fall back to the issuerId)")
            sector = raw.get("sector")
            if sector not in SECTOR_NAMES:
                self.err(f"{subj}: sector {sector!r} is not a canonical SectorName (exact match required; see operatingMetrics.ts)")
            status = raw.get("status") or "ELIGIBLE"
            if status not in ISSUER_STATUSES:
                self.err(f"{subj}: status {status!r} is not ELIGIBLE|EXCLUDED")
            if status == "EXCLUDED" and not non_empty_str(raw.get("statusReason")):
                self.err(f"{subj}: EXCLUDED issuers require a statusReason (exclusions are pinned by ID, never silent)")
            if "foreignIssuer" in raw and not isinstance(raw["foreignIssuer"], bool):
                self.err(f"{subj}: foreignIssuer must be a boolean when supplied")
            if issuer_id in self.issuer_claims:
                self.err(f"{subj}: issuerId also claimed by {self.issuer_claims[issuer_id]} (provision merge refuses cross-source duplicates)")
            else:
                self.issuer_claims[issuer_id] = where
            by_id[issuer_id] = raw
            self.all_issuer_ids.add(issuer_id)
        return by_id

    def check_securities(self, where: str, securities: list, issuer_by_id: dict[str, dict],
                         tier_refs: set[tuple[str, str, str, str]]) -> dict[str, dict]:
        by_id: dict[str, dict] = {}
        for i, raw in enumerate(securities):
            subj = f"{where} securities[{i}]"
            if not isinstance(raw, dict):
                self.err(f"{subj}: security record must be a JSON object")
                continue
            security_id = raw.get("securityId")
            isin = raw.get("isin")
            if not non_empty_str(security_id) or not non_empty_str(isin):
                self.err(f"{subj}: securityId and isin are required")
                continue
            isin_u = isin.strip().upper()
            subj = f"{where} security {security_id}"
            if not is_valid_isin(isin_u):
                self.err(f"{subj}: isin {isin_u!r} is not a valid ISIN (format/check digit)")
            if security_id.strip().upper() != f"IN:ISIN:{isin_u}":
                self.err(f"{subj}: securityId must equal IN:ISIN:{isin_u}")
            if security_id in by_id:
                self.err(f"{subj}: duplicate securityId within source")
                continue
            if isin_u in self.isin_claims:
                self.err(f"{subj}: ISIN also claimed by {self.isin_claims[isin_u]} (provision merge refuses cross-source duplicates)")
            else:
                self.isin_claims[isin_u] = where
            security_id_u = security_id.strip().upper()
            if security_id_u in self.security_claims:
                self.err(f"{subj}: securityId also claimed by {self.security_claims[security_id_u]} (provision merge refuses cross-source duplicates)")
            else:
                self.security_claims[security_id_u] = where
            issuer_id = raw.get("issuerId")
            if issuer_id not in issuer_by_id:
                self.err(f"{subj}: issuerId {issuer_id!r} is not in this source's roster (cross-source references fail the per-source load)")
                continue
            instrument = raw.get("instrumentType") or "EQUITY"
            if instrument not in INSTRUMENT_TYPES:
                self.err(f"{subj}: instrumentType {instrument!r} is not a known instrument class")
            status = raw.get("status") or ("ASSESSABLE" if instrument == "EQUITY" else "OUT_OF_SCOPE")
            if status not in SECURITY_STATUSES:
                self.err(f"{subj}: status {status!r} is not ASSESSABLE|OUT_OF_SCOPE|INELIGIBLE")
            if status == "ASSESSABLE" and instrument != "EQUITY":
                self.err(f"{subj}: a {instrument} security may not be marked ASSESSABLE in v1")
            issuer_status = issuer_by_id[issuer_id].get("status") or "ELIGIBLE"
            if status == "ASSESSABLE" and issuer_status == "EXCLUDED":
                self.err(f"{subj}: ASSESSABLE security owned by EXCLUDED issuer {issuer_id} (contradiction; resolution refuses assessability)")
            self.check_classification(subj, raw, status, tier_refs)
            by_id[security_id] = raw
            self.all_security_ids.add(security_id)
        # Loader AC-1.5: an issuer declaring equityIsin must own that security.
        for issuer_id, raw in issuer_by_id.items():
            eq = raw.get("equityIsin")
            if non_empty_str(eq) and not any(
                s.get("issuerId") == issuer_id and str(s.get("isin", "")).strip().upper() == eq.strip().upper()
                for s in securities if isinstance(s, dict)
            ):
                self.err(f"{where} issuer {issuer_id}: declares equityIsin {eq} but no security with that ISIN belongs to it")
        return by_id

    def check_classification(self, subj: str, raw: dict, status: str,
                             tier_refs: set[tuple[str, str, str, str]]) -> None:
        cls = raw.get("industryClassification")
        if cls is None:
            if status == "ASSESSABLE":
                self.err(f"{subj}: ASSESSABLE security carries no industryClassification (resolution refuses INDUSTRY_CLASSIFICATION_UNVERIFIED)")
            return
        if status == "ASSESSABLE":
            self.counts["classifiedAssessable"] += 1
        if not isinstance(cls, dict):
            self.err(f"{subj}: industryClassification must be an object or null")
            return
        if cls.get("taxonomy") != "NSE_INDUSTRY_CLASSIFICATION":
            self.err(f"{subj}: industryClassification.taxonomy must be NSE_INDUSTRY_CLASSIFICATION")
        if not is_calendar_date(cls.get("classificationAsOf")):
            self.err(f"{subj}: industryClassification.classificationAsOf must be a real YYYY-MM-DD date")
        tiers = tuple(cls.get(k) for k in ("macroEconomy", "sector", "industry", "basicIndustry"))
        if any(not non_empty_str(t) or len(str(t).strip()) > 128 for t in tiers):
            self.err(f"{subj}: industryClassification tiers must all be non-empty and <=128 chars (present-but-malformed refuses the whole file)")
            return
        tier_tuple = tuple(str(t).strip() for t in tiers)
        if tier_refs and tier_tuple not in tier_refs:
            self.err(f"{subj}: 4-tier classification {tier_tuple} is not in the pinned taxonomy reference (Basic_Ind_Code join failed: check the operator code against nse-taxonomy-reference.csv)")

    # ------------------------------------------------------------------ listings
    def check_listings(self, where: str, entries: list, security_by_id: dict[str, dict]) -> None:
        windows: dict[str, list[tuple[str, str]]] = {}
        for i, raw in enumerate(entries):
            subj = f"{where} entries[{i}]"
            if not isinstance(raw, dict):
                self.err(f"{subj}: listing entry must be a JSON object")
                continue
            listing_id = raw.get("listingId")
            if not non_empty_str(listing_id):
                self.err(f"{subj}: listingId is required")
                continue
            subj = f"{where} listing {listing_id}"
            parts = listing_id.strip().split(":")
            if len(parts) != 5 or parts[0] != "IN" or parts[1] not in ("NSE", "BSE"):
                self.err(f"{subj}: listingId must be IN:<NSE|BSE>:<SYMBOL>:<SERIES>:<INSTRUMENT>")
                continue
            _, exchange, symbol, series, instrument = parts
            if not SYMBOL_RE.match(symbol):
                self.err(f"{subj}: symbol {symbol!r} is not a valid listing symbol")
            if instrument not in INSTRUMENT_TYPES:
                self.err(f"{subj}: instrumentType {instrument!r} is not a known instrument class")
            if exchange == "NSE" and series not in NSE_SERIES:
                self.err(f"{subj}: series {series!r} is not an NSE series {sorted(NSE_SERIES)}")
            if exchange == "BSE" and series not in BSE_SERIES:
                self.err(f"{subj}: series {series!r} is not a BSE series {sorted(BSE_SERIES)}")
            sec = security_by_id.get(raw.get("securityId"))
            if sec is None:
                self.err(f"{subj}: securityId {raw.get('securityId')!r} is not in this source's roster")
                continue
            if (sec.get("instrumentType") or "EQUITY") != instrument:
                self.err(f"{subj}: listing instrument {instrument} != security instrument {sec.get('instrumentType')}")
            entry_issuer = raw.get("issuerId")
            if entry_issuer is None:
                self.warn(f"{subj}: no issuerId recorded (loader derives it from the security; packs record it explicitly)")
            elif entry_issuer != sec.get("issuerId"):
                self.err(f"{subj}: issuerId {entry_issuer!r} != owning security's issuer {sec.get('issuerId')!r}")
            eff_from = raw.get("effectiveFrom")
            eff_to = raw.get("effectiveTo")
            if not is_calendar_date(eff_from):
                self.err(f"{subj}: effectiveFrom must be a real YYYY-MM-DD date")
            if eff_to is not None and not is_calendar_date(eff_to):
                self.err(f"{subj}: effectiveTo must be null or a real YYYY-MM-DD date")
            if is_calendar_date(eff_from) and is_calendar_date(eff_to) and eff_to < eff_from:
                self.err(f"{subj}: effective window inverted ({eff_from}..{eff_to})")
            if not non_empty_str(raw.get("sourceRef")):
                self.warn(f"{subj}: no sourceRef provenance recorded")
            windows.setdefault(listing_id, []).append((str(eff_from), str(eff_to or "9999-12-31")))
            window_key = (listing_id, str(eff_from), eff_to if isinstance(eff_to, str) else None)
            if window_key in self.listing_claims:
                self.err(f"{subj}: same listing window also claimed by {self.listing_claims[window_key]} (provision merge refuses cross-source duplicates)")
            else:
                self.listing_claims[window_key] = where
            self.all_listing_ids.add(listing_id)
            self.check_bse_row(subj, raw, exchange, symbol, series, sec)
        for listing_id, wins in windows.items():
            wins.sort()
            for (prev_from, prev_to), (cur_from, _) in zip(wins, wins[1:]):
                if cur_from <= prev_to:
                    self.err(f"{where} listing {listing_id}: overlapping windows {prev_from}..{prev_to} and {cur_from}.. (ambiguous listing)")
        # Venue coverage warnings for ASSESSABLE securities.
        nse_secs = {e.get("securityId") for e in entries if isinstance(e, dict) and e.get("exchange") == "NSE"}
        bse_secs = {e.get("securityId") for e in entries if isinstance(e, dict) and e.get("exchange") == "BSE"}
        for sec_id, sec in security_by_id.items():
            if sec.get("status") != "ASSESSABLE":
                continue
            if sec_id not in nse_secs:
                self.warn(f"{where} security {sec_id}: ASSESSABLE but no NSE listing (NSE observations will not resolve)")
            if sec_id not in bse_secs:
                self.warn(f"{where} security {sec_id}: ASSESSABLE but no BSE listing (BSE observations will refuse; admit via prepare-bse-listings.py)")

    def check_bse_row(self, subj: str, raw: dict, exchange: str, symbol: str, series: str, sec: dict) -> None:
        scrip = raw.get("bseScripCode")
        if exchange != "BSE":
            if scrip is not None:
                self.err(f"{subj}: bseScripCode on a non-BSE listing refuses the whole file (BSE_SCRIP_ON_NON_BSE)")
            return
        # BSE scrip join: symbol IS the scrip code; governed bseScripCode must equal it.
        if not SCRIP_RE.match(symbol):
            self.err(f"{subj}: BSE symbol {symbol!r} is not a six-digit scrip code")
        if scrip is None:
            if sec.get("status") == "ASSESSABLE":
                self.err(f"{subj}: BSE listing without governed bseScripCode (resolution refuses BSE_SCRIP_UNVERIFIED)")
            else:
                self.warn(f"{subj}: BSE listing without bseScripCode on a non-ASSESSABLE security")
            return
        if not SCRIP_RE.match(str(scrip)):
            self.err(f"{subj}: bseScripCode {scrip!r} is not six digits")
        elif scrip != symbol:
            self.err(f"{subj}: bseScripCode {scrip} != governed BSE symbol {symbol} (BSE_SCRIP_SYMBOL_MISMATCH)")
        if scrip in self.scrip_claims and self.scrip_claims[scrip] != sec.get("securityId"):
            self.err(f"{subj}: scrip code {scrip} already claimed by {self.scrip_claims[scrip]}")
        else:
            self.scrip_claims[str(scrip)] = sec.get("securityId") or ""
        if series != "EQ":
            self.warn(f"{subj}: BSE series {series!r} differs from the governed EQ admission convention (loader admits A|B|EQ)")

    # ------------------------------------------------------------------ corporate actions
    def check_actions(self, where: str, actions: list, issuer_ids: set[str]) -> None:
        for i, raw in enumerate(actions):
            subj = f"{where} actions[{i}]"
            if not isinstance(raw, dict):
                self.err(f"{subj}: corporate action record must be a JSON object")
                continue
            action_id = raw.get("actionId")
            subj = f"{where} action {action_id or f'[{i}]'}"
            for field in ("actionId", "type", "effectiveDate", "subjectIssuerId"):
                if not non_empty_str(raw.get(field)):
                    self.err(f"{subj}: {field} is required")
            if non_empty_str(raw.get("type")) and raw["type"] not in ACTION_TYPES:
                self.err(f"{subj}: type {raw['type']!r} is not a known corporate-action type")
            if non_empty_str(raw.get("effectiveDate")) and not is_calendar_date(raw["effectiveDate"]):
                self.err(f"{subj}: effectiveDate must be a real YYYY-MM-DD date")
            if non_empty_str(raw.get("subjectIssuerId")) and raw["subjectIssuerId"] not in issuer_ids:
                self.err(f"{subj}: subjectIssuerId {raw['subjectIssuerId']!r} is not in the roster")
            if non_empty_str(action_id):
                if action_id in self.action_claims:
                    self.err(f"{subj}: actionId also claimed by {self.action_claims[action_id]} (provision merge refuses cross-source duplicates)")
                else:
                    self.action_claims[action_id] = where

    # ------------------------------------------------------------------ published-dir guard
    def check_published(self, published: Path) -> None:
        roster = load_json(published / "eligible-roster.json", self.errors)
        listing = load_json(published / "listing-map.json", self.errors)
        if roster is None or listing is None:
            self.err(f"{published}: published identity dir is unreadable; refusing to skip the shrink guard")
            return
        pub_issuers = {i.get("issuerId") for i in roster.get("issuers", []) if isinstance(i, dict)}
        pub_securities = {s.get("securityId") for s in roster.get("securities", []) if isinstance(s, dict)}
        pub_listings = {e.get("listingId") for e in listing.get("entries", []) if isinstance(e, dict)}
        for label, pub, cand in (
            ("issuer", pub_issuers, self.all_issuer_ids),
            ("security", pub_securities, self.all_security_ids),
            ("listing", pub_listings, self.all_listing_ids),
        ):
            dropped = sorted(str(x) for x in (pub - cand) if x)
            if dropped:
                self.err(
                    f"published-dir guard: candidate sources DROP {len(dropped)} published {label}(s), e.g. {dropped[:3]}. "
                    "provision-identity publishes the merged set whole — include every previously admitted pack in --source."
                )


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--source", action="append", required=True, help="identity source dir (repeatable; every dir provision will merge)")
    ap.add_argument("--taxonomy", default=str(Path(__file__).resolve().parent / "nse-taxonomy-reference.csv"),
                    help="NSE taxonomy reference CSV (Basic_Ind_Code -> 4 tiers)")
    ap.add_argument("--published-dir", default=None,
                    help="currently published identity dir (e.g. H:\\IIPS\\runtime\\iips-data\\investment\\identity); refuses if candidates drop published records")
    ap.add_argument("--as-of", default=None, help="accepted for symmetry with provision-identity (unused; classification tiers are checked structurally)")
    args = ap.parse_args()

    intake = Intake()
    tier_refs = load_taxonomy_refs(Path(args.taxonomy), intake.errors)
    sources = [Path(s) for s in args.source]
    seen_dirs: set[str] = set()
    for src in sources:
        key = str(src.resolve())
        if key in seen_dirs:
            intake.err(f"{src}: duplicate --source (provision refuses the same directory twice)")
            continue
        seen_dirs.add(key)
        intake.check_source(src, tier_refs)
    if args.published_dir:
        intake.check_published(Path(args.published_dir))

    for w in intake.warnings:
        print(f"WARNING: {w}")
    if intake.errors:
        print(f"REFUSED (fail-closed, {len(intake.errors)} error(s), nothing provisioned):", file=sys.stderr)
        for e in intake.errors:
            print(f"  - {e}", file=sys.stderr)
        return 2
    c = intake.counts
    print(
        f"PASS: {len(sources)} source(s) valid — issuers={c['issuers']} securities={c['securities']} "
        f"listings={c['listings']} (BSE={c['bseListings']}) actions={c['actions']} "
        f"classifiedAssessable={c['classifiedAssessable']}. Safe to run provision-identity --preflight."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
