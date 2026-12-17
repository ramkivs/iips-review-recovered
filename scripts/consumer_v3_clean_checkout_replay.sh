#!/usr/bin/env bash
# Independent index + worktree rooted in a temporary directory; never changes the session branch or index.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
COMMIT=ec76ff6989f5db12bdb497f8aaa49e5230c91fbf
DATA="$ROOT/docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json"
[[ "$(sha256sum "$DATA" | cut -d' ' -f1)" == c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703 ]]
D=$(mktemp -d);trap 'rm -rf "$D"' EXIT;mkdir "$D/tree"
G=(git --git-dir="$ROOT/.git" --work-tree="$D/tree")
GIT_INDEX_FILE="$D/index" "${G[@]}" read-tree --reset -u "$COMMIT"
GIT_INDEX_FILE="$D/index" "${G[@]}" diff-files --quiet
cp "$DATA" "$D/dataset.json"
cat > "$D/replay.ts" <<'TS'
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ConsumerScoreEngineV3} from './tree/iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from './tree/iips-platform/src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
const dir=__dirname+'/tree/';const data=JSON.parse(readFileSync(__dirname+'/dataset.json','utf8'));
const manifest=JSON.parse(readFileSync(dir+'docs/integration/artifacts/w11-dl-2026-12-07/v3-a13-pin-manifest-rev3.json','utf8'));
const path='iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json';
const sha=(x:Buffer|string)=>createHash('sha256').update(x).digest('hex');
const hash=sha(readFileSync(dir+path));if(manifest.entries.find((x:any)=>x.path===path)?.sha256!==hash)throw Error('manifest hash mismatch');
const source=readFileSync(dir+'iips-platform/scripts/lib/w11dcEvidence.ts','utf8');
const m=source.match(/const CONSUMER_BASE: ConsumerInput = \{([\s\S]*?)\n\};/);if(!m)throw Error('base fixture absent');
const props=Object.fromEntries(m[1].split('\n').map((l:string)=>l.trim()).filter(Boolean).map((l:string)=>{const z=l.match(/^([A-Za-z]+):\s*('[^']*'|-?[\d.]+),?$/);if(!z)throw Error('unexpected fixture syntax '+l);return [z[1],z[2].startsWith("'")?z[2].slice(1,-1):Number(z[2])];}));
const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
const records=[{recordId:'PUBLISHED_CONSUMER_BASE',input:props},...data.candidate.observations.map((r:any)=>({recordId:r.recordId,recorded:r.composite,input:{segment:r.segment,businessModel:r.businessModel,...r.metrics}}))];
const output=records.map((r:any)=>{const s=engine.score(r.input as any);if(![s.composite,...Object.values(s.pillars)].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100))throw Error('range check '+r.recordId);return {recordId:r.recordId,recorded:r.recorded??null,result:s,match:r.recorded===undefined?null:r.recorded===s.composite};});
console.log(JSON.stringify({schema:'consumer-v3-clean-candidate-replay/1',candidateCommit:'ec76ff6989f5db12bdb497f8aaa49e5230c91fbf',datasetSha256:'c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703',candidateCalibrationSha256:hash,manifestMatch:true,baseFixtureSource:'frozen candidate iips-platform/scripts/lib/w11dcEvidence.ts',environment:'complete git read-tree of frozen commit with separate temporary index; shared installed tsx runtime',output},null,2));
TS
"$ROOT/iips-platform/node_modules/.bin/tsx" "$D/replay.ts" > "$D/run1"
"$ROOT/iips-platform/node_modules/.bin/tsx" "$D/replay.ts" > "$D/run2"
cmp "$D/run1" "$D/run2"
GIT_INDEX_FILE="$D/index" "${G[@]}" diff-files --quiet
cat "$D/run1"
