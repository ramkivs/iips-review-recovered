"""Re-check critical Consumer source text from the operator-supplied pinned extract.
Partial source reading and arithmetic only: no independent complete record audit or gate action.
"""
import json,re,subprocess,sys
from decimal import Decimal
from consumer_record_audit_filing_check import ROOT,H,get
PIN='84cd1ac3a3b913102cc0cff970e858680fd9c454dd9d5724e9a824ac8dabaff2'
SOURCE=H/'reviews/consumer_critical_pages.review.json'
EXPECTED={
 'docs/AVENUE_SUPERMARTS/FY2024-25/ANNUAL_REPORT/dmart-annual-report-2024-25.pdf':('f5badec3455877b19c1638a043dae08936bc5f479c5537ab3e296f3d64317019',{201}),
 'docs/JUBILANT_FOODWORKS/FY2024-25/ANNUAL_REPORT/jubilant-foodworks-annual-report-2024-25.pdf':('35a92f90cd4c241df7b293dd851ff2d4f83026536533e57dccefab6be79aa82e',{75,79,104,105,106}),
 'docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/hul-integrated-annual-report-2024-25.pdf':('2f8288b1afc9dcd8771e7d0b7f3a4418992ccf2ac2a38898f3a3d44ce56b82a8',{1,2,371}),
 'docs/HINDUSTAN_UNILEVER/FY2022-23/ANNUAL_REPORT/dbf3868a-97f3-43ed-b5ce-47e83261fdc4.pdf':('f437de00ba2c7d2fa16ab86db347e8d941048ede1922cbf30f0651eb08792311',{141}),
 'docs/HINDUSTAN_UNILEVER/FY2024-25/RESULTS_RELEASE/hul-mq25-results.pdf':('b29468bb00a5f373b95c1ea4d1b5ec36c7d52ae2a3a3631bef67f106e2d6bb39',{1,2,16})}

def require(pattern,text,what):
 match=re.search(pattern,text,re.I|re.S)
 if not match:raise ValueError('Missing or ambiguous source context: '+what)
 return re.sub(r'\s+',' ',match.group(0)).strip()

def main():
 x=get(ROOT,SOURCE,PIN)
 if x['schema']!='consumer-critical-pages/1' or x['failures'] or x['sourceDocumentsExtracted']!=5 or x['gateCounted'] or x['frozen']:raise ValueError('Unexpected source report status')
 docs={d['ref']:d for d in x['documents']}
 if len(x['documents'])!=5 or set(docs)!=set(EXPECTED):raise ValueError('Unexpected documents')
 for ref,(sha,pages) in EXPECTED.items():
  d=docs[ref]
  if d['sha256']!=sha or d['additionalHitsTruncated'] or not pages.issubset({p['pdfPage'] for p in d['extractedPages']}):raise ValueError('Source pins or pages differ')
 def page(idx,n):
  ref=list(EXPECTED)[idx];items=[p['text'] for p in docs[ref]['extractedPages'] if p['pdfPage']==n]
  if len(items)!=1:raise ValueError('Missing or duplicate page')
  return items[0]
 def panel(idx,n,xmin=0,xmax=float('inf')):
  doc=docs[list(EXPECTED)[idx]];p=next(p for p in doc['extractedPages'] if p['pdfPage']==n)
  lines={}
  for w in p['words']:
   if xmin<=w[0]<xmax:lines.setdefault(round(w[1]),[]).append(w)
  return '\n'.join(' '.join(w[4] for w in sorted(v,key=lambda z:z[0])) for _,v in sorted(lines.items()))
 a=panel(0,201,0,300);j79=panel(1,79,900);j75=panel(1,75,600);j106=panel(1,106,600);ar=page(2,371);r1=page(4,1);r2=page(4,2);r16=page(4,16);j106left=panel(1,106,0,600)
 avenue=require(r'The Holding Company is\s*primarily engaged in the business of organised retail and operates\s*supermarkets under the brand name of [“\"]D-Mart[”\"]',a,'Avenue activity')
 group=require(r'The consolidated\s*financial statements comprises the\s*financial statement of the\s*Holding Company and its subsidiaries',a,'Avenue group perimeter')
 annual=require(r'Profit attributable to:\s*Owners of the Company\s*10,649\s+10,277',ar,'HUL annual owners profit')
 other=require(r'Total Comprehensive income attributable to:\s*Owners of the company\s*10,630\s+10,302',ar,'HUL total comprehensive income')
 date=require(r'24th April, 2025',r1,'HUL release letter date')
 address=require(r'BSE Limited,\s*National Stock Exchange of India Ltd',r1,'HUL exchange addressees')
 enclosed=require(r'Please find enclosed herewith a copy of the Audited Standalone and Consolidated Financial\s*Results',r2,'HUL enclosed results')
 profit=require(r'Net Profit attributable to\s*(?:[\d,()]+\s+)*a\) Owners of the Holding Company\s+10,649\s+10,277',r16,'HUL release owners profit')
 rscope=require(r'CONSOLIDATED FINANCIAL RESULTS FOR THE QUARTER AND YEAR ENDED 31ST MARCH, 2025',r16,'HUL consolidated period')
 russian=require(r'The operations in Russia have been\s*suspended and accordingly the profit/ loss from\s*Russia operations are disclosed as profit/ loss',j79,'Jubilant Russian scope')
 # Context from the actual group-level business combination, distinct from the Russian subsidiary on p79.
 jgroup=require(r'This acquisition has strengthened the Group.s position as a leader for Domino.s in emerging economies, and has contributed in growing\s*multiple brands and building & scaling large businesses in emerging economies\.',j106left,'Jubilant group-level Domino activity')
 jsubs=require(r'wholly owned subsidiary of the Parent Company had acquired\s*further stake in DPEU.*?holds 94\.06% in DPEU as on March 31, 2025',j106left,'Jubilant group subsidiary and ownership')
 # The table on p106 bottom prints the note 41C income and total income as dashes;
 # no inference that missing expense components are zero.
 jnil=require(r'Revenue from operations\s*-\s*-',j106,'Jubilant discontinued revenue')
 jpbt=require(r'Profit before tax \(V\+VI\)\s*3,094\.46\s+4,857\.16',j75,'Jubilant FY25 PBT')
 # This is the *only* 'restaurant' occurrence in this page's words; it is a Russian subsidiary name.
 hits=[w for w in next(p for p in docs[list(EXPECTED)[1]]['extractedPages'] if p['pdfPage']==79)['words'] if re.fullmatch(r'Restaurants?',w[4],re.I)]
 if len(hits)!=1 or 'principal' in page(1,79).lower() or re.search(r'\bactivit(?:y|ies)\b',page(1,79),re.I):raise ValueError('Unexpected p79 activity lead; re-review')
 remaining=json.loads(subprocess.run([sys.executable,'-B',str(ROOT/'scripts/consumer_hul_remaining_checks.py')],cwd=ROOT,capture_output=True,text=True,check=True).stdout)
 pe=remaining['pe'];
 if pe['ownerProfitINRCrore']!='10649' or not pe['arithmeticMatch']:raise ValueError('HUL previous price/share calculation mismatch')
 print(json.dumps({'schema':'consumer-critical-source-review/1','status':'PARTIAL_SOURCE_REVIEW_NOT_AUDIT','sourceExtractSha256':PIN,
  'avenue':{'pdfPage':201,'holdingCompanyActivity':avenue,'consolidatedGroupDefinition':group,'assessment':'Direct parent-company retail evidence; group-level scope/classification and full audit remain open.'},
  'jubilant':{'pdfPage':79,'russianOperations':russian,'page79RestaurantTokenCount':len(hits),'page79PrincipalOrActivityWordPresent':False,
   'assessment':'Prior page-level principal-activity locator is not supported by this extracted page; restaurant token names the Russian subsidiary. Do not classify the group from this page.',
   'groupActivityP106':jgroup,'groupSubsidiaryP106':jsubs,
   'groupEvidenceAssessment':'The consolidated acquisition note describes the Group as a Domino’s leader and links DPEU to a wholly owned parent subsidiary. This strengthens group-level restaurant-business support, but does not by itself establish the primary activity of the entire group or complete a classification audit.',
   'pnlPbt':jpbt,'discontinuedRevenueP106':jnil,'discontinuedExpenseComponents':'not established'},
  'hul':{'annualP371':annual,'annualTotalComprehensiveP371':other,'releaseP1Date':date,'releaseP1Addressees':address,'releaseP2Enclosure':enclosed,
   'releaseP16Scope':rscope,'releaseP16NetOwnerProfit':profit,'profitINRCrore':'10649','peAsPreviouslyCalculated':pe['computedUnrounded'],
   'assessment':'Issuer-signed 24 April exchange-addressed enclosure supports that consolidated owner profit was prepared before the 30 May price date, but no independent exchange receipt or public-availability timestamp was supplied.',
   'remaining':['Independent public availability by assessment time and complete post-period share-action coverage.',
    'FY23 margin-resilience continuing/total perimeter remains unresolved; dynamic note search located only the already reviewed P&L page.']},
  'independentRecordAuditPassed':False,'gateCounted':False,'frozen':False,
  'limitations':['Operator extracted text and reported PDF hashes; original PDFs were not byte-verified in Arena.',
   'Filing dates and signatures on extracts are not proof of exchange receipt or public dissemination time.',
   'Partial checks cannot establish classification of a consolidated group, zero estimates, full sample audit or E-06 entry.']},indent=2,ensure_ascii=False))
if __name__=='__main__':main()
