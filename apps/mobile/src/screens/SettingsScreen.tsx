import { Pressable, Text, View } from "react-native";
import { Card, useAgentDockTheme, type ThemePreference } from "@agentdock/ui";
import { StatusPill } from "../components/StatusPill";
import { useScreenStyles } from "./screenStyles";

const themeOptions: Array<{ label: string; value: ThemePreference }> = [
  { label: "System", value: "system" },
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" }
];

export function SettingsScreen() {
  const styles = useScreenStyles();
  const { preference, setPreference } = useAgentDockTheme();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Preferences</Text>
        <Text style={styles.title}>Privacy & Security</Text>
        <Text style={styles.subtitle}>Tune the app experience while keeping project access and execution anchored to your desktop bridge.</Text>
      </View>
      <Card>
        <View style={styles.sectionHeader}>
          <View style={styles.stack}>
            <Text style={styles.cardTitle}>Appearance</Text>
            <Text style={styles.muted}>Choose a theme or let AgentDock follow your device setting.</Text>
          </View>
          <StatusPill label={preference} tone="primary" />
        </View>
        <View style={styles.segmented}>
          {themeOptions.map((option) => {
            const selected = option.value === preference;

            return (
              <Pressable
                accessibilityRole="button"
                key={option.value}
                onPress={() => setPreference(option.value)}
                style={[styles.segment, selected ? styles.segmentActive : styles.segmentInactive]}
              >
                <Text style={[styles.segmentText, selected && styles.segmentTextActive]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>
      <Card>
        <StatusPill label="Desktop-owned execution" tone="success" />
        <Text style={styles.cardTitle}>Source code stays local by default</Text>
        <Text style={styles.muted}>Source code is not uploaded by default. Command execution can be disabled from the desktop bridge.</Text>
      </Card>
      <Card>
        <StatusPill label="Review first" tone="accent" />
        <Text style={styles.cardTitle}>Approvals stay visible</Text>
        <Text style={styles.muted}>Patch review, changed files, and command approvals remain separate so risky work is easier to spot.</Text>
      </Card>
    </View>
  );
}
