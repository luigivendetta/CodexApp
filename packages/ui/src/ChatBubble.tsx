import { StyleSheet, Text, View } from "react-native";
import { useAgentDockTheme } from "./theme.js";

type ChatBubbleProps = {
  role: "user" | "assistant" | "system";
  text: string;
};

export function ChatBubble({ role, text }: ChatBubbleProps) {
  const { theme } = useAgentDockTheme();
  const isUser = role === "user";
  const isSystem = role === "system";
  const backgroundColor = isUser
    ? theme.colors.primarySoft
    : isSystem
      ? theme.colors.warningSoft
      : theme.colors.surfaceElevated;
  const borderColor = isUser ? theme.colors.primary : isSystem ? theme.colors.warning : theme.colors.border;

  return (
    <View
      style={[
        styles.bubble,
        {
          alignSelf: isUser ? "flex-end" : "flex-start",
          backgroundColor,
          borderColor,
          borderRadius: theme.radius.md
        }
      ]}
    >
      <Text style={[styles.role, { color: theme.colors.muted }]}>{role}</Text>
      <Text style={[styles.text, { color: theme.colors.text }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    borderWidth: 1,
    gap: 6,
    maxWidth: "92%",
    padding: 12
  },
  role: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase"
  },
  text: {
    fontSize: 15,
    lineHeight: 21
  }
});
