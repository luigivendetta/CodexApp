import { StyleSheet, Text, View } from "react-native";
import { useAgentDockTheme } from "@agentdock/ui";

type StatusPillTone = "primary" | "success" | "warning" | "danger" | "accent" | "neutral";

type StatusPillProps = {
  label: string;
  tone?: StatusPillTone;
};

export function StatusPill({ label, tone = "neutral" }: StatusPillProps) {
  const { theme } = useAgentDockTheme();
  const colors = theme.colors;
  const palette = {
    accent: { backgroundColor: colors.accentSoft, borderColor: colors.accent, color: colors.accent },
    danger: { backgroundColor: colors.dangerSoft, borderColor: colors.danger, color: colors.danger },
    neutral: { backgroundColor: colors.surfaceMuted, borderColor: colors.borderStrong, color: colors.muted },
    primary: { backgroundColor: colors.primarySoft, borderColor: colors.primary, color: colors.primary },
    success: { backgroundColor: colors.successSoft, borderColor: colors.success, color: colors.success },
    warning: { backgroundColor: colors.warningSoft, borderColor: colors.warning, color: colors.warning }
  }[tone];

  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          borderRadius: theme.radius.sm
        }
      ]}
    >
      <Text style={[styles.text, { color: palette.color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 5
  },
  text: {
    fontSize: 12,
    fontWeight: "800"
  }
});
