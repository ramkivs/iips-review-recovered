"""Read-only staged Consumer batch lead review. Requires Python 3.10+ and PyMuPDF."""
import argparse,csv,hashlib,io,json,os,re,sys,zipfile
from pathlib import Path
from importlib.resources import files

# These are the existing lead extractors, bundled without changing their logic.
try:
 import pymupdf
 import consumer_v3_standalone
 import consumer_batch_check as batch
 import consumer_metric_scan as metric
except ImportError as e:
 sys.exit(f'Missing dependency: {e}. Install with: py -m pip install PyMuPDF')

MANIFEST=json.loads(files('__main__').joinpath('manifest.json').read_text(encoding='utf8')) if False else None

def get_manifest():
 # Works in a zipapp, with no external staged log required.
 with zipfile.ZipFile(Path(sys.argv[0])) as z:
  return json.loads(z.read('manifest.json'))

def verify(root,entry):
 rel=entry['ref'].split('/')
 if any(p in ('','.', '..') for p in rel) or rel[0] not in ('docs','market_data'): raise ValueError('Unsafe manifest reference')
 path=root.joinpath(*rel).resolve(strict=True)
 if not path.is_relative_to(root): raise ValueError('Source escapes archive')
 data=path.read_bytes()
 if len(data)!=entry['bytes'] or hashlib.sha256(data).hexdigest()!=entry['sha256']:
  raise ValueError('Source bytes differ: '+entry['ref'])
 return path,data

def market_leads(raw,entry):
 if entry['ref'].lower().endswith('.zip'):
  with zipfile.ZipFile(io.BytesIO(raw)) as z:
   members=[n for n in z.namelist() if n.lower().endswith('.csv') and not n.endswith('/')]
   if len(members)!=1: raise ValueError('Expected one CSV in market ZIP')
   raw=z.read(members[0])
 text=io.StringIO(raw.decode('utf-8-sig'))
 reader=csv.DictReader(text)
 required={'TradDt','ISIN','TckrSymb','FinInstrmNm','ClsPric','SctySrs'}
 if not reader.fieldnames or not required.issubset(reader.fieldnames): raise ValueError('Unexpected market CSV schema: '+str(reader.fieldnames))
 # Deliberately retain all matching classes; no security match or P/E is asserted.
 names=re.compile(r'EMAMI|GODREJCP|GODREJ CONSUMER|TATACONSUM|TATA CONSUMER|\bITC\b|AVENUE SUPERMART|DMART|JUBLFOOD|JUBILANT FOOD',re.I)
 return [dict(r) for r in reader if names.search(' '.join((r.get('TckrSymb',''),r.get('FinInstrmNm',''))))]

def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--archive',default=os.environ.get('IIPS_EVIDENCE_ARCHIVE_DIR'),help='Path to consumer_e04/docs')
 parser.add_argument('--out',type=Path,default=Path.home()/'Downloads'/'consumer_staged_batch_leads.review.json')
 a=parser.parse_args()
 if not a.archive: parser.error('Set IIPS_EVIDENCE_ARCHIVE_DIR to docs, or pass --archive')
 docs=Path(a.archive).resolve(strict=True)
 if docs.name.lower()!='docs' or not docs.is_dir(): parser.error('Archive must be the docs directory')
 root=docs.parent
 out=a.out.resolve()
 if out.is_relative_to(root) or out.exists(): parser.error('Output must be new and outside the archive')
 manifest=get_manifest()
 # Check the complete batch before doing any text extraction, without changing inputs.
 for e in manifest:
  p,data=verify(root,e)
  if e['kind']!='BHAVCOPY':
   if not data.startswith(b'%PDF-'): raise ValueError('Not a PDF: '+e['ref'])
   with pymupdf.open(stream=data,filetype='pdf') as pdf:
    if pdf.needs_pass or not len(pdf): raise ValueError('Locked or empty PDF: '+e['ref'])
  print('Verified',e['row'],e['issuer'],e['fiscalYear'],e['kind'],flush=True)
 batch.YEARS['FY2021-22']=2022
 documents=[];markets=[]
 for e in manifest:
  path,data=verify(root,e)
  if e['kind']=='BHAVCOPY':
   markets.append({**e,'matchingRows':market_leads(data,e),'interpretation':'Unmatched exchange rows only; not prices approved for valuation.'})
  else:
   print('Scanning',e['row'],e['issuer'],e['fiscalYear'],e['kind'],flush=True)
   annual=e['kind']=='ANNUAL_REPORT'
   pnl=batch.inspect_pdf(path,docs,(e['issuer'],e['fiscalYear'],e['kind'])) if annual else None
   documents.append({**e,'annualScreen':pnl,'metricLeads':metric.scan(data,annual)})
 report={'schema':'consumer-staged-batch-leads/1','status':'LEADS_ONLY','gateCounted':False,'independentSourceAudit':False,
  'manifestSource':'user-supplied staged_download_log.csv SHA256 d9961e81a978c87774df3d19398208b6f9b55b21386ec912e3db465fc881f92f',
  'limitations':['No gate, seal, selection, freeze, financial result, independent audit, or estimate acceptance.',
   'Pattern and row leads are not verified scope, period, units, issuer identity or admissible metric inputs.',
   'A missing hit does not prove absence. No rounding, crossing, score, or market valuation is asserted.',
   'Skipped and failed downloads are not included and are not treated as nil.'],
  'documents':documents,'marketFiles':markets}
 with out.open('x',encoding='utf-8') as f: json.dump(report,f,ensure_ascii=False,separators=(',',':'))
 print('Done:',len(documents),'PDFs and',len(markets),'market files. Leads only; no gate change.\n',out)
if __name__=='__main__':
 try: main()
 except Exception as e: sys.exit(f'Refused: {e}')
