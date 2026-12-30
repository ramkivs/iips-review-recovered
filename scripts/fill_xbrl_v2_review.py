"""Review-only FY2026 XBRL extractor with fail-closed cache and tie-out handling.

Derived from the supplied fill_xbrl-v2.py. The supplied file and its outputs are
preserved; this copy adds cache identity metadata and rejects incomplete tie-outs.

Original command examples:

python fill_xbrl.py request.csv --batch 1     (batches 1..13)
python fill_xbrl.py request.csv --all
python fill_xbrl.py request.csv --symbols IDFCFIRSTB,BANKBARODA
Downloads are cached in .\\xml\\<SYMBOL>.xml with a sibling .meta.json containing the
exact request URL and SHA-256. An existing XML file without matching metadata is rejected;
it is never trusted merely because it has an .xml suffix. Results go to .\\out\\. The
request CSV is never modified. A failed run exits nonzero and never reports a successful
extraction from stale output files.
"""
import argparse, csv, hashlib, json, pathlib, time, urllib.request
import xml.etree.ElementTree as ET
from decimal import Decimal, InvalidOperation

INST = "{http://www.xbrl.org/2003/instance}"
START, END = "2025-04-01", "2026-03-31"
FACT_FIELDS = ["symbol", "issuer_id", "statement", "field", "value", "status", "xbrl_tag",
               "unit", "decimals", "period_end", "scope", "filing_url"]
STATUS_FIELDS = ["symbol", "issuer_id", "status", "reported", "audit", "xml_rounding",
                 "filing_subtype", "rendered_variant_status", "flags"]

# field: (statement, tag). Tags seen in real filings (BHARATCOAL, KMSUGAR, PARADEEP).
# None = no confirmed tag; left blank, never guessed or computed.
P, B, C = "PNL", "BS", "CF"
FIELDS = {}
def add(stmt, text):
    for item in text.split():
        field, _, tag = item.partition("=")
        FIELDS[field] = (stmt, tag or None)

add(P, """REVENUE_FROM_OPERATIONS=RevenueFromOperations OTHER_INCOME=OtherIncome TOTAL_INCOME=Income
INTEREST_EARNED INTEREST_EXPENDED FEE_AND_COMMISSION_INCOME
COST_OF_MATERIALS_CONSUMED=CostOfMaterialsConsumed PURCHASES_OF_STOCK_IN_TRADE=PurchasesOfStockInTrade
CHANGES_IN_INVENTORIES=ChangesInInventoriesOfFinishedGoodsWorkInProgressAndStockInTrade
EMPLOYEE_BENEFIT_EXPENSE=EmployeeBenefitExpense OTHER_EXPENSES=OtherExpenses OPERATING_EXPENSES
FINANCE_COSTS=FinanceCosts DEPRECIATION_AND_AMORTISATION=DepreciationDepletionAndAmortisationExpense
PROFIT_BEFORE_TAX=ProfitBeforeTax TAX_EXPENSE=TaxExpense NET_PROFIT=ProfitLossForPeriod
NET_PROFIT_ATTRIBUTABLE_TO_OWNERS=ProfitOrLossAttributableToOwnersOfParent
EPS_BASIC=BasicEarningsLossPerShareFromContinuingAndDiscontinuedOperations
EPS_DILUTED=DilutedEarningsLossPerShareFromContinuingAndDiscontinuedOperations
MANAGEMENT_AND_FRANCHISE_FEE_REVENUE RD_EXPENSE_RECOGNISED""")
add(B, """TOTAL_ASSETS=Assets TOTAL_EQUITY=Equity EQUITY_ATTRIBUTABLE_TO_OWNERS=EquityAttributableToOwnersOfParent
NON_CONTROLLING_INTEREST=NonControllingInterest PREFERENCE_CAPITAL SHORT_TERM_BORROWINGS=BorrowingsCurrent
CURRENT_MATURITIES_OF_LONG_TERM_DEBT LONG_TERM_BORROWINGS=BorrowingsNoncurrent LEASE_LIABILITIES
CASH_AND_CASH_EQUIVALENTS=CashAndCashEquivalents CURRENT_INVESTMENTS=CurrentInvestments
INVENTORIES=Inventories TRADE_RECEIVABLES=TradeReceivablesCurrent TRADE_PAYABLES=TradePayablesCurrent
PROPERTY_PLANT_AND_EQUIPMENT=PropertyPlantAndEquipment CAPITAL_WORK_IN_PROGRESS=CapitalWorkInProgress
GOODWILL=Goodwill INTANGIBLE_ASSETS=OtherIntangibleAssets
INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES=InvestmentsAccountedForUsingEquityMethod SHARES_OUTSTANDING""")
add(C, """OPERATING_CASH_FLOW=CashFlowsFromUsedInOperatingActivities
CAPITAL_EXPENDITURE=PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities
INVESTING_CASH_FLOW=CashFlowsFromUsedInInvestingActivities
FINANCING_CASH_FLOW=CashFlowsFromUsedInFinancingActivities
DIVIDENDS_PAID=DividendsPaidClassifiedAsFinancingActivities
INTEREST_PAID=InterestPaidClassifiedAsFinancingActivities
INCOME_TAX_PAID=IncomeTaxesPaidRefundClassifiedAsOperatingActivities RD_DEVELOPMENT_CAPITALISED""")

# Banking format (seen in IDFCFIRSTB). Fields not listed have no bank equivalent here and stay blank:
# equity, borrowings split, PPE, current investments etc. would need adding or re-classifying lines.
BANK = dict(item.split("=") for item in """
OTHER_INCOME=OtherIncome TOTAL_INCOME=Income INTEREST_EARNED=InterestEarned INTEREST_EXPENDED=InterestExpended
EMPLOYEE_BENEFIT_EXPENSE=EmployeesCost OTHER_EXPENSES=OtherOperatingExpenses OPERATING_EXPENSES=OperatingExpenses
PROFIT_BEFORE_TAX=ProfitLossFromOrdinaryActivitiesBeforeTax TAX_EXPENSE=TaxExpense NET_PROFIT=ProfitLossForThePeriod
NET_PROFIT_ATTRIBUTABLE_TO_OWNERS=ProfitLossAfterTaxesMinorityInterestAndShareOfProfitLossOfAssociates
EPS_BASIC=BasicEarningsPerShareAfterExtraordinaryItems EPS_DILUTED=DilutedEarningsPerShareAfterExtraordinaryItems
TOTAL_ASSETS=Assets CASH_AND_CASH_EQUIVALENTS=CashAndCashEquivalentsCashFlowStatement
OPERATING_CASH_FLOW=CashFlowsFromUsedInOperatingActivities
CAPITAL_EXPENDITURE=PurchaseOfTangibleAssetsClassifiedAsInvestingActivities
INVESTING_CASH_FLOW=CashFlowsFromUsedInInvestingActivities
FINANCING_CASH_FLOW=CashFlowsFromUsedInFinancingActivities
DIVIDENDS_PAID=DividendsPaidClassifiedAsFinancingActivities
INTEREST_PAID=InterestPaidClassifiedAsFinancingActivities
INCOME_TAX_PAID=IncomeTaxesPaidRefundClassifiedAsOperatingActivities
""".split())

# NBFC format (seen in MONARCH): overrides to FIELDS. None = the filing has no single line for this field
# (payables are split MSME/other; borrowings and investments have no current/non-current split).
NBFC = {"INTEREST_EARNED": "InterestEarned", "FEE_AND_COMMISSION_INCOME": "FeesAndCommissionIncome",
        "TRADE_RECEIVABLES": "TradeReceivables", "TRADE_PAYABLES": None, "SHORT_TERM_BORROWINGS": None,
        "LONG_TERM_BORROWINGS": None, "CURRENT_INVESTMENTS": None}

# filed values that contradict the issuer's published results; left blank, not replaced
WITHHELD = {("BANKBARODA", "NET_PROFIT_ATTRIBUTABLE_TO_OWNERS"):
            "XBRL gives 19477.16 cr, 8 May 2026 investor presentation gives 19846 cr after minority interest and associates"}

local = lambda t: t.split("}")[-1]

def parse(path):
    root = ET.parse(path).getroot()
    annual, instant = set(), set()
    for c in root.findall(INST + "context"):
        if any(local(e.tag) in ("explicitMember", "typedMember") for e in c.iter()):
            continue  # skip breakdowns
        d = {local(e.tag): (e.text or "").strip() for e in c.iter()}
        if d.get("startDate") == START and d.get("endDate") == END:
            annual.add(c.get("id"))
        if d.get("instant") == END:
            instant.add(c.get("id"))
    facts = {"A": {}, "I": {}}
    for e in root:
        ref = e.get("contextRef")
        for key, ids in (("A", annual), ("I", instant)):
            if ref in ids:
                facts[key].setdefault(local(e.tag), []).append(e)
    # filing-level labels are tagged on the quarter context, so read them from the whole file
    facts["M"] = {t: (root.findtext(f"{{*}}{t}") or "").strip() for t in ("ISIN", "LevelOfRounding")}
    return facts

def one(facts, tag):
    els = facts.get(tag, [])
    if len({(e.text or "").strip() for e in els}) > 1:
        raise ValueError(f"conflicting values for {tag}")
    return els[0] if els else None

def text(facts, tag):
    e = one(facts, tag)
    return (e.text or "").strip() if e is not None else ""

def is_bank(row):
    return "_BANKING_" in row["metadata_xbrl_url_review_only"]

def is_nbfc(row):
    return "_NBFC_" in row["metadata_xbrl_url_review_only"]

def checks(f, row):
    a, i = f["A"], f["I"]
    out = []

    def num(src, tag):
        value = text(src, tag)
        if not value:
            return None
        try:
            return Decimal(value)
        except InvalidOperation as ex:
            raise ValueError(f"non-numeric XBRL fact {tag}: {value!r}") from ex

    def neg(src, tag):
        value = num(src, tag)
        return None if value is None else -value

    def tie(name, total_tag, total, *parts):
        """A missing component makes the check incomplete; it is never zero."""
        missing = [total_tag] if total is None else []
        missing.extend(tag for tag, value in parts if value is None)
        if missing:
            out.append(f"{name}_INCOMPLETE_MISSING({','.join(missing)})")
            return
        difference = total - sum((value for _, value in parts), Decimal(0))
        if abs(difference) > Decimal(200000):
            out.append(f"{name}_DOES_NOT_TIE({difference:.0f})")

    if f["M"]["ISIN"] != row["isin"]: out.append("ISIN_MISMATCH")
    scope = text(a, "NatureOfReportStandaloneConsolidated").upper()
    if scope != row["selected_filing_scope"]: out.append(f"SCOPE_MISMATCH({scope})")
    rounding = f["M"]["LevelOfRounding"]
    if not rounding.upper().startswith(row["source_scale_review"][:4]):
        out.append(f"SCALE_LABEL_MISMATCH(csv={row['source_scale_review']},xml={rounding})")
    if not is_bank(row):
        tie("BALANCE_SHEET", "Assets", num(i, "Assets"),
            ("Equity", num(i, "Equity")), ("Liabilities", num(i, "Liabilities")))
        tie("PNL", "ProfitBeforeTax", num(a, "ProfitBeforeTax"),
            ("Income", num(a, "Income")), ("Expenses", neg(a, "Expenses")),
            ("ExceptionalItemsBeforeTax", num(a, "ExceptionalItemsBeforeTax")))
    if is_bank(row):
        tie("BANK_BALANCE_SHEET", "Assets", num(i, "Assets"),
            *((tag, num(i, tag)) for tag in
              ("Capital", "ReservesAndSurplus", "Deposits", "Borrowings", "OtherLiabilitiesAndProvisions")),
            ("MinorityInterest", num(i, "MinorityInterest")))
        tie("BANK_INCOME", "Income", num(a, "Income"),
            ("InterestEarned", num(a, "InterestEarned")), ("OtherIncome", num(a, "OtherIncome")))
        tie("BANK_PNL", "ProfitLossFromOrdinaryActivitiesBeforeTax", num(a, "ProfitLossFromOrdinaryActivitiesBeforeTax"),
            ("Income", num(a, "Income")), ("InterestExpended", neg(a, "InterestExpended")),
            ("OperatingExpenses", neg(a, "OperatingExpenses")),
            ("ProvisionsOtherThanTaxAndContingencies", neg(a, "ProvisionsOtherThanTaxAndContingencies")),
            ("ExceptionalItems", num(a, "ExceptionalItems")))
        share = num(a, "ShareOfProfitLossOfAssociates")
        tie("BANK_OWNERS_PROFIT", "ProfitLossAfterTaxesMinorityInterestAndShareOfProfitLossOfAssociates",
            num(a, "ProfitLossAfterTaxesMinorityInterestAndShareOfProfitLossOfAssociates"),
            ("ProfitLossForThePeriod", num(a, "ProfitLossForThePeriod")),
            ("ShareOfProfitLossOfAssociates", share),
            ("ProfitLossOfMinorityInterest", neg(a, "ProfitLossOfMinorityInterest")))
        if share is not None and share != 0: out.append("BANK_NET_PROFIT_EXCLUDES_ASSOCIATES_SHARE")
    if not is_bank(row) and num(a, "ProfitBeforeTax") is not None and num(a, "TaxExpense") is not None:
        tie("NET_PROFIT", "ProfitLossForPeriod", num(a, "ProfitLossForPeriod"),
            ("ProfitBeforeTax", num(a, "ProfitBeforeTax")), ("TaxExpense", neg(a, "TaxExpense")),
            ("ShareOfProfitLossOfAssociatesAndJointVenturesAccountedForUsingEquityMethod",
             num(a, "ShareOfProfitLossOfAssociatesAndJointVenturesAccountedForUsingEquityMethod")),
            ("ProfitLossFromDiscontinuedOperationsAfterTax", num(a, "ProfitLossFromDiscontinuedOperationsAfterTax")),
            ("NetMovementInRegulatoryDeferralAccountBalancesRelatedToProfitOrLossAndTheRelatedDeferredTaxMovement",
             num(a, "NetMovementInRegulatoryDeferralAccountBalancesRelatedToProfitOrLossAndTheRelatedDeferredTaxMovement")))
    if is_nbfc(row):
        tags = ("InterestEarned", "DividendIncome", "RentalIncome", "FeesAndCommissionIncome", "NetGainOnFairValueChanges",
                "NetGainOnDerecognitionOfFinancialInstrumentsUnderAmortisedCostCategory", "RevenueFromSaleOfProduct",
                "RevenueFromSaleOfServices")
        tie("NBFC_REVENUE", "RevenueFromOperations", num(a, "RevenueFromOperations"),
            *((tag, num(a, tag)) for tag in tags))
    tie("CASH_FLOW", "IncreaseDecreaseInCashAndCashEquivalents", num(a, "IncreaseDecreaseInCashAndCashEquivalents"),
        ("CashFlowsFromUsedInOperatingActivities", num(a, "CashFlowsFromUsedInOperatingActivities")),
        ("CashFlowsFromUsedInInvestingActivities", num(a, "CashFlowsFromUsedInInvestingActivities")),
        ("CashFlowsFromUsedInFinancingActivities", num(a, "CashFlowsFromUsedInFinancingActivities")),
        ("EffectOfExchangeRateChangesOnCashAndCashEquivalents", num(a, "EffectOfExchangeRateChangesOnCashAndCashEquivalents")))
    for tag in ("PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities", "DividendsPaidClassifiedAsFinancingActivities",
                "InterestPaidClassifiedAsFinancingActivities", "PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities"):
        value = num(a, tag)
        if value is not None and value < 0: out.append(f"NEGATIVE_PAYMENT({tag})")
    interest_operating = num(a, "InterestPaidClassifiedAsOperatingActivities")
    if interest_operating is not None and interest_operating != 0: out.append("INTEREST_PAID_ALSO_IN_OPERATING")
    receivables_noncurrent = num(i, "TradeReceivablesNoncurrent")
    if receivables_noncurrent is not None and receivables_noncurrent != 0: out.append("NONCURRENT_RECEIVABLES_NOT_INCLUDED")
    payables_noncurrent = num(i, "TradePayablesNoncurrent")
    if payables_noncurrent is not None and payables_noncurrent != 0: out.append("NONCURRENT_PAYABLES_NOT_INCLUDED")
    return out, rounding, text(a, "WhetherResultsAreAuditedOrUnaudited")

def cache_metadata_path(dest):
    return dest.with_name(dest.name + ".meta.json")


def cache_digest(data):
    return hashlib.sha256(data).hexdigest()


def fetch(url, dest):
    """Fetch once, then require both URL and content hash on every cache reuse."""
    if dest.exists():
        metadata_path = cache_metadata_path(dest)
        try:
            metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as ex:
            raise RuntimeError(f"CACHE_METADATA_INVALID({dest.name}: {ex})") from ex
        data = dest.read_bytes()
        if metadata.get("url") != url or metadata.get("sha256") != cache_digest(data):
            raise RuntimeError(f"CACHE_IDENTITY_MISMATCH({dest.name}: URL or SHA-256 does not match metadata)")
        if b"xbrl" not in data[:2000]:
            raise RuntimeError(f"CACHE_CONTENT_INVALID({dest.name}: response is not an XBRL file)")
        return
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "*/*"})
    data = urllib.request.urlopen(req, timeout=60).read()
    if b"xbrl" not in data[:2000]:
        raise ValueError("response is not an XBRL file")
    dest.write_bytes(data)
    cache_metadata_path(dest).write_text(
        json.dumps({"url": url, "sha256": cache_digest(data)}, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    time.sleep(2)


def save(path, rows, fieldnames):
    """Always replace the target, including a header-only empty result."""
    temporary = path.with_name(path.name + ".tmp")
    with open(temporary, "w", newline="", encoding="utf-8-sig") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    temporary.replace(path)

def zero_owner_profit_placeholder(owners_value, net_value, nci):
    """Require an exact filed NCI zero; a missing NCI element is not zero."""
    if not owners_value or not net_value or nci is None:
        return False
    try:
        owners = Decimal(owners_value)
        net = Decimal(net_value)
        nci_value = Decimal((nci.text or "").strip())
    except InvalidOperation as ex:
        raise ValueError("non-numeric owner/NCI profit fact") from ex
    return owners == 0 and net != 0 and nci_value == 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv"); g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--batch", type=int); g.add_argument("--all", action="store_true")
    g.add_argument("--symbols", help="comma separated, e.g. IDFCFIRSTB,BANKBARODA")
    a = ap.parse_args()
    with open(a.csv, encoding="cp1252", newline="") as fh:
        rows = list(csv.DictReader(fh))
    if a.symbols is not None:
        wanted = [part.strip().upper() for part in a.symbols.split(",")]
        if not wanted or any(not symbol for symbol in wanted):
            ap.error("--symbols requires a non-empty comma-separated symbol list")
        known = {row["symbol"] for row in rows}
        unknown = sorted(set(wanted) - known)
        if unknown:
            ap.error("unknown symbol(s): " + ",".join(unknown))
        todo = [row for row in rows if row["symbol"] in set(wanted)]
    elif a.batch is not None:
        if a.batch < 1 or (a.batch - 1) * 5 >= len(rows):
            ap.error(f"--batch must be between 1 and {(len(rows) + 4) // 5}")
        todo = rows[(a.batch - 1) * 5: a.batch * 5]
    else:
        todo = rows
    if not todo:
        ap.error("selection produced no request rows; refusing to leave or create stale output CSVs")
    xml, outdir = pathlib.Path("xml"), pathlib.Path("out")
    xml.mkdir(exist_ok=True); outdir.mkdir(exist_ok=True)
    facts_out, status = [], []
    for r in todo:
        sym, url = r["symbol"], r["metadata_xbrl_url_review_only"]
        st = {"symbol": sym, "issuer_id": r["issuer_id"], "status": "", "reported": 0, "audit": "", "xml_rounding": "",
              "filing_subtype": r["filing_subtype_review"], "rendered_variant_status": r["rendered_variant_status"], "flags": ""}
        status.append(st)
        if not url.startswith("http"):
            st["status"] = "NO_XBRL_URL"; continue
        try:
            fetch(url, xml / f"{sym}.xml")
            f = parse(xml / f"{sym}.xml")
            if not f["A"]: raise ValueError("no FY2026 annual context")
            flags, st["xml_rounding"], st["audit"] = checks(f, r)
            mine = []
            for field, (stmt, tag) in FIELDS.items():
                if is_bank(r): tag = BANK.get(field)
                elif is_nbfc(r): tag = NBFC.get(field, tag)
                e = one(f["I" if stmt == B else "A"], tag) if tag else None
                value = (e.text or "").strip() if e is not None else ""
                mine.append({"symbol": sym, "issuer_id": r["issuer_id"], "statement": stmt, "field": field,
                             "value": value, "status": "REPORTED" if value else ("NOT_REPORTED" if tag else "NO_TAG_MAPPING"),
                             "xbrl_tag": tag or "", "unit": e.get("unitRef", "") if e is not None else "",
                             "decimals": e.get("decimals", "") if e is not None else "",
                             "period_end": END, "scope": r["selected_filing_scope"], "filing_url": url})
            for m in mine:
                why = WITHHELD.get((sym, m["field"]))
                if why and m["value"]:
                    m.update(value="", status="CONFLICTS_WITH_PUBLISHED")
                    flags.append(f"WITHHELD({m['field']}: {why})")
            # owners + non-controlling profit both zero while net profit is not: the split was never filled in
            split = {m["field"]: m for m in mine}
            owners, net = split["NET_PROFIT_ATTRIBUTABLE_TO_OWNERS"], split["NET_PROFIT"]["value"]
            nci = one(f["A"], "ProfitOrLossAttributableToNonControllingInterests")
            if zero_owner_profit_placeholder(owners["value"], net, nci):
                owners.update(value="", status="ZERO_PLACEHOLDER")
                flags.append("OWNERS_PROFIT_SPLIT_NOT_FILLED")
            # a failed identity check does not drop the values; review the flags
            if "ISIN_MISMATCH" in flags or any(x.startswith("SCOPE_MISMATCH") for x in flags):
                st["status"], st["flags"] = "REJECTED", "; ".join(flags); continue
            facts_out += mine
            st.update(status="EXTRACTED", reported=sum(m["status"] == "REPORTED" for m in mine), flags="; ".join(flags))
        except Exception as ex:
            st["status"], st["flags"] = "FAILED", str(ex)
        print(sym, st["status"], st["reported"], st["flags"])
    name = "symbols" if a.symbols else "all" if a.all else f"batch{a.batch:02d}"
    save(outdir / f"facts_{name}.csv", facts_out, FACT_FIELDS)
    save(outdir / f"status_{name}.csv", status, STATUS_FIELDS)

if __name__ == "__main__":
    main()
