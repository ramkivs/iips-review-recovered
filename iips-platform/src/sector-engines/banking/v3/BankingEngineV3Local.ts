/** Local, non-routed SectorPlugin wrapper over the provisional Banking V3 scorer. */
import type { Container } from '../../../di/Container';
import type { ExecutionRequest, ExecutionResult, PluginIdentity, PluginManifest, SectorPlugin } from '../../../plugin-loader/PluginContract';
import type { RuntimeCoordinator } from '../../../runtime/RuntimeCoordinator';
import { scoreBankingV3Local, type BankingV3Input } from './BankingV3Local';

/** This class is deliberately absent from all registry factory maps and API routing. */
export class BankingEngineV3Local implements SectorPlugin {
  readonly identity: PluginIdentity = {engineId:'sector.banking',sectorFamily:'Banking',engineVersion:'RESEARCH_V02_PROVISIONAL',secVersion:'1.0',semcVersion:'1.0'};
  readonly manifest: PluginManifest = {engineId:'sector.banking',sectorFamily:'Banking',engineVersion:'RESEARCH_V02_PROVISIONAL',capabilities:['metrics','scoring','calibration'],compatibility:{framework:'1.0',methodology:'IES-006 V3 provisional research only'}};
  private runtime!: RuntimeCoordinator;
  onDiscover(): void { /* no-op */ }
  onRegister(_ctx: Container): boolean { return true; }
  onInitialize(ctx: Container): void { this.runtime=ctx.resolve<RuntimeCoordinator>('runtimeCoordinator'); }
  execute(_ctx: Container, request: ExecutionRequest): ExecutionResult {
    const input=request.inputs as unknown as BankingV3Input;
    const result=scoreBankingV3Local(input);
    if (result.state==='WITHHELD') return {state:'FAILED',metadata:{reason:'PROVISIONAL_COVERAGE_WITHHELD',...result}};
    const metrics=Object.fromEntries(Object.entries(input.values).filter((item):item is [string,number]=>typeof item[1]==='number'));
    const scores: Record<string,number>={composite:result.composite!};
    for (const [key,value] of Object.entries(result.pillars)) if (value!==null) scores[key]=value;
    const snapshot=this.runtime.recordSnapshot(this.identity.engineId,metrics,scores,'DRAFT_UNVERIFIED',request.requestId);
    return {state:'COMPLETED',snapshotRef:snapshot.snapshotId,metadata:{...result,verdict:'DRAFT_UNVERIFIED',calibrationVersion:'RESEARCH_V02_PROVISIONAL'}};
  }
  onComplete(): void { /* no-op */ }
}
