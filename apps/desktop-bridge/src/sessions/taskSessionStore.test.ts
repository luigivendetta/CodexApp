import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { TaskSessionStore } from "./taskSessionStore.js";

let tempDir: string | undefined;

afterEach(() => {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  tempDir = undefined;
});

describe("TaskSessionStore", () => {
  it("persists completed sessions and redacts secrets", () => {
    tempDir = mkdtempSync(join(tmpdir(), "agentdock-sessions-"));
    const store = new TaskSessionStore(join(tempDir, "sessions.json"));
    const session = store.create({
      sessionId: "session_test",
      project: {
        id: "project_test",
        name: "Test Project",
        path: tempDir,
        remoteEnabled: true,
        commandExecutionEnabled: true
      },
      instruction: "Summarize this repo with OPENAI_API_KEY=sk-abc12345678901234567890",
      mode: "read-only",
      provider: "mock"
    });

    const completed = store.complete(session.id, [
      { type: "started", provider: "mock" },
      { type: "delta", stream: "assistant", delta: "Answer TOKEN=super-secret-value" },
      { type: "completed", finalMessage: "Answer TOKEN=super-secret-value" }
    ]);

    expect(completed.status).toBe("completed");
    expect(completed.messages.at(0)?.text).not.toContain("sk-");
    expect(completed.finalMessage).toContain("[REDACTED]");
    expect(store.list("project_test")).toHaveLength(1);
    expect(store.get("session_test")?.messages).toHaveLength(2);
  });
});
