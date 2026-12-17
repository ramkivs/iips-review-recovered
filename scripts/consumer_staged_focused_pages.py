"""Read-only, pinned page extraction for staged Consumer candidates (Python 3.10+, PyMuPDF).
No source changes, gate updates, scores, estimates, seals or network operations.
"""
import argparse,hashlib,json,os,sys
from pathlib import Path
try:
 import pymupdf
except ImportError:
 sys.exit('Missing PyMuPDF. Install with: py -m pip install PyMuPDF')

MANIFEST = [{'row': 4, 'issuer': 'EMAMI', 'fiscalYear': 'FY2021-22', 'kind': 'ANNUAL_REPORT', 'ref': 'docs/EMAMI/FY2021-22/ANNUAL_REPORT/74282531162.pdf', 'bytes': 25032259, 'sha256': '91c1f2a0f0fe447087a73c091f3fd724b41132e3278810ff9b09254e9ad92a37', 'pages': [206, 207]}, {'row': 5, 'issuer': 'EMAMI', 'fiscalYear': 'FY2022-23', 'kind': 'ANNUAL_REPORT', 'ref': 'docs/EMAMI/FY2022-23/ANNUAL_REPORT/acb38639-bd05-4105-b1c7-77685191b10d.pdf', 'bytes': 5513211, 'sha256': 'fbe01952995390b8479c4d3d9cea7575923c448264bbb8a6376b3112e820c222', 'pages': [249, 250]}, {'row': 6, 'issuer': 'EMAMI', 'fiscalYear': 'FY2023-24', 'kind': 'ANNUAL_REPORT', 'ref': 'docs/EMAMI/FY2023-24/ANNUAL_REPORT/08cb573e-4312-49fb-94bf-ca727bf5e692.pdf', 'bytes': 18912652, 'sha256': '27d23402f3b4ca359204ef038ba459ced9b97829d5c31a57be4f3d18b65510aa', 'pages': [286, 287]}, {'row': 7, 'issuer': 'EMAMI', 'fiscalYear': 'FY2024-25', 'kind': 'ANNUAL_REPORT', 'ref': 'docs/EMAMI/FY2024-25/ANNUAL_REPORT/emami-ltd-annual-report-fy25.pdf', 'bytes': 48209567, 'sha256': '9ba41e520ac25576a572b39d6dc635c6ed0efec8108c5aea1a09bbcf4c05473f', 'pages': [304, 305, 340, 341, 348, 349, 350, 367]}, {'row': 8, 'issuer': 'EMAMI', 'fiscalYear': 'FY2024-25', 'kind': 'RESULTS_RELEASE', 'ref': 'docs/EMAMI/FY2024-25/RESULTS_RELEASE/emami-fr-q4-2024-25.pdf', 'bytes': 1954350, 'sha256': '1deb2a63fbf0b0ee8b9c36791a27f585be0d6a71b5c3b65c0c6897a70e571641', 'pages': [1, 2, 3, 4, 5, 6, 7, 8]}, {'row': 9, 'issuer': 'GODREJ_CONSUMER', 'fiscalYear': 'FY2023-24', 'kind': 'ANNUAL_REPORT', 'ref': 'docs/GODREJ_CONSUMER/FY2023-24/ANNUAL_REPORT/AR_24538_GODREJCP_2023_2024_16072024221759.pdf', 'bytes': 24392095, 'sha256': 'bdc4c329bf37ad248654f03f318cb3b41e4227e5e1a9fa3f8cd4b69bfd279553', 'pages': [38, 469, 470, 510, 515, 516, 517, 536]}, {'row': 11, 'issuer': 'GODREJ_CONSUMER', 'fiscalYear': 'FY2023-24', 'kind': 'RESULTS_RELEASE', 'ref': 'docs/GODREJ_CONSUMER/FY2023-24/RESULTS_RELEASE/GODREJCP_06052024191549_SEPressReleaseSigned.pdf', 'bytes': 6090459, 'sha256': '8ac4ab1c9e31af16a58c0a9d25051d1ac0b8c9c016ed5657aab2dbcc4f454639', 'pages': [2, 3, 4]}, {'row': 15, 'issuer': 'ITC', 'fiscalYear': 'FY2024-25', 'kind': 'ANNUAL_REPORT', 'ref': 'docs/ITC/FY2024-25/ANNUAL_REPORT/ITC-Report-and-Accounts-2025.pdf', 'bytes': 22793431, 'sha256': '2a51bc137e460a2549785e784465e6fe1aa7bcd2ca1077d6e2d2465efdd27acc', 'pages': [250, 251, 287, 298, 313, 314]}, {'row': 16, 'issuer': 'ITC', 'fiscalYear': 'FY2024-25', 'kind': 'RESULTS_RELEASE', 'ref': 'docs/ITC/FY2024-25/RESULTS_RELEASE/ITC_22052025164616_SE_Results_.pdf', 'bytes': 1528196, 'sha256': 'e1e2a9cb6d42e0d15db78bed532f2c77a6956f12dc428da7b7db7aed1cc86d02', 'pages': [1, 2, 3, 4, 5, 6, 7, 8]}, {'row': 18, 'issuer': 'TATA_CONSUMER', 'fiscalYear': 'FY2022-23', 'kind': 'ANNUAL_REPORT', 'ref': 'docs/TATA_CONSUMER/FY2022-23/ANNUAL_REPORT/TCPL_IR-22-23.pdf', 'bytes': 12090139, 'sha256': '02262d496c676c24046fcad0ec9aac88aa2bbdbd4e742047e87509f41388c8e7', 'pages': [284, 285]}, {'row': 20, 'issuer': 'TATA_CONSUMER', 'fiscalYear': 'FY2024-25', 'kind': 'ANNUAL_REPORT', 'ref': 'docs/TATA_CONSUMER/FY2024-25/ANNUAL_REPORT/Tata_Consumer_IAR_2024_25.pdf', 'bytes': 39425911, 'sha256': '6f957f4a827938fa60c42155657d667458ffcf4fd8e46556e48ce7a4a59c5805', 'pages': [372, 373, 405, 413, 414, 422, 441]}, {'row': 23, 'issuer': 'TATA_CONSUMER', 'fiscalYear': 'FY2024-25', 'kind': 'RESULTS_RELEASE', 'ref': 'docs/TATA_CONSUMER/FY2024-25/RESULTS_RELEASE/Madhur_23042025163713_PressRelease.pdf', 'bytes': 606250, 'sha256': '424d7ae579ac3be602af78674d31fe7919eb60c5edfe2d6240be1c63db276d21', 'pages': [1, 2, 3, 4]}, {'row': 24, 'issuer': 'TATA_CONSUMER', 'fiscalYear': 'FY2024-25', 'kind': 'INVESTOR_PRESENTATION', 'ref': 'docs/TATA_CONSUMER/FY2024-25/INVESTOR_PRESENTATION/Madhur_23042025164123_InvestorPresentation.pdf', 'bytes': 3852420, 'sha256': 'a173434664fc4896318b9672877a558169da3c0e93b722877eb4bac470a8e9b1', 'pages': [7, 9, 10, 38]}]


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
 ap.add_argument('--out',type=Path,default=Path.home()/'Downloads'/'consumer_staged_focused_pages.review.json')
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
