import type { RelayEnvelope } from "@agentdock/shared";

export class RelayClient {
  private socket: WebSocket | undefined;

  connect(baseUrl: string, deviceId: string, onMessage: (event: RelayEnvelope) => void): void {
    const wsUrl = baseUrl.replace(/^http/, "ws");
    this.socket = new WebSocket(`${wsUrl}/relay?deviceId=${encodeURIComponent(deviceId)}`);
    this.socket.onmessage = (message) => {
      onMessage(JSON.parse(String(message.data)) as RelayEnvelope);
    };
  }

  send(event: RelayEnvelope): void {
    this.socket?.send(JSON.stringify(event));
  }

  close(): void {
    this.socket?.close();
    this.socket = undefined;
  }
}
