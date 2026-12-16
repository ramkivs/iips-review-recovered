/** Regression tests for the CLI dataset-target guard. These tests are path-only: they never stat or open the
 * Windows drive paths used to prove that a configured store on C: does not blanket-refuse the intended H: root.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  datasetTargetGuard,
  PROTECTED_STORE_PATH_ENV,
} from '../../src/investment/cli/dataset-target-guard';

function withProtectedStore(path: string | undefined, body: () => void): void {
  const previous = process.env[PROTECTED_STORE_PATH_ENV];
  if (path === undefined) delete process.env[PROTECTED_STORE_PATH_ENV];
  else process.env[PROTECTED_STORE_PATH_ENV] = path;
  try {
    body();
  } finally {
    if (previous === undefined) delete process.env[PROTECTED_STORE_PATH_ENV];
    else process.env[PROTECTED_STORE_PATH_ENV] = previous;
  }
}

describe('investment dataset target guard — configured protected-store boundary', () => {
  test('fails closed when IIPS_G3_DATABASE_PATH is missing, relative, malformed, or not a file path', () => {
    const target = join(tmpdir(), 'runtime-data', 'investment', 'dataset');
    for (const protectedPath of [undefined, '', '   ', 'relative/user-portfolio.sqlite', 'C:relative.sqlite', '/', 'C:\\']) {
      withProtectedStore(protectedPath, () => {
        const refusal = datasetTargetGuard(target);
        assert.notEqual(refusal, null, JSON.stringify(protectedPath));
        assert.match(refusal!, /IIPS_G3_DATABASE_PATH/);
      });
    }
  });

  test('the configured C: store protects its own directory without blocking the intended H: dataset path', () => {
    withProtectedStore('C:\\iips-data\\iips\\user-portfolio.sqlite', () => {
      const protectedTarget = 'c:\\IIPS-DATA\\IIPS\\investment\\dataset';
      const refusal = datasetTargetGuard(protectedTarget);
      assert.match(refusal ?? '', /refusing a target inside the portfolio store domain/);
      assert.match(refusal ?? '', /IIPS_G3_DATABASE_PATH/);

      const intendedHRoot = 'H:\\IIPS\\runtime\\iips-data\\investment\\dataset';
      assert.equal(
        datasetTargetGuard(intendedHRoot),
        null,
        'an IIPS-named path segment is not itself the protected boundary',
      );
    });
  });

  test('a POSIX target with an `iips` segment is allowed outside the configured store directory', () => {
    const protectedStore = join(tmpdir(), 'separate-protected-store', 'user-portfolio.sqlite');
    const target = join(tmpdir(), 'iips', 'runtime-data', 'investment', 'dataset');
    withProtectedStore(protectedStore, () => {
      assert.equal(datasetTargetGuard(target), null);
    });
  });

  test('structural dataset-directory requirements remain in force', () => {
    const protectedStore = join(tmpdir(), 'guard-store', 'user-portfolio.sqlite');
    withProtectedStore(protectedStore, () => {
      assert.match(
        datasetTargetGuard(join(tmpdir(), 'investment', 'dataset-copy')) ?? '',
        /not a dataset directory/,
      );
      assert.match(
        datasetTargetGuard(join(tmpdir(), 'archive', 'dataset')) ?? '',
        /outside the fundamentals boundary/,
      );
    });
  });
});
