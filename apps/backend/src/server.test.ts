import { describe, expect, it } from "vitest";
import { createBackendServer } from "./server.js";

describe("backend server", () => {
  it("reports health", async () => {
    const app = createBackendServer({
      host: "127.0.0.1",
      port: 0,
      publicBaseUrl: "http://127.0.0.1:0",
      developmentAuthToken: "dev-agentdock-token"
    });
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ ok: true, service: "agentdock-backend" });
  });
});
