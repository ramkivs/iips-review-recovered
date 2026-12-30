import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBankingV3Q2Args } from '../../src/investment/cli/publish-banking-v3-q2';

test('Banking Q2 CLI defaults to dry-run and rejects ambiguous modes', () => {
  const args=['--dataset-dir','dataset','--delta','banking-v3-q2fy27-delta.json','--authorization-record','record.md','--as-of','2026-12-13'];
  assert.equal(parseBankingV3Q2Args(args).execute,false);
  assert.equal(parseBankingV3Q2Args([...args,'--execute']).execute,true);
  assert.equal(parseBankingV3Q2Args([...args,'--dry-run','--allow-masked-sbi-npa']).allowMaskedSbiNpa,true);
  assert.throws(()=>parseBankingV3Q2Args([...args,'--allow-masked-sbi-npa','--allow-masked-sbi-npa']),/Repeated/);
  assert.throws(()=>parseBankingV3Q2Args([...args,'--execute','--dry-run']),/at most one/);
  assert.throws(()=>parseBankingV3Q2Args([...args,'--execute','--execute']),/at most one/);
  assert.throws(()=>parseBankingV3Q2Args(args.slice(0,-2)),/--as-of is required/);
});
