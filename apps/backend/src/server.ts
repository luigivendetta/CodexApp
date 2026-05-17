import websocket from "@fastify/websocket";
import fastify from "fastify";
import {
  LoginRequestSchema,
  PairingConfirmRequestSchema,
  PairingStartRequestSchema,
  RegisterDeviceRequestSchema
} from "@agentdock/shared";
import type { BackendConfig } from "./common/config/env.js";
import { createToken } from "./common/crypto/ids.js";
import { getAuthContext } from "./modules/auth/auth.js";
import { AuditStore } from "./modules/audit/auditStore.js";
import { DeviceStore } from "./modules/devices/deviceStore.js";
import { PairingStore } from "./modules/pairing/pairingStore.js";
import { RelayHub } from "./modules/relay/relayHub.js";

export function createBackendServer(config: BackendConfig) {
  const app = fastify({ logger: true });
  const audit = new AuditStore();
  const devices = new DeviceStore();
  const pairings = new PairingStore();
  const relay = new RelayHub(devices, audit);

  app.register(websocket);

  app.get("/health", async () => ({
    ok: true,
    service: "agentdock-backend",
    timestamp: new Date().toISOString()
  }));

  app.post("/auth/login", async (request) => {
    const body = LoginRequestSchema.parse(request.body);
    const accessToken = body.developmentToken ?? config.developmentAuthToken;
    audit.append({ userId: "user_dev", action: "auth.login", metadata: { email: body.email } });
    return {
      accessToken,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      user: { id: "user_dev", email: body.email }
    };
  });

  app.post("/auth/logout", async (request, reply) => {
    getAuthContext(request, config);
    reply.code(204);
  });

  app.post("/devices/register", async (request) => {
    const auth = getAuthContext(request, config);
    const body = RegisterDeviceRequestSchema.parse(request.body);
    const device = devices.register(auth.userId, body);
    audit.append({ userId: auth.userId, deviceId: device.id, action: "device.register" });
    return { device };
  });

  app.get("/devices", async (request) => {
    const auth = getAuthContext(request, config);
    return { devices: devices.listForUser(auth.userId) };
  });

  app.delete<{ Params: { id: string } }>("/devices/:id", async (request, reply) => {
    const auth = getAuthContext(request, config);
    const revoked = devices.revoke(auth.userId, request.params.id);
    if (!revoked) return reply.code(404).send({ code: "not_found", message: "Device not found." });
    audit.append({ userId: auth.userId, deviceId: request.params.id, action: "device.revoke" });
    return { revoked: true };
  });

  app.post("/pairing/start", async (request) => {
    const auth = getAuthContext(request, config);
    const body = PairingStartRequestSchema.parse(request.body);
    const challenge = pairings.start(auth.userId, body, config.publicBaseUrl);
    audit.append({
      userId: auth.userId,
      deviceId: body.desktopDeviceId,
      action: "pairing.start",
      metadata: { challengeId: challenge.challengeId }
    });
    return challenge;
  });

  app.post("/pairing/confirm", async (request, reply) => {
    const auth = getAuthContext(request, config);
    const body = PairingConfirmRequestSchema.parse(request.body);
    const challenge = pairings.confirm(auth.userId, body);
    if (!challenge) {
      return reply.code(400).send({ code: "pairing_invalid", message: "Pairing challenge is invalid or expired." });
    }
    audit.append({
      userId: auth.userId,
      deviceId: body.mobileDeviceId,
      action: "pairing.confirm",
      metadata: { desktopDeviceId: challenge.desktopDeviceId }
    });
    return {
      paired: true,
      desktopDeviceId: challenge.desktopDeviceId,
      mobileDeviceId: body.mobileDeviceId
    };
  });

  app.get("/sessions", async (request) => {
    getAuthContext(request, config);
    return { sessions: [] };
  });

  app.get("/privacy/export", async (request) => {
    const auth = getAuthContext(request, config);
    return {
      user: auth,
      devices: devices.listForUser(auth.userId),
      audit: audit.listForUser(auth.userId)
    };
  });

  app.delete("/account", async (request) => {
    const auth = getAuthContext(request, config);
    devices.deleteForUser(auth.userId);
    pairings.deleteForUser(auth.userId);
    audit.deleteForUser(auth.userId);
    return { deleted: true };
  });

  app.get("/relay", { websocket: true }, (socket, request) => {
    const query = request.query as { deviceId?: string };
    const deviceId = query.deviceId ?? "";
    if (!deviceId || !devices.get(deviceId)) {
      socket.close(1008, "Registered deviceId query parameter is required.");
      return;
    }

    relay.connect(deviceId, socket);
    socket.on("message", (message: Buffer) => {
      const result = relay.route(message.toString());
      if (!result.ok) {
        socket.send(JSON.stringify({
          type: "relay.error",
          messageId: createToken(8),
          error: result.error,
          timestamp: new Date().toISOString()
        }));
      }
    });
    socket.on("close", () => relay.disconnect(deviceId));
  });

  return app;
}
