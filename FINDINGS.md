# Findings: CopilotKit docs, OpenAI Agents (Python) + React Native

Open doc defects for https://docs.copilotkit.ai/react-native/openai-agents-python, found by following each page verbatim in this harness and probing every page on an Android emulator in CI (`mode=probe`, 2 runs for every failing page).

Stack: `@copilotkit/react-native` 1.90.2, `@copilotkit/runtime` 1.90.2, `@ag-ui/client` 1.0.5, React Native 0.88.1 (React Native CLI), React 19.3.0, Expo 58.0.26 (Expo modules), `react-native-streamdown` 0.3.0, `react-native-worklets` 0.14.0, `react-native-reanimated` 4.8.0, `@babel/core` / `@babel/traverse` 7.29.16 (the app template's `^7.25.2`) · `openai-agents` 0.25.0, `ag-ui-openai-agents` 0.2.0, FastAPI 0.165.0 · Node 26.7.0, npm 12, Python 3.13.15 · Android emulator API 36 (x86_64) · Microsoft Windows 11 Pro · docs snapshot 2026-11-30.

## Dev blockers

### [Prebuilt Components](https://docs.copilotkit.ai/react-native/openai-agents-python/prebuilt-components)

**#14** Every screen rendered with `@copilotkit/react-native/components` (`CopilotChat`, `CopilotMarkdown`) crashes on the first assistant reply. The page sends the reader to `react-native-streamdown`'s guide for its worklets setup; done exactly as that guide says (Babel plugin with `bundleMode` and `importForwarding: { moduleNames: ['remend'] }`, its Metro config, its Metro patch), the app still crashes with today's install.
- **Doc:** "Follow each library's own setup guide. For example, `react-native-streamdown` has peers of its own and a required `react-native-worklets` setup, described in its [installation guide](https://github.com/software-mansion-labs/react-native-streamdown#installation)." (the Markdown Rendering page says the same for `CopilotMarkdown`).
- **Error:** red box `Uncaught Error: [Worklets] Tried to synchronously call a Remote Function. Called "vn" on the remend-processor Runtime.` (`runtimes.native.ts` 205:46, `remoteFunctionGuard`). `vn` is `remend`'s default export.
- **Cause:** a fresh install resolves `@babel/core` / `@babel/traverse` 7.29.16 (released 2026-11-27). With it the worklets Babel plugin no longer forwards the `remend` import into the worklet, so `remend` is captured from the JS thread and the worklet runtime refuses to call it. The same app with only `@babel/core` 7.29.13 / `@babel/traverse` 7.29.14 pinned has no crash and every page below works (CI runs 46387813737, 46390587713); `react-native-worklets` 0.13.1 + `react-native-reanimated` 4.7.2 with Babel 7.29.16 still crashes (run 46384936609). Nothing on the page or in the linked guide pins Babel, so a reader following the docs today cannot avoid it.
- **Pages hit (0/2 each in run 46390580841):** Prebuilt Components, Markdown Rendering, Frontend Tools, Components as Tools, Tool Call Rendering, State Rendering, Shared State, State Streaming, Agent Read-Only Context, Governed Action Approval UI, Sub-agents.

### [HITL Overview](https://docs.copilotkit.ai/react-native/openai-agents-python/human-in-the-loop)

**#15** The meeting card shows up, but tapping a slot does nothing: no "Done:" line, no reply, the card keeps its buttons, and no follow-up request reaches the agent (one POST per run in the agent log).
- **Doc:** "Ask the agent to book a meeting with Alex about the launch. The card appears in the chat. Tap a slot, and the agent confirms the time you picked."
- **Result:** after tapping "Tue 9 AM" (an enabled button) the card stays on "Pick a time for launch / Tue 9 AM / Wed 2 PM / None of these work" for 30 s; 0/2 in run 46390580841, and 0/2 with the #14 crash out of the way (run 46390587713).

### [State Rendering](https://docs.copilotkit.ai/react-native/openai-agents-python/generative-ui/state-rendering)

**#1** The frontend renders a `researcher` agent's `status`, `draft`, `completed` and `total`, but the page never gives that agent: its OpenAI Agents code is the Shared State notes agent (`shared_state.py`, `preferences_assistant` with `set_notes`), which writes only `notes`.
- **Doc:** "To check it, ask the researcher agent to write a report. The status line and the counter change while the agent runs, and the draft grows as the agent updates `draft` in its state."
- **Result:** with the #14 crash out of the way (run 46390587713) the agent writes the report in the chat, but `ResearchProgress` stays at "Idle" / "0 of ? complete"; nothing on the page writes those keys. The harness registers the shown agent as `researcher` (`CHANGED:` wiring in `MyCopilotApp/runtime/pages-server.ts`). With today's install the page also crashes (#14).

### [Sub-agents](https://docs.copilotkit.ai/react-native/openai-agents-python/multi-agent/subagents)

**#2** The page has no React Native frontend. The prose ends with "On the frontend, the delegation log is a reactive render of the `delegations` slot" and no code; the Code tab beside the demo has only the web (Next.js) app (`page.tsx` with `"use client"` and `@copilotkit/react-core/v2`, `delegation-log.tsx` with Tailwind classes, plus helpers it imports and never shows), which does not run in React Native.
- **Confirmed by harness:** `MyCopilotApp/pages/subagents/src/DelegationLog.tsx` (`ADDED:`) renders `delegations` with the Shared State page's `useAgent` pattern; with it (and the #14 crash out of the way) the supervisor delegates and the log fills (run 46390587713). With today's install the page also crashes (#14).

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
