/** Opt-in owner-locked V3 host; V1 and the historical research host remain separate. */
import type { Container } from '../../../di/Container';
import type { ExecutionRequest, ExecutionResult, PluginIdentity, PluginManifest, SectorPlugin } from '../../../plugin-loader/PluginContract';
import type { RuntimeCoordinator } from '../../../runtime/RuntimeCoordinator';
import { scoreBankingOwnerLocked, type BankingOwnerLockedInput } from './BankingV3OwnerLocked';

export class BankingEngineV3OwnerLocked implements SectorPlugin {
  readonly identity: PluginIdentity = {engineId:'sector.banking', sectorFamily:'Banking', engineVersion:'3.0.0', secVersion:'1.0', semcVersion:'1.0'};
  readonly manifest: PluginManifest = {engineId:'sector.banking', sectorFamily:'Banking', engineVersion:'3.0.0', capabilities:['metrics','scoring','calibration'], compatibility:{framework:'1.0', methodology:'OWNER_LOCKED_V3'}};
  private runtime!: RuntimeCoordinator;
  onDiscover(): void {}
  onRegister(_ctx: Container): boolean { return true; }
  onInitialize(ctx: Container): void { this.runtime = ctx.resolve<RuntimeCoordinator>('runtimeCoordinator'); }
  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    if (typeof request.inputs.bankingV3Evidence !== 'string') throw new Error('Banking V3 evidence envelope is required; V1 is never substituted');
    const input = JSON.parse(request.inputs.bankingV3Evidence) as BankingOwnerLockedInput;
    if (!Array.isArray(input?.sourceCaptures) || input.sourceCaptures.length === 0) throw new Error('Banking V3 source capture is required');
    const result = scoreBankingOwnerLocked(input);
    if (result.state !== 'COMPLETED' || result.composite === null) return {state:'FAILED', metadata:{reason:'BANKING_V3_COVERAGE_WITHHELD', ...result}};
    const metrics = Object.fromEntries(Object.entries(input.values).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isFinite(entry[1])));
    const scores: Record<string,number> = {composite:result.composite};
    for (const [key, value] of Object.entries(result.pillars)) if (value !== null) scores[key] = value;
    const snapshot = this.runtime.recordSnapshot(this.identity.engineId, metrics, scores, 'OWNER_LOCKED_V3', request.requestId, {...request.inputs});
    return {state:'COMPLETED', snapshotRef:snapshot.snapshotId, metadata:{...result, verdict:'OWNER_LOCKED_V3', warnings:result.caveats, bankingV3:result}};
  }
  onComplete(): void {}
}
