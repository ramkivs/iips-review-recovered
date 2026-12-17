#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
D=$(mktemp -d);trap 'rm -rf "$D"' EXIT
COMMIT=ec76ff6989f5db12bdb497f8aaa49e5230c91fbf
git -C "$ROOT" archive "$COMMIT" iips-platform/src/sector-engines/consumer iips-platform/src/infrastructure/deepFreeze.ts | tar -x -C "$D"
mkdir -p "$D/iips-platform/scripts";cp "$ROOT/iips-platform/scripts/consumer-v3-band-partition.ts" "$D/iips-platform/scripts/consumer-v3-band-partition.ts"
"$ROOT/iips-platform/node_modules/.bin/tsx" "$D/iips-platform/scripts/consumer-v3-band-partition.ts"
