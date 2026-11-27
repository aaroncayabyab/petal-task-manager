#!/usr/bin/env bash
# Build and run Petal in Docker at http://localhost:$PORT (default 8000).
#
# For development and testing every start is a clean slate: the "petal-data" volume is
# removed first, so Petal opens at the welcome screen with no to-dos, tasks or settings.
# Keep your data between runs with KEEP_DATA=1 scripts/start.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-8000}"
NAME=petal

command -v docker >/dev/null || { echo "Docker is required: https://docs.docker.com/get-docker/"; exit 1; }

if docker ps -a --format '{{.Names}}' | grep -qx "$NAME"; then
  echo "Replacing the existing $NAME container…"
  docker rm -f "$NAME" >/dev/null
fi
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $PORT is already in use. Free it or pick another: PORT=8080 scripts/start.sh"
  exit 1
fi

if [ "${KEEP_DATA:-0}" != "1" ]; then
  docker volume rm -f petal-data >/dev/null 2>&1 && echo "Starting fresh (petal-data reset; KEEP_DATA=1 keeps it)."
fi

docker build -t petal:latest "$ROOT"
docker run -d --name "$NAME" -p "127.0.0.1:$PORT:8000" -v petal-data:/data --restart unless-stopped petal:latest >/dev/null

printf "Starting Petal"
for _ in $(seq 1 30); do
  if curl -sf "http://localhost:$PORT/api/health" >/dev/null; then
    echo " ✿ ready at http://localhost:$PORT"
    [ "${OPEN:-1}" = "1" ] && command -v open >/dev/null && open "http://localhost:$PORT"
    exit 0
  fi
  printf "."; sleep 1
done
echo; echo "Petal didn't become healthy. Logs:"; docker logs --tail 50 "$NAME"; exit 1
