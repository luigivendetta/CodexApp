import { afterEach, describe, expect, it, vi } from "vitest";
import { RealtimeBridgeClient } from "./realtimeBridgeClient";

class FakeWebSocket {
  static instances: FakeWebSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((message: { data: string }) => void) | null = null;

  constructor(readonly url: string) {
    FakeWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.readyState = 3;
    this.onclose?.();
  }

  open() {
    this.readyState = 1;
    this.onopen?.();
  }

  receive(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  FakeWebSocket.instances = [];
});

describe("RealtimeBridgeClient", () => {
  it("sends requests and resolves responses", async () => {
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const client = new RealtimeBridgeClient("http://bridge");
    const promise = client.request<{ ok: true }>("thread.list", { projectId: "project_1" });
    const socket = FakeWebSocket.instances[0];
    expect(socket?.url).toBe("ws://bridge/realtime");
    socket?.open();
    await flushAsync();

    const sent = JSON.parse(socket?.sent[0] ?? "{}") as { id: string; type: string };
    expect(sent.type).toBe("thread.list");
    socket?.receive({ type: "response", id: sent.id, payload: { ok: true } });

    await expect(promise).resolves.toEqual({ ok: true });
  });

  it("emits realtime events", async () => {
    vi.stubGlobal("WebSocket", FakeWebSocket);
    const client = new RealtimeBridgeClient("http://bridge");
    const events: string[] = [];
    client.onEvent((event) => events.push(event.type));

    const promise = client.request("thread.list");
    const socket = FakeWebSocket.instances[0];
    socket?.open();
    await flushAsync();
    const sent = JSON.parse(socket?.sent[0] ?? "{}") as { id: string };
    socket?.receive({
      type: "event",
      event: {
        type: "thread.started",
        thread: {
          id: "thread_1",
          title: "Chat",
          source: "appServer",
          status: "idle",
          createdAt: "2026-05-17T00:00:00.000Z",
          updatedAt: "2026-05-17T00:00:00.000Z"
        }
      }
    });
    socket?.receive({ type: "response", id: sent.id, payload: {} });

    await promise;
    expect(events).toEqual(["thread.started"]);
  });
});

function flushAsync(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
