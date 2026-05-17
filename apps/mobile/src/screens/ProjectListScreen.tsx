import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, View } from "react-native";
import { Button, Card, useAgentDockTheme } from "@agentdock/ui";
import type { Project } from "@agentdock/shared";
import type { RootStackParamList } from "../../App";
import { StatusPill } from "../components/StatusPill";
import { bridgeClient } from "../services/bridgeClient";
import { useScreenStyles } from "./screenStyles";

type Props = NativeStackScreenProps<RootStackParamList, "Projects">;

export function ProjectListScreen({ navigation }: Props) {
  const styles = useScreenStyles();
  const { theme } = useAgentDockTheme();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadProjects = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);
      setProjects(await bridgeClient.projects());
    } catch (error) {
      Alert.alert("Could not load projects", error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContainer}
      refreshControl={
        <RefreshControl
          colors={[theme.colors.primary]}
          refreshing={refreshing}
          tintColor={theme.colors.primary}
          onRefresh={() => void loadProjects(true)}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Desktop bridge</Text>
        <Text style={styles.title}>Projects</Text>
        <Text style={styles.subtitle}>Choose an allowlisted workspace and continue with a previous chat or start fresh.</Text>
      </View>
      {loading ? <ActivityIndicator color={theme.colors.primary} /> : null}
      {!loading && projects.length === 0 ? (
        <Card>
          <Text style={styles.cardTitle}>No projects registered</Text>
          <Text style={styles.muted}>Add a workspace from the bridge API or desktop setup flow.</Text>
        </Card>
      ) : null}
      {projects.map((project) => (
        <Card key={project.id}>
          <View style={styles.sectionHeader}>
            <View style={styles.stack}>
              <Text style={styles.cardTitle}>{project.name}</Text>
              <Text style={styles.cardMeta} numberOfLines={2}>
                {project.path}
              </Text>
            </View>
            <StatusPill label={project.remoteEnabled ? "Remote on" : "Local only"} tone={project.remoteEnabled ? "success" : "neutral"} />
          </View>
          <View style={styles.actionsRow}>
            {project.gitBranch ? <StatusPill label={project.gitBranch} tone="primary" /> : null}
            <StatusPill
              label={project.commandExecutionEnabled ? "Commands enabled" : "Commands locked"}
              tone={project.commandExecutionEnabled ? "accent" : "warning"}
            />
          </View>
          <Button
            title="Open chats"
            variant="secondary"
            onPress={() =>
              navigation.navigate("ProjectSessions", {
                projectId: project.id,
                projectName: project.name
              })
            }
          />
        </Card>
      ))}
    </ScrollView>
  );
}
