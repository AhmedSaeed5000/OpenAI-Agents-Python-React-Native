# ADDED: no React Native page gives a default OpenAI Agents agent to chat with (its quickstart registers
# CopilotKit's built-in agent). This is the React quickstart's main.py
# (https://docs.copilotkit.ai/openai-agents-python, "Use an existing agent"), verbatim; its server lines
# are in agent_server.py (/quickstart). Used by the Quickstart and the pages that show no agent
# (MyCopilotApp/server.ts).
from agents import Agent
from ag_ui_openai_agents import OpenAIAgentsAgent

agent = OpenAIAgentsAgent(
    Agent(
        name="assistant",
        instructions="You are a helpful assistant embedded in a CopilotKit app.",
    )
)
