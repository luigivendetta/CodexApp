import { RelayEnvelopeSchema, type RelayEnvelope } from "@agentdock/shared";
import type { AuditStore } from "../audit/auditStore.js";
import type { DeviceStore } from "../devices/deviceStore.js";

type SocketLike = {
  send(data: string): void;
  close(code?: number, reason?: string): void;
};

export class RelayHub {
  private readonly sockets = new Map<string, SocketLike>();

  constructor(
    private readonly devices: DeviceStore,
    private readonly audit: AuditStore
  ) {}

  connect(deviceId: string, socket: SocketLike): void {
    this.sockets.set(deviceId, socket);
    this.devices.markOnline(deviceId, true);
  }

  disconnect(deviceId: string): void {
    this.sockets.delete(deviceId);
    this.devices.markOnline(deviceId, false);
  }

  route(rawMessage: string): { ok: true; event: RelayEnvelope } | { ok: false; error: string } {
    const parsedJson = safeJson(rawMessage);
    if (!parsedJson.ok) return { ok: false, error: "Invalid JSON message." };

    const parsed = RelayEnvelopeSchema.safeParse(parsedJson.value);
    if (!parsed.success) return { ok: false, error: parsed.error.message };

    const event = parsed.data;
    if (!event.targetDeviceId) return { ok: false, error: "targetDeviceId is required for relay routing." };

    const sender = this.devices.get(event.senderDeviceId);
    const target = this.devices.get(event.targetDeviceId);
    if (!sender || sender.revokedAt) return { ok: false, error: "Sender device is not trusted." };
    if (!target || target.revokedAt || sender.userId !== target.userId) {
      return { ok: false, error: "Target device is not trusted." };
    }

    const socket = this.sockets.get(event.targetDeviceId);
    if (!socket) return { ok: false, error: "Target device is offline." };

    socket.send(JSON.stringify(event));
    this.audit.append({
      userId: sender.userId,
      deviceId: sender.id,
      action: event.type === "command.request" ? "command.request" : "task.create",
      metadata: {
        eventType: event.type,
        targetDeviceId: event.targetDeviceId,
        encrypted: event.encrypted
      }
    });
    return { ok: true, event };
  }
}

function safeJson(input: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(input) as unknown };
  } catch {
    return { ok: false };
  }
}
