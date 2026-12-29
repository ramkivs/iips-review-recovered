import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { LocalBankingV3 } from './LocalBankingV3';

describe('local Banking V3 integration',()=>{
 it('loads and calculates HDFC without network or routing and shows basis and calibration',()=>{
  const fetch=vi.spyOn(globalThis,'fetch');render(<LocalBankingV3/>);
  fireEvent.click(screen.getByText('Banking V3 local calculation'));
  fireEvent.click(screen.getByRole('button',{name:'Load saved research leads'}));
  fireEvent.click(screen.getByRole('button',{name:'Calculate Banking V3 locally'}));
  expect(screen.getByText(/Provisional V3 score/)).toBeInTheDocument();
  expect(screen.getByText(/DRAFT_UNVERIFIED/)).toHaveTextContent('routing disabled');
  expect(screen.getByText(/HDFC_NIM_DENOMINATOR_NOTE/)).toBeInTheDocument();
  expect(within(screen.getByRole('table',{name:'Banking V3 local pillars'})).getByRole('row',{name:/valuation/})).toHaveTextContent('Not scored');
  expect(fetch).not.toHaveBeenCalled();fetch.mockRestore();
 });
 it('AU Q3 waiver and masked cells are shown, then bank change clears old inputs',()=>{
  render(<LocalBankingV3/>);fireEvent.click(screen.getByText('Banking V3 local calculation'));
  fireEvent.change(screen.getByLabelText('Bank'),{target:{value:'AU_SFB'}});fireEvent.change(screen.getByLabelText('Quarter'),{target:{value:'Q3FY26'}});
  fireEvent.click(screen.getByRole('button',{name:'Load saved research leads'}));fireEvent.click(screen.getByRole('button',{name:'Calculate Banking V3 locally'}));
  expect(screen.getByText(/AU_Q3_COVERAGE_WAIVER/)).toBeInTheDocument();expect(screen.getByText(/Masked \(2\)/)).toHaveTextContent('CASA');
  fireEvent.change(screen.getByLabelText('Bank'),{target:{value:'SBI'}});expect(screen.getByLabelText('ROA (%)')).toHaveValue(null);expect(screen.queryByText(/Provisional V3 score/)).not.toBeInTheDocument();
 });
 it('SBI Q3 uses original NIM with revision note and missing values remain masked',()=>{
  render(<LocalBankingV3/>);fireEvent.click(screen.getByText('Banking V3 local calculation'));
  fireEvent.change(screen.getByLabelText('Bank'),{target:{value:'SBI'}});fireEvent.change(screen.getByLabelText('Quarter'),{target:{value:'Q3FY26'}});
  fireEvent.click(screen.getByRole('button',{name:'Load saved research leads'}));fireEvent.click(screen.getByRole('button',{name:'Calculate Banking V3 locally'}));
  expect(screen.getByText(/SBI_Q3_NIM_1BP_FLAG/)).toHaveTextContent('2.98%');expect(screen.getByText(/Masked \(2\)/)).toHaveTextContent('ROE');
 });
 it('loads ICICI leads with BVPS masked',()=>{
  render(<LocalBankingV3/>);fireEvent.click(screen.getByText('Banking V3 local calculation'));
  fireEvent.change(screen.getByLabelText('Bank'),{target:{value:'ICICI_Bank'}});
  fireEvent.click(screen.getByRole('button',{name:'Load saved research leads'}));fireEvent.click(screen.getByRole('button',{name:'Calculate Banking V3 locally'}));
  expect(screen.getByText(/Provisional V3 score/)).toBeInTheDocument();expect(screen.getByText(/Masked \(1\)/)).toHaveTextContent('BVPS');
 });
 it('unavailable coverage is withheld and no V1 result is substituted',()=>{
  render(<LocalBankingV3/>);fireEvent.click(screen.getByText('Banking V3 local calculation'));fireEvent.click(screen.getByRole('button',{name:'Calculate Banking V3 locally'}));
  expect(screen.getByText(/score withheld/)).toBeInTheDocument();expect(screen.queryByText(/Provisional V3 score/)).not.toBeInTheDocument();
 });
});
