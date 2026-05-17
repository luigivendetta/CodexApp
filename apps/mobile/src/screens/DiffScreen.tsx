import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Text, View } from "react-native";
import { Card, DiffViewer, useAgentDockTheme } from "@agentdock/ui";
import type { DiffSummary } from "@agentdock/shared";
import type { RootStackParamList } from "../../App";
import { bridgeClient } from "../services/bridgeClient";
import { useScreenStyles } from "./screenStyles";

type Props = NativeStackScreenProps<RootStackParamList, "Diff">;

export function DiffScreen({ route }: Props) {
  const styles = useScreenStyles();
  const { theme } = useAgentDockTheme();
  const [diff, setDiff] = useState<DiffSummary | undefined>();
  const [loading, setLoading] = useState(true);
  const additions = diff?.files.reduce((total, file) => total + file.additions, 0) ?? 0;
  const deletions = diff?.files.reduce((total, file) => total + file.deletions, 0) ?? 0;

  useEffect(() => {
    let mounted = true;
    async function loadDiff() {
      try {
        setLoading(true);
        const loaded = await bridgeClient.diff(route.params.projectId);
        if (mounted) setDiff(loaded);
      } catch (error) {
        Alert.alert("Could not load diff", error instanceof Error ? error.message : "Unknown error");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void loadDiff();
    return () => {
      mounted = false;
    };
  }, [route.params.projectId]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Review changes</Text>
        <Text style={styles.title}>Changed Files</Text>
        <Text style={styles.subtitle}>Inspect file-level changes from your desktop workspace before approving anything.</Text>
      </View>
      {diff ? (
        <View style={styles.metricGrid}>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Files</Text>
            <Text style={styles.metricValue}>{diff.files.length}</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Added</Text>
            <Text style={[styles.metricValue, { color: theme.colors.success }]}>+{additions}</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Deleted</Text>
            <Text style={[styles.metricValue, { color: theme.colors.danger }]}>-{deletions}</Text>
          </View>
        </View>
      ) : null}
      {loading ? <ActivityIndicator color={theme.colors.primary} /> : null}
      {!loading && !diff ? (
        <Card>
          <Text style={styles.cardTitle}>No diff available</Text>
          <Text style={styles.muted}>There are no desktop workspace changes to display for this project.</Text>
        </Card>
      ) : null}
      {diff ? <DiffViewer diff={diff} /> : null}
    </View>
  );
}
