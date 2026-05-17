import {
  RealtimeBridgeMessageSchema,
  type RealtimeBridgeMessage,
  type RealtimeClientRequestType,
  type RealtimeCodexEvent
} from "@agentdock/shared";

const DEFAULT_BRIDGE_URL = "http://192.168.1.12:4318";

type PendingRequest = {
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
};

export class RealtimeBridgeClient {
  private socket: WebSocket | undefined;
  private connecting: Promise<void> | undefined;
  private nextId = 1;
  private readonly pending = new Map<string, PendingRequest>();
  private readonly eventHandlers = new Set<(event: RealtimeCodexEvent) => void>();

  constructor(private readonly baseUrl = process.env.EXPO_PUBLIC_AGENTDOCK_BRIDGE_URL ?? DEFAULT_BRIDGE_URL) {}

  onEvent(handler: (event: RealtimeCodexEvent) => void): () => void {
    this.eventHandlers.add(handler);
    return () => this.eventHandlers.delete(handler);
  }

  async request<T>(type: RealtimeClientRequestType, payload: Record<string, unknown> = {}, timeoutMs = 60000): Promise<T> {
    await this.connect();
    const id = `mobile_${this.nextId++}`;
    const request = new Promise<T>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Realtime request timed out: ${type}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
        timeout
      });
    });
    this.socket?.send(JSON.stringify({ id, type, payload }));
    return request;
  }

  disconnect(): void {
    this.socket?.close();
    this.socket = undefined;
    this.connecting = undefined;
    this.rejectPending(new Error("Realtime bridge disconnected."));
  }

  private async connect(): Promise<void> {
    if (this.socket?.readyState === 1) return;
    if (this.connecting) return this.connecting;
    this.connecting = new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(this.realtimeUrl);
      this.socket = socket;
      socket.onopen = () => resolve();
      socket.onerror = () => {
        reject(new Error("Could not connect to the desktop bridge realtime socket."));
      };
      socket.onclose = () => {
        this.socket = undefined;
        this.connecting = undefined;
        this.rejectPending(new Error("Desktop bridge realtime socket closed."));
      };
      socket.onmessage = (message) => this.handleMessage(message.data);
    }).finally(() => {
      this.connecting = undefined;
    });
    return this.connecting;
  }

  private handleMessage(data: unknown): void {
    let message: RealtimeBridgeMessage;
    try {
      message = RealtimeBridgeMessageSchema.parse(JSON.parse(String(data)));
    } catch {
      return;
    }

    if (message.type === "event") {
      for (const handler of this.eventHandlers) handler(message.event);
      return;
    }

    if (message.type === "response") {
      const pending = this.pending.get(message.id);
      if (!pending) return;
      clearTimeout(pending.timeout);
      this.pending.delete(message.id);
      pending.resolve(message.payload);
      return;
    }

    const pending = message.id ? this.pending.get(message.id) : undefined;
    if (pending) {
      clearTimeout(pending.timeout);
      this.pending.delete(message.id ?? "");
      pending.reject(new Error(message.error.message));
    }
  }

  private rejectPending(error: Error): void {
    for (const [id, pending] of this.pending.entries()) {
      clearTimeout(pending.timeout);
      pending.reject(error);
      this.pending.delete(id);
    }
  }

  private get realtimeUrl(): string {
    return `${this.baseUrl.replace(/^http/, "ws")}/realtime`;
  }
}

export const realtimeBridgeClient = new RealtimeBridgeClient();
