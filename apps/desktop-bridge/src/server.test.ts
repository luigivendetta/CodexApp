import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createBridgeServer } from "./server.js";

let tempDir: string | undefined;

afterEach(() => {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  tempDir = undefined;
});

describe("desktop bridge server sessions", () => {
  it("runs a mock task and exposes it through session list/detail routes", async () => {
    tempDir = mkdtempSync(join(tmpdir(), "agentdock-bridge-"));
    const app = createBridgeServer({
      bridgeName: "Test Bridge",
      host: "127.0.0.1",
      port: 0,
      backendBaseUrl: "http://127.0.0.1:4317",
      developmentAuthToken: "dev-agentdock-token",
      configPath: join(tempDir, "bridge.json"),
      commandExecutionEnabled: true,
      projects: [
        {
          id: "project_test",
          name: "Test Project",
          path: tempDir,
          remoteEnabled: true,
          commandExecutionEnabled: true
        }
      ]
    });

    const taskResponse = await app.inject({
      method: "POST",
      url: "/tasks",
      headers: { "content-type": "application/json" },
      payload: {
        projectId: "project_test",
        instruction: "Explain this repo",
        mode: "read-only",
        preferredProvider: "mock"
      }
    });

    expect(taskResponse.statusCode).toBe(200);
    const taskBody = taskResponse.json();
    expect(taskBody.session).toMatchObject({
      projectId: "project_test",
      provider: "mock",
      status: "completed"
    });

    const listResponse = await app.inject({
      method: "GET",
      url: "/sessions?projectId=project_test"
    });
    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json().sessions).toHaveLength(1);

    const detailResponse = await app.inject({
      method: "GET",
      url: `/sessions/${taskBody.session.id}`
    });
    expect(detailResponse.statusCode).toBe(200);
    expect(detailResponse.json().session.messages.length).toBeGreaterThanOrEqual(2);
  });
});
