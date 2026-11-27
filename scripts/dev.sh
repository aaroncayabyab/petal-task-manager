#!/usr/bin/env bash
# Hot-reloading dev loop: FastAPI on $API_PORT (8000), Next.js on $WEB_PORT (3000). Ctrl-C stops both.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
API_PORT="${API_PORT:-8000}"

# Development and testing start from a clean slate: the local data folder (database and
# attachments) is cleared, so Petal opens at the welcome screen. KEEP_DATA=1 keeps it.
if [ "${KEEP_DATA:-0}" != "1" ] && [ -d "$ROOT/data" ]; then
  rm -rf "$ROOT/data"
  echo "Starting fresh (data/ cleared; KEEP_DATA=1 keeps it)."
fi
WEB_PORT="${WEB_PORT:-3000}"

(cd "$ROOT/backend" && PETAL_DATA_DIR="$ROOT/data" PETAL_PORT="$API_PORT" \
  PETAL_CORS_ORIGINS="http://localhost:$WEB_PORT,http://127.0.0.1:$WEB_PORT" PETAL_RELOAD=1 uv run petal) &
BACKEND=$!
trap 'kill $BACKEND 2>/dev/null' EXIT

cd "$ROOT/frontend"
[ -d node_modules ] || npm ci
NEXT_PUBLIC_API_BASE="http://127.0.0.1:$API_PORT" npx next dev --port "$WEB_PORT"
