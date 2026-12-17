#!/usr/bin/env bash
# Fresh npm install and isolated index; replay frozen real records only.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
COMMIT=ec76ff6989f5db12bdb497f8aaa49e5230c91fbf
DATA="$ROOT/docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json"
[[ "$(sha256sum "$DATA" | cut -d' ' -f1)" == c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703 ]]
D=$(mktemp -d); trap 'rm -rf "$D"' EXIT; mkdir "$D/tree" "$D/runtime"
cp "$ROOT/iips-platform/package.json" "$ROOT/iips-platform/package-lock.json" "$D/runtime/"
(cd "$D/runtime" && npm ci --no-audit --no-fund >&2)
G=(git --git-dir="$ROOT/.git" --work-tree="$D/tree")
GIT_INDEX_FILE="$D/index" "${G[@]}" read-tree --reset -u "$COMMIT"
GIT_INDEX_FILE="$D/index" "${G[@]}" diff-files --quiet
cp "$DATA" "$D/dataset.json"
cat > "$D/replay.ts" <<'TS'
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ConsumerScoreEngineV3} from './tree/iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from './tree/iips-platform/src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
const dir=__dirname+'/tree/',data=JSON.parse(readFileSync(__dirname+'/dataset.json','utf8'));
const manifest=JSON.parse(readFileSync(dir+'docs/integration/artifacts/w11-dl-2026-12-07/v3-a13-pin-manifest-rev3.json','utf8'));
const path='iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json';
const hash=createHash('sha256').update(readFileSync(dir+path)).digest('hex');
if(manifest.entries.find((x:any)=>x.path===path)?.sha256!==hash)throw Error('manifest mismatch');
const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
const rows=data.candidate.observations.map((r:any)=>{
 if(Object.hasOwn(r.metrics,'brandLoyalty')||Object.hasOwn(r.metrics,'fcfYield'))throw Error('prohibited field present');
 const result=engine.score({segment:r.segment,businessModel:r.businessModel,...r.metrics} as any);
 if(![result.composite,...Object.values(result.pillars)].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100))throw Error('invalid score');
 return {recordId:r.recordId,recorded:r.composite,result,match:r.composite===result.composite};
});
if(rows.length!==14||rows.some((x:any)=>!x.match))throw Error('candidate mismatch');
console.log(JSON.stringify({schema:'consumer-v13-clean-candidate/1',candidateCommit:'ec76ff6989f5db12bdb497f8aaa49e5230c91fbf',datasetSha256:'c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703',candidateCalibrationSha256:hash,manifestMatch:true,environment:'isolated candidate checkout/index; fresh npm ci of current workspace lockfile, not candidate lockfile',rows},null,2));
TS
"$D/runtime/node_modules/.bin/tsx" "$D/replay.ts" > "$D/run1"
"$D/runtime/node_modules/.bin/tsx" "$D/replay.ts" > "$D/run2"
cmp "$D/run1" "$D/run2"
GIT_INDEX_FILE="$D/index" "${G[@]}" diff-files --quiet
cat "$D/run1"
