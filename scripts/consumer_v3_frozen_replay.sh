#!/usr/bin/env bash
# Replays source files from the gate's frozen commit without a branch checkout or state mutation.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
COMMIT=ec76ff6989f5db12bdb497f8aaa49e5230c91fbf
DATA="$ROOT/docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json"
[[ "$(sha256sum "$DATA" | cut -d' ' -f1)" == c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703 ]]
D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
# This is a clean extraction of the sources needed by this isolated scorer, not a full clean-checkout integration test.
git -C "$ROOT" archive "$COMMIT" iips-platform/src/sector-engines/consumer iips-platform/src/infrastructure/deepFreeze.ts | tar -x -C "$D"
git -C "$ROOT" show "$COMMIT":docs/integration/artifacts/w11-dl-2026-12-07/v3-a13-pin-manifest-rev3.json > "$D/manifest.json"
cp "$DATA" "$D/dataset.json"
cat > "$D/replay.ts" <<'TS'
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ConsumerScoreEngineV3} from './iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from './iips-platform/src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
const data=JSON.parse(readFileSync(__dirname+'/dataset.json','utf8'));
const manifest=JSON.parse(readFileSync(__dirname+'/manifest.json','utf8'));
const path='iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json';
const calibrationHash=createHash('sha256').update(readFileSync(__dirname+'/'+path)).digest('hex');
const pin=manifest.entries.find((e:any)=>e.path===path)?.sha256;
if(pin!==calibrationHash)throw Error('Frozen calibration manifest mismatch');
const e=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
const base={segment:'staples',businessModel:'branded',revenueGrowth:8,priceContribution:55,brandLoyalty:78,marginResilience:.7,dtcShare:12,fcfYield:3.5,innovationIntensity:4,privateLabelExposure:18,ebitdaMargin:21,debtEbitda:1.2,peRatio:42,roic:12};
const all=[{id:'PUBLISHED_CONSUMER_BASE',inputs:base},...data.candidate.observations.map((r:any)=>({id:r.recordId,inputs:{segment:r.segment,businessModel:r.businessModel,...r.metrics},recorded:r.composite}))];
const outputs=all.map((r:any)=>{const result=e.score(r.inputs);const numbers=[result.composite,...Object.values(result.pillars)];if(!numbers.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100))throw Error('Non-finite or out-of-range score '+r.id);return {id:r.id,recorded:r.recorded??null,result,match:r.recorded===undefined?null:r.recorded===result.composite};});
console.log(JSON.stringify({schema:'consumer-frozen-scorer-replay/1',candidateCommit:'ec76ff6989f5db12bdb497f8aaa49e5230c91fbf',datasetSha256:'c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703',calibrationSha256:calibrationHash,manifestPin:pin,outputs,scope:'clean git archive of scorer dependencies, not full checkout or integration environment'},null,2));
TS
"$ROOT/iips-platform/node_modules/.bin/tsx" "$D/replay.ts" > "$D/one.json"
"$ROOT/iips-platform/node_modules/.bin/tsx" "$D/replay.ts" > "$D/two.json"
cmp "$D/one.json" "$D/two.json"
cat "$D/one.json"
