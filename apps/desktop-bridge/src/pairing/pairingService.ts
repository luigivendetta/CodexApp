import type {
  PairingChallenge,
  PairingConfirmResponse,
  RegisterDeviceResponse
} from "@agentdock/shared";
import type { BridgeConfig } from "../config/bridgeConfig.js";
import { saveBridgeConfig } from "../config/bridgeConfig.js";
import { LocalKeyStore } from "../crypto/localKeys.js";

export class PairingService {
  constructor(
    private readonly config: BridgeConfig,
    private readonly keys = new LocalKeyStore()
  ) {}

  async start(): Promise<{ challenge: PairingChallenge; qrPayload: string }> {
    const keyMaterial = this.keys.loadOrCreate();
    const desktopDeviceId = await this.ensureDesktopDevice(keyMaterial.publicKey);
    const response = await fetch(`${this.config.backendBaseUrl}/pairing/start`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        desktopDeviceId,
        desktopName: this.config.bridgeName,
        desktopPublicKey: keyMaterial.publicKey
      })
    });

    if (!response.ok) {
      throw new Error(`Pairing start failed: ${response.status} ${await response.text()}`);
    }
    const challenge = (await response.json()) as PairingChallenge;
    return { challenge, qrPayload: JSON.stringify(challenge) };
  }

  async confirmFromMobilePayload(payload: unknown): Promise<PairingConfirmResponse> {
    const response = await fetch(`${this.config.backendBaseUrl}/pairing/confirm`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(payload)
    });
    if (!response.ok) {
      throw new Error(`Pairing confirm failed: ${response.status} ${await response.text()}`);
    }
    return (await response.json()) as PairingConfirmResponse;
  }

  private async ensureDesktopDevice(publicKey: unknown): Promise<string> {
    if (this.config.desktopDeviceId) return this.config.desktopDeviceId;
    const response = await fetch(`${this.config.backendBaseUrl}/devices/register`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        type: "desktop",
        name: this.config.bridgeName,
        platform: platformName(),
        publicKey
      })
    });
    if (!response.ok) {
      throw new Error(`Desktop registration failed: ${response.status} ${await response.text()}`);
    }
    const body = (await response.json()) as RegisterDeviceResponse;
    this.config.desktopDeviceId = body.device.id;
    saveBridgeConfig(this.config);
    return body.device.id;
  }

  private headers(): Record<string, string> {
    return {
      "content-type": "application/json",
      authorization: `Bearer ${this.config.developmentAuthToken}`
    };
  }
}

function platformName(): "macos" | "windows" | "linux" | "unknown" {
  if (process.platform === "darwin") return "macos";
  if (process.platform === "win32") return "windows";
  if (process.platform === "linux") return "linux";
  return "unknown";
}
