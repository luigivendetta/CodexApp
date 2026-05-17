import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAgentDockTheme } from "@agentdock/ui";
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

type Props = NativeStackScreenProps<RootStackParamList, "Task">;

type TimelineItem = {
  id: string;
  role: "user" | "assistant" | "system";
  label?: string;
  text: string;
};

type PendingApproval = Extract<RealtimeCodexEvent, { type: "approval.requested" }>;

type ComposerAttachment = {
  id: string;
  label: string;
  tone: "blue" | "green" | "zinc";
};

type TaskRow = {
  id: string;
  isActive: boolean;
  time: string;
  title: string;
};

export function TaskScreen({ navigation, route }: Props) {
  const { theme } = useAgentDockTheme();
  const insets = useSafeAreaInsets();
  const [instruction, setInstruction] = useState("Getting this error on starting a new session...");
  const [mode, setMode] = useState<TaskMode>("read-only");
  const [session, setSession] = useState<TaskSessionDetail | undefined>();
  const [thread, setThread] = useState<RealtimeThreadSummary | undefined>();
  const [recentThreads, setRecentThreads] = useState<RealtimeThreadSummary[]>([]);
  const [recentSessions, setRecentSessions] = useState<TaskSessionDetail[]>([]);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [loading, setLoading] = useState(Boolean(route.params.sessionId || route.params.threadId));
  const [running, setRunning] = useState(false);
  const [activeTurnId, setActiveTurnId] = useState<string | undefined>();
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | undefined>();
  const [processingStatus, setProcessingStatus] = useState("Ready");
  const [isContextMenuOpen, setIsContextMenuOpen] = useState(false);
  const [includeIdeContext, setIncludeIdeContext] = useState(true);
  const [planModeEnabled, setPlanModeEnabled] = useState(false);
  const [autoReviewEnabled, setAutoReviewEnabled] = useState(true);
  const [attachments, setAttachments] = useState<ComposerAttachment[]>([]);
  const localMessageSeq = useRef(0);
  const threadIdRef = useRef(route.params.threadId);

  const nextLocalMessageId = useCallback((prefix: string, detail?: string) => {
    localMessageSeq.current += 1;
    return detail ? `${prefix}:${detail}:${Date.now()}:${localMessageSeq.current}` : `${prefix}:${Date.now()}:${localMessageSeq.current}`;
  }, []);

  useEffect(() => {
    threadIdRef.current = thread?.id ?? route.params.threadId;
  }, [route.params.threadId, thread?.id]);

  useEffect(() => {
    let mounted = true;
    async function loadRecentTasks() {
      try {
        const result = await realtimeBridgeClient.request<{ threads: RealtimeThreadSummary[] }>(
          "thread.list",
          { projectId: route.params.projectId },
          8000
        );
        if (!mounted) return;
        setRecentThreads(result.threads.slice(0, 3));
        setRecentSessions([]);
      } catch {
        try {
          const fallbackSessions = await bridgeClient.sessions(route.params.projectId);
          if (!mounted) return;
          setRecentThreads([]);
          setRecentSessions(fallbackSessions.slice(0, 3));
        } catch {
          if (!mounted) return;
          setRecentThreads([]);
          setRecentSessions([]);
        }
      }
    }
    void loadRecentTasks();
    return () => {
      mounted = false;
    };
  }, [route.params.projectId]);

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
        appendSystemMessage(nextLocalMessageId("file", event.itemId), `File patch updated with ${event.changes.length} change groups.`);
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
        appendSystemMessage(nextLocalMessageId("failed"), event.error);
        setProcessingStatus("Failed");
        break;
      case "warning":
        appendSystemMessage(nextLocalMessageId("warning"), event.message);
        break;
    }
  }, [nextLocalMessageId]);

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
    appendTimelineItem({ id: nextLocalMessageId("user"), role: "user", text: prompt });
    setInstruction("");
    setIsContextMenuOpen(false);
    setRunning(true);
    setProcessingStatus("Connecting to Codex App Server");

    try {
      const result = await realtimeBridgeClient.request<{ thread?: RealtimeThreadSummary; turn?: { id?: string } }>(
        "turn.start",
        {
          threadId: thread?.id ?? route.params.threadId,
          projectId: route.params.projectId,
          instruction: prompt,
          mode: planModeEnabled ? "read-only" : mode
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
    setTimeline((items) => {
      if (!items.some((existing) => existing.id === item.id)) return [...items, item];
      localMessageSeq.current += 1;
      return [...items, { ...item, id: `${item.id}:local:${localMessageSeq.current}` }];
    });
  }

  const isLegacySession = Boolean(route.params.sessionId);
  const currentMessages = timeline.length > 0 ? timeline : sessionToTimeline(session);
  const composerBottomInset = Math.max(insets.bottom, 12);
  const composerLift = attachments.length > 0 ? 218 : 142;
  const taskRows = useMemo(
    () => buildTaskRows({ currentInstruction: instruction, recentSessions, recentThreads, session, thread }),
    [instruction, recentSessions, recentThreads, session, thread]
  );

  function addAttachmentPreview() {
    const tones: ComposerAttachment["tone"][] = ["blue", "green", "zinc"];
    const nextIndex = attachments.length + 1;
    setAttachments((items) => [
      ...items,
      {
        id: nextLocalMessageId("attachment"),
        label: `Shot ${nextIndex}`,
        tone: tones[items.length % tones.length] ?? "zinc"
      }
    ]);
    setIsContextMenuOpen(false);
  }

  function removeAttachment(id: string) {
    setAttachments((items) => items.filter((item) => item.id !== id));
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={taskStyles.screen}>
      <View style={taskStyles.taskPane}>
        <View style={taskStyles.taskHeader}>
          <Text style={taskStyles.taskTitle}>Tasks</Text>
          <View style={taskStyles.headerIcons}>
            <HeaderIcon
              label="history"
              symbol="↺"
              onPress={() => navigation.navigate("ProjectSessions", { projectId: route.params.projectId, projectName: route.params.projectName })}
            />
            <HeaderIcon label="settings" symbol="⚙" onPress={() => navigation.navigate("Settings")} />
            <HeaderIcon
              label="new chat"
              symbol="✎"
              onPress={() => navigation.replace("Task", { projectId: route.params.projectId, projectName: route.params.projectName })}
            />
          </View>
        </View>
        <View style={taskStyles.taskList}>
          {taskRows.map((task) => (
            <Pressable
              accessibilityRole="button"
              key={task.id}
              onPress={() => {
                const recentThread = recentThreads.find((item) => `thread:${item.id}` === task.id);
                const recentSession = recentSessions.find((item) => `session:${item.id}` === task.id);
                if (recentThread) {
                  navigation.replace("Task", {
                    projectId: route.params.projectId,
                    projectName: route.params.projectName,
                    threadId: recentThread.id
                  });
                }
                if (recentSession) {
                  navigation.replace("Task", {
                    projectId: route.params.projectId,
                    projectName: route.params.projectName,
                    sessionId: recentSession.id
                  });
                }
              }}
              style={taskStyles.taskRow}
            >
              <Text numberOfLines={1} style={taskStyles.taskRowTitle}>
                {task.title}
              </Text>
              <View style={taskStyles.taskMeta}>
                <Text style={taskStyles.taskTime}>{task.time}</Text>
                <View style={[taskStyles.activeDot, task.isActive ? taskStyles.activeDotOn : taskStyles.activeDotOff]} />
              </View>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("ProjectSessions", { projectId: route.params.projectId, projectName: route.params.projectName })}
          >
            <Text style={taskStyles.viewAll}>View all</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[taskStyles.timelineContent, { paddingBottom: composerLift + composerBottomInset }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={taskStyles.timeline}
      >
        <View style={taskStyles.statusBar}>
          <StatusPill label={thread?.source ?? (isLegacySession ? "AgentDock" : "App Server")} tone="accent" />
          <StatusPill
            label={processingStatus}
            tone={processingStatus === "Failed" ? "danger" : processingStatus === "Permission required" ? "warning" : "primary"}
          />
          <StatusPill label={planModeEnabled ? "plan" : mode} tone={mode === "read-only" ? "accent" : "warning"} />
        </View>

        {loading ? <ActivityIndicator color={theme.colors.primary} /> : null}

        {pendingApproval ? (
          <View style={taskStyles.approvalPanel}>
            <Text style={taskStyles.panelTitle}>{pendingApproval.title}</Text>
            <Text style={taskStyles.panelText}>{pendingApproval.message}</Text>
            <Text style={taskStyles.panelMeta}>{pendingApproval.approvalKind}</Text>
            <View style={taskStyles.approvalActions}>
              <MiniButton title="Approve once" onPress={() => void respondToApproval("accept")} tone="primary" />
              <MiniButton title="Session" onPress={() => void respondToApproval("acceptForSession")} />
              <MiniButton title="Deny" onPress={() => void respondToApproval("decline")} tone="danger" />
            </View>
          </View>
        ) : null}

        <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Diff", { projectId: route.params.projectId })} style={taskStyles.diffButton}>
          <Text style={taskStyles.diffButtonText}>View diff</Text>
        </Pressable>

        {currentMessages.length > 0 ? (
          <View style={taskStyles.messageList}>
            <View style={taskStyles.sectionHeader}>
              <Text style={taskStyles.sectionTitle}>Conversation</Text>
              <Text style={taskStyles.sectionCount}>{currentMessages.length} items</Text>
            </View>
            {currentMessages.map((message) => (
              <TimelineRow key={message.id} message={message} />
            ))}
          </View>
        ) : (
          <View style={taskStyles.emptyState}>
            <Text style={taskStyles.emptyLogo}>⌘</Text>
          </View>
        )}
      </ScrollView>

      {isContextMenuOpen ? <Pressable accessibilityLabel="Close context menu" onPress={() => setIsContextMenuOpen(false)} style={taskStyles.dismissLayer} /> : null}

      <View pointerEvents="box-none" style={[taskStyles.composerLayer, { paddingBottom: composerBottomInset }]}>
        {isContextMenuOpen ? (
          <View style={[taskStyles.contextMenu, { bottom: composerLift - 12 }]}>
            <MenuButton icon="⌘" title="Add photos & files" onPress={addAttachmentPreview} />
            <MenuToggle icon="◇" title="Include IDE context" enabled={includeIdeContext} onPress={() => setIncludeIdeContext((value) => !value)} />
            <MenuToggle icon="☷" title="Plan mode" enabled={planModeEnabled} onPress={() => setPlanModeEnabled((value) => !value)} />
            <MenuButton icon="▦" title="Plugins" trailing="›" onPress={() => setIsContextMenuOpen(false)} />
          </View>
        ) : null}

        <View style={taskStyles.composer}>
          {attachments.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={taskStyles.attachmentScroller}>
              {attachments.map((attachment) => (
                <View key={attachment.id} style={[taskStyles.attachmentTile, attachmentToneStyle(attachment.tone)]}>
                  <Text style={taskStyles.attachmentGlyph}>▧</Text>
                  <Text numberOfLines={1} style={taskStyles.attachmentLabel}>
                    {attachment.label}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${attachment.label}`}
                    onPress={() => removeAttachment(attachment.id)}
                    style={taskStyles.attachmentClose}
                  >
                    <Text style={taskStyles.attachmentCloseText}>×</Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          ) : null}

          <TextInput
            multiline
            onChangeText={setInstruction}
            placeholder="Ask Codex..."
            placeholderTextColor="#71717a"
            selectionColor={theme.colors.primary}
            style={taskStyles.composerInput}
            value={instruction}
          />

          <View style={taskStyles.toolbar}>
            <View style={taskStyles.toolbarLeft}>
              <ToolbarIcon active={isContextMenuOpen} label="Add context" symbol="+" onPress={() => setIsContextMenuOpen((value) => !value)} />
              <ToolbarButton active={autoReviewEnabled} label="⌁ Auto-review" onPress={() => setAutoReviewEnabled((value) => !value)} />
            </View>
            <View style={taskStyles.toolbarRight}>
              <ToolbarButton label="⚡ 5.5 XHigh" onPress={() => undefined} />
              <ToolbarIcon label="AI actions" symbol="✦" onPress={() => undefined} />
              {running && activeTurnId ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Interrupt turn" onPress={interruptTurn} style={taskStyles.stopButton}>
                  <Text style={taskStyles.stopButtonText}>■</Text>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={thread ? "Send message" : "Start realtime chat"}
                  disabled={running || !instruction.trim()}
                  onPress={startRealtimeTurn}
                  style={({ pressed }) => [taskStyles.sendButton, pressed && taskStyles.sendButtonPressed, (!instruction.trim() || running) && taskStyles.disabledButton]}
                >
                  <Text style={taskStyles.sendButtonText}>↑</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function HeaderIcon({ label, onPress, symbol }: { label: string; onPress: () => void; symbol: string }) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={taskStyles.headerIcon}>
      <Text style={taskStyles.headerIconText}>{symbol}</Text>
    </Pressable>
  );
}

function ToolbarIcon({
  active = false,
  label,
  onPress,
  symbol
}: {
  active?: boolean;
  label: string;
  onPress: () => void;
  symbol: string;
}) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={[taskStyles.toolbarIcon, active && taskStyles.toolbarIconActive]}>
      <Text style={[taskStyles.toolbarIconText, active && taskStyles.toolbarIconTextActive]}>{symbol}</Text>
    </Pressable>
  );
}

function ToolbarButton({ active = false, label, onPress }: { active?: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[taskStyles.toolbarButton, active && taskStyles.toolbarButtonActive]}>
      <Text numberOfLines={1} style={[taskStyles.toolbarButtonText, active && taskStyles.toolbarButtonTextActive]}>
        {label}
      </Text>
      <Text style={[taskStyles.toolbarChevron, active && taskStyles.toolbarButtonTextActive]}>⌄</Text>
    </Pressable>
  );
}

function MenuButton({ icon, onPress, title, trailing }: { icon: string; onPress: () => void; title: string; trailing?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={taskStyles.menuRow}>
      <View style={taskStyles.menuLeft}>
        <Text style={taskStyles.menuIcon}>{icon}</Text>
        <Text style={taskStyles.menuText}>{title}</Text>
      </View>
      {trailing ? <Text style={taskStyles.menuTrailing}>{trailing}</Text> : null}
    </Pressable>
  );
}

function MenuToggle({ enabled, icon, onPress, title }: { enabled: boolean; icon: string; onPress: () => void; title: string }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: enabled }} onPress={onPress} style={taskStyles.menuRow}>
      <View style={taskStyles.menuLeft}>
        <Text style={taskStyles.menuIcon}>{icon}</Text>
        <Text style={taskStyles.menuText}>{title}</Text>
      </View>
      <ToggleSwitch enabled={enabled} />
    </Pressable>
  );
}

function ToggleSwitch({ enabled }: { enabled: boolean }) {
  return (
    <View style={[taskStyles.switchTrack, enabled ? taskStyles.switchTrackOn : taskStyles.switchTrackOff]}>
      <View style={[taskStyles.switchKnob, enabled && taskStyles.switchKnobOn]} />
    </View>
  );
}

function MiniButton({ onPress, title, tone = "neutral" }: { onPress: () => void; title: string; tone?: "danger" | "neutral" | "primary" }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[taskStyles.miniButton, tone === "primary" && taskStyles.miniButtonPrimary, tone === "danger" && taskStyles.miniButtonDanger]}>
      <Text style={[taskStyles.miniButtonText, tone === "primary" && taskStyles.miniButtonTextPrimary, tone === "danger" && taskStyles.miniButtonTextDanger]}>
        {title}
      </Text>
    </Pressable>
  );
}

function TimelineRow({ message }: { message: TimelineItem }) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";
  const text = message.label ? `${message.label}\n${message.text}` : message.text;

  return (
    <View style={[taskStyles.timelineRow, isUser && taskStyles.timelineRowUser, isSystem && taskStyles.timelineRowSystem]}>
      <View style={taskStyles.timelineMeta}>
        <Text style={[taskStyles.timelineRole, isUser && taskStyles.timelineRoleUser, isSystem && taskStyles.timelineRoleSystem]}>{message.role}</Text>
      </View>
      <Text style={taskStyles.timelineText}>{text}</Text>
    </View>
  );
}

function buildTaskRows({
  currentInstruction,
  recentSessions,
  recentThreads,
  session,
  thread
}: {
  currentInstruction: string;
  recentSessions: TaskSessionDetail[];
  recentThreads: RealtimeThreadSummary[];
  session: TaskSessionDetail | undefined;
  thread: RealtimeThreadSummary | undefined;
}): TaskRow[] {
  const rows: TaskRow[] = [];
  const seen = new Set<string>();
  const pushRow = (row: TaskRow) => {
    if (seen.has(row.id)) return;
    seen.add(row.id);
    rows.push(row);
  };

  if (thread) {
    pushRow({ id: `thread:${thread.id}`, isActive: true, time: elapsedLabel(thread.updatedAt), title: thread.title });
  } else if (session) {
    pushRow({ id: `session:${session.id}`, isActive: true, time: elapsedLabel(session.updatedAt), title: session.title });
  } else if (currentInstruction.trim()) {
    pushRow({ id: "draft", isActive: true, time: "now", title: currentInstruction.trim() });
  }

  for (const recentThread of recentThreads) {
    pushRow({
      id: `thread:${recentThread.id}`,
      isActive: recentThread.id === thread?.id,
      time: elapsedLabel(recentThread.updatedAt),
      title: recentThread.title
    });
  }

  for (const recentSession of recentSessions) {
    pushRow({
      id: `session:${recentSession.id}`,
      isActive: recentSession.id === session?.id,
      time: elapsedLabel(recentSession.updatedAt),
      title: recentSession.title
    });
  }

  if (rows.length === 0) {
    pushRow({ id: "empty", isActive: true, time: "now", title: "Start a new Codex task" });
  }

  return rows.slice(0, 3);
}

function elapsedLabel(value: string): string {
  const elapsedMs = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(elapsedMs) || elapsedMs < 60000) return "now";
  const minutes = Math.floor(elapsedMs / 60000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function attachmentToneStyle(tone: ComposerAttachment["tone"]) {
  if (tone === "blue") return taskStyles.attachmentTileBlue;
  if (tone === "green") return taskStyles.attachmentTileGreen;
  return taskStyles.attachmentTileZinc;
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

const taskStyles = StyleSheet.create({
  activeDot: {
    borderRadius: 4,
    height: 8,
    width: 8
  },
  activeDotOff: {
    backgroundColor: "transparent"
  },
  activeDotOn: {
    backgroundColor: "#3b82f6",
    shadowColor: "#3b82f6",
    shadowOpacity: 0.75,
    shadowRadius: 8
  },
  approvalActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  approvalPanel: {
    backgroundColor: "#151517",
    borderColor: "rgba(255, 255, 255, 0.10)",
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
    padding: 12
  },
  attachmentClose: {
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.68)",
    borderRadius: 9,
    height: 18,
    justifyContent: "center",
    position: "absolute",
    right: 4,
    top: 4,
    width: 18
  },
  attachmentCloseText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 16
  },
  attachmentGlyph: {
    color: "rgba(255, 255, 255, 0.82)",
    fontSize: 18,
    fontWeight: "800"
  },
  attachmentLabel: {
    color: "#f4f4f5",
    fontSize: 10,
    fontWeight: "700",
    maxWidth: 56
  },
  attachmentScroller: {
    marginBottom: 9,
    maxHeight: 68
  },
  attachmentTile: {
    alignItems: "flex-start",
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 12,
    borderWidth: 1,
    height: 64,
    justifyContent: "flex-end",
    marginRight: 8,
    overflow: "hidden",
    padding: 7,
    width: 72
  },
  attachmentTileBlue: {
    backgroundColor: "#0f1f3d"
  },
  attachmentTileGreen: {
    backgroundColor: "#0e302d"
  },
  attachmentTileZinc: {
    backgroundColor: "#27272a"
  },
  composer: {
    backgroundColor: "#151517",
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 24,
    borderWidth: 1,
    marginHorizontal: 12,
    padding: 12,
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 18
  },
  composerInput: {
    color: "#e4e4e7",
    fontSize: 15,
    lineHeight: 20,
    maxHeight: 108,
    minHeight: 42,
    padding: 0,
    textAlignVertical: "top"
  },
  composerLayer: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    zIndex: 30
  },
  contextMenu: {
    backgroundColor: "#1c1c1f",
    borderColor: "rgba(255, 255, 255, 0.10)",
    borderRadius: 16,
    borderWidth: 1,
    gap: 2,
    left: 12,
    padding: 7,
    position: "absolute",
    width: 258,
    zIndex: 50
  },
  diffButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    borderColor: "rgba(255, 255, 255, 0.10)",
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  diffButtonText: {
    color: "#d4d4d8",
    fontSize: 12,
    fontWeight: "700"
  },
  disabledButton: {
    opacity: 0.45
  },
  dismissLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20
  },
  emptyLogo: {
    color: "#52525b",
    fontSize: 52,
    fontWeight: "300"
  },
  emptyState: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    minHeight: 180,
    opacity: 0.42
  },
  headerIcon: {
    alignItems: "center",
    height: 32,
    justifyContent: "center",
    width: 32
  },
  headerIconText: {
    color: "#a1a1aa",
    fontSize: 17,
    fontWeight: "700"
  },
  headerIcons: {
    alignItems: "center",
    flexDirection: "row",
    gap: 2
  },
  menuIcon: {
    color: "#a1a1aa",
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
    width: 20
  },
  menuLeft: {
    alignItems: "center",
    flexDirection: "row",
    flexShrink: 1,
    gap: 10
  },
  menuRow: {
    alignItems: "center",
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 42,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  menuText: {
    color: "#f4f4f5",
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "600"
  },
  menuTrailing: {
    color: "#71717a",
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 22
  },
  messageList: {
    gap: 9
  },
  miniButton: {
    alignItems: "center",
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 34,
    paddingHorizontal: 11,
    paddingVertical: 7
  },
  miniButtonDanger: {
    backgroundColor: "rgba(251, 113, 133, 0.12)",
    borderColor: "rgba(251, 113, 133, 0.55)"
  },
  miniButtonPrimary: {
    backgroundColor: "#2563eb",
    borderColor: "#3b82f6"
  },
  miniButtonText: {
    color: "#d4d4d8",
    fontSize: 12,
    fontWeight: "800"
  },
  miniButtonTextDanger: {
    color: "#fb7185"
  },
  miniButtonTextPrimary: {
    color: "#ffffff"
  },
  panelMeta: {
    color: "#a1a1aa",
    fontSize: 12,
    fontWeight: "700"
  },
  panelText: {
    color: "#d4d4d8",
    fontSize: 13,
    lineHeight: 18
  },
  panelTitle: {
    color: "#f4f4f5",
    fontSize: 15,
    fontWeight: "800"
  },
  screen: {
    backgroundColor: "#000000",
    flex: 1
  },
  sectionCount: {
    color: "#71717a",
    fontSize: 12,
    fontWeight: "700"
  },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between"
  },
  sectionTitle: {
    color: "#d4d4d8",
    fontSize: 13,
    fontWeight: "800"
  },
  sendButton: {
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36
  },
  sendButtonPressed: {
    transform: [{ scale: 0.96 }]
  },
  sendButtonText: {
    color: "#000000",
    fontSize: 23,
    fontWeight: "900",
    lineHeight: 26
  },
  statusBar: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7
  },
  stopButton: {
    alignItems: "center",
    backgroundColor: "#fb7185",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36
  },
  stopButtonText: {
    color: "#000000",
    fontSize: 15,
    fontWeight: "900"
  },
  switchKnob: {
    backgroundColor: "#ffffff",
    borderRadius: 8,
    height: 16,
    left: 2,
    position: "absolute",
    top: 2,
    width: 16
  },
  switchKnobOn: {
    transform: [{ translateX: 16 }]
  },
  switchTrack: {
    borderRadius: 10,
    height: 20,
    width: 36
  },
  switchTrackOff: {
    backgroundColor: "#3f3f46"
  },
  switchTrackOn: {
    backgroundColor: "#2563eb"
  },
  taskHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12
  },
  taskList: {
    gap: 10
  },
  taskMeta: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    paddingLeft: 10
  },
  taskPane: {
    paddingHorizontal: 16,
    paddingTop: 14
  },
  taskRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 26
  },
  taskRowTitle: {
    color: "#ffffff",
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 18
  },
  taskTime: {
    color: "#a1a1aa",
    fontSize: 12,
    fontWeight: "600"
  },
  taskTitle: {
    color: "#d4d4d8",
    fontSize: 13,
    fontWeight: "800"
  },
  timeline: {
    flex: 1
  },
  timelineContent: {
    flexGrow: 1,
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 18
  },
  timelineMeta: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between"
  },
  timelineRole: {
    color: "#a1a1aa",
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  timelineRoleSystem: {
    color: "#fbbf24"
  },
  timelineRoleUser: {
    color: "#60a5fa"
  },
  timelineRow: {
    backgroundColor: "#101012",
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 8,
    borderWidth: 1,
    gap: 6,
    padding: 10
  },
  timelineRowSystem: {
    backgroundColor: "rgba(251, 191, 36, 0.08)",
    borderColor: "rgba(251, 191, 36, 0.24)"
  },
  timelineRowUser: {
    backgroundColor: "rgba(59, 130, 246, 0.10)",
    borderColor: "rgba(59, 130, 246, 0.30)"
  },
  timelineText: {
    color: "#e4e4e7",
    fontSize: 13,
    lineHeight: 18
  },
  toolbar: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    justifyContent: "space-between",
    marginTop: 4
  },
  toolbarButton: {
    alignItems: "center",
    borderRadius: 10,
    flexDirection: "row",
    flexShrink: 1,
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 8
  },
  toolbarButtonActive: {
    backgroundColor: "rgba(59, 130, 246, 0.12)"
  },
  toolbarButtonText: {
    color: "#a1a1aa",
    flexShrink: 1,
    fontSize: 12,
    fontWeight: "700",
    maxWidth: 112
  },
  toolbarButtonTextActive: {
    color: "#3b82f6"
  },
  toolbarChevron: {
    color: "#71717a",
    fontSize: 13,
    fontWeight: "800"
  },
  toolbarIcon: {
    alignItems: "center",
    borderRadius: 17,
    height: 34,
    justifyContent: "center",
    width: 34
  },
  toolbarIconActive: {
    backgroundColor: "rgba(255, 255, 255, 0.10)"
  },
  toolbarIconText: {
    color: "#a1a1aa",
    fontSize: 22,
    fontWeight: "300",
    lineHeight: 24
  },
  toolbarIconTextActive: {
    color: "#ffffff"
  },
  toolbarLeft: {
    alignItems: "center",
    flexDirection: "row",
    flexShrink: 1,
    gap: 2,
    minWidth: 0
  },
  toolbarRight: {
    alignItems: "center",
    flexDirection: "row",
    flexShrink: 0,
    gap: 4
  },
  viewAll: {
    color: "#71717a",
    fontSize: 12,
    fontWeight: "600",
    paddingTop: 2
  }
});
