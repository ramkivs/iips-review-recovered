import csv, re, sys
from pypdf import PdfReader
path = sys.argv[1]
rows = list(csv.DictReader(open(path, encoding="utf-8-sig", newline="")))
for r in rows:
    try:
        text = " ".join((p.extract_text() or "") for p in PdfReader(r["File"]).pages)
        r["Pages"] = len(PdfReader(r["File"]).pages)
        found = [v for v in r["ValuesToFind"].split(";") if re.search(r"(?<![\d.])" + re.escape(v) + r"0?\s*%", text)]
        r["ValuesFound"] = ";".join(found)
    except Exception as e:
        r["Pages"], r["ValuesFound"] = "", "ERROR: %s" % e
    print(r["Quarter"], r["SameBytesAsRepo"], r["Pages"], r["ValuesFound"], r["File"])
w = csv.DictWriter(open(path, "w", encoding="utf-8-sig", newline=""), fieldnames=list(rows[0]))
w.writeheader()
w.writerows(rows)
