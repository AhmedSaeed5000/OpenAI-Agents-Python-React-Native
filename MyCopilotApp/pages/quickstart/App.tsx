import { CopilotKitProvider } from "@copilotkit/react-native/headless"; // [!code highlight]
import { Platform } from "react-native";
import { ChatScreen } from "./src/ChatScreen";

const runtimeUrl =
  Platform.OS === "android"
    ? "http://10.0.2.2:8301/api/copilotkit" // CHANGED: harness port 8301 (doc: 8200; the doc's server.ts takes PORT)
    : "http://localhost:8200/api/copilotkit";

export default function App() {
  return (
    <CopilotKitProvider runtimeUrl={runtimeUrl}> {/* [!code highlight] */}
      <ChatScreen />
    </CopilotKitProvider>
  );
}
