import { describe, expect, it } from "vitest";
import {
  TaskCreatePayloadSchema,
  TaskRunResponseSchema,
  TaskSessionDetailSchema
} from "./sessions.js";

describe("task session schemas", () => {
  it("defaults new tasks to read-only mode", () => {
    const parsed = TaskCreatePayloadSchema.parse({
      projectId: "project_test",
      instruction: "Summarize this repo"
    });

    expect(parsed.mode).toBe("read-only");
  });

  it("validates persisted session detail and run responses", () => {
    const session = TaskSessionDetailSchema.parse({
      id: "session_test",
      projectId: "project_test",
      projectName: "Test Project",
      title: "Summarize this repo",
      status: "completed",
      provider: "mock",
      mode: "read-only",
      instruction: "Summarize this repo",
      messages: [
        {
          id: "message_user",
          role: "user",
          text: "Summarize this repo",
          createdAt: "2026-05-17T00:00:00.000Z"
        },
        {
          id: "message_assistant",
          role: "assistant",
          text: "A useful answer",
          createdAt: "2026-05-17T00:00:01.000Z"
        }
      ],
      events: [
        { type: "started", provider: "mock" },
        { type: "delta", stream: "assistant", delta: "A useful answer" },
        { type: "completed", finalMessage: "A useful answer" }
      ],
      finalMessage: "A useful answer",
      createdAt: "2026-05-17T00:00:00.000Z",
      updatedAt: "2026-05-17T00:00:01.000Z",
      completedAt: "2026-05-17T00:00:01.000Z"
    });

    expect(TaskRunResponseSchema.parse({ session }).session.messages).toHaveLength(2);
  });
});
