import { createServer } from "node:http";
import { HttpAgent } from "@ag-ui/client"; // ADDED: as in the React quickstart
import { CopilotRuntime } from "@copilotkit/runtime/v2"; // CHANGED: BuiltInAgent import removed
import { createCopilotNodeListener } from "@copilotkit/runtime/v2/node";

const runtime = new CopilotRuntime({
  agents: {
    // CHANGED: the doc registers CopilotKit's BuiltInAgent here (kept in doc-verbatim/server.ts). This is the
    // React quickstart's OpenAI Agents agent (backend/quickstart_agent.py, https://docs.copilotkit.ai/openai-agents-python),
    // under the id the React Native pages use (`default`), on the harness port.
    default: new HttpAgent({ url: "http://localhost:8303/quickstart" }),
  },
});

const port = Number(process.env.PORT ?? 8200);

createServer(
  createCopilotNodeListener({
    runtime,
    basePath: "/api/copilotkit",
    cors: true,
  }),
).listen(port, () => {
  console.log(
    `Copilot Runtime listening at http://localhost:${port}/api/copilotkit`,
  );
});
