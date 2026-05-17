import { Text, View } from "react-native";
import { Card } from "@agentdock/ui";
import { StatusPill } from "../components/StatusPill";
import { useScreenStyles } from "./screenStyles";

export function NotificationsScreen() {
  const styles = useScreenStyles();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Task signals</Text>
        <Text style={styles.title}>Notifications</Text>
        <Text style={styles.subtitle}>Completion, failures, approval requests, and changed-file alerts will appear here.</Text>
      </View>
      <Card>
        <StatusPill label="Quiet" tone="accent" />
        <Text style={styles.cardTitle}>No recent notifications</Text>
        <Text style={styles.muted}>AgentDock will keep this feed focused on events that need awareness or action.</Text>
      </Card>
    </View>
  );
}
