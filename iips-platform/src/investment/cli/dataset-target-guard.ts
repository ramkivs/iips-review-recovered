/**
 * Shared target guard for the investment dataset verifier and publisher.
 *
 * The protected-store boundary is derived only from the configured
 * `IIPS_G3_DATABASE_PATH`: its containing directory is protected. No directory-name
 * blacklist (such as `/iips/`) is used, and this module does not stat, open, or read
 * either path. Both paths are normalized lexically before comparison so Windows
 * paths are compared case-insensitively and consistently in cross-platform tests.
 */
import { posix, win32 } from 'node:path';

import { FUNDAMENTALS_BOUNDARY } from '../port/fundamentalsReadPort';

export const PROTECTED_STORE_PATH_ENV = 'IIPS_G3_DATABASE_PATH';

export interface DatasetTargetGuardOptions {
  /** The installer also keeps its existing identity-tree exclusion. */
  readonly protectIdentity?: boolean;
}

type PathFlavor = 'posix' | 'win32';

interface NormalizedPath {
  readonly flavor: PathFlavor;
  readonly value: string;
  readonly key: string;
  readonly segments: readonly string[];
}

function absoluteFlavor(value: string): PathFlavor | null {
  // Device/extended-length namespace paths have aliases that are not comparable to ordinary drive paths.
  if (/^(?:\\\\[?.]\\|\/\/[?.]\/)/.test(value)) return null;
  if (/^[A-Za-z]:[\\/]/.test(value)
    || /^\\\\[^\\]+\\[^\\]+/.test(value)
    || /^\/\/[^/]+\/[^/]+/.test(value)) {
    return 'win32';
  }
  if (posix.isAbsolute(value)) return 'posix';
  return null;
}

function normalize(value: string, flavor: PathFlavor, allowRelative: boolean): NormalizedPath | null {
  if (value.includes('\0')) return null;

  const detected = absoluteFlavor(value);
  if (detected !== null && detected !== flavor) return null;
  if (detected === null && (/^[A-Za-z]:/.test(value) || value.startsWith('\\'))) return null;
  if (detected === null && !allowRelative) return null;

  const api = flavor === 'win32' ? win32 : posix;
  const normalizedValue = api.resolve(value);
  const key = flavor === 'win32' ? normalizedValue.toLowerCase() : normalizedValue;
  return {
    flavor,
    value: normalizedValue,
    key,
    segments: normalizedValue.split(/[\\/]+/).filter((segment) => segment.length > 0),
  };
}

function configuredProtectedDirectory(raw: string | undefined):
  | { readonly path: NormalizedPath; readonly error: null }
  | { readonly path: null; readonly error: string } {
  if (raw === undefined || raw.trim().length === 0) {
    return { path: null, error: `refusing a target because ${PROTECTED_STORE_PATH_ENV} is not configured` };
  }
  if (raw !== raw.trim() || /[\\/]$/.test(raw)) {
    return {
      path: null,
      error: `refusing a target because ${PROTECTED_STORE_PATH_ENV} is not a usable absolute file path`,
    };
  }

  const flavor = absoluteFlavor(raw);
  if (flavor === null) {
    return {
      path: null,
      error: `refusing a target because ${PROTECTED_STORE_PATH_ENV} is not a usable absolute file path`,
    };
  }
  const configuredFile = normalize(raw, flavor, false);
  if (configuredFile === null) {
    return {
      path: null,
      error: `refusing a target because ${PROTECTED_STORE_PATH_ENV} is not a usable absolute file path`,
    };
  }

  const api = flavor === 'win32' ? win32 : posix;
  const leaf = api.basename(configuredFile.value);
  const parent = api.dirname(configuredFile.value);
  if (leaf.length === 0 || parent === configuredFile.value) {
    return {
      path: null,
      error: `refusing a target because ${PROTECTED_STORE_PATH_ENV} does not name a usable file path`,
    };
  }

  const directoryValue = parent;
  const key = flavor === 'win32' ? directoryValue.toLowerCase() : directoryValue;
  return {
    path: {
      flavor,
      value: directoryValue,
      key,
      segments: directoryValue.split(/[\\/]+/).filter((segment) => segment.length > 0),
    },
    error: null,
  };
}

function isSameOrDescendant(parent: NormalizedPath, candidate: NormalizedPath): boolean {
  if (parent.flavor !== candidate.flavor) return false;
  if (parent.key === candidate.key) return true;
  const separator = parent.flavor === 'win32' ? '\\' : '/';
  const prefix = parent.key.endsWith(separator) ? parent.key : `${parent.key}${separator}`;
  return candidate.key.startsWith(prefix);
}

function containsIdentityDirectory(segments: readonly string[]): boolean {
  const names = segments.map((segment) => segment.toLowerCase());
  const investment = FUNDAMENTALS_BOUNDARY.defaultSubdir.toLowerCase();
  for (let index = 0; index < names.length - 1; index += 1) {
    if (names[index] === investment && names[index + 1] === 'identity') return true;
  }
  return false;
}

/**
 * Return a refusal reason, or null if the target is structurally valid and does not
 * overlap the configured protected-store directory. This is intentionally lexical:
 * it never probes the dataset or protected-store paths for existence or filesystem
 * aliases.
 */
export function datasetTargetGuard(
  targetDir: string,
  options: DatasetTargetGuardOptions = {},
): string | null {
  const configured = configuredProtectedDirectory(process.env[PROTECTED_STORE_PATH_ENV]);
  if (configured.error !== null) return configured.error;

  const targetFlavor = absoluteFlavor(targetDir);
  const target = normalize(targetDir, targetFlavor ?? (process.platform === 'win32' ? 'win32' : 'posix'), true);
  if (target === null) {
    return 'refusing a target whose path cannot be normalized safely';
  }
  if (target.flavor !== configured.path!.flavor) {
    return `refusing a target because its path cannot be compared safely with ${PROTECTED_STORE_PATH_ENV}`;
  }

  if (isSameOrDescendant(configured.path!, target) || isSameOrDescendant(target, configured.path!)) {
    return `refusing a target inside the portfolio store domain configured by ${PROTECTED_STORE_PATH_ENV}: ${targetDir}`;
  }

  const leaf = (target.segments[target.segments.length - 1] ?? '').toLowerCase();
  const parent = (target.segments[target.segments.length - 2] ?? '').toLowerCase();
  if (leaf !== FUNDAMENTALS_BOUNDARY.datasetSubdir.toLowerCase()) {
    return `refusing a target that is not a dataset directory: ${targetDir}`;
  }
  if (parent !== FUNDAMENTALS_BOUNDARY.defaultSubdir.toLowerCase()) {
    return `refusing a target outside the fundamentals boundary: expected `
      + `<dataRoot>/${FUNDAMENTALS_BOUNDARY.defaultSubdir}/${FUNDAMENTALS_BOUNDARY.datasetSubdir}, found ${targetDir}`;
  }
  if (options.protectIdentity === true && containsIdentityDirectory(target.segments)) {
    return `refusing a target inside the identity directory: ${targetDir}`;
  }
  return null;
}

/**
 * A Windows absolute path must not be fed to POSIX fs APIs (or vice versa): Node
 * would treat it as an unrelated relative filename. CLI entry points use this after
 * the lexical guard and refuse such cross-host paths before any filesystem access.
 * Relative paths remain supported and are resolved by the current host.
 */
export function isPathUsableOnCurrentHost(value: string): boolean {
  const flavor = absoluteFlavor(value);
  if (flavor === null) {
    return !/^[A-Za-z]:/.test(value)
      && !value.startsWith('\\\\')
      && (process.platform === 'win32' || !value.includes('\\'));
  }
  return flavor === (process.platform === 'win32' ? 'win32' : 'posix');
}
