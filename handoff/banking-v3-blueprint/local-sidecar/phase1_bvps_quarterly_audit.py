"""Row-level BVPS source review only; never changes the candidate gate or values."""
import hashlib
import json
from pathlib import Path
from pypdf import PdfReader

INPUT=Path('handoff/banking-v3-blueprint/PHASE-1-REVIEWED-INPUT-SET.json')
EXPECTED={'AU_SFB':{'Q3FY26':'255','Q4FY26':'267','Q1FY27':'279','Q2FY27':'290'},
          'HDFC_Bank':{'Q3FY26':'353','Q4FY26':'366','Q1FY27':'379','Q2FY27':'379'},
          'ICICI_Bank':{'Q3FY26':'451.9','Q4FY26':'471.2','Q1FY27':'492.8','Q2FY27':'502.3'},
          'SBI':{'Q3FY26':None,'Q4FY26':None,'Q1FY27':None,'Q2FY27':None}}


def build(root):
 root=Path(root).resolve(); inputs=json.loads((root/INPUT).read_text(encoding='utf-8'))
 rows=inputs['rows'] if isinstance(inputs,dict) else inputs
 result={}
 for row in rows:
  if row.get('field')!='bookValuePerShare':continue
  bank=row['issuer'];quarter=row['quarter'];key=(bank,quarter)
  if bank not in EXPECTED or quarter not in EXPECTED[bank] or key in result:raise ValueError('unexpected BVPS row')
  val=row.get('reported_lead');val=str(val) if val is not None else None
  if val!=EXPECTED[bank][quarter]:raise ValueError('reported BVPS lead changed')
  if bank=='SBI':
   result[key]={'status':'WITHHELD','reported_value':None,'note':'No quarterly reported value established in the reviewed input; FY26 annual-report Q4 lead is separate and is not substituted.'}
   continue
  path=Path(row['source_path'])
  if path.is_absolute() or '..' in path.parts or not (root/path).resolve().is_relative_to(root):raise ValueError('unsafe source')
  raw=(root/path).read_bytes();digest=hashlib.sha256(raw).hexdigest()
  if digest!=row['source_sha256']:raise ValueError('quarterly PDF differs from source claim')
  page=row['physical_page'];pdf=PdfReader(str(root/path))
  if not isinstance(page,int) or not 1<=page<=len(pdf.pages):raise ValueError('page outside source')
  text=' '.join((pdf.pages[page-1].extract_text() or '').split())
  if val not in text or ('book value' not in text.lower() and 'bvps' not in text.lower()):raise ValueError('reported tokens absent')
  if bank=='HDFC_Bank' and ('Standalone book value per share' not in text or 'Consolidated book value per share' not in text):raise ValueError('scope labels missing')
  if bank=='AU_SFB': note='Presentation reports BVPS; standalone scope, share basis and numerator/denominator remain open. FY26 annual report supplies separate fully-paid share context.'
  elif bank=='HDFC_Bank': note='Separate standalone and consolidated BVPS chart series; 395 in Q2 standalone draft conflicts with the visually reviewed Q2 chart. No series substitution.'
  else: note='Quarterly table labels Book value (₹), not explicitly per-share. FY26 annual glossary defines BVPS but does not by itself authenticate this quarterly table basis.'
  result[key]={'status':'WITHHELD','reported_value':val,'source_path':str(path),'source_sha256':digest,'physical_page':page,'source_page_text_sha256':hashlib.sha256(text.encode()).hexdigest(), 'check':'VALUE_AND_LABEL_TOKENS_PRESENT_NOT_AUTOMATIC_COLUMN_OR_SCOPE_PROOF','note':note}
 if set(result)!={(b,q) for b,quarters in EXPECTED.items() for q in quarters}:raise ValueError('BVPS coverage incomplete')
 return result
