import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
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
 it('shows both separate snapshots with ICICI caveats, refusing inactive, missing and conflicting identifiers without network or mutation',()=>{
  const fetch=vi.spyOn(globalThis,'fetch');
  const icici=Object.freeze({...base,symbol:'ICICIBANK',isin:'INE090A01021'});
  const holdings=Object.freeze([Object.freeze({...base}),icici,
   Object.freeze({...icici,symbol:'INACTIVE ICICI',active:false}),
   Object.freeze({...icici,symbol:'MISSING',isin:undefined}),
   Object.freeze({...icici,symbol:'CONFLICT',securityIdentity:identity('INE040A01034')}),
   Object.freeze({...icici,symbol:'NESTED',isin:undefined,securityIdentity:identity('ine090a01021')}),
   Object.freeze({...icici,symbol:'BAD NESTED',securityIdentity:{...identity(''),isin:''}})]);
  render(<PersonalLocalBankingAssessment enabled holdings={holdings}/>);
  const rows=within(screen.getByRole('table',{name:'Local banking assessment screener'})).getAllByRole('row').slice(1);
  expect(rows[0]).toHaveTextContent('69.6 / 100');expect(rows[1]).toHaveTextContent('74.8 / 100');
  [2,3,4,6].forEach(i=>expect(rows[i]).toHaveTextContent('Unavailable'));
  expect(rows[5]).toHaveTextContent('74.8 / 100');
  expect(screen.getByText(/NIM denominator is user-attested/)).toHaveTextContent('ROE annualisation convention is unconfirmed');
  expect(screen.getByText(/NIM denominator is user-attested/)).toHaveTextContent('Customer-assets NPA ratios limit peer comparability');
  expect(screen.getByText(/Quarterly thresholds are unvalidated/)).toHaveTextContent('neutral 50');
  const hdfcTable=within(screen.getByRole('table',{name:'HDFC hypothetical band sensitivity',hidden:true}));
  expect(Array.from(hdfcTable.getByRole('row',{name:/ROA/}).querySelectorAll('td'),cell=>cell.textContent)).toEqual(['1.78','75','1.8','69.6 / 69.6 / 70.8']);
  const iciciTable=within(screen.getByRole('table',{name:'ICICI hypothetical band sensitivity',hidden:true}));
  expect(Array.from(iciciTable.getByRole('row',{name:/NIM/}).querySelectorAll('td'),cell=>cell.textContent)).toEqual(['4.18','85','4','73.9 / 74.8 / 74.8']);
  expect(fetch).not.toHaveBeenCalled();fetch.mockRestore();
 });
 it('shows the independent quarter review without matching holdings, scores, mutation or requests',()=>{
  const fetch=vi.spyOn(globalThis,'fetch');
  const holdings=Object.freeze([Object.freeze({...base,isin:'INE009A01021'})]);
  render(<PersonalLocalBankingAssessment enabled holdings={holdings}/>);
  const summary=screen.getByText('Independent Q1–Q2 reported-ratio review');
  expect(summary.closest('details')).not.toHaveAttribute('open');
  fireEvent.click(summary);
  expect(summary.closest('details')).toHaveAttribute('open');
  expect(screen.getByText(/does not establish historical holdings or identity/)).toHaveTextContent('not a Q1 score');
  expect(screen.getByText(/working historical review cutoff/)).toHaveTextContent('12 September 2026');
  const hdfc=within(screen.getByRole('table',{name:'HDFC historical reported-ratio review',hidden:true}));
  const icici=within(screen.getByRole('table',{name:'ICICI historical reported-ratio review',hidden:true}));
  expect(Array.from(hdfc.getByRole('row',{name:/ROA/}).querySelectorAll('td'),cell=>cell.textContent).slice(0,3)).toEqual(['1.85','1.78','-0.07']);
  expect(Array.from(icici.getByRole('row',{name:/CASA/}).querySelectorAll('td'),cell=>cell.textContent).slice(0,3)).toEqual(['39.5','36.1','-3.4']);
  expect(icici.getByRole('row',{name:/NIM/})).toHaveTextContent('Q1 denominator unverified');
  expect(screen.getByText(/Q2's refund benefit was described as negligible/)).toHaveTextContent('not an exact adjusted change');
  expect(screen.queryByText(/69.6 \/ 100/)).not.toBeInTheDocument();
  expect(screen.queryByText(/74.8 \/ 100/)).not.toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();fetch.mockRestore();
 });
 it('supports nested ISIN, updates when the selected portfolio changes, and never fetches',()=>{
  const fetch=vi.spyOn(globalThis,'fetch');
  const {rerender}=render(<PersonalLocalBankingAssessment enabled holdings={[{...base,isin:undefined,securityIdentity:identity('INE040A01034')}]}/>);
  expect(screen.getByText(/69.6 \/ 100/)).toBeInTheDocument();
  rerender(<PersonalLocalBankingAssessment enabled holdings={[{...base,isin:'INE009A01021'}]}/>);
  expect(screen.queryByText(/69.6 \/ 100/)).not.toBeInTheDocument();expect(fetch).not.toHaveBeenCalled();fetch.mockRestore();
 });
});
