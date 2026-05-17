import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Button, Card, ChatBubble, useAgentDockTheme } from "@agentdock/ui";
import type {
  RealtimeCodexEvent,
  RealtimeThreadDetail,
  RealtimeThreadMessage,
  RealtimeThreadSummary,
  TaskMode,
  TaskSessionDetail
} from "@agentdock/shared";
import type { RootStackParamList } from "../../App";
import { StatusPill } from "../components/StatusPill";
import { bridgeClient } from "../services/bridgeClient";
import { realtimeBridgeClient } from "../services/realtimeBridgeClient";
import { useScreenStyles } from "./screenStyles";

type Props = NativeStackScreenProps<RootStackParamList, "Task">;

type TimelineItem = {
  id: string;
  role: "user" | "assistant" | "system";
  label?: string;
  text: string;
};

type PendingApproval = Extract<RealtimeCodexEvent, { type: "approval.requested" }>;

export function TaskScreen({ navigation, route }: Props) {
  const styles = useScreenStyles();
  const { theme } = useAgentDockTheme();
  const [instruction, setInstruction] = useState("Summarize this codebase architecture. Do not modify files.");
  const [mode, setMode] = useState<TaskMode>("read-only");
  const [session, setSession] = useState<TaskSessionDetail | undefined>();
  const [thread, setThread] = useState<RealtimeThreadSummary | undefined>();
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [loading, setLoading] = useState(Boolean(route.params.sessionId || route.params.threadId));
  const [running, setRunning] = useState(false);
  const [activeTurnId, setActiveTurnId] = useState<string | undefined>();
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | undefined>();
  const [processingStatus, setProcessingStatus] = useState("Ready");
  const threadIdRef = useRef(route.params.threadId);

  useEffect(() => {
    threadIdRef.current = thread?.id ?? route.params.threadId;
  }, [route.params.threadId, thread?.id]);

  useEffect(() => {
    if (!route.params.sessionId) return;
    let mounted = true;
    async function loadSession() {
      try {
        setLoading(true);
        const loaded = await bridgeClient.session(route.params.sessionId ?? "");
        if (mounted) {
          setSession(loaded);
          setInstruction(loaded.instruction);
          setMode(loaded.mode);
          setProcessingStatus(loaded.status);
        }
      } catch (error) {
        Alert.alert("Could not load chat", error instanceof Error ? error.message : "Unknown error");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void loadSession();
    return () => {
      mounted = false;
    };
  }, [route.params.sessionId]);

  useEffect(() => {
    if (!route.params.threadId) return;
    let mounted = true;
    async function loadThread() {
      try {
        setLoading(true);
        const result = await realtimeBridgeClient.request<{ thread: RealtimeThreadDetail }>("thread.read", {
          threadId: route.params.threadId
        });
        if (mounted) {
          setThread(result.thread);
          setTimeline(result.thread.messages.map(messageToTimelineItem));
          setProcessingStatus(result.thread.status);
        }
      } catch (error) {
        Alert.alert("Could not load realtime chat", error instanceof Error ? error.message : "Unknown error");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void loadThread();
    return () => {
      mounted = false;
    };
  }, [route.params.threadId]);

  const handleRealtimeEvent = useCallback((event: RealtimeCodexEvent) => {
    switch (event.type) {
      case "thread.started":
        setThread(event.thread);
        threadIdRef.current = event.thread.id;
        setProcessingStatus("Thread started");
        break;
      case "turn.started":
        setActiveTurnId(event.turnId);
        setRunning(true);
        setProcessingStatus("Codex is working");
        break;
      case "assistant.delta":
        appendStreamingItem(`assistant:${event.itemId}`, "assistant", event.delta);
        break;
      case "reasoning.summary.delta":
        appendStreamingItem(`reasoning:${event.itemId}`, "system", event.delta, "Reasoning summary");
        break;
      case "plan.delta":
        appendStreamingItem(`plan:${event.itemId}`, "system", event.delta, "Plan");
        break;
      case "plan.updated":
        setProcessingStatus(`Plan updated: ${event.plan.length} steps`);
        break;
      case "command.output.delta":
        appendStreamingItem(`command:${event.itemId}`, "system", event.delta, "Command output");
        break;
      case "file.patch.updated":
        appendSystemMessage(`file:${event.itemId}:${Date.now()}`, `File patch updated with ${event.changes.length} change groups.`);
        break;
      case "diff.updated":
        setProcessingStatus(`Diff updated: ${event.diff.length.toLocaleString()} characters`);
        break;
      case "token_usage.updated":
        setProcessingStatus(tokenUsageLabel(event.tokenUsage));
        break;
      case "approval.requested":
        setPendingApproval(event);
        setProcessingStatus("Permission required");
        break;
      case "approval.resolved":
        setPendingApproval(undefined);
        setProcessingStatus("Permission resolved");
        break;
      case "turn.completed":
        setRunning(false);
        setActiveTurnId(undefined);
        setProcessingStatus("Completed");
        break;
      case "turn.failed":
        setRunning(false);
        setActiveTurnId(undefined);
        appendSystemMessage(`failed:${Date.now()}`, event.error);
        setProcessingStatus("Failed");
        break;
      case "warning":
        appendSystemMessage(`warning:${Date.now()}`, event.message);
        break;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = realtimeBridgeClient.onEvent((event) => {
      const currentThreadId = threadIdRef.current;
      if ("threadId" in event && event.threadId && currentThreadId && event.threadId !== currentThreadId) return;
      handleRealtimeEvent(event);
    });
    return unsubscribe;
  }, [handleRealtimeEvent]);

  async function startRealtimeTurn() {
    const prompt = instruction.trim();
    if (!prompt) return;
    appendTimelineItem({ id: `user:${Date.now()}`, role: "user", text: prompt });
    setInstruction("");
    setRunning(true);
    setProcessingStatus("Connecting to Codex App Server");

    try {
      const result = await realtimeBridgeClient.request<{ thread?: RealtimeThreadSummary; turn?: { id?: string } }>(
        "turn.start",
        {
          threadId: thread?.id ?? route.params.threadId,
          projectId: route.params.projectId,
          instruction: prompt,
          mode
        },
        120000
      );
      if (result.thread) {
        setThread(result.thread);
        threadIdRef.current = result.thread.id;
      }
      if (result.turn?.id) setActiveTurnId(result.turn.id);
    } catch (error) {
      setRunning(false);
      setProcessingStatus("Realtime unavailable");
      if (route.params.threadId) {
        Alert.alert("Realtime chat failed", error instanceof Error ? error.message : "Unknown error");
        return;
      }
      await startBlockingFallback(prompt);
    }
  }

  async function startBlockingFallback(prompt: string) {
    try {
      setProcessingStatus("Realtime unavailable, running blocking fallback");
      const completed = await bridgeClient.startTask({
        projectId: route.params.projectId,
        instruction: prompt,
        mode,
        preferredProvider: "codex-exec-json"
      });
      setSession(completed);
      setProcessingStatus(completed.status);
    } catch (error) {
      Alert.alert("Task failed", error instanceof Error ? error.message : "Unknown error");
    } finally {
      setRunning(false);
    }
  }

  async function respondToApproval(decision: "accept" | "acceptForSession" | "decline" | "cancel") {
    if (!pendingApproval) return;
    try {
      await realtimeBridgeClient.request("approval.respond", {
        requestId: pendingApproval.requestId,
        decision
      });
      setPendingApproval(undefined);
    } catch (error) {
      Alert.alert("Approval failed", error instanceof Error ? error.message : "Unknown error");
    }
  }

  async function interruptTurn() {
    const currentThreadId = thread?.id ?? route.params.threadId;
    if (!currentThreadId || !activeTurnId) return;
    try {
      await realtimeBridgeClient.request("turn.interrupt", { threadId: currentThreadId, turnId: activeTurnId });
      setRunning(false);
      setActiveTurnId(undefined);
      setProcessingStatus("Interrupted");
    } catch (error) {
      Alert.alert("Interrupt failed", error instanceof Error ? error.message : "Unknown error");
    }
  }

  function appendStreamingItem(id: string, role: TimelineItem["role"], delta: string, label?: string) {
    setTimeline((items) => {
      const index = items.findIndex((item) => item.id === id);
      if (index < 0) return [...items, label ? { id, role, label, text: delta } : { id, role, text: delta }];
      const next = [...items];
      const current = next[index];
      if (!current) return items;
      next[index] = { ...current, text: `${current.text}${delta}` };
      return next;
    });
  }

  function appendSystemMessage(id: string, text: string) {
    appendTimelineItem({ id, role: "system", text });
  }

  function appendTimelineItem(item: TimelineItem) {
    setTimeline((items) => [...items, item]);
  }

  const isLegacySession = Boolean(route.params.sessionId);
  const currentMessages = timeline.length > 0 ? timeline : sessionToTimeline(session);

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Realtime Codex control</Text>
        <Text style={styles.title}>{route.params.projectName}</Text>
        <Text style={styles.subtitle}>
          Stream Codex progress, visible summaries, command output, diffs, and permission prompts from your desktop.
        </Text>
        <View style={styles.actionsRow}>
          <StatusPill label={thread?.source ?? (isLegacySession ? "AgentDock" : "App Server")} tone="accent" />
          <StatusPill label={processingStatus} tone={processingStatus === "Failed" ? "danger" : processingStatus === "Permission required" ? "warning" : "primary"} />
          <StatusPill label={mode} tone={mode === "read-only" ? "accent" : "warning"} />
        </View>
      </View>
      {loading ? <ActivityIndicator color={theme.colors.primary} /> : null}
      {!isLegacySession ? (
        <Card style={styles.heroCard}>
          <View style={styles.stack}>
            <Text style={styles.label}>{thread ? "Message" : "Instruction"}</Text>
            <TextInput
              multiline
              onChangeText={setInstruction}
              placeholder="Ask Codex to inspect, explain, or change this project"
              placeholderTextColor={theme.colors.placeholder}
              selectionColor={theme.colors.primary}
              style={[styles.input, styles.textArea]}
              value={instruction}
            />
          </View>
          <View style={styles.stack}>
            <Text style={styles.label}>Task mode</Text>
            <View style={styles.segmented}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setMode("read-only")}
                style={[styles.segment, mode === "read-only" ? styles.segmentActive : styles.segmentInactive]}
              >
                <Text style={[styles.segmentText, mode === "read-only" && styles.segmentTextActive]}>Read-only</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setMode("workspace-write")}
                style={[styles.segment, mode === "workspace-write" ? styles.segmentActive : styles.segmentInactive]}
              >
                <Text style={[styles.segmentText, mode === "workspace-write" && styles.segmentTextActive]}>Write mode</Text>
              </Pressable>
            </View>
            <Text style={styles.muted}>Read-only is safest. Write mode can modify files on your desktop repo after Codex approval.</Text>
          </View>
          <View style={styles.actionGrid}>
            <Button title={running ? "Streaming..." : thread ? "Send message" : "Start realtime chat"} disabled={running} onPress={startRealtimeTurn} />
            {running && activeTurnId ? <Button title="Interrupt" variant="secondary" onPress={interruptTurn} /> : null}
          </View>
        </Card>
      ) : null}
      {pendingApproval ? (
        <Card>
          <Text style={styles.cardTitle}>{pendingApproval.title}</Text>
          <Text style={styles.text}>{pendingApproval.message}</Text>
          <Text style={styles.muted}>{pendingApproval.approvalKind}</Text>
          <View style={styles.actionGrid}>
            <Button title="Approve once" onPress={() => void respondToApproval("accept")} />
            <Button title="Approve session" variant="secondary" onPress={() => void respondToApproval("acceptForSession")} />
            <Button title="Deny" variant="danger" onPress={() => void respondToApproval("decline")} />
          </View>
        </Card>
      ) : null}
      <Button title="View diff" variant="secondary" onPress={() => navigation.navigate("Diff", { projectId: route.params.projectId })} />
      {currentMessages.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Conversation</Text>
            <Text style={styles.muted}>{currentMessages.length} items</Text>
          </View>
          {currentMessages.map((message) => (
            <ChatBubble key={message.id} role={message.role} text={message.label ? `${message.label}\n${message.text}` : message.text} />
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

function messageToTimelineItem(message: RealtimeThreadMessage): TimelineItem {
  const role = message.role === "user" ? "user" : message.role === "assistant" ? "assistant" : "system";
  const label = message.role === "plan" ? "Plan" : message.role === "reasoning" ? "Reasoning summary" : message.role === "command" ? "Command output" : undefined;
  return label ? { id: message.id, role, label, text: message.text } : { id: message.id, role, text: message.text };
}

function sessionToTimeline(session?: TaskSessionDetail): TimelineItem[] {
  if (!session) return [];
  const messages = session.messages.map((message) => ({
    id: message.id,
    role: message.role === "user" ? ("user" as const) : message.role === "assistant" ? ("assistant" as const) : ("system" as const),
    text: message.text
  }));
  if (session.finalMessage && session.messages.every((message) => message.text !== session.finalMessage)) {
    messages.push({
      id: `${session.id}:final`,
      role: session.status === "failed" ? "system" : "assistant",
      text: session.finalMessage
    });
  }
  return messages;
}

function tokenUsageLabel(tokenUsage: Record<string, unknown>): string {
  const total = asRecord(tokenUsage.total);
  const totalTokens = typeof total.totalTokens === "number" ? total.totalTokens : undefined;
  return totalTokens ? `Processing ${totalTokens.toLocaleString()} tokens` : "Processing context";
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}
