// Build-time, holding-free snapshot for the explicitly enabled personal UI.
// No portfolio is read or embedded. The active ISIN below is only an input to
// the fixed local path; the UI performs its own match against its stored view.
import {runLocalQuarterlyBanking} from './local_quarterly_banking_path';
export function personalHdfcAssessmentSnapshot() {
 const r=runLocalQuarterlyBanking({active:true,isin:'INE040A01034'});
 if(r.state!=='LOCAL_PROVISIONAL')throw Error('Local HDFC snapshot could not be qualified.');
 return {schema:'personal-hdfc-local-assessment-v1',isin:'INE040A01034',issuer:r.score.issuer,
  scope:r.score.scope,periodEnd:r.score.periodEnd,asOfEod:r.score.asOfEod,composite:r.score.composite,
  pillars:r.score.pillars,ratios:r.score.ratios.map(({id,value})=>({id,value}))};
}
if(require.main===module)console.log(JSON.stringify(personalHdfcAssessmentSnapshot(),null,2));
