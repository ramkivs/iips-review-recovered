"""Re-extract named rows/columns from pinned PDFs via word coordinates, then compare to replay inputs."""
from pathlib import Path
from decimal import Decimal
import hashlib,json,unicodedata
import pymupdf
root=Path(__file__).resolve().parent
sources={
 'fy22':('GCPL_Annual_Report_202122_compressed_0ef87ff8a7.pdf','906f24cf5e49a2a0d85eecceeb16da77eefabcdd181c2a64a1912050f9a7e681',377),
 'fy23':('GCPL_Annual_Report_2022_23.pdf','587db40db5b5a03c4e340bfcd811758f6f0d5fc3f923637ab3740c5bbd5578e8',340),
 'fy24':('GCPL_Annual_and_Integrated_Report_2023_24.pdf','7aaefb604b92480e0f01d021123e3421881889b072d7cbd22b9b38add4ecf674',469),
 'fy25':('GCPL_Annual_and_Integrated_Report_2024_25_63fd0640e3.pdf','70b1e1c718091f8be4ad084c637938fe7d89356e847e55021217819b0a939dfa',493)}
# Page/report selection and left (current year)/right (prior year) column, not a scope inference.
checks=[(2021,'fy22','right'),(2022,'fy23','right'),(2023,'fy24','right'),(2024,'fy25','right'),(2025,'fy25','left'),(2022,'fy22','left'),(2023,'fy23','left'),(2024,'fy24','left')]
labels={'revenue':'Revenue from Operations','pbt':'Profit before Tax','finance':'Finance costs','da':'Depreciation and Amortization Expenses'}
trans=json.loads((root/'gcpl-five-year-transcript.json').read_text()); expected={r['year']:r for r in trans['rows']};docs={}; results=[]
try:
 for k,(name,sha,page) in sources.items():
  b=(root/'pdfs'/name).read_bytes()
  if hashlib.sha256(b).hexdigest()!=sha: raise ValueError('PDF pin mismatch '+name)
  docs[k]=pymupdf.open(root/'pdfs'/name)
 for year,k,col in checks:
  name,sha,n=sources[k];page=docs[k][n-1]; words=page.get_text('words')
  for field,label in labels.items():
   # FY24's font encodes fi as a ligature; search both exact text-layer forms.
   boxes=page.search_for(label) or page.search_for(label.replace('fi','ﬁ'))
   if len(boxes)!=1:raise ValueError(f'{k} p{n} {field}: {len(boxes)} label matches')
   box=boxes[0]; y=(box.y0+box.y1)/2
   low,high=(390,455) if col=='left' else (460,515)
   candidates=[w for w in words if low<=w[0]<=high and abs((w[1]+w[3])/2-y)<2.5]
   if len(candidates)!=1:raise ValueError(f'{k} p{n} {field}: row candidates {candidates}')
   w=candidates[0];text=unicodedata.normalize('NFKC',w[4]);value=Decimal(text.replace(',',''))
   correct=value==Decimal(str(expected[year][field]))
   results.append({'year':year,'term':field,'pdf':name,'pdfSha256':sha,'pdfPage':n,'column':col,'text':text,'value':str(value),'expected':str(expected[year][field]),'match':correct,'labelBbox':[round(v,2) for v in box],'valueBbox':[round(v,2) for v in w[:4]]})
finally:
 for d in docs.values(): d.close()
if not all(r['match'] for r in results):raise ValueError('Mismatch in source cell comparison')
out={'status':'SOURCE_CELL_MATCHES_ONLY_NOT_ADMITTED','method':'PyMuPDF word-coordinate re-extraction using row label and FY column; compare numeric values to resolver input. Same PDF bytes, separate calculation; does not prove publication provenance or independency of primary source.','targetDistinctTerms':20,'comparativeCrossChecks':12,'results':results,'remaining':'Source/receipt timing; approved group comparability; audit of complete supplemental observation leaf universe; formal observation-set reconciliation.'}
(root/'gcpl-five-year-source-cell-audit.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf8')
print(f'{len(results)} / {len(results)} cells match; {20} target terms, {12} cross-report comparatives.')
