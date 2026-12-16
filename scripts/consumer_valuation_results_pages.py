"""Read-only, pinned extraction of missing consolidated results pages (Python 3.10+, PyMuPDF).
No source changes, gate updates, scores, estimates, seals or network operations.
"""
import argparse,hashlib,json,os,sys
from pathlib import Path
try:
 import pymupdf
except ImportError:
 sys.exit('Missing PyMuPDF. Install with: py -m pip install PyMuPDF')

MANIFEST = [{'row': 8, 'issuer': 'EMAMI', 'fiscalYear': 'FY2024-25', 'kind': 'RESULTS_RELEASE', 'ref': 'docs/EMAMI/FY2024-25/RESULTS_RELEASE/emami-fr-q4-2024-25.pdf', 'bytes': 1954350, 'sha256': '1deb2a63fbf0b0ee8b9c36791a27f585be0d6a71b5c3b65c0c6897a70e571641', 'pages': [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25]}, {'row': 16, 'issuer': 'ITC', 'fiscalYear': 'FY2024-25', 'kind': 'RESULTS_RELEASE', 'ref': 'docs/ITC/FY2024-25/RESULTS_RELEASE/ITC_22052025164616_SE_Results_.pdf', 'bytes': 1528196, 'sha256': 'e1e2a9cb6d42e0d15db78bed532f2c77a6956f12dc428da7b7db7aed1cc86d02', 'pages': [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]}]


def read_checked(root,entry):
 parts=entry['ref'].split('/')
 if parts[0]!='docs' or any(x in ('','.','..') for x in parts): raise ValueError('Unsafe source reference')
 path=root.joinpath(*parts).resolve(strict=True)
 if not path.is_relative_to(root): raise ValueError('Source outside archive')
 data=path.read_bytes()
 if len(data)!=entry['bytes'] or hashlib.sha256(data).hexdigest()!=entry['sha256']:
  raise ValueError('Source bytes mismatch: '+entry['ref'])
 if not data.startswith(b'%PDF-'): raise ValueError('Not a PDF: '+entry['ref'])
 return data


def extract(root,entries):
 # Verify each source before extracting. A failure yields no output file.
 for e in entries:
  data=read_checked(root,e)
  with pymupdf.open(stream=data,filetype='pdf') as pdf:
   if pdf.needs_pass or max(e['pages'])>len(pdf): raise ValueError('Encrypted or pages missing: '+e['ref'])
  print('Verified:',e['issuer'],e['fiscalYear'],e['kind'],flush=True)
 documents=[]
 for e in entries:
  data=read_checked(root,e)
  with pymupdf.open(stream=data,filetype='pdf') as pdf:
   pages=[]
   for n in e['pages']:
    p=pdf[n-1]; text=p.get_text('text',sort=True)
    # Coordinates allow verification of table columns; never turn dashes into zero.
    words=[[round(w[0],2),round(w[1],2),round(w[2],2),round(w[3],2),w[4]] for w in p.get_text('words',sort=True)]
    pages.append({'pdfPage':n,'text':text,'words':words,'width':round(p.rect.width,2),'height':round(p.rect.height,2)})
   documents.append({**e,'pageCount':len(pdf),'extractedPages':pages})
  print('Extracted:',e['issuer'],e['fiscalYear'],e['kind'],len(pages),'pages',flush=True)
 return {'schema':'consumer-staged-focused-pages/1','status':'SOURCE_PAGE_EXTRACT_ONLY','gateCounted':False,
  'independentInterpretationAudit':False,'sourceRehash':'Performed on Windows before extraction',
  'limitations':['PDF text extraction and word coordinates can reorder table cells. Check page layout before interpreting values.',
   'Source hashes do not prove extraction correctness, scope, filing availability or an admissible metric.',
   'No estimate, financial result, score, freeze or gate entry has been generated.'],
  'documents':documents}


def main():
 ap=argparse.ArgumentParser(description=__doc__)
 ap.add_argument('--archive',default=os.getenv('IIPS_EVIDENCE_ARCHIVE_DIR'),help='Path to consumer_e04/docs')
 ap.add_argument('--out',type=Path,default=Path.home()/'Downloads'/'consumer_valuation_results.review.json')
 a=ap.parse_args()
 if not a.archive: ap.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to docs, or pass --archive')
 docs=Path(a.archive).resolve(strict=True)
 if not docs.is_dir() or docs.name.lower()!='docs': ap.error('Archive must be the docs directory')
 root=docs.parent;out=a.out.resolve()
 if out.is_relative_to(root) or out.exists():ap.error('Output must be new and outside the archive')
 report=extract(root,MANIFEST)
 with out.open('x',encoding='utf-8') as f:json.dump(report,f,ensure_ascii=False,separators=(',',':'))
 print('\nFinished. Page extracts only; no gate change. Upload:',out)

if __name__=='__main__':
 try:main()
 except Exception as e:sys.exit('Refused: '+str(e))
