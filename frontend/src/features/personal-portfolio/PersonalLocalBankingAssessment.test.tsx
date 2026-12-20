import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { UserPortfolioHolding } from '../../api/userPortfolios';
import { PersonalLocalBankingAssessment } from './PersonalLocalBankingAssessment';

const base: UserPortfolioHolding = {symbol:'HDFC',companyId:'manual',isin:'INE040A01034',active:true,quantity:1,
 averageBuyPrice:1,currentPrice:1,marketValue:1,weightPercentage:100,sourceBroker:'manual-personal',lineageDigest:'test'};
const identity=(isin:string)=>({securityId:'local',isin,series:'EQ',isinAuthority:'NON_AUTHORITATIVE' as const});
describe('personal local Banking snapshot',()=>{
 it('is absent by default and makes no requests',()=>{
  const fetch=vi.spyOn(globalThis,'fetch');const {container}=render(<PersonalLocalBankingAssessment enabled={false} holdings={[base]}/>);
  expect(container).toBeEmptyDOMElement();expect(fetch).not.toHaveBeenCalled();fetch.mockRestore();
 });
 it('shows only exact active matching ISINs; other rows are unavailable',()=>{
  render(<PersonalLocalBankingAssessment enabled holdings={[base,{...base,symbol:'OTHER',isin:'INE009A01021'},
   {...base,symbol:'INACTIVE',active:false},{...base,symbol:'CONFLICT',securityIdentity:identity('INE009A01021')},
   {...base,symbol:'SYMBOL ONLY',isin:undefined}]} />);
  const rows=within(screen.getByRole('table',{name:'Local banking assessment screener'})).getAllByRole('row').slice(1);
  expect(rows).toHaveLength(5);expect(rows[0]).toHaveTextContent('69.6 / 100');
  rows.slice(1).forEach(row=>{expect(row).toHaveTextContent('Unavailable');expect(row).not.toHaveTextContent('69.6')});
  expect(screen.getByText(/separate from W10\/W11/)).toBeInTheDocument();
  expect(screen.getByText(/Quarterly thresholds are unvalidated/)).toBeInTheDocument();
 });
 it('supports nested ISIN, updates when the selected portfolio changes, and never fetches',()=>{
  const fetch=vi.spyOn(globalThis,'fetch');
  const {rerender}=render(<PersonalLocalBankingAssessment enabled holdings={[{...base,isin:undefined,securityIdentity:identity('INE040A01034')}]}/>);
  expect(screen.getByText(/69.6 \/ 100/)).toBeInTheDocument();
  rerender(<PersonalLocalBankingAssessment enabled holdings={[{...base,isin:'INE009A01021'}]}/>);
  expect(screen.queryByText(/69.6 \/ 100/)).not.toBeInTheDocument();expect(fetch).not.toHaveBeenCalled();fetch.mockRestore();
 });
});
