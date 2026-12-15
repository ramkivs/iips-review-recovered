import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(resolve(__dirname, '../../../tools/windows/market-open-2026-12-13/20-MARKET-OPEN-2026-12-13-ROUNDS.ps1'), 'utf8');

describe('W20 rounds PowerShell native probe arguments', () => {
  it.each(['js', 'bjs'])('%s uses JavaScript single quotes, not Windows-stripped double quotes', (name) => {
    const line = source.split(/\r?\n/).find((value) => value.trimStart().startsWith(`$${name} = `));
    expect(line).toBeDefined();
    expect(line).toMatch(/= "[^"]+"$/);
    expect(line).toContain("require('./server/");
  });
});
