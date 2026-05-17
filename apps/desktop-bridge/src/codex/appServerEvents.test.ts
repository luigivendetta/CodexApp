import { describe, expect, it } from "vitest";
import {
  approvalResponseForRequest,
  mapAppServerNotification,
  mapAppServerRequest,
  threadToDetail
} from "./appServerEvents.js";

describe("Codex App Server event mapping", () => {
  it("maps assistant deltas and ignores raw reasoning text deltas", () => {
    expect(
      mapAppServerNotification({
        method: "item/agentMessage/delta",
        params: {
          threadId: "thread_1",
          turnId: "turn_1",
          itemId: "item_1",
          delta: "Hello"
        }
      })
    ).toMatchObject({ type: "assistant.delta", delta: "Hello" });

    expect(
      mapAppServerNotification({
        method: "item/reasoning/textDelta",
        params: {
          threadId: "thread_1",
          turnId: "turn_1",
          itemId: "item_2",
          delta: "hidden reasoning"
        }
      })
    ).toBeUndefined();
  });

  it("maps command approval requests and response decisions", () => {
    const request = {
      id: 9,
      method: "item/commandExecution/requestApproval",
      params: {
        threadId: "thread_1",
        turnId: "turn_1",
        itemId: "item_1",
        command: "npm test",
        cwd: "/repo"
      }
    };

    expect(mapAppServerRequest(request)).toMatchObject({
      type: "approval.requested",
      requestId: 9,
      approvalKind: "command",
      message: "npm test"
    });
    expect(approvalResponseForRequest(request, "accept")).toEqual({ decision: "accept" });
    expect(approvalResponseForRequest(request, "decline")).toEqual({ decision: "decline" });
  });

  it("converts stored thread items to mobile-readable history", () => {
    const detail = threadToDetail(
      {
        id: "thread_1",
        sessionId: "session_1",
        preview: "Explain repo",
        source: "vscode",
        status: { type: "idle" },
        createdAt: 1770000000,
        updatedAt: 1770000001,
        cwd: "/repo",
        turns: [
          {
            id: "turn_1",
            startedAt: 1770000000,
            items: [
              { type: "userMessage", id: "item_user", content: [{ type: "text", text: "Explain repo", text_elements: [] }] },
              { type: "agentMessage", id: "item_agent", text: "It is a service.", phase: null, memoryCitation: null }
            ]
          }
        ]
      },
      () => "project_1"
    );

    expect(detail).toMatchObject({ id: "thread_1", source: "vscode", projectId: "project_1" });
    expect(detail.messages).toEqual([
      expect.objectContaining({ role: "user", text: "Explain repo" }),
      expect.objectContaining({ role: "assistant", text: "It is a service." })
    ]);
  });
});
