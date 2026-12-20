/** Isolated HDFC Q2 pilot only. No production W10 qualification, W11 execution or score. */
import {createHash} from 'node:crypto';
import {canonicalJson} from '../qualification/mapping';
import type {PortfolioRevisionEvidence} from '../execution/types';

export const SHADOW_PILOT_POLICY=Object.freeze({
 qualification:'quarterly-qualification-v1',bridge:'w11-quarterly-bridge-v1',
 status:'PILOT_PROVISIONAL_REPORTED_RATIO_ONLY',allow_silent_annualisation:false,
 frozen_banking_thresholds:'UNVALIDATED_FOR_INTERIM',rights:'MANUAL_VERIFICATION_ONLY',
 independent_review:'PENDING',live_scoring:'BLOCKED',
} as const);
const EOD='2026-12-13',START='2026-07-01',END='2026-09-30',ISIN='INE040A01034';
const SPECS=Object.freeze({
 'BM-001':{basis:'REPORTED_ROA_AVERAGING_AND_ANNUALISATION_UNVERIFIED',min:-100,max:100},
 'BM-002':{basis:'REPORTED_ROE_AVERAGING_AND_ANNUALISATION_UNVERIFIED',min:-1000,max:1000},
 'BM-003':{basis:'REPORTED_NIM_INTEREST_EARNING_ASSETS_CONVENTION_UNVERIFIED',min:-10,max:25},
 'BM-004':{basis:'REPORTED_CASA_PERIOD_END',min:0,max:100},
 'BM-005':{basis:'REPORTED_GNPA_GROSS_ADVANCES',min:0,max:100},
 'BM-006':{basis:'REPORTED_NNPA_NET_ADVANCES',min:0,max:100},
 'BM-014':{basis:'REPORTED_CET1_TO_RWA',min:0,max:60},
 'BM-015':{basis:'REPORTED_CAR_TO_RWA',min:0,max:80},
} as const);
type Field=keyof typeof SPECS;
export interface PilotReportedRatio {
 readonly field:Field;readonly valueDecimal:string;readonly unit:'PERCENT';readonly basis:string;
 readonly derivation:'REPORTED_ONLY';readonly sourceRef:string;readonly sourceSha256:string;
 readonly locator:string;readonly publicationDate:string;
}
export interface PilotQuarterClaim {
 readonly asOfEodDate:string;readonly issuerIsin:string;readonly periodType:'QUARTER';readonly statementScope:'STANDALONE';
 readonly periodStart:string;readonly periodEnd:string;readonly revisionCheckRef:string;readonly ratios:readonly PilotReportedRatio[];
}
export interface ShadowQualification {
 readonly kind:'QUARTERLY_PILOT_REVIEW_ONLY';readonly digest:string;readonly policy:typeof SHADOW_PILOT_POLICY;
 readonly claim:PilotQuarterClaim;readonly limitations:readonly string[];
}
export interface ShadowBridgeRecord {
 readonly state:'SHADOW_QUARANTINED';readonly digest:string;readonly policy:typeof SHADOW_PILOT_POLICY;
 readonly qualificationDigest:string;readonly asOfEodDate:string;readonly issuerIsin:string;
 readonly portfolio:Readonly<{portfolioId:string;revision:number;holdingIndex:number;securityId:string;ownerBindingRef:string;readSource:string;observedAt:string}>;
 readonly reportedRatios:readonly PilotReportedRatio[];readonly limitations:readonly string[];
}
type Result<T>={readonly state:'WITHHELD';readonly issues:readonly string[]}|{readonly state:'SHADOW_QUARANTINED';readonly record:T};
const limitations=Object.freeze(['NO_SCORE_OR_EXECUTION','SOURCE_IDENTITY_DATES_RIGHTS_AND_REVISION_COMPLETENESS_NOT_AUTHENTICATED','PORTFOLIO_OWNER_AND_IDENTITY_NOT_AUTHENTICATED','INDEPENDENT_REVIEW_PENDING','QUARTERLY_METHODOLOGY_PROVISIONAL','FROZEN_THRESHOLDS_UNVALIDATED_FOR_INTERIM']);
const refuse=<T>(...issues:string[]):Result<T>=>Object.freeze({state:'WITHHELD',issues:Object.freeze(issues)});
const hash=(x:unknown)=>'sha256:'+createHash('sha256').update(canonicalJson(x)).digest('hex');
const obj=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=512;
const day=(v:unknown):v is string=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;};
const decimal=(v:unknown):v is string=>typeof v==='string'&&/^-?(?:0|[1-9]\d{0,8})(?:\.\d{1,8})?$/.test(v);

/**
 * Validate and copy reported ratios into an isolated pilot qualification. This is
 * not W10's IssuerEngineQualificationReport and cannot authorize dispatch. Source,
 * publication and correction checks here are caller assertions, never proof.
 */
export function qualifyHdfcQ2Shadow(input:unknown):Result<ShadowQualification> {
 try {
  const q=obj(input);if(!q)return refuse('REQUEST_INVALID');
  const asOfEodDate=q.asOfEodDate,issuerIsin=q.issuerIsin,periodType=q.periodType,statementScope=q.statementScope,
   periodStart=q.periodStart,periodEnd=q.periodEnd,revisionCheckRef=q.revisionCheckRef,ratios=q.ratios;
  if(asOfEodDate!==EOD||issuerIsin!==ISIN||periodType!=='QUARTER'||statementScope!=='STANDALONE'||periodStart!==START||periodEnd!==END)return refuse('PILOT_SCOPE_OR_EOD_MISMATCH');
  if(!text(revisionCheckRef)||!Array.isArray(ratios)||ratios.length!==8)return refuse('REVISION_OR_RATIOS_INVALID');
  const seen=new Set<string>(),cells=new Set<string>(),sources=new Map<string,string>(),out:PilotReportedRatio[]=[];
  for(let i=0;i<8;i++){
   const r=obj(ratios[i]);if(!r)return refuse('RATIO_INVALID');
   const field=r.field,valueDecimal=r.valueDecimal,unit=r.unit,basis=r.basis,derivation=r.derivation,
    sourceRef=r.sourceRef,sourceSha256=r.sourceSha256,locator=r.locator,publicationDate=r.publicationDate;
   if(typeof field!=='string'||!Object.prototype.hasOwnProperty.call(SPECS,field)||seen.has(field))return refuse('FIELD_UNKNOWN_OR_DUPLICATE');
   seen.add(field);const spec=SPECS[field as Field];
   if(unit!=='PERCENT'||basis!==spec.basis||derivation!=='REPORTED_ONLY')return refuse(`${field}:REPORTED_BASIS_REQUIRED`);
   if(!decimal(valueDecimal)||Number(valueDecimal)<spec.min||Number(valueDecimal)>spec.max)return refuse(`${field}:VALUE_INVALID`);
   if(!text(sourceRef)||typeof sourceSha256!=='string'||! /^[a-f0-9]{64}$/.test(sourceSha256)||!text(locator))return refuse(`${field}:SOURCE_CLAIM_INVALID`);
   if(!day(publicationDate)||publicationDate<END||publicationDate>EOD)return refuse(`${field}:PUBLICATION_OUTSIDE_EOD`);
   const metadata=JSON.stringify([sourceSha256,publicationDate]);
   if(sources.has(sourceRef)&&sources.get(sourceRef)!==metadata)return refuse(`${field}:SOURCE_CLAIM_CONFLICT`);
   sources.set(sourceRef,metadata);
   const cell=JSON.stringify([sourceRef,locator]);if(cells.has(cell))return refuse(`${field}:CELL_REUSED`);cells.add(cell);
   out.push(Object.freeze({field:field as Field,valueDecimal,unit,basis:spec.basis,derivation,sourceRef,sourceSha256,locator,publicationDate}));
  }
  out.sort((a,b)=>a.field<b.field?-1:a.field>b.field?1:0);
  const value=(key:Field)=>Number(out.find(r=>r.field===key)!.valueDecimal);
  if(value('BM-006')>value('BM-005')||value('BM-014')>value('BM-015'))return refuse('ORDER_REQUIRES_REVIEW');
  const claim:PilotQuarterClaim=Object.freeze({asOfEodDate,issuerIsin,periodType,statementScope,periodStart,periodEnd,revisionCheckRef,ratios:Object.freeze(out)});
  const digest=hash({schema:SHADOW_PILOT_POLICY.qualification,policy:SHADOW_PILOT_POLICY,claim});
  return Object.freeze({state:'SHADOW_QUARANTINED',record:Object.freeze({kind:'QUARTERLY_PILOT_REVIEW_ONLY',digest,policy:SHADOW_PILOT_POLICY,claim,limitations})});
 } catch {return refuse('REQUEST_UNREADABLE');}
}

/**
 * W11-shaped, shadow-only binding. It requalifies the input rather than trusting
 * a caller-provided qualification object. It does not call W11 or any executor.
 */
export function bridgeHdfcQ2Shadow(input:unknown,portfolio:PortfolioRevisionEvidence,holdingIndex:number):Result<ShadowBridgeRecord> {
 try {
  const q=qualifyHdfcQ2Shadow(input);if(q.state==='WITHHELD')return q;
  const p=obj(portfolio);if(!p||!Number.isSafeInteger(holdingIndex)||holdingIndex<0)return refuse('PORTFOLIO_INVALID');
  const portfolioId=p.portfolioId,revision=p.revision,readSource=p.readSource,observedAt=p.observedAt,ownerBindingRef=p.ownerBindingRef,holdings=p.holdings;
  if(!text(portfolioId)||!Number.isSafeInteger(revision)||Number(revision)<1||!text(readSource)||!text(ownerBindingRef)||!day(observedAt)||observedAt>EOD||!Array.isArray(holdings)||holdings.length>10000)return refuse('PORTFOLIO_CLAIM_INVALID');
  const count=holdings.length;let h:Record<string,unknown>|null=null;
  for(let i=0;i<count;i++){const candidate=obj(holdings[i]);if(!candidate)return refuse('PORTFOLIO_HOLDING_INVALID');if(candidate.holdingIndex===holdingIndex){if(h)return refuse('HOLDING_AMBIGUOUS');h=candidate;}}
  if(!h||h.isin!==ISIN||!text(h.securityId)||!text(h.issuerId)||h.identityState!=='RESOLVED'||h.assessable!==true||h.resolutionBasis!=='ISIN')return refuse('HOLDING_IDENTITY_INVALID');
  const bound=Object.freeze({portfolioId,revision:revision as number,holdingIndex,securityId:h.securityId,ownerBindingRef,readSource,observedAt});
  // Bind issuerId too; never imply that a caller's identity assertion was authenticated.
  const identity=Object.freeze({issuerId:h.issuerId,isin:ISIN});
  const payload={schema:SHADOW_PILOT_POLICY.bridge,policy:SHADOW_PILOT_POLICY,qualificationDigest:q.record.digest,asOfEodDate:EOD,issuerIsin:ISIN,portfolio:bound,identity,reportedRatios:q.record.claim.ratios};
  const record=Object.freeze({state:'SHADOW_QUARANTINED' as const,digest:hash(payload),policy:SHADOW_PILOT_POLICY,qualificationDigest:q.record.digest,asOfEodDate:EOD,issuerIsin:ISIN,portfolio:bound,identity,reportedRatios:q.record.claim.ratios,limitations});
  return Object.freeze({state:'SHADOW_QUARANTINED',record});
 } catch {return refuse('BRIDGE_UNREADABLE');}
}
