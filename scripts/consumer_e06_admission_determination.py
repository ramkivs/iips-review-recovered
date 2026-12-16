"""Bind the user's conditional Consumer E-06 determination to existing evidence.

This records policy decisions without upgrading a source-availability lead to a
verified publication timestamp or treating a conditional admission as a freeze.
"""
import hashlib,json
from pathlib import Path
from consumer_e06_disposition_check import H,inspect
ID='CONSUMER-E06-ADM-2026-12-16'
DETERMINATION='CONSUMER-E06-ADM-2026-12-16.md'
PIN='f9067c2ff0afd1f1df43262296dfd18e02ff3d3fe497acff91a6e047f454150f'
TIMING='consumer-e06-dissemination-check.json'
TIMING_PIN='5cd9f203d3a78dbbe07478b5b37dee6774f90952dfd6dbaf18810986d7fc4fcf'
def evaluate(root=H):
 path=root/DETERMINATION
 if not path.is_file():raise FileNotFoundError(str(path))
 if hashlib.sha256(path.read_bytes()).hexdigest()!=PIN:raise ValueError('Determination pin mismatch: '+str(path))
 facts=inspect(root);candidate=facts['candidateDigest']
 timingpath=root/TIMING
 if not timingpath.is_file():raise FileNotFoundError(str(timingpath))
 timingbytes=timingpath.read_bytes()
 if hashlib.sha256(timingbytes).hexdigest()!=TIMING_PIN:raise ValueError('Timing report pin mismatch: '+str(timingpath))
 timing=json.loads(timingbytes)
 if timing['candidateDigest']!=candidate or timing['recordCount']!=14 or timing['datedEmbeddedLetterCount']!=3 or timing['unverifiedCount']!=11:raise ValueError('Timing report does not bind to candidate')
 timed={r['recordId']:r for r in timing['records']}
 if len(timed)!=14:raise ValueError('Duplicate timing record')
 if facts['lockedEvidence']!={'populatedMetricMatches':43,'sampleMetricMatches':12,'recordSample':'3/14','individualRawTerms':'53/248','pdfHashes':30}:raise ValueError('Locked baseline changed')
 records=[]
 for r in facts['records']:
  records.append({'recordId':r['recordId'],'segment':r['classification']['segment'],'businessModel':r['classification']['businessModel'],
   'classificationDisposition':'ADMITTED_WITH_QUALIFICATIONS_BY_DETERMINATION',
   'classificationEvidenceStatus':r['classification']['status'],'sourceAsOfEvidenceStatus':r['timing']['status'],
   'annualReportTiming':timed[r['recordId']],
   'qualifications':r['qualifications'],'metrics':r['metrics']})
 return {'schema':'consumer-e06-admission-determination/1','determinationId':ID,'determinationPath':DETERMINATION,'determinationSha256':PIN,
  'candidateDigest':candidate,'status':'CONDITIONAL_ADMISSION_NOT_FROZEN',
  'decisions':{'historicalPolicy':'APPROVED_48_MONTH_WINDOW_SOURCE_DISSEMINATED_BY_2026_12_04',
   'live200Day':'NOT_APPLIED_TO_HISTORICAL_ADMISSION',
   'sampleAndClassifications':'ADMITTED_AS_QUALIFIED_UNDER_DETERMINATION',
   'genuineRecordNa':'WAIVED_ZERO_NO_MISSING_FIELD_RELABELED',
   'syntheticEstimates':'ZERO_SYNTHETIC_PIPELINE_IMPUTATIONS_DISPOSITION_WITH_HUL_PE_QUALIFICATION',
   'hulAction':'ADMITTED_WITH_EXPLICIT_SCREEN_AND_RETROSPECTIVE_SHARE_COUNT_LIMITATIONS'},
  'evidenceBoundaries':{'arithmetic':'43/43 population and 12/12 sample derived metric matches',
   'rawTerms':'53/248 distinct raw-term occurrences independently compared exactly',
   'sampleAudit':'Determination closes sample for admission on numeric evidence; this does not assert every source, date and disposition was independently audited.',
   'zeroEstimates':'Determination resolves the admission disposition as zero; prior evidence ledger separately records 42 metric-level no-imputation findings and one HUL action-conditional metric, not an independent population zero-estimate certification.',
   'asOf':'The determination requires dissemination by cutoff; the locked evidence has not established per-source dissemination against that cutoff for these records. HUL FY25 also has a separate 30 May 2025 price-date boundary.',
   'hul':'The NSE screen has unknown completeness; FY26 share-count continuity is retrospective. P/E uses total owner earnings.',
   'britannia':'The July submission and September-named pinned annual report are not proven byte-identical.'},
  'records':records,'remainingChecks':[{'code':'SOURCE_DISSEMINATION_NOT_VERIFIED','annualReportsWithoutDatedEmbeddedCover':[r['recordId'] for r in timing['records'] if r['disseminationDate'] is None],
   'detail':'Three exact annual-report PDFs have issuer-dated submission letters embedded; 11 do not yet have verified exact-PDF dissemination in this check. The three letters are not independent exchange receipt timestamps. Availability of supplemental and historical sources must also be established where used; HUL FY25 has a separate price-date boundary.'},
   {'code':'CONSUMER_FREEZE_WRITER_NOT_IMPLEMENTED','detail':'The existing entry point is a pre-write guard, not a functional freeze/state writer.'}],
  'gateStatus':'NOT_ENTERED','frozen':False,'gateCounted':False}
def main():
 import sys
 try:print(json.dumps(evaluate(),indent=2));return 1
 except (FileNotFoundError,ValueError,KeyError,json.JSONDecodeError) as e:print('ERROR: '+str(e),file=sys.stderr);return 2
if __name__=='__main__':raise SystemExit(main())
