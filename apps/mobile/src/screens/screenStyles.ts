import { useMemo } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import { useAgentDockTheme } from "@agentdock/ui";

export function useScreenStyles() {
  const { theme } = useAgentDockTheme();
  const { width } = useWindowDimensions();
  const isWide = width >= 720;
  const horizontalPadding = isWide ? 32 : 18;
  const maxWidth = isWide ? 900 : undefined;

  return useMemo(
    () =>
      StyleSheet.create({
        actionGrid: {
          alignItems: "stretch",
          flexDirection: isWide ? "row" : "column",
          flexWrap: "wrap",
          gap: 8
        },
        actionsRow: {
          alignItems: "center",
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 10
        },
        cardMeta: {
          color: theme.colors.muted,
          fontSize: 13,
          lineHeight: 19
        },
        cardTitle: {
          color: theme.colors.text,
          fontSize: 16,
          fontWeight: "800",
          lineHeight: 22
        },
        centeredContainer: {
          alignSelf: "center",
          backgroundColor: theme.colors.background,
          flex: 1,
          gap: theme.spacing.md,
          justifyContent: "center",
          maxWidth,
          paddingBottom: 32,
          paddingHorizontal: horizontalPadding,
          paddingTop: 20,
          width: "100%"
        },
        container: {
          alignSelf: "center",
          backgroundColor: theme.colors.background,
          flex: 1,
          gap: theme.spacing.md,
          maxWidth,
          paddingBottom: 32,
          paddingHorizontal: horizontalPadding,
          paddingTop: 20,
          width: "100%"
        },
        divider: {
          backgroundColor: theme.colors.border,
          height: 1,
          width: "100%"
        },
        eyebrow: {
          color: theme.colors.primary,
          fontSize: 12,
          fontWeight: "800",
          letterSpacing: 0,
          textTransform: "uppercase"
        },
        header: {
          gap: 7
        },
        heroCard: {
          gap: 14,
          padding: isWide ? 22 : 18
        },
        input: {
          backgroundColor: theme.colors.input,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          color: theme.colors.text,
          fontSize: 16,
          minHeight: 48,
          paddingHorizontal: 14
        },
        label: {
          color: theme.colors.muted,
          fontSize: theme.typography.label,
          fontWeight: "800"
        },
        metric: {
          backgroundColor: theme.colors.surfaceMuted,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          flex: 1,
          gap: 4,
          minWidth: 132,
          padding: 12
        },
        metricGrid: {
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 10
        },
        metricLabel: {
          color: theme.colors.muted,
          fontSize: 12,
          fontWeight: "700"
        },
        metricValue: {
          color: theme.colors.text,
          fontSize: 18,
          fontWeight: "800"
        },
        muted: {
          color: theme.colors.muted,
          fontSize: 13,
          lineHeight: 19
        },
        scrollContainer: {
          alignSelf: "center",
          backgroundColor: theme.colors.background,
          flexGrow: 1,
          gap: theme.spacing.md,
          maxWidth,
          paddingBottom: 32,
          paddingHorizontal: horizontalPadding,
          paddingTop: 20,
          width: "100%"
        },
        section: {
          gap: 12
        },
        sectionHeader: {
          alignItems: "flex-start",
          flexDirection: isWide ? "row" : "column",
          gap: 10,
          justifyContent: "space-between"
        },
        sectionTitle: {
          color: theme.colors.text,
          fontSize: 18,
          fontWeight: "800",
          lineHeight: 24
        },
        segment: {
          alignItems: "center",
          borderRadius: theme.radius.sm,
          flex: 1,
          minHeight: 42,
          justifyContent: "center",
          paddingHorizontal: 12
        },
        segmentActive: {
          backgroundColor: theme.colors.primary
        },
        segmentInactive: {
          backgroundColor: "transparent"
        },
        segmented: {
          backgroundColor: theme.colors.surfaceMuted,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          flexDirection: "row",
          gap: 4,
          padding: 4
        },
        segmentText: {
          color: theme.colors.muted,
          fontSize: 13,
          fontWeight: "800"
        },
        segmentTextActive: {
          color: theme.colors.textInverse
        },
        stack: {
          gap: 12
        },
        subtitle: {
          color: theme.colors.muted,
          fontSize: 14,
          lineHeight: 20
        },
        text: {
          color: theme.colors.text,
          fontSize: theme.typography.body,
          lineHeight: 22
        },
        textArea: {
          minHeight: 136,
          paddingTop: 12,
          textAlignVertical: "top"
        },
        title: {
          color: theme.colors.text,
          fontSize: isWide ? 32 : 28,
          fontWeight: "900",
          letterSpacing: 0,
          lineHeight: isWide ? 38 : 33
        }
      }),
    [horizontalPadding, isWide, maxWidth, theme]
  );
}
