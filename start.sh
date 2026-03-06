#!/usr/bin/env bash
# WorldView startup script
# Production mode: Express serves dist/ on port 19201 (single process)
# Dev mode fallback: Express on 19202 + Vite dev server on 19201
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

if [ -d "$DIR/dist" ]; then
  # ── Production: single Express process serves API + built frontend ──
  # Vite proxy not needed — Express serves everything on 19201
  echo "[WorldView] Production mode — serving dist/ via Express on port 19201"
  export PORT=19201
  exec node --env-file=server/.env server/index.js
else
  # ── Dev fallback: Express on 19202, Vite dev server on 19201 ──
  echo "[WorldView] Dev mode — Vite dev server + Express backend"
  PORT=19202 node --env-file=server/.env server/index.js &
  BACKEND_PID=$!
  sleep 2
  ./node_modules/.bin/vite --port 19201 --host
  kill $BACKEND_PID 2>/dev/null || true
fi
