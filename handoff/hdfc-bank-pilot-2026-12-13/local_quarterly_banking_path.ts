// Fixed personal HDFC quarterly path. It is not W10 or W11 and does not modify
// the annual contracts, enable shared routing, or establish portfolio ownership.
import {readFileSync,statSync} from 'node:fs';
import {HDFC_LOCAL_PILOT,localHdfcQ2Score,validateLocalHdfcQ2,type LocalPilot} from './local_hdfc_q2_score';

const ISIN='INE040A01034';
const obj=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const normalize=(v:unknown):string|null=>typeof v==='string'&&v.trim()?v.trim().toUpperCase():null;

/** The same conservative identity boundary as the offline viewer. */
function matchesHolding(value:unknown):boolean {
 const h=obj(value);if(!h||h.active!==true)return false;
 const raw=h.isin,nested=h.securityIdentity;
 if(raw!=null&&typeof raw!=='string')return false;
 if(nested!=null&&!obj(nested))return false;
 const identity=nested==null?null:obj(nested)!;
 if(identity&&(typeof identity.isin!=='string'||!identity.isin.trim()))return false;
 const a=normalize(raw),b=normalize(identity?.isin);
 return !(a&&b&&a!==b)&&(a||b)===ISIN;
}

type Withheld={state:'WITHHELD';reason:'HOLDING_NOT_MATCHED'|'INPUT_NOT_QUALIFIED';score:null};
/**
 * A local qualification-then-execution sequence, with no injectable dispatcher.
 * All eight ratios are validated before the frozen scorer is called. The input
 * is copied first so qualification and execution use the same snapshot.
 */
export function runLocalQuarterlyBanking(holding:unknown,pilot:LocalPilot=HDFC_LOCAL_PILOT) {
 if(!matchesHolding(holding))return {state:'WITHHELD',reason:'HOLDING_NOT_MATCHED',score:null} as Withheld;
 try {
  // Copy only recognized properties; malformed input fails closed in validation.
  const snapshot:LocalPilot={issuer:pilot.issuer,scope:pilot.scope,periodEnd:pilot.periodEnd,asOfEod:pilot.asOfEod,
   ratios:Array.isArray(pilot.ratios)?pilot.ratios.map(r=>({...r})):pilot.ratios};
  validateLocalHdfcQ2(snapshot);
  const score=localHdfcQ2Score(snapshot);
  return {state:'LOCAL_PROVISIONAL' as const,qualification:'LOCAL_REPORTED_Q2_VALIDATED' as const,
   execution:'FROZEN_BANKING_SCORE_LOCAL' as const,contract:'LOCAL_QUARTERLY_NOT_ANNUAL_W10_W11' as const,
   identity:'MANUAL_ISIN_MATCH' as const,score};
 } catch {return {state:'WITHHELD',reason:'INPUT_NOT_QUALIFIED',score:null} as Withheld;}
}

/** Local file only; output contains no holding details or identity proof. */
if(require.main===module){
 try {
  if(process.argv.length!==3)throw Error('Usage: tsx local_quarterly_banking_path.ts <local-portfolio.json>');
  const path=process.argv[2]!;const st=statSync(path);if(!st.isFile()||st.size>1024*1024)throw Error('Portfolio must be a file of at most 1 MB.');
  const root=obj(JSON.parse(readFileSync(path,'utf8')));if(!root)throw Error('Invalid portfolio JSON.');
  const portfolio=Object.prototype.hasOwnProperty.call(root,'portfolio')?obj(root.portfolio):root;
  if(!portfolio||!Array.isArray(portfolio.holdings)||portfolio.holdings.length>20000)throw Error('Invalid holdings array.');
  const results=portfolio.holdings.map((holding:unknown,index:number)=>({index,...runLocalQuarterlyBanking(holding)}));
  console.log(JSON.stringify({mode:'PERSONAL_OFFLINE',results},null,2));
 } catch(error){console.error(error instanceof Error?error.message:'Local assessment failed');process.exitCode=1;}
}
