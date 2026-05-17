import type {
  Device,
  LoginResponse,
  PairingConfirmResponse,
  Project,
  PublicKey,
  RegisterDeviceResponse
} from "@agentdock/shared";
import { saveSecureValue } from "./storage";

const DEFAULT_BASE_URL = "http://127.0.0.1:4317";

export class ApiClient {
  constructor(
    private readonly baseUrl = process.env.EXPO_PUBLIC_AGENTDOCK_BACKEND_URL ?? DEFAULT_BASE_URL,
    private accessToken: string | undefined = undefined
  ) {}

  setAccessToken(token: string): void {
    this.accessToken = token;
  }

  async login(email: string): Promise<LoginResponse> {
    const response = await this.request<LoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, developmentToken: "dev-agentdock-token" })
    });
    this.setAccessToken(response.accessToken);
    await saveSecureValue("access-token", response.accessToken);
    return response;
  }

  async registerMobileDevice(name: string, publicKey: PublicKey): Promise<RegisterDeviceResponse> {
    return this.request<RegisterDeviceResponse>("/devices/register", {
      method: "POST",
      body: JSON.stringify({
        type: "mobile",
        name,
        platform: "ios",
        publicKey
      })
    });
  }

  async devices(): Promise<Device[]> {
    const response = await this.request<{ devices: Device[] }>("/devices");
    return response.devices;
  }

  async confirmPairing(payload: unknown): Promise<PairingConfirmResponse> {
    return this.request<PairingConfirmResponse>("/pairing/confirm", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  }

  async mockProjects(): Promise<Project[]> {
    return [];
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set("content-type", "application/json");
    if (this.accessToken) headers.set("authorization", `Bearer ${this.accessToken}`);
    const response = await fetch(`${this.baseUrl}${path}`, { ...init, headers });
    if (!response.ok) {
      throw new Error(`${response.status} ${await response.text()}`);
    }
    return (await response.json()) as T;
  }
}

export const api = new ApiClient();
