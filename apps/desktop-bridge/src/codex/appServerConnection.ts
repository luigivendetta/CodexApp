import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";

type JsonRpcId = string | number;

export type AppServerJsonRpcMessage = {
  id?: JsonRpcId;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: {
    code?: number;
    message: string;
    data?: unknown;
  };
};

type PendingRequest = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
};

type AppServerConnectionOptions = {
  codexBinary?: string | undefined;
  requestTimeoutMs?: number;
};

export class CodexAppServerConnection {
  private child: ChildProcessWithoutNullStreams | undefined;
  private nextId = 1;
  private ready = false;
  private connecting: Promise<void> | undefined;
  private readonly pending = new Map<JsonRpcId, PendingRequest>();
  private readonly notificationHandlers = new Set<(message: AppServerJsonRpcMessage) => void>();
  private readonly serverRequestHandlers = new Set<(message: AppServerJsonRpcMessage) => void>();
  private readonly diagnosticHandlers = new Set<(message: string) => void>();

  constructor(private readonly options: AppServerConnectionOptions = {}) {}

  onNotification(handler: (message: AppServerJsonRpcMessage) => void): () => void {
    this.notificationHandlers.add(handler);
    return () => this.notificationHandlers.delete(handler);
  }

  onServerRequest(handler: (message: AppServerJsonRpcMessage) => void): () => void {
    this.serverRequestHandlers.add(handler);
    return () => this.serverRequestHandlers.delete(handler);
  }

  onDiagnostic(handler: (message: string) => void): () => void {
    this.diagnosticHandlers.add(handler);
    return () => this.diagnosticHandlers.delete(handler);
  }

  async connect(): Promise<void> {
    if (this.ready) return;
    if (this.connecting) return this.connecting;
    this.connecting = this.connectInternal().finally(() => {
      this.connecting = undefined;
    });
    return this.connecting;
  }

  async request(method: string, params?: unknown): Promise<unknown> {
    await this.connect();
    const id = this.nextId++;
    const timeoutMs = this.options.requestTimeoutMs ?? 30000;
    const promise = new Promise<unknown>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Codex App Server request timed out: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timeout });
    });
    this.send({ id, method, params });
    return promise;
  }

  async notify(method: string, params?: unknown): Promise<void> {
    await this.connect();
    this.send({ method, params });
  }

  respond(id: JsonRpcId, result: unknown): void {
    this.send({ id, result });
  }

  respondError(id: JsonRpcId, message: string, code = -32000): void {
    this.send({ id, error: { code, message } });
  }

  close(): void {
    this.ready = false;
    this.rejectPending(new Error("Codex App Server connection closed."));
    this.child?.kill();
    this.child = undefined;
  }

  private async connectInternal(): Promise<void> {
    const transport = process.env.AGENTDOCK_CODEX_APP_SERVER_TRANSPORT ?? "proxy";
    if (transport !== "stdio") {
      try {
        await runCodexCommand(this.codexBinary, ["app-server", "daemon", "start"], 6000);
        await this.startAndInitialize(["app-server", "proxy"]);
        return;
      } catch (error) {
        this.emitDiagnostic(`Codex App Server proxy unavailable, falling back to stdio: ${messageFromError(error)}`);
      }
    }
    await this.startAndInitialize(["app-server", "--listen", "stdio://"]);
  }

  private async startAndInitialize(args: string[]): Promise<void> {
    const child = spawn(this.codexBinary, args, { stdio: ["pipe", "pipe", "pipe"] });
    this.child = child;
    this.ready = true;

    const stdout = createInterface({ input: child.stdout });
    stdout.on("line", (line) => this.handleLine(line));
    child.stderr.on("data", (chunk) => this.emitDiagnostic(chunk.toString()));
    child.on("error", (error) => {
      this.ready = false;
      this.rejectPending(error);
      this.emitDiagnostic(error.message);
    });
    child.on("close", (code) => {
      this.ready = false;
      this.rejectPending(new Error(`Codex App Server exited with code ${code ?? "unknown"}.`));
    });

    try {
      await this.initialize();
    } catch (error) {
      child.kill();
      this.child = undefined;
      this.ready = false;
      throw error;
    }
  }

  private async initialize(): Promise<void> {
    await this.request("initialize", {
      clientInfo: {
        name: "agentdock_mobile_bridge",
        title: "AgentDock Mobile Bridge",
        version: "0.1.0"
      },
      capabilities: {
        experimentalApi: true,
        requestAttestation: false
      }
    });
    this.send({ method: "initialized" });
  }

  private handleLine(line: string): void {
    const trimmed = line.trim();
    if (!trimmed) return;
    const parsed = parseJson(trimmed);
    if (!parsed) {
      this.emitDiagnostic(trimmed);
      return;
    }

    if (parsed.id !== undefined && (parsed.result !== undefined || parsed.error !== undefined) && !parsed.method) {
      const pending = this.pending.get(parsed.id);
      if (!pending) return;
      clearTimeout(pending.timeout);
      this.pending.delete(parsed.id);
      if (parsed.error) pending.reject(new Error(parsed.error.message));
      else pending.resolve(parsed.result);
      return;
    }

    if (parsed.method && parsed.id !== undefined) {
      if (this.serverRequestHandlers.size === 0) {
        this.respondError(parsed.id, `Unsupported Codex App Server request: ${parsed.method}`);
        return;
      }
      for (const handler of this.serverRequestHandlers) handler(parsed);
      return;
    }

    if (parsed.method) {
      for (const handler of this.notificationHandlers) handler(parsed);
    }
  }

  private send(message: AppServerJsonRpcMessage): void {
    if (!this.child || !this.ready) throw new Error("Codex App Server is not connected.");
    this.child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  private rejectPending(error: Error): void {
    for (const [id, pending] of this.pending.entries()) {
      clearTimeout(pending.timeout);
      pending.reject(error);
      this.pending.delete(id);
    }
  }

  private emitDiagnostic(message: string): void {
    const clean = message.trim();
    if (!clean) return;
    for (const handler of this.diagnosticHandlers) handler(clean);
  }

  private get codexBinary(): string {
    return this.options.codexBinary ?? process.env.CODEX_BINARY ?? "codex";
  }
}

function parseJson(line: string): AppServerJsonRpcMessage | undefined {
  try {
    const parsed = JSON.parse(line) as AppServerJsonRpcMessage;
    if (typeof parsed !== "object" || parsed === null) return undefined;
    return parsed;
  } catch {
    return undefined;
  }
}

function runCodexCommand(codexBinary: string, args: string[], timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(codexBinary, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error(`codex ${args.join(" ")} timed out`));
    }, timeoutMs);

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timeout);
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `codex ${args.join(" ")} exited with ${code}`));
    });
  });
}

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
