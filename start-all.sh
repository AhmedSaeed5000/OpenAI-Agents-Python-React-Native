#!/usr/bin/env bash
# CHANGED: starts the OpenAI Agents (Python) + React Native harness on its harness ports (never 3000/8000).
#   8300 Metro (doc: npx react-native start, default 8081; the device reaches it via adb reverse tcp:8081 tcp:8300)
#   8301 the quickstart's Copilot Runtime (MyCopilotApp/server.ts, doc port 8200, its own PORT override)
#   8302 page runtimes (MyCopilotApp/runtime/pages-server.ts), one per guide page with a Python agent
#   8303 Python agent server (backend/agent_server.py), every guide page's OpenAI Agents agent
#   8309 device mirror (tools/device-mirror.mjs): the emulator screen as the recorder's demo window
# NO_EMU=1 (CI: the emulator is started later by the workflow) skips every adb call.
# Keys: backend/.env and MyCopilotApp/.env (OPENAI_API_KEY), written from 4-private/.env or by ci/write-env.sh.
cd "$(dirname "$0")"
mkdir -p logs
APP=MyCopilotApp
if [ -z "${NO_EMU:-}" ] && command -v adb >/dev/null 2>&1; then
  adb reverse tcp:8081 tcp:8300 || echo "adb reverse failed: is the emulator running?"
fi
(cd backend && uv run --env-file .env uvicorn agent_server:app --host 0.0.0.0 --port 8303 > ../logs/agents-8303.log 2>&1) &
# Doc: export OPENAI_API_KEY=sk-... ; npx tsx server.ts
(cd "$APP" && set -a && . ./.env && set +a && PORT=8301 npx tsx server.ts > ../logs/runtime-8301.log 2>&1) &
(cd "$APP" && PORT=8302 npx tsx runtime/pages-server.ts > ../logs/runtime-8302.log 2>&1) &
(cd "$APP" && npx react-native start --port 8300 > ../logs/metro-8300.log 2>&1) &
node tools/device-mirror.mjs --port=8309 > logs/mirror-8309.log 2>&1 &
wait
