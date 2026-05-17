import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, View } from "react-native";
import { Button, Card, useAgentDockTheme } from "@agentdock/ui";
import type { RealtimeThreadSummary, TaskSessionDetail } from "@agentdock/shared";
import type { RootStackParamList } from "../../App";
import { StatusPill } from "../components/StatusPill";
import { bridgeClient } from "../services/bridgeClient";
import { realtimeBridgeClient } from "../services/realtimeBridgeClient";
import { useScreenStyles } from "./screenStyles";

type Props = NativeStackScreenProps<RootStackParamList, "ProjectSessions">;

export function ProjectSessionsScreen({ navigation, route }: Props) {
  const styles = useScreenStyles();
  const { theme } = useAgentDockTheme();
  const [threads, setThreads] = useState<RealtimeThreadSummary[]>([]);
  const [sessions, setSessions] = useState<TaskSessionDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [historySource, setHistorySource] = useState<"app-server" | "agentdock">("app-server");

  const loadSessions = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const result = await realtimeBridgeClient.request<{ threads: RealtimeThreadSummary[] }>("thread.list", {
          projectId: route.params.projectId
        });
        setThreads(result.threads);
        setSessions([]);
        setHistorySource("app-server");
      } catch {
        setThreads([]);
        setSessions(await bridgeClient.sessions(route.params.projectId));
        setHistorySource("agentdock");
      }
    } catch (error) {
      Alert.alert("Could not load chats", error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [route.params.projectId]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContainer}
      refreshControl={
        <RefreshControl
          colors={[theme.colors.primary]}
          refreshing={refreshing}
          tintColor={theme.colors.primary}
          onRefresh={() => void loadSessions(true)}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Project workspace</Text>
        <Text style={styles.title}>{route.params.projectName}</Text>
        <Text style={styles.subtitle}>
          {historySource === "app-server"
            ? "Realtime Codex App Server and VS Code-visible chats for this repo."
            : "App Server history is unavailable, showing AgentDock task history."}
        </Text>
      </View>
      <View style={styles.actionGrid}>
        <Button
          title="New chat"
          onPress={() =>
            navigation.navigate("Task", {
              projectId: route.params.projectId,
              projectName: route.params.projectName
            })
          }
        />
        <Button title="View diff" variant="secondary" onPress={() => navigation.navigate("Diff", { projectId: route.params.projectId })} />
      </View>
      {loading ? <ActivityIndicator color={theme.colors.primary} /> : null}
      {!loading && threads.length === 0 && sessions.length === 0 ? (
        <Card>
          <Text style={styles.cardTitle}>No previous chats yet</Text>
          <Text style={styles.muted}>Start a new read-only chat to create the first realtime session.</Text>
        </Card>
      ) : null}
      {threads.map((thread) => (
        <Card key={thread.id}>
          <View style={styles.sectionHeader}>
            <View style={styles.stack}>
              <Text style={styles.cardTitle}>{thread.title}</Text>
              <Text style={styles.cardMeta}>
                {thread.source} | Updated {new Date(thread.updatedAt).toLocaleString()}
              </Text>
            </View>
            <StatusPill
              label={thread.status}
              tone={thread.status === "idle" || thread.status === "notLoaded" ? "success" : thread.status === "active" ? "primary" : "warning"}
            />
          </View>
          <View style={styles.actionsRow}>
            <StatusPill label="Codex App Server" tone="accent" />
            {thread.source === "vscode" ? <StatusPill label="VS Code" tone="primary" /> : null}
          </View>
          <Button
            title="Open chat"
            variant="secondary"
            onPress={() =>
              navigation.navigate("Task", {
                projectId: route.params.projectId,
                projectName: route.params.projectName,
                threadId: thread.id
              })
            }
          />
        </Card>
      ))}
      {sessions.map((session) => (
        <Card key={session.id}>
          <View style={styles.sectionHeader}>
            <View style={styles.stack}>
              <Text style={styles.cardTitle}>{session.title}</Text>
              <Text style={styles.cardMeta}>
                {session.provider} | Updated {new Date(session.updatedAt).toLocaleString()}
              </Text>
            </View>
            <StatusPill
              label={session.status}
              tone={
                session.status === "completed"
                  ? "success"
                  : session.status === "failed" || session.status === "cancelled"
                    ? "danger"
                    : session.status === "requires-approval"
                      ? "warning"
                      : "primary"
              }
            />
          </View>
          <View style={styles.actionsRow}>
            <StatusPill label={session.mode} tone={session.mode === "read-only" ? "accent" : "warning"} />
            {session.diffSummary ? <StatusPill label={`${session.diffSummary.files.length} changed files`} tone="primary" /> : null}
          </View>
          <Button
            title="Open chat"
            variant="secondary"
            onPress={() =>
              navigation.navigate("Task", {
                projectId: route.params.projectId,
                projectName: route.params.projectName,
                sessionId: session.id
              })
            }
          />
        </Card>
      ))}
    </ScrollView>
  );
}
