import { describe, expect, it, vi } from "vitest";
import { BridgeClient } from "./bridgeClient";

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body)
  } as Response;
}

describe("BridgeClient", () => {
  it("loads projects and project sessions", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ projects: [{ id: "project_1", name: "Repo", path: "/repo" }] }))
      .mockResolvedValueOnce(jsonResponse({ sessions: [] }));
    const client = new BridgeClient("http://bridge", fetchImpl);

    await expect(client.projects()).resolves.toHaveLength(1);
    await expect(client.sessions("project_1")).resolves.toHaveLength(0);
    expect(fetchImpl).toHaveBeenLastCalledWith(
      "http://bridge/sessions?projectId=project_1",
      expect.objectContaining({ headers: expect.any(Headers) })
    );
  });

  it("starts tasks and returns persisted session detail", async () => {
    const session = {
      id: "session_1",
      projectId: "project_1",
      title: "Question",
      status: "completed",
      provider: "mock",
      mode: "read-only",
      instruction: "Question",
      messages: [],
      events: [],
      createdAt: "2026-05-17T00:00:00.000Z",
      updatedAt: "2026-05-17T00:00:01.000Z"
    };
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ session }));
    const client = new BridgeClient("http://bridge", fetchImpl);

    await expect(
      client.startTask({ projectId: "project_1", instruction: "Question", mode: "read-only" })
    ).resolves.toMatchObject({ id: "session_1" });
  });
});
