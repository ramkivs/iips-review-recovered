"""Read-only source-page collection for the proposed Consumer record audit.
Python 3.10+ and PyMuPDF required. No admission, source audit pass, freeze or gate change.
"""
import argparse,hashlib,json,os,sys
from pathlib import Path
try:
 import pymupdf
except ImportError:
 sys.exit('PyMuPDF is required. Install with: py -3 -m pip install PyMuPDF')

# Predetermined from the pinned 14-record pool and the proposed record-level selection.
# Source locators are leads, not a claim that the selected pages are sufficient evidence.
MANIFEST = [{"ref":"corrections/MARICO/FY2023-24/ANNUAL_REPORT/Marico_Annual_Report_FY24.pdf","sha256":"03cb0db78289cdda4ffcd4b4e9f14f3b444a52a4fd64d6265578180fa9857595","pages":[174,254],"recordIds":["sector.consumer:MARICO:2025-03-31","sector.consumer:MARICO:2026-03-31"]},{"ref":"corrections/MARICO/FY2024-25/ANNUAL_REPORT/AR_27099_MARICO_2024_2025_U_24072025194510.pdf","sha256":"c2ef1ec3e5e3bdcd165e064bdb31cc7210d35efc310b0f651a19ced87d26a4fb","pages":[171,253],"recordIds":["sector.consumer:MARICO:2025-03-31","sector.consumer:MARICO:2026-03-31"]},{"ref":"corrections/MARICO/FY2025-26/ANNUAL_REPORT/Marico_Annual_Report_FY26.pdf","sha256":"7ea5e097b415f4fa226d32cad95cdc6435a88c58e43c2db10d4de7b31103ec4f","pages":[190,275],"recordIds":["sector.consumer:MARICO:2026-03-31"]},{"ref":"docs/ASIAN_PAINTS/FY2022-23/ANNUAL_REPORT/Asian-Paints-rev-ar-22-23.pdf","sha256":"cebefec81e52cdf70faf42af3e3b95ab1bbaed0e6e175569e82d8002c89b0c11","pages":[191],"recordIds":["sector.consumer:ASIAN_PAINTS:2025-03-31","sector.consumer:ASIAN_PAINTS:2026-03-31"]},{"ref":"docs/ASIAN_PAINTS/FY2023-24/ANNUAL_REPORT/AR_24066_ASIANPAINT_2023_2024_3105202418521.pdf","sha256":"9a1375324a65d21104e91597c2a8c974f29da03c6e275c47456eb9ee3f317858","pages":[210],"recordIds":["sector.consumer:ASIAN_PAINTS:2025-03-31","sector.consumer:ASIAN_PAINTS:2026-03-31"]},{"ref":"docs/ASIAN_PAINTS/FY2024-25/ANNUAL_REPORT/Asian_Paints_IR_2024-25.pdf","sha256":"471b651edb68fdb43fc052a871cac50a05482249ddbc701d4393e637e14c458b","pages":[222,223,246,247,248],"recordIds":["sector.consumer:ASIAN_PAINTS:2025-03-31","sector.consumer:ASIAN_PAINTS:2026-03-31"]},{"ref":"docs/ASIAN_PAINTS/FY2025-26/ANNUAL_REPORT/Asian-Paints-rev-ar-25-26.pdf","sha256":"7942f47f19840fb48002729b245fc8477a022717fbddc4cd863e5a8eb2586359","pages":[232,233,256,257,258],"recordIds":["sector.consumer:ASIAN_PAINTS:2026-03-31"]},{"ref":"docs/AVENUE_SUPERMARTS/FY2024-25/ANNUAL_REPORT/dmart-annual-report-2024-25.pdf","sha256":"f5badec3455877b19c1638a043dae08936bc5f479c5537ab3e296f3d64317019","pages":[196],"recordIds":["sector.consumer:AVENUE_SUPERMARTS:2025-03-31"]},{"ref":"docs/DABUR/FY2022-23/ANNUAL_REPORT/dabur-report-complete.pdf","sha256":"714d03444081f534146cbfd8b55e1173a4554f405f1127b0526275c4ed85b4b4","pages":[355],"recordIds":["sector.consumer:DABUR:2026-03-31"]},{"ref":"docs/DABUR/FY2023-24/ANNUAL_REPORT/Annual_20Report_202023-24.pdf","sha256":"2bf69a09dcad74cb68412234e0bf333a4dbd10da8d10939544c8c0b83db48a62","pages":[411],"recordIds":["sector.consumer:DABUR:2026-03-31"]},{"ref":"docs/DABUR/FY2024-25/ANNUAL_REPORT/dabur-india-annual-report-2024-25.pdf","sha256":"3767d5d09cc94e453543a4f4333187fd317ab03ac40e2122ee937436e4e85ae3","pages":[346],"recordIds":["sector.consumer:DABUR:2026-03-31"]},{"ref":"docs/DABUR/FY2025-26/ANNUAL_REPORT/dabur-annual-report-2025-26.pdf","sha256":"e2677edfd9cc5a5035df98140ab2b8b54ab6c463d3456dca12d9c1980c9391b3","pages":[412],"recordIds":["sector.consumer:DABUR:2026-03-31"]},{"ref":"docs/HINDUSTAN_UNILEVER/FY2022-23/ANNUAL_REPORT/dbf3868a-97f3-43ed-b5ce-47e83261fdc4.pdf","sha256":"f437de00ba2c7d2fa16ab86db347e8d941048ede1922cbf30f0651eb08792311","pages":[141],"recordIds":["sector.consumer:HINDUSTAN_UNILEVER:2025-03-31"]},{"ref":"docs/HINDUSTAN_UNILEVER/FY2023-24/ANNUAL_REPORT/02d8d87d-90ce-4191-8b3f-4167267aee8a.pdf","sha256":"ffb3d9f6bde2d6fa5882011ad4d394f1d6ddbdfcd3d6080617d652a90fa10595","pages":[179],"recordIds":["sector.consumer:HINDUSTAN_UNILEVER:2025-03-31"]},{"ref":"docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/hul-integrated-annual-report-2024-25.pdf","sha256":"2f8288b1afc9dcd8771e7d0b7f3a4418992ccf2ac2a38898f3a3d44ce56b82a8","pages":[370,398],"recordIds":["sector.consumer:HINDUSTAN_UNILEVER:2025-03-31"]},{"ref":"docs/HINDUSTAN_UNILEVER/FY2025-26/ANNUAL_REPORT/annual-report-2025-26.pdf","sha256":"98219f80b28472d4d11c893274e0537b5098c98f34dcc30c7f905db3cb7a929b","pages":[41,184],"recordIds":["sector.consumer:HINDUSTAN_UNILEVER:2026-03-31"]},{"ref":"docs/HINDUSTAN_UNILEVER/FY2025-26/INVESTOR_PRESENTATION/hul-mq-26-and-fy-26-results-presentation.pdf","sha256":"1aaa879c7c41d3da690f1010c5f7e650cadadaf4d4ea0332cc5dd381442590c0","pages":[6],"recordIds":["sector.consumer:HINDUSTAN_UNILEVER:2026-03-31"]},{"ref":"docs/HINDUSTAN_UNILEVER/FY2025-26/RESULTS_RELEASE/HINDUNILVR_30042026102743_OutcomeofBoardMeeting30042026signed.pdf","sha256":"6dfddecd098fad0cdc5f992c255141601deb5db2b7a5a6053641fbb150e9decd","pages":[47],"recordIds":["sector.consumer:HINDUSTAN_UNILEVER:2026-03-31"]},{"ref":"docs/MARICO/FY2022-23/ANNUAL_REPORT/Marico_Annual_Report_2024_Final.pdf","sha256":"27899772b157b52082a23d43c11e559867115b5e26487147321839943a284c95","pages":[149,237],"recordIds":["sector.consumer:MARICO:2025-03-31","sector.consumer:MARICO:2026-03-31"]},{"ref":"docs/NESTLE_INDIA/FY2024-25/ANNUAL_REPORT/Nestl\u00e9-India-AR-2024-25.pdf","sha256":"b49092b9f95b3814fad4fc25c90615c80cca4827649ab3e994da22db1373afd4","pages":[127],"recordIds":["sector.consumer:NESTLE_INDIA:2025-03-31"]}]
POOL_SHA256='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536'

def extract_one(root,entry):
 parts=entry['ref'].split('/')
 if parts[0] not in ('docs','corrections') or any(p in ('','.','..') for p in parts):raise ValueError('UNSAFE_REFERENCE')
 path=root.joinpath(*parts).resolve(strict=True)
 if not path.is_relative_to(root):raise ValueError('SOURCE_OUTSIDE_ARCHIVE')
 data=path.read_bytes();actual=hashlib.sha256(data).hexdigest()
 if actual!=entry['sha256']:raise ValueError('SHA256_MISMATCH (actual '+actual+')')
 if not data.startswith(b'%PDF-'):raise ValueError('NOT_PDF')
 with pymupdf.open(stream=data,filetype='pdf') as pdf:
  if pdf.needs_pass:raise ValueError('ENCRYPTED_PDF')
  if max(entry['pages'])>len(pdf):raise ValueError('PAGE_OUT_OF_RANGE')
  page_count=len(pdf)
  pages=[]
  for n in entry['pages']:
   page=pdf[n-1];words=page.get_text('words',sort=True)
   pages.append({'pdfPage':n,'text':page.get_text('text',sort=True),
    'words':[[round(w[0],2),round(w[1],2),round(w[2],2),round(w[3],2),w[4]] for w in words],
    'width':round(page.rect.width,2),'height':round(page.rect.height,2)})
 return {**entry,'pageCount':page_count,'extractedPages':pages}

def collect(root):
 docs=[];failures=[]
 for entry in MANIFEST:
  try:
   doc=extract_one(root,entry);docs.append(doc)
   print('OK:',entry['ref'],flush=True)
  except Exception as exc:
   category=type(exc).__name__ if not isinstance(exc,ValueError) else str(exc)
   failures.append({'ref':entry['ref'],'recordIds':entry['recordIds'],'error':category})
   print('UNAVAILABLE:',entry['ref'],'-',category,flush=True)
 return {'schema':'consumer-record-audit-pages/1','status':'SOURCE_EXTRACT_ONLY_NOT_AN_AUDIT',
  'poolSha256':POOL_SHA256,'plannedRecords':9,'sourceDocumentsPlanned':len(MANIFEST),
  'sourceDocumentsExtracted':len(docs),'failures':failures,'documents':docs,
  'gateCounted':False,'frozen':False,'independentRecordAuditPassed':False,
  'limitations':['Extracted pages can reorder text and columns; review coordinates and layout.',
   'Pages are candidate source locators, not guaranteed to cover every input, classification or filing date.',
   'This archive-only extract does not independently establish market price or corporate action coverage.',
   'No numerical audit, source interpretation, agreement percentage, gate or freeze result is asserted.']}

def main():
 ap=argparse.ArgumentParser(description=__doc__)
 ap.add_argument('--archive',default=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR'),help='Existing consumer_e04/docs directory')
 ap.add_argument('--out',type=Path,default=Path.home()/'Downloads'/'consumer_record_audit_pages.review.json')
 a=ap.parse_args()
 if not a.archive:ap.error('Set IIPS_EVIDENCE_ARCHIVE_DIR or pass --archive pointing to docs')
 docs=Path(a.archive).resolve(strict=True)
 if not docs.is_dir() or docs.name.lower()!='docs':ap.error('--archive must point to the existing docs directory')
 root=docs.parent;out=a.out.resolve()
 if out.is_relative_to(root):ap.error('Output must be outside the archive')
 if out.exists():ap.error('Output already exists; choose a new filename instead of overwriting it')
 if not out.parent.is_dir():ap.error('Output directory does not exist')
 report=collect(root)
 # Exclusive creation ensures a previous review is never overwritten.
 with out.open('x',encoding='utf-8',newline='\n') as f:json.dump(report,f,ensure_ascii=False,separators=(',',':'))
 print('\nSaved:',out)
 print('Extracted',report['sourceDocumentsExtracted'],'of',report['sourceDocumentsPlanned'],'documents;',len(report['failures']),'unavailable.')
 print('Upload this JSON even if some documents were unavailable. No audit or gate change was made.')
if __name__=='__main__':
 try:main()
 except Exception as exc:sys.exit('Stopped: '+str(exc))
