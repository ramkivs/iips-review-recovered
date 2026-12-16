import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {inventoryPnlTerms} from './consumer-pnl-input-inventory';
const source={periodEnd:'2025-03-31',sha256:'a'.repeat(64),pdfPage:4,values:{revenue:100,pbt:20,financeCosts:2,depreciationAndAmortisation:3}};
const observations=[{recordId:'a',issuer:'ISSUER',base:'a'}, {recordId:'b',issuer:'ISSUER',base:'b'}];
const base=(id:string)=>({recordId:id,seal:{recordDigest:id},gateCounted:false,sources:[structuredClone(source)]});
test('counts record occurrences separately from unique fields, never counts derived values as raw terms',()=>{
 const b=base('b');(b.sources[0].values as any).ebitda=25;
 const result=inventoryPnlTerms(observations,new Map([['a',base('a')],['b',b]]),['a']);
 assert.equal(result.occurrences,8);assert.equal(result.selectedOccurrences,4);assert.equal(result.distinctIssuerPeriodFields,4);assert.equal(result.selectedDistinctIssuerPeriodFields,4);assert.equal(result.conflictingDistinctFields.length,0);
 b.sources[0].values.pbt=21;assert.equal(inventoryPnlTerms(observations,new Map([['a',base('a')],['b',b]]),['a']).conflictingDistinctFields.length,1);
});
test('refuses missing terms, duplicate aliases, invalid locator and bad sample',()=>{
 const b=base('a');delete (b.sources[0].values as any).pbt;
 assert.throws(()=>inventoryPnlTerms([observations[0]],new Map([['a',b]]),['a']),/Missing P&L/);
 const c=base('a');(c.sources[0].values as any).PROFIT_BEFORE_TAX=20;assert.throws(()=>inventoryPnlTerms([observations[0]],new Map([['a',c]]),['a']),/Invalid field/);
 const d=base('a');d.sources[0].sha256='prefix'+'a'.repeat(64);assert.throws(()=>inventoryPnlTerms([observations[0]],new Map([['a',d]]),['a']),/Invalid source/);
 assert.throws(()=>inventoryPnlTerms([observations[0]],new Map([['a',base('a')]]),['bad']),/Invalid proposed sample/);
});
