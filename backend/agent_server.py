# ADDED: one agent server for every guide page that shows an OpenAI Agents agent. No React Native page
# shows how to serve its agent; each page's doc agent is wrapped in OpenAIAgentsAgent (as the pages
# say: "Mount the agent ... OpenAIAgentsAgent") and mounted at /<page-id>. The per-page Copilot Runtime
# (runtime/pages-server.ts, 8302) reaches it with an HttpAgent. Port 8303 (harness port).
from ag_ui_openai_agents import OpenAIAgentsAgent, add_openai_agents_fastapi_endpoint
from fastapi import FastAPI

from b_tool_based import gen_ui_tool_based_agent
from b_tool_rendering import tool_rendering_agent
from c_app_context import app_context_agent
from c_hitl import hitl_in_chat_agent
from c_shared_state import shared_state_read_write_agent
from c_shared_state_streaming import DocumentStreamingAgent, shared_state_streaming_agent
from c_subagents import subagents_agent
from quickstart_agent import agent as quickstart_agent
from a_programmatic_control import app as programmatic_control_app

app = FastAPI()

# React quickstart agent: Quickstart, Prebuilt Components, Markdown, Headless UI, Multimodal, Render agent state.
add_openai_agents_fastapi_endpoint(app, quickstart_agent, "/quickstart")
# Frontend Tools shows gen_ui_tool_based.py (the Components as Tools agent) as its agent.
add_openai_agents_fastapi_endpoint(app, OpenAIAgentsAgent(gen_ui_tool_based_agent), "/frontend-tools")
add_openai_agents_fastapi_endpoint(app, OpenAIAgentsAgent(gen_ui_tool_based_agent), "/tool-based")
add_openai_agents_fastapi_endpoint(app, OpenAIAgentsAgent(tool_rendering_agent), "/tool-rendering")
# State Rendering shows shared_state.py (the notes agent); no agent that writes status/draft/total.
add_openai_agents_fastapi_endpoint(app, OpenAIAgentsAgent(shared_state_read_write_agent), "/state-rendering")
add_openai_agents_fastapi_endpoint(app, OpenAIAgentsAgent(shared_state_read_write_agent), "/shared-state")
# Doc (streaming): "Mount the agent wrapped in that subclass"
add_openai_agents_fastapi_endpoint(app, DocumentStreamingAgent(shared_state_streaming_agent), "/state-streaming")
add_openai_agents_fastapi_endpoint(app, OpenAIAgentsAgent(app_context_agent), "/agent-readonly")
add_openai_agents_fastapi_endpoint(app, OpenAIAgentsAgent(hitl_in_chat_agent), "/human-in-the-loop")
add_openai_agents_fastapi_endpoint(app, OpenAIAgentsAgent(subagents_agent), "/subagents")
# Programmatic Control: the page's own agent_server.py app, mounted as is.
app.mount("/pc", programmatic_control_app)
