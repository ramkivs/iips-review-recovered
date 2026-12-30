/** Issuer research only. Reads a verified installed dataset and uses the same V3
 * route, qualification and dispatch as portfolio execution; no portfolio is invented. */
import type http from 'node:http';
import { readDataset } from '../../../iips-platform/src/investment/ingestion/writer';
import { resolveDatasetDir } from '../../../iips-platform/src/investment/port/localSnapshotStore';
import { sourceRightsOf } from '../../../iips-platform/src/investment/fundamentals/manifest';
import { prepareEngineExecution, routeEngine, versionAwareEngineExecutor } from '../../../iips-platform/src/investment/execution';
import { unpublishableV3Result } from '../../../iips-platform/src/investment/execution/route';
import type { DatasetContent } from '../../../iips-platform/src/investment/fundamentals/types';
import { resolveReportsOwnerContext } from '../reports-owner-resolver';
import { respondOwnerContextUnavailableUncached, sendJson } from '../owner-scoped-http';

export function evaluateBankingV3(content: DatasetContent, issuerId: string, asOf: string, datasetVersion: string) {
  const issuer = content.issuers.find(i => i.issuerId === issuerId && i.sector === 'Banking');
  if (!issuer) return {state:'UNAVAILABLE', reason:'ISSUER_NOT_FOUND'} as const;
  if (!(content.bankingV3Evidence ?? []).some(e => e.issuerId === issuerId)) return {state:'UNAVAILABLE', reason:'MISSING_ISSUER_BOUND_EVIDENCE'} as const;
  const route = routeEngine('sector.banking', {'sector.banking':'3.0.0'});
  if (!route.ok || !route.profiles) return {state:'UNAVAILABLE',reason:'V3_NOT_ROUTABLE'} as const;
  const plan = prepareEngineExecution({content,issuerId,asOf,profiles:route.profiles});
  if (plan.kind !== 'PREPARED') return {state:'UNAVAILABLE',reason:'QUALIFICATION_REFUSED',detail:plan.refusal.detail} as const;
  if (plan.engineId !== 'sector.banking' || plan.engineVersion !== '3.0.0' || plan.statementScope !== 'STANDALONE') return {state:'UNAVAILABLE',reason:'QUALIFICATION_REFUSED'} as const;
  const output = versionAwareEngineExecutor().execute({engineId:plan.engineId,requestId:plan.requestId,inputs:plan.inputs,engineVersion:'3.0.0',apiVersion:'3.0',waivedFields:plan.waivedFields,notApplicableFields:plan.notApplicableFields});
  if (output.state !== 'COMPLETED' || unpublishableV3Result(output) !== null || output.verdict !== 'OWNER_LOCKED_V3' || typeof output.composite !== 'number') return {state:'UNAVAILABLE',reason:'EXECUTION_REFUSED'} as const;
  // These are the qualification-sanitized claims, not the unqualified source row.
  const qualified = JSON.parse(String(plan.inputs.bankingV3Evidence)) as {values:{marketClose:number|null};valuationProvenance:{financialPublicationDate:string|null;closeDate:string|null;bvpsBasis:string|null}};
  const securities = content.securities.filter(s => s.issuerId === issuerId);
  const security = securities.length === 1 && securities[0]?.instrumentType === 'EQUITY' && securities[0]?.status === 'ASSESSABLE' ? securities[0] : null;
  const closes = content.prices.filter(p => security && p.securityId === security.securityId && p.kind === 'CLOSE' && p.currency === 'INR' && p.adjustment === null && p.value === qualified.values.marketClose && p.sourceRef?.trim() && p.asOf.slice(0,10) === qualified.valuationProvenance.closeDate);
  const valuationContext = {...qualified.valuationProvenance, closeSourceRef: closes.length === 1 ? closes[0]!.sourceRef : null};
  return {state:'COMPLETED',issuerId,legalName:issuer.legalName,asOf,datasetVersion,periodEnd:plan.periodEnd,statementScope:plan.statementScope,engineVersion:plan.engineVersion,composite:output.composite,valuationContext,provenance:output.provenance,inputLineage:plan.inputLineage} as const;
}

export function handleBankingV3Research(req: http.IncomingMessage, res: http.ServerResponse): void {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'GET') { sendJson(res,405,{error:'method-not-allowed'}); return; }
  if (!resolveReportsOwnerContext()) { respondOwnerContextUnavailableUncached(res); return; }
  try {
    const dataset = readDataset(resolveDatasetDir());
    const rights = sourceRightsOf(dataset.manifest);
    if (rights.state === 'UNKNOWN') { sendJson(res,503,{error:'dataset-rights-unavailable'}); return; }
    const url = new URL(req.url ?? '', 'http://localhost');
    const ids = url.searchParams.getAll('issuerId');
    if (ids.length > 1 || (ids.length === 1 && (!ids[0] || ids[0].length > 256))) {sendJson(res,400,{error:'invalid-issuer'});return;}
    if (ids.length === 0) {
      sendJson(res,200,{issuers:dataset.content.issuers.filter(i=>i.sector==='Banking').map(i=>({issuerId:i.issuerId,legalName:i.legalName})),datasetVersion:dataset.manifest.datasetVersion}); return;
    }
    sendJson(res,200,{...evaluateBankingV3(dataset.content,ids[0]!,new Date().toISOString().slice(0,10),dataset.manifest.datasetVersion),datasetRights:rights.state});
  } catch { sendJson(res,503,{error:'banking-v3-dataset-unavailable'}); }
}
