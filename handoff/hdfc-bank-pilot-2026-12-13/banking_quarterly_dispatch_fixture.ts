// TEST-ONLY shape exploration. Does not invoke W10/W11, authenticate identity,
// authorize a source, or call the certified dispatcher. Caller-supplied executor
// is a test double. Never route real data here.
import {createHash} from 'node:crypto';
import type {EngineExecutor, EngineExecutionOutcome, PortfolioRevisionEvidence} from '../../iips-platform/src/investment/execution';
import {canonicalJson} from '../../iips-platform/src/investment/qualification';
import {calendarDay,TEST_ISSUER} from './banking_quarterly_score_spike';
import {Snapshot} from './banking_versioned_score_spike';
import {Cell,Source} from './banking_quarterly_lineage_score_fixture';
import {prepareFictionalQuarter} from './banking_quarterly_request_fixture';

const TEST_SECURITY='FICTIONAL_SECURITY_ONLY';
type Refusal={state:'WITHHELD';issues:string[]};
type Executed={state:'SYNTHETIC_STUB_EXECUTED';requestId:string;requestDigest:string;quarterDigest:string;outcome:EngineExecutionOutcome};
export function exerciseQuarterDispatch(root:string,snapshots:Snapshot[],sources:Source[],cellsByVersion:Record<string,Cell[]>,portfolio:PortfolioRevisionEvidence,expectedRevision:number,asOf:string,executor:EngineExecutor):Refusal|Executed {
 // These caller assertions are only fixture guards, not governed identity checks.
 if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1||portfolio.revision!==expectedRevision)return {state:'WITHHELD',issues:['REVISION_INVALID_OR_MISMATCH']};
 if(portfolio.portfolioId!=='FICTIONAL_PORTFOLIO_ONLY'||portfolio.readSource!=='TEST_ONLY')return {state:'WITHHELD',issues:['PORTFOLIO_NOT_SYNTHETIC']};
 const observed=calendarDay(portfolio.observedAt), now=calendarDay(asOf);
 if(observed===null||now===null||observed>now)return {state:'WITHHELD',issues:['PORTFOLIO_DATE_INVALID_OR_FUTURE']};
 if(portfolio.holdings.length!==1)return {state:'WITHHELD',issues:['HOLDING_CARDINALITY']};
 const holding=portfolio.holdings[0];
 if(holding.holdingIndex!==0||holding.issuerId!==TEST_ISSUER||holding.securityId!==TEST_SECURITY||holding.identityState!=='RESOLVED'||holding.resolutionBasis!=='ISIN'||!holding.assessable||holding.isin!=='FICTIONAL_ISIN_ONLY'||holding.series!=='EQ')return {state:'WITHHELD',issues:['SYNTHETIC_IDENTITY_REQUIRED']};
 const prepared=prepareFictionalQuarter(root,snapshots,sources,cellsByVersion,holding.issuerId,asOf);
 if(prepared.state==='WITHHELD')return {state:'WITHHELD',issues:[...prepared.issues]};
 // Bind this test request to the complete holding and portfolio evidence, and to
 // the already version-bound quarterly record. The digest is not authentication.
 const envelope={schema:'fictional-w11-shaped-dispatch/0',portfolio:structuredClone(portfolio),expectedRevision,quarterDigest:prepared.digest,quarter:prepared.request};
 const requestDigest='sha256:'+createHash('sha256').update(canonicalJson(envelope)).digest('hex');
 const requestId='fictional-quarter:'+requestDigest;
 try {
  const outcome=executor.execute({engineId:'sector.banking',requestId,inputs:prepared.request.inputs});
  // Stub results must not be presented as W11 output/certification.
  return {state:'SYNTHETIC_STUB_EXECUTED',requestId,requestDigest,quarterDigest:prepared.digest,outcome};
 } catch {return {state:'WITHHELD',issues:['SYNTHETIC_EXECUTOR_FAILED']};}
}
