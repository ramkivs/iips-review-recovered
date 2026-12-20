"""Reproducible text-layer search, not an exhaustive semantic or image audit."""
from pathlib import Path
import hashlib, json, re, unicodedata
import pymupdf
root=Path(__file__).resolve().parent
files={
 'GCPL_Annual_and_Integrated_Report_2023_24.pdf':'7aaefb604b92480e0f01d021123e3421881889b072d7cbd22b9b38add4ecf674',
 'GCPL_Annual_and_Integrated_Report_2024_25_63fd0640e3.pdf':'70b1e1c718091f8be4ad084c637938fe7d89356e847e55021217819b0a939dfa',
 'ITC-Financial-Result-Q2-FY2027-cfs.pdf':'49a01cd447bba1a5c3c19b966e18510c9433cdd5af5c3938557f161acff994aa',
 'emami-ltd-q4-fy26-results.pdf':'e1e0c5ba22277a57ab4b7e91e6375b826beff9a30ba4a880f8c565d71bc39885',
}
patterns={'pbt':r'profit\s*(?:/\s*\(loss\))?\s*before\s*(?:tax|exceptional)',
 'volume_growth':r'volume\s+growth|growth\s+in\s+volume',
 'ebitda':r'\bebitda\b','quarter':r'quarter(?:ly)?\s*(?:ended|results)',
 'nil':r'\bnil\b','borrowings':r'\bborrowings\b','exceptional':r'exceptional\s+items?'}
results=[]
for name,expected in files.items():
 path=root/'pdfs'/name; sha=hashlib.sha256(path.read_bytes()).hexdigest()
 if sha!=expected: raise ValueError('hash mismatch: '+name)
 with pymupdf.open(path) as doc:
  hits={k:[] for k in patterns};empty=[]
  for i,p in enumerate(doc):
   text=unicodedata.normalize('NFKC',p.get_text())
   if not text.strip():empty.append(i+1)
   for label,pattern in patterns.items():
    if re.search(pattern,text,re.I):hits[label].append(i+1)
  results.append({'name':name,'sha256':sha,'pageCount':len(doc),'pagesWithEmptyTextLayer':empty,'hits':hits})
out={'status':'LEAD_INDEX_ONLY_NOT_COMPLETE_PAGE_AUDIT','tool':'PyMuPDF text extraction; Unicode NFKC normalization; regex page matches','limitations':'Misses wording variants and image-only information; hits need manual page, period, scope and context verification. NIL hits include irrelevant disclosures.','patterns':patterns,'documents':results}
(root/'text-screen-index.json').write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
print('Scanned',sum(d['pageCount'] for d in results),'pages across',len(results),'PDFs; text-layer index only.')
