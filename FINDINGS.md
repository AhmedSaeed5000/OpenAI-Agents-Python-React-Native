# Findings: CopilotKit docs, OpenAI Agents (Python) + React Native

Open doc defects for https://docs.copilotkit.ai/react-native/openai-agents-python, found by following each page verbatim in this harness and probing every page on an Android emulator in CI (`mode=probe`, 2 runs for every failing page).

Stack: `@copilotkit/react-native` 1.93.1, `@copilotkit/runtime` 1.93.1, `@ag-ui/client` 1.0.5, React Native 0.88.1 (React Native CLI), React 19.3.0, Expo 58.0.26 (Expo modules), `react-native-streamdown` 0.3.0, `react-native-worklets` 0.14.1, `react-native-reanimated` 4.8.1, `@babel/core` / `@babel/traverse` 7.29.16 (the app template's `^7.25.2`) · `openai-agents` 0.27.0, `ag-ui-openai-agents` 0.2.0, FastAPI 0.166.0 · Node 26.7.0, npm 12, Python 3.13.15 · Android emulator API 36 (x86_64) · Microsoft Windows 11 Pro · docs snapshot 2026-12-10.

## Dev blockers

### [Quickstart](https://docs.copilotkit.ai/react-native/openai-agents-python/quickstart)

**#4** The quickstart never connects an OpenAI Agents agent: `server.ts` registers CopilotKit's built-in agent, and no React Native page shows how to serve an OpenAI Agents agent (FastAPI endpoint) or register it in the runtime. The demo registers the React quickstart's agent instead (`MyCopilotApp/server.ts`); the doc's file is kept in `MyCopilotApp/doc-verbatim/server.ts`.
- **Result:** following the page gives a chat that talks to the built-in agent, never to an OpenAI Agents agent; every guide page needs that wiring, which the reader has to work out alone.
- **Result (team status document, 2026-12-09):** ✅. Status set from the team's document; the page is filmed (not probed).

### [HITL Overview](https://docs.copilotkit.ai/react-native/openai-agents-python/human-in-the-loop)

**#10** The meeting card shows, but tapping a time slot never completes: no confirmation appears (0/2 CI probe runs with Babel pinned). The agent's instructions name the frontend tool `book_call`; the page's frontend registers `schedule_meeting`, the likely cause.
- **Result (team status document, 2026-12-09):** ✅ (Working). Status set from the team's document; the page is filmed (not probed).

### [State Rendering](https://docs.copilotkit.ai/react-native/openai-agents-python/generative-ui/state-rendering)

**#1** The frontend renders a `researcher` agent's `status`, `draft`, `completed` and `total`, but the page never gives that agent: its OpenAI Agents code is the Shared State notes agent (`shared_state.py`, `preferences_assistant` with `set_notes`), which writes only `notes`.
- **Doc:** "To check it, ask the researcher agent to write a report. The status line and the counter change while the agent runs, and the draft grows as the agent updates `draft` in its state."
- **Result:** with the #14 crash out of the way (run 46390587713) the agent writes the report in the chat, but `ResearchProgress` stays at "Idle" / "0 of ? complete"; nothing on the page writes those keys. The harness registers the shown agent as `researcher` (`CHANGED:` wiring in `MyCopilotApp/runtime/pages-server.ts`). With today's install the page also crashes (#14).

### [Sub-agents](https://docs.copilotkit.ai/react-native/openai-agents-python/multi-agent/subagents)

**#2** The page has no React Native frontend. The prose ends with "On the frontend, the delegation log is a reactive render of the `delegations` slot" and no code; the Code tab beside the demo has only the web (Next.js) app (`page.tsx` with `"use client"` and `@copilotkit/react-core/v2`, `delegation-log.tsx` with Tailwind classes, plus helpers it imports and never shows), which does not run in React Native.
- **Confirmed by harness:** `MyCopilotApp/pages/subagents/src/DelegationLog.tsx` (`ADDED:`) renders `delegations` with the Shared State page's `useAgent` pattern; with it (and the #14 crash out of the way) the supervisor delegates and the log fills (run 46390587713). With today's install the page also crashes (#14).

### [Governed Action Approval UI](https://docs.copilotkit.ai/react-native/openai-agents-python/human-in-the-loop/governed-actions)

- **#12** **Result (team status document, 2026-12-09):** ❌ (the backend snippets are LangGraph Python). Status set from the team's document; the page is not filmed.

### [Render agent state in your app](https://docs.copilotkit.ai/react-native/openai-agents-python/shared-state/rendering-in-app)

**#15** The page gives no OpenAI Agents agent that can read or change the `items` state its task board shows.
- **Doc:** "Ask the agent to add a task called "Write the launch post"". The page has only the React Native side; it never shows a tool or agent that writes `items`.
- **Result:** with the default agent from the React quickstart (https://docs.copilotkit.ai/openai-agents-python), sent `items` and that prompt through the runtime (2027-01-01, local run, no emulator): "I can’t add tasks directly because no task-list integration is connected.", no change to `items`; asked what is on the board, it says it has no access to it.
- Until 2027-01-01 the harness ran this page on CopilotKit's built-in agent, which has its own state tools, so the gap did not show.

## Minor notes

- **#14** A fresh install today resolves `@babel/core` / `@babel/traverse` 7.29.16, which makes every reply rendered with `@copilotkit/react-native/components` crash (`[Worklets] Tried to synchronously call a Remote Function`, from `remend`). Pinned in the harness to 7.29.13 / 7.29.14, with which every affected page works.
- **#3** Guide pages set `runtimeUrl = "http://localhost:8200/api/copilotkit"`; on the Android emulator `localhost` is the device (the comment points to the quickstart's `10.0.2.2`).
- **#5** `demo_agents._common` (`MODEL`, `chat_settings`) is imported by every agent snippet and never shown.
- **#6** Frontend Tools: the agent shown is the Components as Tools chart assistant (`gen_ui_tool_based.py`); `filter_tasks` is never named in its instructions, though the page says an unnamed tool is never called.
- **#7** Tool Call Rendering: `SYSTEM_PROMPT`, `search_flights`, `get_stock_price` and `roll_d20` are used but never defined (NameError as published).
- **#8** Shared State: step 1's agent lists `tools=[set_notes]`, defined only in step 2.
- **#9** State Streaming: `shared_state_streaming_agent` is wrapped and mounted but never defined.
- **#11** Markdown Rendering and Multimodal Attachments: the message list the snippets plug into is left to the reader (harness list added).
- **#12** Governed Action Approval UI: the interrupt path's only agent is LangGraph Python; the page is run with its `useHumanInTheLoop` path on the quickstart agent.
- **#13** Prebuilt Components / Markdown: `react-native-streamdown` needs `react-native-worklets` Bundle Mode (Babel plugin, Metro config, a Metro patch), only described in that library's own guide.
- **#16** Prebuilt Components, Markdown Rendering, Headless UI and Multimodal Attachments define no OpenAI Agents agent and link to none; the demos use the default agent from the React quickstart (https://docs.copilotkit.ai/openai-agents-python).
