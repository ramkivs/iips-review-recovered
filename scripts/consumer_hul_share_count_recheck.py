"""Ex-post primary-source audit of HUL FY25/26 equity-share-count continuity."""
import hashlib,json,re
from consumer_corrected_sample_pdf_audit import H,COMMIT,load_pinned,source
PIN='e02f38c410021f73c9390a43ee60e75dc24b4ed01ee3412ee0d75dc22f8870d7'
def evaluate(t25,t26):
 p=r'Issued, subscribed and fully paid up\s+2,34,95,91,262\s+\(31st March, 202[45]:\s*2,34,95,91,262\)'
 for label,t in [('FY25',t25),('FY26',t26)]:
  if not re.search(p,t,re.I):raise ValueError(label+' share count missing')
 if not re.search(r'There is no change in the number of equity shares during the year ended 31st March, 2026 and 31st March, 2025',t26,re.I):raise ValueError('FY26 year-continuity wording missing')
 return {'shares':'2349591262','fy25Statement':'Issued, subscribed and fully paid up 2,34,95,91,262',
  'fy26Statement':'There is no change in the number of equity shares during the year ended 31st March, 2026 and 31st March, 2025.',
  'determination':'FY26 consolidated equity note ex-post supports no change in HUL share count during the whole FY26, including 30 May 2025.',
  'limitation':'FY26 annual report was published after the 30 May 2025 price date; it is used solely as ex-post audit corroboration of an earlier number, not as price-date-available information. Count continuity is not a complete dividend, demerger or other corporate-action event history.'}
def main():
 inv=load_pinned(H/'consumer-source-inventory.json',PIN)
 t25,r25=source(inv,'docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/',398)
 t26,r26=source(inv,'docs/HINDUSTAN_UNILEVER/FY2025-26/ANNUAL_REPORT/',200)
 print(json.dumps({'schema':'consumer-hul-share-count-recheck/1','status':'COUNT_CONTINUITY_CORROBORATED_EX_POST_NOT_COMPLETE_ACTION_UNIVERSE',
  'evidenceCommit':COMMIT,'sources':[r25,r26],**evaluate(t25,t26),'gateCounted':False,'frozen':False},indent=2))
if __name__=='__main__':main()
