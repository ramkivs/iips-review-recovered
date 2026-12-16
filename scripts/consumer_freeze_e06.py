"""Fail-closed Consumer E-06 freeze entry point.

This implementation is intentionally a PRE-WRITE GUARD, not a completed writer:
source admission and shared-state integration are not yet verifiable. It never
writes a dataset or the shared verification state, even if called with --write.
It reports every known blocker rather than fabricating a freeze.
"""
import argparse,json,sys
from consumer_e06_disposition_check import inspect

def run():
 parser=argparse.ArgumentParser(description='Inspect Consumer E-06 before any freeze/state write')
 parser.add_argument('--write',action='store_true',help='Request a freeze; refused until the writer and evidence are verified')
 args=parser.parse_args()
 try:report=inspect()
 except (FileNotFoundError,ValueError,KeyError,json.JSONDecodeError) as exc:
  print(json.dumps({'status':'ERROR','canFreeze':False,'frozen':False,'error':str(exc)},indent=2),file=sys.stderr);return 2
 print(json.dumps({'schema':'consumer-e06-freeze-prewrite/1','status':'BLOCKED','candidateDigest':report['candidateDigest'],
  'gateStatus':'NOT_ENTERED','writeRequested':args.write,'canFreeze':False,'frozen':False,
  'frozenDatasetPath':None,'frozenDatasetSha256':None,'blockers':report['blockers'],
  'detail':'Pre-write guard only: no successful writer path or shared-state update is implemented.'},indent=2))
 return 1
if __name__=='__main__':raise SystemExit(run())
