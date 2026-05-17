import type { Device, RegisterDeviceRequest } from "@agentdock/shared";
import { createId } from "../../common/crypto/ids.js";

export class DeviceStore {
  private readonly devices = new Map<string, Device>();

  register(userId: string, request: RegisterDeviceRequest): Device {
    const now = new Date().toISOString();
    const device: Device = {
      id: createId(request.type),
      userId,
      type: request.type,
      name: request.name,
      platform: request.platform,
      publicKey: request.publicKey,
      trusted: request.type === "desktop",
      online: false,
      createdAt: now
    };
    this.devices.set(device.id, device);
    return device;
  }

  listForUser(userId: string): Device[] {
    return [...this.devices.values()].filter((device) => device.userId === userId && !device.revokedAt);
  }

  get(deviceId: string): Device | undefined {
    return this.devices.get(deviceId);
  }

  markOnline(deviceId: string, online: boolean): Device | undefined {
    const device = this.devices.get(deviceId);
    if (!device) return undefined;
    const updated: Device = {
      ...device,
      online,
      lastSeenAt: new Date().toISOString()
    };
    this.devices.set(deviceId, updated);
    return updated;
  }

  revoke(userId: string, deviceId: string): boolean {
    const device = this.devices.get(deviceId);
    if (!device || device.userId !== userId) return false;
    this.devices.set(deviceId, {
      ...device,
      trusted: false,
      online: false,
      revokedAt: new Date().toISOString()
    });
    return true;
  }

  deleteForUser(userId: string): void {
    for (const [deviceId, device] of this.devices.entries()) {
      if (device.userId === userId) this.devices.delete(deviceId);
    }
  }
}
