#!/usr/bin/env tsx
/**
 * Bounded, read-only discovery of literal expectedDatasetDigest mentions in an explicitly
 * selected local tree. Reports only relative paths, never matched lines or configuration
 * values. This does not inspect process arguments/environment, discover differently named pins,
 * prove a match is active, or authorize a write.
 */
import {lstatSync,readdirSync,readFileSync,realpathSync} from 'node:fs';
import {extname,join,relative,resolve} from 'node:path';
const extensions=new Set(['.json','.jsonc','.yaml','.yml','.toml','.ini','.conf','.js','.cjs','.mjs','.ts','.ps1']);
const skip=new Set(['node_modules','.git','dataset','identity','backup','backups']);
const MAX_FILES=5000,MAX_ENTRIES=20000,MAX_BYTES=1024*1024,MAX_DEPTH=8;
export function inspectPinMentions(rootPath:string):object {
  const root=resolve(rootPath),stat=lstatSync(root);
  if(!stat.isDirectory()||stat.isSymbolicLink())throw new Error('Search root must be a non-symlink directory');
  const base=realpathSync(root);let entries=0,files=0,excluded=0,errors=0,truncated=false;
  const matches:string[]=[];
  function walk(dir:string,depth:number):void {
    if(truncated)return;
    let names:string[];try{names=readdirSync(dir).sort();}catch{errors++;return;}
    for(const name of names){
      if(++entries>MAX_ENTRIES){truncated=true;return;}
      const path=join(dir,name);let st;try{st=lstatSync(path);}catch{errors++;continue;}
      if(st.isSymbolicLink()){excluded++;continue;}
      if(st.isDirectory()){
        if(skip.has(name.toLowerCase())||depth>=MAX_DEPTH){excluded++;continue;}
        walk(path,depth+1);if(truncated)return;
      }else if(st.isFile() && extensions.has(extname(name).toLowerCase())){
        if(++files>MAX_FILES){truncated=true;return;}
        if(st.nlink!==1||st.size>MAX_BYTES){excluded++;continue;}
        try{if(readFileSync(path,'utf8').includes('expectedDatasetDigest'))matches.push(relative(base,path).split('\\').join('/'));}catch{errors++;}
      }else excluded++;
    }
  }
  walk(base,0);
  return {schema:'IIPS_BANKING_V3_PIN_MENTION_INSPECTION_V1',state:'READ_ONLY_MENTIONS_NOT_ACTIVE_PINS',
    matches,examinedFiles:files,excludedEntries:excluded,readErrors:errors,truncated,
    writes:false,processesInspected:false,activePinEstablished:false,
    caveat:'Searches the exact literal expectedDatasetDigest in selected file types only. Exclusions, other names, external config and running processes remain uninspected; a match is not proof of an active pin.'};
}
export function run(argv:readonly string[]):number {
  try{if(argv.length!==2||argv[0]!=='--search-root'||!argv[1]||argv[1].startsWith('--'))throw new Error('Usage: --search-root <directory>');
    console.log(JSON.stringify(inspectPinMentions(argv[1]),null,2));return 0;
  }catch{console.error('Pin mention inspection could not run. Check the supplied directory; no files were written.');return 1;}
}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
