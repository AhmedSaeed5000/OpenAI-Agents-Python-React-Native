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
| openai-agents-python-react-native (`openai-agents-python/react-native`) | 8300 | Metro (React Native dev server); the debug app reaches it at 10.0.2.2:8300 |
|  | 8301 | quickstart Copilot Runtime (MyCopilotApp/server.ts, built-in agent) |
|  | 8302 | page runtimes (MyCopilotApp/runtime/pages-server.ts), one per guide page with a Python agent |
|  | 8303 | Python agent server (backend/agent_server.py) |
|  | 8309 | device mirror (autorecorder/actions/android-mirror.ts, started by the recorder): the emulator screen as the demo window |
