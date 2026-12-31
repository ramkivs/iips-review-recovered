/**
 * Explicit opt-in copy of the three governed identity files for local review. This does not
 * scan arbitrary files, inspect consumers, change the runtime, create a complete backup or
 * admit, provision or publish an identity set. Output can contain personal information.
 */
import {createHash} from 'node:crypto';
import {lstatSync,mkdirSync,readFileSync,readdirSync,realpathSync,writeFileSync} from 'node:fs';
import {basename,dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {loadIdentitySources} from '../identity/sources';
import {canonicalize} from '../fundamentals/canonical';
const names=['eligible-roster.json','listing-map.json','corporate-actions.json'] as const;
const inside=(parent:string,child:string)=>{const r=relative(parent,child);return r===''||(!isAbsolute(r)&&r!=='..'&&!r.startsWith(`..${sep}`));};
function dir(path:string){const p=resolve(path),s=lstatSync(p);if(!s.isDirectory()||s.isSymbolicLink())throw new Error('Expected a non-symlink directory');return realpathSync(p);}
function copySource(path:string){const s=lstatSync(path);if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size>10*1024*1024)throw new Error('Identity source must be an independent regular file at most 10 MiB');const bytes=readFileSync(path);if(bytes.length!==s.size||bytes.length>10*1024*1024)throw new Error('Identity source changed during inspection');return bytes;}
const hash=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
/** Exclusive output, full bytes, two-read comparison; never a trust or completeness assertion. */
export function exportBankingV3IdentityReview(options:{readonly dataRoot:string;readonly outputDir:string}) {
 const root=dir(options.dataRoot),investment=dir(join(root,'investment')),identity=dir(join(investment,'identity'));
 if(!inside(root,investment)||!inside(investment,identity))throw new Error('Identity source must be inside the requested runtime');
 const requested=resolve(options.outputDir),parent=dir(dirname(requested)),target=join(parent,basename(requested));
 if(inside(root,target)||inside(target,root))throw new Error('Review output and runtime must be disjoint');
 const source=names.map(name=>copySource(join(identity,name)));
 const load=(bytes:Buffer[])=>loadIdentitySources({roster:bytes[0]!.toString('utf8'),listingMap:bytes[1]!.toString('utf8'),corporateActions:bytes[2]!.toString('utf8')});
 const parsed=load(source);if(!parsed.available)throw new Error('Installed identity sources failed governed validation');
 const rechecked=names.map(name=>copySource(join(identity,name)));
 if(source.some((bytes,i)=>!bytes.equals(rechecked[i]!)))throw new Error('Identity changed during inspection; no output created');
 mkdirSync(target,{mode:0o700});
 try{
  names.forEach((name,i)=>writeFileSync(join(target,name),source[i]!,{flag:'wx',mode:0o600}));
  const output=names.map(name=>copySource(join(target,name)));
  const after=names.map(name=>copySource(join(identity,name)));
  if(source.some((bytes,i)=>!bytes.equals(output[i]!)||!bytes.equals(after[i]!)))throw new Error('Identity changed during copy');
  const validated=load(output);if(!validated.available||JSON.stringify(validated.sources.versions)!==JSON.stringify(parsed.sources.versions))throw new Error('Copied identity failed governed validation');
  const receipt={schema:'IIPS_BANKING_V3_IDENTITY_REVIEW_EXPORT_V1',files:names.map((name,i)=>({name,sha256:hash(source[i]!)})),versions:parsed.sources.versions,
    dataClass:parsed.sources.rosterDataClass,state:'IDENTITY_COPY_NOT_A_BACKUP_OR_ADMISSION',pinState:'NOT_INSPECTED',consumerDiscovery:'NOT_PERFORMED',runtimeWrites:false};
  writeFileSync(join(target,'review-receipt.json'),`${JSON.stringify(receipt,null,2)}\n`,{flag:'wx',mode:0o600});
  return {state:'IDENTITY_COPY_CREATED_FOR_REVIEW_NOT_ADMITTED' as const,outputDir:target,files:[...names,'review-receipt.json'],
    dataClass:receipt.dataClass,versions:receipt.versions,runtimeWrites:false as const,backup:'NOT_COMPLETE' as const,activePin:'NOT_INSPECTED' as const,
    caveat:'This explicit copy may contain personal information. Share it only with the intended reviewer. It does not establish trusted custody, consumer coverage, authorization, restore readiness or permission to write.'};
 }catch(error){throw new Error(`Review copy incomplete; new folder retained for inspection: ${target}. ${error instanceof Error?error.message:String(error)}`);}
}

/** Verify an explicitly supplied review copy against its own receipt, without claiming trust. */
export function inspectBankingV3IdentityReviewCopy(path:string) {
 const root=dir(path),expected=[...names,'review-receipt.json'].sort();
 if(canonicalize(readdirSync(root).sort())!==canonicalize(expected))throw new Error('Identity review folder must contain exactly the four expected files');
 const raw=copySource(join(root,'review-receipt.json'));
 if(raw.length>1024*1024)throw new Error('Identity review receipt exceeds 1 MiB');
 const receipt=JSON.parse(raw.toString('utf8')) as Record<string,unknown>;
 const keys=['schema','files','versions','dataClass','state','pinState','consumerDiscovery','runtimeWrites'].sort();
 if(!receipt||typeof receipt!=='object'||Array.isArray(receipt)||canonicalize(Object.keys(receipt).sort())!==canonicalize(keys)||
    receipt.schema!=='IIPS_BANKING_V3_IDENTITY_REVIEW_EXPORT_V1'||receipt.state!=='IDENTITY_COPY_NOT_A_BACKUP_OR_ADMISSION'||
    receipt.pinState!=='NOT_INSPECTED'||receipt.consumerDiscovery!=='NOT_PERFORMED'||receipt.runtimeWrites!==false||
    !Array.isArray(receipt.files)||receipt.files.length!==names.length)throw new Error('Invalid identity review receipt');
 const bytes=names.map(name=>copySource(join(root,name)));
 for(let i=0;i<names.length;i++){
  const row=receipt.files[i] as Record<string,unknown>;
  if(!row||typeof row!=='object'||Array.isArray(row)||canonicalize(Object.keys(row).sort())!==canonicalize(['name','sha256'])||
     row.name!==names[i]||row.sha256!==hash(bytes[i]!))throw new Error('Identity review file does not match its supplied receipt');
 }
 const loaded=loadIdentitySources({roster:bytes[0]!.toString('utf8'),listingMap:bytes[1]!.toString('utf8'),corporateActions:bytes[2]!.toString('utf8')});
 if(!loaded.available||canonicalize(loaded.sources.versions)!==canonicalize(receipt.versions)||loaded.sources.rosterDataClass!==receipt.dataClass)throw new Error('Identity review metadata does not match its files');
 const second=names.map(name=>copySource(join(root,name)));
 if(bytes.some((value,i)=>!value.equals(second[i]!))||!raw.equals(copySource(join(root,'review-receipt.json'))))throw new Error('Identity review changed during inspection');
 return {state:'REVIEW_COPY_MATCHES_SUPPLIED_RECEIPT_NOT_ADMITTED' as const,versions:loaded.sources.versions,dataClass:loaded.sources.rosterDataClass,
   counts:loaded.sources.sourceSummary??null,receiptTrust:'NOT_ESTABLISHED' as const,consumerDiscovery:'NOT_PERFORMED' as const,writes:false as const,
   caveat:'A receipt supplied with the files can be replaced along with them. This is not proof of origin, installation, action coverage, active pins, approval or a recovery backup.'};
}
