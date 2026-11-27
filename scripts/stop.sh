#!/usr/bin/env bash
# Stop and remove the Petal container. For development and testing this also removes the
# "petal-data" volume, so the next start is a clean slate. Keep it with KEEP_DATA=1.
set -euo pipefail
if docker ps -a --format '{{.Names}}' | grep -qx petal; then
  docker rm -f petal >/dev/null && echo "Petal stopped."
else
  echo "Petal isn't running."
fi
if [ "${KEEP_DATA:-0}" != "1" ]; then
  docker volume rm -f petal-data >/dev/null 2>&1 && echo "Data reset (petal-data removed; KEEP_DATA=1 keeps it)."
fi
