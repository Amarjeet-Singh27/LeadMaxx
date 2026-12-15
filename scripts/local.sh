#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export PATH="$PWD/.local:$PWD/node_modules/.bin:$PATH"
if ! command -v node >/dev/null; then
 export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
fi
[ -f .env ] || node scripts/init.mjs
[ -d node_modules ] || npm ci
pids=""
trap 'for p in $pids; do kill "$p" 2>/dev/null || true; done' EXIT
if ! node -e "require('net').connect(55432,'127.0.0.1').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))"; then
 mkdir -p .local
 node scripts/postgres.mjs >.local/pg.log 2>&1 &
 pg=$!
 pids="$pg"
 for n in $(seq 1 60); do
  grep -q '^Ready' .local/pg.log && break
  sleep 1
 done
fi
npm run generate
npm run db
npm run seed
tsx backend/src/server.ts &
pids="$pids $!"
tsx mcp-server/src/server.ts &
pids="$pids $!"
vite frontend --port 5173 --strictPort
