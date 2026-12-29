#!/usr/bin/env python3
"""Copy an explicit v0.2 research bundle into a new self-contained workspace; no admission."""
import argparse,json,pathlib,sys

KINDS=('security_master','calendar','corporate_actions','bvps')
def adapt(config,root,out):
    root=root.resolve();out=out.resolve()
    if not isinstance(config,dict) or not isinstance(config.get('requests'),list) or not isinstance(config.get('feeds'),list):raise ValueError('v0.2 requests and feeds required')
    if out.exists() or out.is_relative_to(root) or root.is_relative_to(out):raise ValueError('Output must be new and outside source directory')
    descriptors=config['feeds']+[config.get(k) for k in KINDS]
    files={}
    for d in descriptors:
        if not isinstance(d,dict) or not isinstance(d.get('path'),str):raise ValueError('Explicit local source descriptor required')
        relative=pathlib.Path(d['path'])
        if relative.is_absolute() or '..' in relative.parts or not relative.parts or relative.as_posix() in ('bundle.json','adapter-report.json'):raise ValueError('Unsafe source path')
        target=(root/relative).resolve()
        if not target.is_relative_to(root) or not target.is_file():raise ValueError('Source missing or escapes bundle')
        files[relative.as_posix()]=target.read_bytes()
    out.mkdir(parents=True,exist_ok=False)
    for name,data in files.items():
        target=out/name;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data)
    (out/'bundle.json').write_text(json.dumps(config,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    report={'status':'ADAPTED_NOT_AUTHENTICATED','source_files_copied':len(files),'timestamps_changed':False,'phase1_admission_ready':False,'live_qualified':False,'note':'Copies explicit v0.2 compiler-shaped local bundles only; does not acquire, validate or infer source claims.'}
    (out/'adapter-report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    return report

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--input',type=pathlib.Path,required=True);p.add_argument('--output-dir',type=pathlib.Path,required=True);a=p.parse_args()
    try:
        inp=a.input.resolve();config=json.loads(inp.read_text(encoding='utf-8-sig'));report=adapt(config,inp.parent,a.output_dir);print(json.dumps(report))
    except (OSError,ValueError,TypeError,json.JSONDecodeError) as exc:print('Input error: '+str(exc),file=sys.stderr);return 2
    return 0
if __name__=='__main__':raise SystemExit(main())
