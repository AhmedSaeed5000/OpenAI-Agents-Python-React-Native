// ADDED: the page says "use it for assistant text in your message list" but shows no list; this is
// the quickstart's ChatScreen with AssistantBubble for assistant messages.
import { useState } from "react";
import { FlatList, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useAgent, useCopilotKit } from "@copilotkit/react-native/headless";
import { AssistantBubble } from "./AssistantBubble";

export function ChatScreen() {
  const [inputText, setInputText] = useState("");
  const { copilotkit } = useCopilotKit();
  const { agent } = useAgent({ agentId: "default" });
  const rows = (agent?.messages ?? []).filter(
    (m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.length > 0,
  );
  const send = async () => {
    const text = inputText.trim();
    if (!text || agent.isRunning) return;
    setInputText("");
    agent.addMessage({ id: `user-${Date.now()}`, role: "user", content: text });
    await copilotkit.runAgent({ agent });
  };
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={rows}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 12, gap: 8 }}
        renderItem={({ item }) =>
          item.role === "assistant" ? (
            <AssistantBubble text={String(item.content)} />
          ) : (
            <Text style={{ alignSelf: "flex-end", padding: 12 }}>{String(item.content)}</Text>
          )
        }
      />
      <View style={{ flexDirection: "row", padding: 8 }}>
        <TextInput
          style={{ flex: 1, borderWidth: 1, borderRadius: 8, padding: 8 }}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Type a message..."
        />
        <TouchableOpacity onPress={send} style={{ padding: 8 }}>
          <Text>Send</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
