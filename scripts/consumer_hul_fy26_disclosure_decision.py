"""Issue-level source-basis decision for HUL's disclosed FY26 growth pair."""
import json,re
from decimal import Decimal,localcontext
from consumer_corrected_sample_pdf_audit import H,COMMIT,load_pinned,source
from consumer_hul_contribution_contract import diagnostic
PIN='e02f38c410021f73c9390a43ee60e75dc24b4ed01ee3412ee0d75dc22f8870d7'
def need(text,pattern):
 m=re.search(pattern,text,re.I)
 if not m:raise ValueError('Missing source wording: '+pattern)
 return m.group(0)
def evaluate(inv):
 pres,pref=source(inv,'docs/HINDUSTAN_UNILEVER/FY2025-26/INVESTOR_PRESENTATION/',6)
 release,rref=source(inv,'docs/HINDUSTAN_UNILEVER/FY2025-26/RESULTS_RELEASE/',47)
 consolidated=need(pres,r'FY[’\']26:\s*Consolidated Revenue growth at 5%')
 sales=need(pres,r'5\s*%\s+Underlying Sales Growth');volume=need(pres,r'4\s*%\s+Underlying Volume Growth')
 paired=need(release,r'Turnover of FY[’\']26 at Rs\.\s*63,763 crores grew 5% driven by 4% UVG')
 a=need(release,r'Underlying Sales Growth \(USG\) refers to the increase in turnover for the period, excluding any change in turnover resulting from acquisitions and disposals')
 b=need(release,r'Underlying Volume Growth \(UVG\) refers to volume growth including the impact of mix of turnover realisation of products sold')
 c=need(release,r'All reported figures exclude Ice Cream results for the full reporting period')
 with localcontext() as ctx:
  ctx.prec=28;result=diagnostic(Decimal(5),Decimal(4));low=diagnostic(Decimal('4.8'),Decimal('4.2'));high=diagnostic(Decimal('5.4'),Decimal('3.6'))
 if result!=20 or not low<30<high:raise ValueError('Unexpected residual or sensitivity')
 return {'schema':'consumer-hul-fy26-disclosure-decision/1','status':'ISSUE_LEVEL_SOURCE_BASIS_SUPPORTED_NOT_RECORD_ADMISSION',
  'evidenceCommit':COMMIT,'recordId':'sector.consumer:HINDUSTAN_UNILEVER:2026-03-31','sources':[pref,rref],
  'sourceWording':{'consolidatedHeadline':consolidated,'sales':sales,'volume':volume,'issuerPairedAnnual':paired,'usgDefinition':a,'uvgDefinition':b,'iceCream':c},
  'contract':'CM_PRICE_CONTRIBUTION_PCT: 100 × (revenue growth − volume growth) ÷ revenue growth; both from issuer-disclosed growth basis for the same consolidated period; positive growth; residual described as price-plus-mix.',
  'determination':'The paired, positive FY26 consolidated underlying rates are an issuer-disclosed growth basis for the contract calculation. The working 20% is the exact arithmetic result using the displayed 5% and 4%, not a separately disclosed or precise underlying price figure.',
  'printedSalesGrowthPct':'5','printedVolumeGrowthPct':'4','computedFromPrintedRatesPct':str(result),
  'qualification':'USG excludes acquisitions/disposals; UVG includes product-realisation mix; ice cream is excluded. Retain these qualifications and do not substitute reported P&L growth.',
  'precision':'Both rates are displayed as whole percentages; issuer rounding method and unrounded rates are not known. The current contract specifies no minimum disclosure precision, so rounding alone is not treated as an imputed source value. No unreported precision is invented.',
  'hypotheticalSensitivity':[{'sales':'4.8','volume':'4.2','residual':str(low)},{'sales':'5.4','volume':'3.6','residual':str(high)}],
  'sensitivityQualification':'These are hypothetical inputs under assumed nearest-whole rounding, not evidence of actual unrounded values; they fall on different sides of the 30% threshold.',
  'sourceBasisSupported':True,'actualUnroundedResidualKnown':False,'recordAdmitted':False,'recordAuditComplete':False,'gateCounted':False,'frozen':False,
  'limitations':['This is an interpretation of the existing contract, not a policy amendment or a claim the issuer disclosed an unrounded price contribution.',
   'The full record, source timing, population-wide no-estimate review and independent audit remain separate.',
   'A source-precision sensitivity remains material for score interpretation even though no stricter precision floor is declared.']}
def main():print(json.dumps(evaluate(load_pinned(H/'consumer-source-inventory.json',PIN)),indent=2,ensure_ascii=False))
if __name__=='__main__':main()
