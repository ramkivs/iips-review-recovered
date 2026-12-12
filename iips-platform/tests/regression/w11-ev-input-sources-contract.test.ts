/**
 * `W11-EV` — the input-source table must not drift from the engine's contract.
 *
 * `scripts/w11-ev-register-external.ts` carries its own copy of "which document kinds can carry which input".
 * It is a copy because the script is an operator front door, not part of the sealed observation path.
 * A copy is only safe if something holds it down.
 *
 * Nothing did. The comment above the table claimed *"a test pins the two lists together"* and no such test
 * existed, so the copy was free to disagree with the engine while the comment went on asserting a guarantee
 * that was false. That is worse than no comment: it tells a reader the question has been settled when nobody
 * has asked it.
 *
 * This file is that test. It pins three things:
 *
 *  1. The key set is exactly the eight required inputs. `PA-W11-VER-02` retired `demandQualityMix`, and
 *     `HOSPITALITY_REQUIRED_INPUT_FIELDS` — which the sealing path measures coverage against — has eight
 *     members. A ninth key would report `/9` and imply an input the methodology does not require.
 *
 *  2. Every accepted kind matches `FIELD_SOURCES` exactly, not as a subset. If the engine starts accepting a
 *     document kind and this table does not, the report calls a satisfied input `NO_ACCEPTED_DOCUMENT` and
 *     sends the operator looking for a document they already hold.
 *
 *  3. No field claims a kind the archive walker cannot recognise, because no folder could ever satisfy it.
 *
 * The script is a program, not a library: it parses `process.argv` and reads the archive root at import time,
 * so a test cannot import it. The table is read from source instead — a weaker check than importing a value,
 * but the one that can exist here, and strictly stronger than the absent test it replaces.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

import {
  DOCUMENT_KINDS,
  FIELD_SOURCES,
  HOSPITALITY_INPUT_FIELDS,
  HOSPITALITY_REQUIRED_INPUT_FIELDS,
  type DocumentKind,
  type HospitalityInputField,
} from '../../src/qualification/observations';

const PLATFORM = resolve(__dirname, '../..');
const SCRIPT = join(PLATFORM, 'scripts/w11-ev-register-external.ts');

/**
 * Extract the `INPUT_SOURCES` literal from the script source.
 *
 * Deliberately strict: if the declaration's shape changes, this throws rather than returning an empty table
 * that would make every assertion below vacuous. A pinning test that passes because it read nothing is the
 * same defect this file exists to correct.
 */
function readInputSources(): Readonly<Record<string, readonly string[]>> {
  const source = readFileSync(SCRIPT, 'utf8');
  const declaration = /const INPUT_SOURCES: [^=]+= Object\.freeze\(\{([\s\S]*?)\n\}\);/.exec(source);
  assert.ok(declaration, 'INPUT_SOURCES declaration not found — the parser below is out of date');

  const entries: Record<string, string[]> = {};
  const entryPattern = /^\s{2}([A-Za-z][A-Za-z0-9]*):\s*\[([^\]]*)\],\s*$/gm;
  for (const match of declaration[1]!.matchAll(entryPattern)) {
    const field = match[1]!;
    const kinds = [...match[2]!.matchAll(/'([A-Z_]+)'/g)].map((k) => k[1]!);
    assert.ok(!(field in entries), `duplicate key ${field} in INPUT_SOURCES`);
    entries[field] = kinds;
  }

  assert.ok(
    Object.keys(entries).length > 0,
    'parsed zero entries from INPUT_SOURCES — the assertions below would pass vacuously',
  );
  return entries;
}

test('W11-EV — INPUT_SOURCES covers exactly the eight required inputs and excludes the retired field', () => {
  const inputSources = readInputSources();
  const declared = Object.keys(inputSources).sort();
  const required = [...HOSPITALITY_REQUIRED_INPUT_FIELDS].sort();

  assert.deepEqual(
    declared,
    required,
    `script-only: ${declared.filter((f) => !required.includes(f as HospitalityInputField))}; ` +
      `engine-only: ${required.filter((f) => !declared.includes(f))}`,
  );

  assert.ok(
    !declared.includes('demandQualityMix'),
    'demandQualityMix is retired by PA-W11-VER-02 and must not create a ninth required input',
  );
  assert.ok(
    (HOSPITALITY_INPUT_FIELDS as readonly string[]).includes('demandQualityMix'),
    'the retired field stays in the parseable vocabulary — removing it would make a sealed v3.0.0 record unreadable',
  );
  assert.equal(required.length, 8, 'eight inputs are required under v3.1.0');
});

test('W11-EV — every accepted document kind matches FIELD_SOURCES exactly', () => {
  const inputSources = readInputSources();

  for (const field of HOSPITALITY_REQUIRED_INPUT_FIELDS) {
    const scriptKinds = inputSources[field];
    assert.ok(scriptKinds !== undefined, `${field} is required by the engine but absent from INPUT_SOURCES`);
    const governing = FIELD_SOURCES[field];

    assert.deepEqual(
      [...scriptKinds].sort(),
      [...governing].sort(),
      `${field}: script-only ${scriptKinds.filter((k) => !governing.includes(k as DocumentKind))}; ` +
        `engine-only ${governing.filter((k) => !scriptKinds.includes(k))}`,
    );
  }
});

test('W11-EV — no field accepts a document kind the archive walker cannot recognise', () => {
  const recognised = new Set<string>(DOCUMENT_KINDS);
  for (const [field, kinds] of Object.entries(readInputSources())) {
    for (const kind of kinds) {
      assert.ok(
        recognised.has(kind),
        `${field} accepts ${kind}, not a governed document kind — no folder could ever satisfy it`,
      );
    }
  }
});

test('W11-EV — the retired field remains sourceable, so its absence from coverage is a decision not an oversight', () => {
  // If demandQualityMix had no sources at all, dropping it from coverage would be trivially correct. It has
  // sources; it is simply no longer required. Recording that here stops a future reader mistaking its absence
  // from INPUT_SOURCES for an omission.
  assert.deepEqual([...FIELD_SOURCES.demandQualityMix].sort(), ['ANNUAL_REPORT', 'SEGMENT_NOTE']);
  assert.ok(!(HOSPITALITY_REQUIRED_INPUT_FIELDS as readonly string[]).includes('demandQualityMix'));
});
