"""Check critical classification and comparative-source findings in original PDF bytes.
Requires PyMuPDF and evidence commit. These determinations cover cited issues only.
"""
import hashlib,json,re,subprocess
from decimal import Decimal,localcontext
from pathlib import Path
import pymupdf
ROOT=Path(__file__).resolve().parent.parent
COMMIT='b7359b0b09c171a611e42b9604bf33d41b7528a3'
SOURCES={
 'avenue':('docs/AVENUE_SUPERMARTS/FY2024-25/ANNUAL_REPORT/dmart-annual-report-2024-25.pdf','f5badec3455877b19c1638a043dae08936bc5f479c5537ab3e296f3d64317019'),
 'jubilant':('docs/JUBILANT_FOODWORKS/FY2024-25/ANNUAL_REPORT/jubilant-foodworks-annual-report-2024-25.pdf','35a92f90cd4c241df7b293dd851ff2d4f83026536533e57dccefab6be79aa82e'),
 'hul':('docs/HINDUSTAN_UNILEVER/FY2023-24/ANNUAL_REPORT/02d8d87d-90ce-4191-8b3f-4167267aee8a.pdf','ffb3d9f6bde2d6fa5882011ad4d394f1d6ddbdfcd3d6080617d652a90fa10595'),
 'dabur':('docs/DABUR/FY2022-23/ANNUAL_REPORT/dabur-report-complete.pdf','714d03444081f534146cbfd8b55e1173a4554f405f1127b0526275c4ed85b4b4')}
def open_source(key):
 ref,pin=SOURCES[key];data=subprocess.run(['git','show',f'{COMMIT}:evidence/consumer-e06-source-archive/{ref}'],cwd=ROOT,check=True,stdout=subprocess.PIPE).stdout
 if hashlib.sha256(data).hexdigest()!=pin:raise ValueError('Source hash mismatch: '+ref)
 return pymupdf.open(stream=data,filetype='pdf')
def page(doc,n):return ' '.join(doc[n-1].get_text().split())
def require(text,pattern):
 m=re.search(pattern,text,re.I)
 if not m:raise ValueError('Missing issuer evidence: '+pattern)
 return m.group(0)
def main():
 a=open_source('avenue');a201=page(a,201);a234=page(a,234);a.close()
 avenue_parent=require(a201,r'The Holding\s+Company is primarily engaged in the business of organised retail and operates supermarkets under the brand name of [“"]D-Mart[”"]')
 avenue_group=require(a234,r'The Group is into the business of retail in India.{0,180}single reportable business segment')
 j=open_source('jubilant');j3=page(j,3);j78=page(j,78);j.close()
 jubilant_group=require(j78,r'Jubilant FoodWorks Limited \(the Parent Company\) and its subsidiaries \(together referred as [‘\']the Group[’\']\) are engaged in wholesale and retail sales of food items.{0,350}')
 jubilant_restaurant=require(j78,r'Currently, Domino.s is operated by the Parent Company and by its subsidiaries and sub-franchisees \(as applicable\).{0,200}')
 jubilant_context=require(j3,r'The Group has a strong portfolio.{0,500}?COFFY, in Turkey\.')
 h=open_source('hul');h179=page(h,179);h.close()
 hnote=require(h179,r'reclassified the comparative information for discontinued operation on the same basis')
 for p in (r'Revenue from operations 27 61,896 60,580',r'Finance costs 33 334 114',r'Depreciation and amortisation expense 34 1,216 1,137',r'Profit before tax 13,926 13,344'):require(h179,p)
 d=open_source('dabur');d355=page(d,355);d.close()
 require(d355,r'Consolidated Statement of Profit and Loss for the year ended 31 March 2023')
 require(d355,r'31 March 2023 31 March 2022')
 fields={}
 for key,pattern in [('revenue',r'Revenue from operations 34 11,529\.89 10,888\.68'),('finance',r'Finance costs 39 78\.24 38\.60'),('depreciation',r'Depreciation and amortisation expense 40 310\.96 252\.89'),('pbt',r'Profit before tax 2,218\.68 2,268\.68')]:fields[key]=require(d355,pattern)
 with localcontext() as c:
  c.prec=28
  fy22=(Decimal('2268.68')+Decimal('38.60')+Decimal('252.89'))/Decimal('10888.68')
 print(json.dumps({'schema':'consumer-archived-admission-checks/1','status':'PARTIAL_ISSUE_DETERMINATIONS_NOT_DATASET_ADMISSION','evidenceCommit':COMMIT,
  'classifications':[{'issuer':'AVENUE_SUPERMARTS','fiscalYear':'FY2024-25','segment':'retailer','determination':'SUPPORTED_BY_GROUP_AND_PARENT_DISCLOSURES',
   'source':SOURCES['avenue'][0],'sha256':SOURCES['avenue'][1],'pdfPages':[201,234],'evidence':[avenue_parent,avenue_group]},
   {'issuer':'JUBILANT_FOODWORKS','fiscalYear':'FY2024-25','segment':'restaurant','determination':'SUPPORTED_BY_GROUP_FOOD_SERVICE_AND_RESTAURANT_OPERATIONS',
    'source':SOURCES['jubilant'][0],'sha256':SOURCES['jubilant'][1],'pdfPages':[3,78],'evidence':[jubilant_group,jubilant_restaurant,jubilant_context],
    'qualification':'The network includes both subsidiaries and sub-franchisees; not a claim that all outlets are consolidated.'}],
  'hulFY25Comparative':{'source':SOURCES['hul'][0],'pdfPage':179,'note':hnote,'fy23PbtComparative':'13344','candidatePreviouslyUsed':'13345','determination':'RECLASSIFIED_COMPARATIVE_DIFFERENCE_CONFIRMED','recordReissued':False},
  'daburFY22Comparative':{'source':SOURCES['dabur'][0],'pdfPage':355,'sourceRows':fields,'fy22Margin':str(fy22),
    'determination':'CONSOLIDATED_ANNUAL_COMPARATIVE_EXISTS','eligibilityForFinalLookback':'NOT_DETERMINED'},
  'limitations':['Classification findings are not entire record admission, audit completion or a freeze.',
    'Jubilant discontinued-operation perimeter and source timing for full record remain separately open.',
    'Whether the FY22 comparative belongs in the final resilience window depends on the selected as-of and applicable eligibility rules.',
    'Reclassified HUL correction requires rebuilding/rebinding its base and P/E supplement if accepted.'],
  'gateCounted':False,'frozen':False},indent=2,ensure_ascii=False))
if __name__=='__main__':main()
