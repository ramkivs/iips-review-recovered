"""Verify pinned evidence source bytes without asserting source meaning or timing."""
import hashlib,json,subprocess
from pathlib import Path
R=Path(__file__).resolve().parent.parent;H=R/'handoff/consumer-e06-2026-12-13'
C='b7359b0b09c171a611e42b9604bf33d41b7528a3';PIN='e02f38c410021f73c9390a43ee60e75dc24b4ed01ee3412ee0d75dc22f8870d7'
def main():
 b=(H/'consumer-source-inventory.json').read_bytes()
 if hashlib.sha256(b).hexdigest()!=PIN:raise ValueError('Inventory pin mismatch')
 inv=json.loads(b);pdf=[r for r in inv['records'] if r['ref'].endswith('.pdf')]
 if len(pdf)!=30 or len({r['ref'] for r in pdf})!=30:raise ValueError('Unexpected archive')
 verified=[]
 for r in pdf:
  p=subprocess.Popen(['git','show',C+':evidence/consumer-e06-source-archive/'+r['ref']],cwd=R,stdout=subprocess.PIPE)
  d=hashlib.sha256();size=0
  while chunk:=p.stdout.read(1024*1024):d.update(chunk);size+=len(chunk)
  if p.wait()!=0 or d.hexdigest()!=r['expectedSha256']:raise ValueError('Archive source mismatch '+r['ref'])
  verified.append({'ref':r['ref'],'sha256':d.hexdigest(),'bytes':size})
 print(json.dumps({'schema':'consumer-population-source-integrity/1','status':'ARCHIVE_BYTES_VERIFIED_NOT_SOURCE_ADMISSION',
  'evidenceCommit':C,'pdfCount':len(verified),'pdfBytes':sum(r['bytes'] for r in verified),'sources':verified,
  'limitations':['Matching source bytes do not establish release date, public availability, data semantics, no estimates or complete record audit.',
  'Market and corporate-action CSV completeness is not established by this PDF check.'],
  'sourceTimingVerified':False,'estimatedObservationsVerified':None,'gateCounted':False,'frozen':False},indent=2))
if __name__=='__main__':main()
