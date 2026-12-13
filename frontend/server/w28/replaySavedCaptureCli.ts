#!/usr/bin/env tsx
/** Reads two explicit local files. Never performs IPC or creates output files. */
import { readFileSync, statSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { loadRegistrySnapshotFromFile } from './registrySnapshot';
import { replaySavedCapture, verifyCaptureSummary } from './replaySavedCapture';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length !== 6 || args[0] !== '--capture' || args[2] !== '--summary' || args[4] !== '--manifest' ||
      !isAbsolute(args[1]) || !isAbsolute(args[3]) || !isAbsolute(args[5])) throw new Error('INVALID_ARGUMENTS');
  // Refuse unreasonably large owner files before parsing. No path is logged.
  const captureStat = statSync(args[1]); const summaryStat = statSync(args[3]);
  if (!captureStat.isFile() || captureStat.size < 1 || captureStat.size > 16 * 1024 * 1024 ||
      !summaryStat.isFile() || summaryStat.size < 1 || summaryStat.size > 1024 * 1024) throw new Error('INVALID_CAPTURE');
  const registry = loadRegistrySnapshotFromFile(args[5]);
  const bytes = readFileSync(args[1]);
  if (bytes.length > 16 * 1024 * 1024) throw new Error('INVALID_CAPTURE');
  const capture: unknown = JSON.parse(bytes.toString('utf8'));
  const summary: unknown = JSON.parse(readFileSync(args[3], 'utf8'));
  verifyCaptureSummary(bytes, capture, summary);
  const report = await replaySavedCapture(capture, registry);
  console.log(JSON.stringify(report, null, 2));
}
main().catch(() => {
  // Never print exceptions: paths and invalid input may contain private data.
  console.error('Offline comparison failed: inputs were unreadable, invalid, inconsistent, or not the pinned manifest. No comparison was produced.');
  process.exitCode = 2;
});
