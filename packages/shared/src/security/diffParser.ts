import type { DiffFile, DiffLine, DiffSummary } from "../schemas/diffs.js";

function statusFromHeader(header: string): DiffFile["status"] {
  if (header.includes("new file mode")) return "added";
  if (header.includes("deleted file mode")) return "deleted";
  if (header.includes("rename from")) return "renamed";
  return "modified";
}

function parseHunkLocation(line: string): { oldLine?: number; newLine?: number } {
  const match = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
  if (!match) return {};
  return { oldLine: Number(match[1]), newLine: Number(match[2]) };
}

export function parseUnifiedDiff(projectId: string, diff: string, maxFiles = 200): DiffSummary {
  const files: DiffFile[] = [];
  let current: DiffFile | undefined;
  let oldLine: number | undefined;
  let newLine: number | undefined;
  let truncated = false;

  for (const rawLine of diff.split(/\r?\n/)) {
    if (rawLine.startsWith("diff --git ")) {
      if (files.length >= maxFiles) {
        truncated = true;
        break;
      }
      const parts = rawLine.split(" ");
      const oldPath = parts[2]?.replace(/^a\//, "");
      const path = parts[3]?.replace(/^b\//, "") ?? oldPath ?? "unknown";
      current = {
        path,
        oldPath,
        status: "modified",
        additions: 0,
        deletions: 0,
        hunks: []
      };
      files.push(current);
      oldLine = undefined;
      newLine = undefined;
      continue;
    }

    if (!current) continue;

    if (
      rawLine.startsWith("new file mode") ||
      rawLine.startsWith("deleted file mode") ||
      rawLine.startsWith("rename from")
    ) {
      current.status = statusFromHeader(rawLine);
      continue;
    }

    if (rawLine.startsWith("rename to ")) {
      current.path = rawLine.slice("rename to ".length);
      current.status = "renamed";
      continue;
    }

    if (rawLine.startsWith("@@")) {
      const location = parseHunkLocation(rawLine);
      oldLine = location.oldLine;
      newLine = location.newLine;
      current.hunks.push({ type: "hunk", content: rawLine });
      continue;
    }

    const line: DiffLine | undefined = (() => {
      if (rawLine.startsWith("+") && !rawLine.startsWith("+++")) {
        const parsed = { type: "add" as const, newLine, content: rawLine.slice(1) };
        current.additions += 1;
        newLine = newLine === undefined ? undefined : newLine + 1;
        return parsed;
      }
      if (rawLine.startsWith("-") && !rawLine.startsWith("---")) {
        const parsed = { type: "delete" as const, oldLine, content: rawLine.slice(1) };
        current.deletions += 1;
        oldLine = oldLine === undefined ? undefined : oldLine + 1;
        return parsed;
      }
      if (rawLine.startsWith(" ")) {
        const parsed = { type: "context" as const, oldLine, newLine, content: rawLine.slice(1) };
        oldLine = oldLine === undefined ? undefined : oldLine + 1;
        newLine = newLine === undefined ? undefined : newLine + 1;
        return parsed;
      }
      return undefined;
    })();

    if (line) current.hunks.push(line);
  }

  return { projectId, files, truncated };
}
