import { Text, View } from "react-native";
import { Card } from "@agentdock/ui";
import { StatusPill } from "../components/StatusPill";
import { useScreenStyles } from "./screenStyles";

export function ApprovalQueueScreen() {
  const styles = useScreenStyles();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Human review</Text>
        <Text style={styles.title}>Approvals</Text>
        <Text style={styles.subtitle}>Commands, patch requests, and Codex approval checkpoints will queue here.</Text>
      </View>
      <Card>
        <StatusPill label="Empty" tone="neutral" />
        <Text style={styles.cardTitle}>Nothing needs review</Text>
        <Text style={styles.muted}>When a desktop task needs confirmation, this screen will show the request with the relevant context.</Text>
      </Card>
    </View>
  );
}
