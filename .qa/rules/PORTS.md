# Ports

Generated from `registry.json` (`python 2-shared/qa-kit/registry.py gen`). Do not edit.

Never 3000 / 8000 (QA-RULES §4). A new repo takes a free block and is added to the registry first.

| Repo | Port | Role |
|---|---|---|
| openai-agents-python-react (`openai-agents-python/react`) | 3090 | frontend (Next.js; Copilot Runtime at /api/copilotkit) |
|  | 8091 | quickstart agent (backend/main.py) |
|  | 8092 | page agents group A: chat, look and feel, threads, frontend tools |
|  | 8093 | page agents group B: generative UI |
|  | 8094 | page agents group C: shared state, HITL, WebMCP, sub-agents |
| openai-agents-python-react-native (`openai-agents-python/react-native`) | 8300 | Metro (React Native dev server; the device reaches it with adb reverse tcp:8081 tcp:8300) |
|  | 8301 | quickstart Copilot Runtime (MyCopilotApp/server.ts, built-in agent) |
|  | 8302 | page runtimes (MyCopilotApp/runtime/pages-server.ts), one per guide page with a Python agent |
|  | 8303 | Python agent server (backend/agent_server.py) |
|  | 8309 | device mirror (tools/device-mirror.mjs): the emulator screen as the recorder's demo window |
