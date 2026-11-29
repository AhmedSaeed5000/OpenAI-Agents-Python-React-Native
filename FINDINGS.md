# Findings: CopilotKit docs, OpenAI Agents (Python) + React Native

Open doc defects for https://docs.copilotkit.ai/react-native/openai-agents-python, found by following each page verbatim in this harness. **Provisional:** every status comes from the rendered-page doc audit; the first CI probe run (`mode=probe`) confirms or overturns it.

Stack: `@copilotkit/react-native` 1.90.2, `@copilotkit/runtime` 1.90.2, `@ag-ui/client` 1.0.5, React Native 0.88.1 (React Native CLI), React 19.3.0, Expo 58.0.26 (Expo modules), `react-native-streamdown` 0.3.0, `react-native-worklets` 0.14.0 · `openai-agents` 0.25.0, `ag-ui-openai-agents` 0.2.0, FastAPI 0.165.0 · Node 26.7.0, npm 12, Python 3.13.15 · Android emulator API 36 (x86_64) · Microsoft Windows 11 Pro · docs snapshot 2026-11-30.

## Dev blockers

### [State Rendering](https://docs.copilotkit.ai/react-native/openai-agents-python/generative-ui/state-rendering)

**#1** (provisional) The frontend renders a `researcher` agent's `status`, `draft`, `completed` and `total`, but the page never gives that agent: its OpenAI Agents code is the Shared State notes agent (`shared_state.py`, `preferences_assistant` with `set_notes`), which writes only `notes`.
- **Doc:** "To check it, ask the researcher agent to write a report. The status line and the counter change while the agent runs, and the draft grows as the agent updates `draft` in its state."
- **Result (expected):** `ResearchProgress` stays at "Idle" / "0 of ? complete"; nothing on the page writes those keys. The harness registers the shown agent as `researcher` (`CHANGED:` wiring in `MyCopilotApp/runtime/pages-server.ts`).

### [Sub-agents](https://docs.copilotkit.ai/react-native/openai-agents-python/multi-agent/subagents)

**#2** (provisional) The page has no React Native frontend at all. It gives the supervisor and sub-agents (`subagents.py`), then says "On the frontend, the delegation log is a reactive render of the `delegations` slot" and ends; the "visible delegation log" the page is about has no code.
- **Confirmed by harness:** `MyCopilotApp/pages/subagents/src/DelegationLog.tsx` (`ADDED:`) renders `delegations` with the Shared State page's `useAgent` pattern so the agent can run at all.

## Minor notes

- **#3** Guide pages set `runtimeUrl = "http://localhost:8200/api/copilotkit"`; on the Android emulator `localhost` is the device (the comment points to the quickstart's `10.0.2.2`).
- **#4** No React Native page shows how to serve an OpenAI Agents agent (FastAPI endpoint) or register it in the runtime; the quickstart uses a built-in agent, the `HttpAgent` wiring is only in the Backend section.
- **#5** `demo_agents._common` (`MODEL`, `chat_settings`) is imported by every agent snippet and never shown.
- **#6** Frontend Tools: the agent shown is the Components as Tools chart assistant (`gen_ui_tool_based.py`); `filter_tasks` is never named in its instructions, though the page says an unnamed tool is never called.
- **#7** Tool Call Rendering: `SYSTEM_PROMPT`, `search_flights`, `get_stock_price` and `roll_d20` are used but never defined (NameError as published).
- **#8** Shared State: step 1's agent lists `tools=[set_notes]`, defined only in step 2.
- **#9** State Streaming: `shared_state_streaming_agent` is wrapped and mounted but never defined.
- **#10** HITL Overview: the agent's instructions name the frontend tool `book_call`; the page's frontend registers `schedule_meeting`.
- **#11** Markdown Rendering and Multimodal Attachments: the message list the snippets plug into is left to the reader (harness list added).
- **#12** Governed Action Approval UI: the interrupt path's only agent is LangGraph Python; the page is run with its `useHumanInTheLoop` path on the quickstart agent.
- **#13** Prebuilt Components / Markdown: `react-native-streamdown` needs `react-native-worklets` Bundle Mode (Babel plugin, Metro config, a Metro patch), only described in that library's own guide.
