"""Read-only, focused collection from five existing Consumer archive PDFs.
Python 3.10+ and PyMuPDF required. No admission, source audit pass, freeze or gate change.
"""
import argparse,hashlib,json,os,sys,re
from pathlib import Path
try:
 import pymupdf
except ImportError:
 sys.exit('PyMuPDF is required. Install with: py -3 -m pip install PyMuPDF')

# Fixed critical-path source pages from the pinned 14-record pool.
# Source locators are leads, not a claim that the selected pages are sufficient evidence.
MANIFEST = [{"ref":"docs/AVENUE_SUPERMARTS/FY2024-25/ANNUAL_REPORT/dmart-annual-report-2024-25.pdf","sha256":"f5badec3455877b19c1638a043dae08936bc5f479c5537ab3e296f3d64317019","pages":[201],"recordIds":["sector.consumer:AVENUE_SUPERMARTS:2025-03-31"]},{"ref":"docs/JUBILANT_FOODWORKS/FY2024-25/ANNUAL_REPORT/jubilant-foodworks-annual-report-2024-25.pdf","sha256":"35a92f90cd4c241df7b293dd851ff2d4f83026536533e57dccefab6be79aa82e","pages":[75,79,104,105,106],"recordIds":["sector.consumer:JUBILANT_FOODWORKS:2025-03-31"]},{"ref":"docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/hul-integrated-annual-report-2024-25.pdf","sha256":"2f8288b1afc9dcd8771e7d0b7f3a4418992ccf2ac2a38898f3a3d44ce56b82a8","pages":[1,2,371],"recordIds":["sector.consumer:HINDUSTAN_UNILEVER:2025-03-31"]},{"ref":"docs/HINDUSTAN_UNILEVER/FY2022-23/ANNUAL_REPORT/dbf3868a-97f3-43ed-b5ce-47e83261fdc4.pdf","sha256":"f437de00ba2c7d2fa16ab86db347e8d941048ede1922cbf30f0651eb08792311","pages":[141],"recordIds":["sector.consumer:HINDUSTAN_UNILEVER:2025-03-31"]},{"ref":"docs/HINDUSTAN_UNILEVER/FY2024-25/RESULTS_RELEASE/hul-mq25-results.pdf","sha256":"b29468bb00a5f373b95c1ea4d1b5ec36c7d52ae2a3a3631bef67f106e2d6bb39","pages":[1,2],"recordIds":["sector.consumer:HINDUSTAN_UNILEVER:2025-03-31"]}]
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
  # Source leads only: locate HUL discontinued-operation note and contemporaneous
  # results pages mentioning owner profit/date, then preserve page context and coordinates.
  extra=[]
  if entry['ref'].endswith('dbf3868a-97f3-43ed-b5ce-47e83261fdc4.pdf'):
   for n in range(1,len(pdf)+1):
    t=pdf[n-1].get_text('text')
    if re.search(r'discontinued operations?',t,re.I) and re.search(r'\b37\s*A\b',t,re.I):extra.append(n)
  if entry['ref'].endswith('hul-mq25-results.pdf'):
   for n in range(1,len(pdf)+1):
    t=pdf[n-1].get_text('text')
    if re.search(r'10[,\s]?649|profit attributable to|owners of the (company|holding)',t,re.I):extra.append(n)
  # Report all hits; extract up to 12 extra pages to avoid an unbounded report.
  selected=sorted(set(entry['pages']+extra[:12]));pages=[]
  for n in selected:
   page=pdf[n-1];words=page.get_text('words',sort=True)
   pages.append({'pdfPage':n,'text':page.get_text('text',sort=True),
    'words':[[round(w[0],2),round(w[1],2),round(w[2],2),round(w[3],2),w[4]] for w in words],
    'width':round(page.rect.width,2),'height':round(page.rect.height,2)})
 return {**entry,'pageCount':page_count,'additionalPageHits':extra,'additionalHitsTruncated':len(extra)>12,'extractedPages':pages}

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
 return {'schema':'consumer-critical-pages/1','status':'SOURCE_EXTRACT_ONLY_NOT_AN_AUDIT',
  'poolSha256':POOL_SHA256,'plannedRecords':3,'sourceDocumentsPlanned':len(MANIFEST),
  'sourceDocumentsExtracted':len(docs),'failures':failures,'documents':docs,
  'gateCounted':False,'frozen':False,'independentRecordAuditPassed':False,
  'limitations':['Extracted pages can reorder text and columns; review coordinates and layout.',
   'Pages are leads, not proof of interpretation, filing availability or complete action history.',
   'This archive-only extract does not independently establish market price or corporate action coverage.',
   'No numerical audit, source interpretation, agreement percentage, gate or freeze result is asserted.']}

def main():
 ap=argparse.ArgumentParser(description=__doc__)
 ap.add_argument('--archive',default=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR'),help='Existing consumer_e04/docs directory')
 ap.add_argument('--out',type=Path,default=Path.home()/'Downloads'/'consumer_critical_pages.review.json')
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
