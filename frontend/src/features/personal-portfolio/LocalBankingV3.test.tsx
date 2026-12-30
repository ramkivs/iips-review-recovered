import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { BankingV3Input } from '../../../../iips-platform/src/sector-engines/banking/v3/BankingV3Local';
import { LocalBankingV3 } from './LocalBankingV3';

vi.mock('../../api/bankingV3Shadow',()=>({
 executeBankingV3Shadow:vi.fn(async (input:BankingV3Input)=>{
  const {scoreBankingV3Local}=await import('../../../../iips-platform/src/sector-engines/banking/v3/BankingV3Local');
  return {mode:'SHADOW_ONLY',baselineV1:{state:'COMPLETED',engineVersion:'1.0.0',composite:55},shadowV3:{engineVersion:'RESEARCH_V02_PROVISIONAL',certificationStatus:'PROVISIONAL_WAIVED',outputTag:'BANKING_V3_SHADOW_NON_BASELINE',historyPolicy:'EXCLUDE_FROM_BASELINE_AND_DELTAS',persistence:'EPHEMERAL_NOT_PERSISTED',liveRoutingEligible:false,result:scoreBankingV3Local(input)}};
 }),
}));
afterEach(()=>vi.clearAllMocks());
async function run(){fireEvent.click(screen.getByRole('button',{name:'Run Banking V3 shadow'}));}
describe('local Banking V3 shadow integration',()=>{
 it('distinguishes this shadow tool from the separate owner-locked route',()=>{
  render(<LocalBankingV3/>);fireEvent.click(screen.getByText('Banking V3 local calculation'));
  expect(screen.getByText(/separate owner-locked V3 route/)).toHaveTextContent('this tool does not invoke it');
  expect(screen.queryByText(/live routing remains disabled/)).not.toBeInTheDocument();
 });
 it('shows V1 alongside a tagged HDFC shadow result with basis and calibration',async()=>{
  render(<LocalBankingV3/>);fireEvent.click(screen.getByText('Banking V3 local calculation'));
  fireEvent.click(screen.getByRole('button',{name:'Load saved research leads'}));await run();
  expect(await screen.findByText(/Provisional V3 score/)).toBeInTheDocument();expect(screen.getByText(/V1 baseline:/)).toHaveTextContent('55.00 / 100');
  expect(screen.getByText(/DRAFT_UNVERIFIED/)).toHaveTextContent('SHADOW ONLY');expect(screen.getByText(/HDFC_NIM_DENOMINATOR_NOTE/)).toBeInTheDocument();
  expect(within(screen.getByRole('table',{name:'Banking V3 local pillars'})).getByRole('row',{name:/valuation/})).toHaveTextContent('Not scored');
 });
 it('AU Q3 waiver and masked cells are shown, then bank change clears old inputs',async()=>{
  render(<LocalBankingV3/>);fireEvent.click(screen.getByText('Banking V3 local calculation'));
  fireEvent.change(screen.getByLabelText('Bank'),{target:{value:'AU_SFB'}});fireEvent.change(screen.getByLabelText('Quarter'),{target:{value:'Q3FY26'}});
  fireEvent.click(screen.getByRole('button',{name:'Load saved research leads'}));await run();
  expect(await screen.findByText(/AU_Q3_COVERAGE_WAIVER/)).toBeInTheDocument();expect(screen.getByText(/Masked \(2\)/)).toHaveTextContent('CASA');
  fireEvent.change(screen.getByLabelText('Bank'),{target:{value:'SBI'}});expect(screen.getByLabelText('ROA (%)')).toHaveValue(null);expect(screen.queryByText(/Provisional V3 score/)).not.toBeInTheDocument();
 });
 it('SBI Q3 uses original NIM with revision note and missing values remain masked',async()=>{
  render(<LocalBankingV3/>);fireEvent.click(screen.getByText('Banking V3 local calculation'));
  fireEvent.change(screen.getByLabelText('Bank'),{target:{value:'SBI'}});fireEvent.change(screen.getByLabelText('Quarter'),{target:{value:'Q3FY26'}});
  fireEvent.click(screen.getByRole('button',{name:'Load saved research leads'}));await run();
  expect(await screen.findByText(/SBI_Q3_NIM_1BP_FLAG/)).toHaveTextContent('2.98%');expect(screen.getByText(/Masked \(2\)/)).toHaveTextContent('ROE');
 });
 it('loads ICICI leads with BVPS masked',async()=>{
  render(<LocalBankingV3/>);fireEvent.click(screen.getByText('Banking V3 local calculation'));
  fireEvent.change(screen.getByLabelText('Bank'),{target:{value:'ICICI_Bank'}});fireEvent.click(screen.getByRole('button',{name:'Load saved research leads'}));await run();
  expect(await screen.findByText(/Provisional V3 score/)).toBeInTheDocument();expect(screen.getByText(/Masked \(1\)/)).toHaveTextContent('BVPS');
 });
 it('accepts a future-quarter label without copying old results or granting a waiver',async()=>{
  render(<LocalBankingV3/>);fireEvent.click(screen.getByText('Banking V3 local calculation'));
  fireEvent.change(screen.getByLabelText('Quarter'),{target:{value:'OTHER'}});fireEvent.change(screen.getByLabelText('Quarter identifier'),{target:{value:'Q3FY27'}});await run();
  expect(await screen.findByText(/score withheld/)).toBeInTheDocument();expect(screen.getByText(/Masked \(12\)/)).toBeInTheDocument();expect(screen.queryByText(/AU_Q3_COVERAGE_WAIVER/)).not.toBeInTheDocument();
 });
 it('unavailable coverage is withheld and no V1 result is substituted',async()=>{
  render(<LocalBankingV3/>);fireEvent.click(screen.getByText('Banking V3 local calculation'));await run();
  expect(await screen.findByText(/score withheld/)).toBeInTheDocument();expect(screen.queryByText(/Provisional V3 score/)).not.toBeInTheDocument();expect(screen.getByText(/V1 baseline:/)).toHaveTextContent('55.00');
 });
});
