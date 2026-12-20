// QUARANTINED OFFLINE PILOT ONLY. No live routing, score, or source admission.
// Real manually researched numbers + explicitly simulated identity/portfolio metadata.
// W10/W11 remain annual-only. Never construct an annual period from this quarter.
import {qualifyIssuerToEngines} from '../../iips-platform/src/investment/qualification';
import {executePortfolioEngines, type EngineExecutor, type PortfolioRevisionEvidence} from '../../iips-platform/src/investment/execution';
import {BANK, BANK_PERIODS, bankDataset, metricRecord} from '../../iips-platform/tests/investment/w10Fixtures';

export const PILOT_EOD='2026-12-13';
export const PILOT_STATUS='PILOT_QUARANTINED' as const;
export const METHODOLOGY_STATUS='PILOT_UNAPPROVED_METHODOLOGY' as const;

// These values are manual transcriptions for review, not certified source extractions.
// IEA NIM is 3.32, NOT the 3.16 total-assets figure; EOP CASA is not average CASA.
// ROA/ROE deliberately excluded: W10's annual derivations cannot represent
// reported quarterly returns and no convention has been approved.
export const REVIEW_VALUES=Object.freeze([
 Object.freeze({metricId:'BM_NIM' as const,value:3.32,source:'SEC Q2 6-K exhibit standalone release, IEA basis; user-reported issuer scan',basis:'IEA; averaging/annualisation unapproved'}),
 Object.freeze({metricId:'BM_CASA' as const,value:31.6,source:'issuer key-parameters PDF page 2 and SEC Q2 standalone release',basis:'end of period'}),
 Object.freeze({metricId:'BM_GNPA' as const,value:1.11,source:'issuer key-parameters PDF page 2 and SEC Q2 standalone results',basis:'gross advances, all advances'}),
 Object.freeze({metricId:'BM_NNPA' as const,value:0.37,source:'Q2 filing image and SEC Q2 standalone results',basis:'net advances'}),
 Object.freeze({metricId:'BM_CET1' as const,value:17.1,source:'SEC Q2 standalone release; user-reported issuer presentation scan',basis:'Basel III CET1, one decimal reported'}),
 Object.freeze({metricId:'BM_CAR' as const,value:18.87,source:'Q2 filing image and SEC Q2 standalone results',basis:'total capital adequacy; two decimals reported'}),
]);

/** Executes real existing W10/W11 *refusal* path, with a throwing executor.
 * Test fixtures only supply scaffolding; nothing authenticates a real holding or
 * portfolio. No source bytes are loaded/stored. Callers cannot activate scoring.
 */
export function runHdfcQ2QuarantinedW11() {
 const end='2026-09-30';
 const period={...BANK_PERIODS[0]!,period:{...BANK_PERIODS[0]!.period,periodType:'QUARTER' as const,periodStart:'2026-07-01',periodEnd:end,statementScope:'STANDALONE' as const,quarterForm:'DISCRETE' as const},
  // No source date, identity, annual values or provenance are asserted here.
  filingRef:'PILOT-SIMULATED-NOT-A-FILING',filedAt:PILOT_EOD,values:{},derived:{}};
 const metrics=REVIEW_VALUES.map(item=>{
  const row=metricRecord({issuerId:BANK,metricId:item.metricId,value:item.value,periodEnd:end,scope:'STANDALONE',observedAt:PILOT_EOD});
  return {...row,sourceRef:'MANUAL-TRANSCRIPTION-NOT-ADMITTED',validation:'UNVALIDATED' as const};
 });
 const content=bankDataset({periods:[period],metrics});
 const portfolio:PortfolioRevisionEvidence={portfolioId:'PILOT-SIMULATED-PORTFOLIO',revision:1,readSource:'TEST-ONLY-NOT-A-GOVERNED-READ',observedAt:PILOT_EOD,ownerBindingRef:null,
  holdings:[{holdingIndex:0,securityId:'PILOT-SIMULATED-SECURITY',isin:'PILOT-SIMULATED-ISIN',series:'EQ',issuerId:BANK,identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]};
 let executionsAttempted=0;
 const executor:EngineExecutor={execute(){executionsAttempted++;throw new Error('QUARANTINED_EXECUTOR_MUST_NOT_RUN');}};
 const policy={requiredStatementScope:'STANDALONE' as const};
 const qualification=qualifyIssuerToEngines({content,issuerId:BANK,asOf:PILOT_EOD,engineIds:['sector.banking'],policy});
 const execution=executePortfolioEngines({content,portfolio,asOf:PILOT_EOD,expectedRevision:1,policy,executor});
 return {status:PILOT_STATUS,methodology:METHODOLOGY_STATUS,eod:PILOT_EOD,qualification,execution,executionsAttempted};
}
