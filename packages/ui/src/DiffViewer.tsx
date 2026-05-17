import type { DiffSummary } from "@agentdock/shared";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useAgentDockTheme } from "./theme.js";

type DiffViewerProps = {
  diff: DiffSummary;
};

export function DiffViewer({ diff }: DiffViewerProps) {
  const { theme } = useAgentDockTheme();

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {diff.files.map((file) => (
        <View
          key={`${file.status}:${file.path}`}
          style={[
            styles.file,
            theme.shadow.card,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md
            }
          ]}
        >
          <View style={styles.fileHeader}>
            <View style={styles.fileTitleWrap}>
              <Text style={[styles.fileStatus, { color: theme.colors.primary }]}>{file.status.toUpperCase()}</Text>
              <Text style={[styles.fileTitle, { color: theme.colors.text }]} numberOfLines={2}>
                {file.path}
              </Text>
            </View>
            <Text style={[styles.counts, { color: theme.colors.muted }]}>
              +{file.additions} -{file.deletions}
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.lines}>
              {file.hunks.slice(0, 200).map((line, index) => {
                const isAdd = line.type === "add";
                const isDelete = line.type === "delete";
                const isHunk = line.type === "hunk";

                return (
                  <Text
                    key={`${file.path}:${index}`}
                    style={[
                      styles.line,
                      {
                        backgroundColor: isAdd
                          ? theme.colors.successSoft
                          : isDelete
                            ? theme.colors.dangerSoft
                            : isHunk
                              ? theme.colors.primarySoft
                              : "transparent",
                        color: isAdd
                          ? theme.colors.success
                          : isDelete
                            ? theme.colors.danger
                            : isHunk
                              ? theme.colors.primary
                              : theme.colors.text
                      }
                    ]}
                  >
                    {line.type === "add" ? "+" : line.type === "delete" ? "-" : " "}
                    {line.content}
                  </Text>
                );
              })}
            </View>
          </ScrollView>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  counts: {
    fontSize: 12,
    fontWeight: "700"
  },
  file: {
    borderWidth: 1,
    marginBottom: 12,
    overflow: "hidden"
  },
  fileHeader: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    padding: 14
  },
  fileStatus: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0
  },
  fileTitle: {
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20
  },
  fileTitleWrap: {
    flex: 1,
    gap: 4
  },
  line: {
    fontFamily: "Courier",
    fontSize: 12,
    lineHeight: 18,
    minWidth: 520,
    paddingHorizontal: 8,
    paddingVertical: 3
  },
  lines: {
    paddingBottom: 10
  }
});
