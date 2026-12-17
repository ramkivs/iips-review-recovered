#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd);D=$(mktemp -d);trap 'rm -rf "$D"' EXIT
COMMIT=2ad0ed3ac4ae540992274842515393515b224db4
git -C "$ROOT" archive "$COMMIT" iips-platform/src/sector-engines/consumer iips-platform/src/infrastructure/deepFreeze.ts iips-platform/scripts/lib/w11dcEvidence.ts | tar -x -C "$D"
cat > "$D/replay.ts" <<'TS'
import {readFileSync} from 'node:fs';
import {ConsumerScoreEngineV3} from './iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from './iips-platform/src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
const src=readFileSync(__dirname+'/iips-platform/scripts/lib/w11dcEvidence.ts','utf8');const m=src.match(/const CONSUMER_BASE: ConsumerInput = \{([\s\S]*?)\n\};/);if(!m)throw Error('base missing');
const base=Object.fromEntries(m[1].split('\n').map((x:string)=>x.trim()).filter(Boolean).map((x:string)=>{const p=x.match(/^([A-Za-z]+):\s*('[^']*'|-?[\d.]+),?$/);if(!p)throw Error('unexpected '+x);return [p[1],p[2].startsWith("'")?p[2].slice(1,-1):Number(p[2])]}));
const cal=loadConsumerCalibrationV3(),engine=new ConsumerScoreEngineV3(cal);
const rows=Object.keys(cal.segments).map(segment=>{const a=engine.score({...base,segment,peRatio:1} as any),b=engine.score({...base,segment,peRatio:40} as any);return {segment,at1:a.composite,at40:b.composite,difference:Number((a.composite-b.composite).toFixed(1)),valuationPillars:[a.pillars.valuation,b.pillars.valuation],naAt1:a.notApplicable,naAt40:b.notApplicable};});
const sparse1=engine.score({segment:'staples',businessModel:'branded',peRatio:1} as any),sparse40=engine.score({segment:'staples',businessModel:'branded',peRatio:40} as any);
console.log(JSON.stringify({schema:'consumer-cm-r2-historical-replay/1',commit:'2ad0ed3ac4ae540992274842515393515b224db4',base:'candidate parent w11dcEvidence.ts CONSUMER_BASE; actual old scorer and calibration',rows,sparseSynthetic:{at1:sparse1.composite,at40:sparse40.composite,difference:sparse1.composite-sparse40.composite,notApplicable:sparse1.notApplicable},limitation:'Both cases synthetic, not real issuer observations; full-base 3.0 is not a universal maximum under missing-input patterns.'},null,2));
TS
"$ROOT/iips-platform/node_modules/.bin/tsx" "$D/replay.ts"
