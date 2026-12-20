// Personal-use offline holding-to-score link. No broker, portfolio read or server.
import {HDFC_LOCAL_PILOT,localHdfcQ2Score} from './local_hdfc_q2_score';
const HDFC_DOMESTIC_ISIN='INE040A01034';

/** Exact local ISIN check, not a governed identity resolution or ownership proof. */
export function linkLocalHdfcHolding(isin:unknown) {
 if(typeof isin!=='string'||isin.trim().toUpperCase()!==HDFC_DOMESTIC_ISIN)
  return {state:'NOT_MATCHED' as const,reason:'Enter the domestic HDFC Bank equity ISIN INE040A01034; ticker or company name alone is not enough.',score:null};
 return {state:'LOCAL_ISIN_MATCH' as const,isin:HDFC_DOMESTIC_ISIN,issuer:'HDFC Bank Ltd',
  caveat:'Manual ISIN match only: actual holding, ownership, listing/exchange and effective dates are not verified.',
  score:localHdfcQ2Score(HDFC_LOCAL_PILOT)};
}
if(require.main===module){
 if(process.argv.length!==3){console.error('Usage: tsx local_hdfc_holding_score.ts <domestic-equity-ISIN>');process.exitCode=2;}
 else {const r=linkLocalHdfcHolding(process.argv[2]);console.log(JSON.stringify(r,null,2));if(r.state!=='LOCAL_ISIN_MATCH')process.exitCode=1;}
}
