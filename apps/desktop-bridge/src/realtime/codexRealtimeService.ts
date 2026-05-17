import type { WebSocket } from "@fastify/websocket";
import {
  RealtimeApprovalRespondPayloadSchema,
  RealtimeClientRequestSchema,
  RealtimeThreadListPayloadSchema,
  RealtimeThreadReadPayloadSchema,
  RealtimeThreadStartPayloadSchema,
  RealtimeTurnInterruptPayloadSchema,
  RealtimeTurnStartPayloadSchema,
  RealtimeTurnSteerPayloadSchema,
  type Project,
  type RealtimeBridgeMessage,
  type RealtimeCodexEvent,
  type TaskMode
} from "@agentdock/shared";
import { CodexAppServerConnection, type AppServerJsonRpcMessage } from "../codex/appServerConnection.js";
import {
  approvalResponseForRequest,
  mapAppServerNotification,
  mapAppServerRequest,
  threadToDetail,
  threadToSummary
} from "../codex/appServerEvents.js";

type Logger = {
  info: (payload: unknown, message?: string) => void;
  warn: (payload: unknown, message?: string) => void;
  error: (payload: unknown, message?: string) => void;
};

type BrowserLikeWebSocket = {
  readyState: number;
  send: (data: string) => void;
  close: (code?: number, reason?: string) => void;
  addEventListener: (
    event: "message" | "close" | "error",
    handler: (payload: { data?: unknown } | unknown) => void
  ) => void;
};

type RealtimeSocket = WebSocket | BrowserLikeWebSocket;

type CodexRealtimeServiceOptions = {
  getProjects: () => Project[];
  logger: Logger;
  codexBinary?: string | undefined;
};

export class CodexRealtimeService {
  private readonly clients = new Set<RealtimeSocket>();
  private readonly pendingApprovals = new Map<string, AppServerJsonRpcMessage>();
  private readonly connection: CodexAppServerConnection;

  constructor(private readonly options: CodexRealtimeServiceOptions) {
    this.connection = new CodexAppServerConnection({ codexBinary: options.codexBinary });
    this.connection.onNotification((message) => {
      const event = mapAppServerNotification(message, (cwd) => this.projectIdForCwd(cwd));
      if (event) this.broadcast(event);
    });
    this.connection.onServerRequest((message) => this.handleServerRequest(message));
    this.connection.onDiagnostic((message) => {
      this.options.logger.warn({ message }, "codex app-server diagnostic");
      this.broadcast({ type: "warning", message });
    });
  }

  attach(socket: RealtimeSocket): void {
    this.clients.add(socket);
    if ("addEventListener" in socket) {
      socket.addEventListener("message", (event: { data?: unknown } | unknown) => {
        const data = typeof event === "object" && event && "data" in event ? event.data : event;
        void this.handleClientMessage(socket, String(data ?? ""));
      });
      socket.addEventListener("close", () => {
        this.clients.delete(socket);
      });
      socket.addEventListener("error", (error: unknown) => {
        this.clients.delete(socket);
        this.options.logger.warn({ error }, "realtime websocket error");
      });
      return;
    }
    socket.on("message", (data: { toString: () => string }) => {
      void this.handleClientMessage(socket, data.toString());
    });
    socket.on("close", () => {
      this.clients.delete(socket);
    });
    socket.on("error", (error: unknown) => {
      this.clients.delete(socket);
      this.options.logger.warn({ error }, "realtime websocket error");
    });
  }

  close(): void {
    for (const client of this.clients) client.close();
    this.clients.clear();
    this.connection.close();
  }

  private async handleClientMessage(socket: WebSocket, raw: string): Promise<void> {
    let parsed: ReturnType<typeof RealtimeClientRequestSchema.parse>;
    try {
      parsed = RealtimeClientRequestSchema.parse(JSON.parse(raw));
    } catch (error) {
      this.send(socket, {
        type: "error",
        error: { code: "bad_realtime_request", message: error instanceof Error ? error.message : "Invalid realtime request." }
      });
      return;
    }

    try {
      const payload = await this.routeRequest(parsed.type, parsed.payload ?? {});
      this.send(socket, { type: "response", id: parsed.id, payload });
    } catch (error) {
      this.send(socket, {
        type: "error",
        id: parsed.id,
        error: { code: "realtime_request_failed", message: error instanceof Error ? error.message : "Realtime request failed." }
      });
    }
  }

  private async routeRequest(type: string, payload: Record<string, unknown>): Promise<unknown> {
    switch (type) {
      case "thread.list": {
        const input = RealtimeThreadListPayloadSchema.parse(payload);
        const project = input.projectId ? this.requireProject(input.projectId) : undefined;
        const response = await this.connection.request("thread/list", {
          limit: 50,
          archived: false,
          sourceKinds: ["appServer", "vscode"],
          cwd: project?.path
        });
        const data = recordArray(asRecord(response).data).map((thread) => threadToSummary(thread, (cwd) => this.projectIdForCwd(cwd)));
        return { threads: data };
      }
      case "thread.read": {
        const input = RealtimeThreadReadPayloadSchema.parse(payload);
        const response = await this.connection.request("thread/read", { threadId: input.threadId, includeTurns: true });
        const thread = asRecord(asRecord(response).thread);
        return { thread: threadToDetail(thread, (cwd) => this.projectIdForCwd(cwd)) };
      }
      case "thread.start": {
        const input = RealtimeThreadStartPayloadSchema.parse(payload);
        const project = this.requireProject(input.projectId);
        const response = await this.startThread(project, input.mode);
        return response;
      }
      case "thread.resume": {
        const input = RealtimeThreadReadPayloadSchema.parse(payload);
        const response = await this.connection.request("thread/resume", {
          threadId: input.threadId,
          approvalsReviewer: "user"
        });
        const thread = asRecord(asRecord(response).thread);
        return { thread: threadToDetail(thread, (cwd) => this.projectIdForCwd(cwd)) };
      }
      case "turn.start": {
        const input = RealtimeTurnStartPayloadSchema.parse(payload);
        const project = this.requireProject(input.projectId);
        const startedThread = input.threadId ? undefined : await this.startThread(project, input.mode);
        const threadId = input.threadId ?? startedThread?.thread.id;
        if (!threadId) throw new Error("Codex App Server did not return a thread id.");
        const response = await this.connection.request("turn/start", {
          threadId,
          input: [{ type: "text", text: input.instruction, text_elements: [] }],
          cwd: project.path,
          approvalPolicy: "untrusted",
          approvalsReviewer: "user",
          sandboxPolicy: sandboxPolicyForMode(input.mode, project.path),
          summary: "concise"
        });
        return { thread: startedThread?.thread, turn: asRecord(response).turn };
      }
      case "turn.steer": {
        const input = RealtimeTurnSteerPayloadSchema.parse(payload);
        const response = await this.connection.request("turn/steer", {
          threadId: input.threadId,
          expectedTurnId: input.turnId,
          input: [{ type: "text", text: input.instruction, text_elements: [] }]
        });
        return response;
      }
      case "turn.interrupt": {
        const input = RealtimeTurnInterruptPayloadSchema.parse(payload);
        if (!input.turnId) throw new Error("turnId is required to interrupt an active turn.");
        return this.connection.request("turn/interrupt", { threadId: input.threadId, turnId: input.turnId });
      }
      case "approval.respond": {
        const input = RealtimeApprovalRespondPayloadSchema.parse(payload);
        const key = approvalKey(input.requestId);
        const request = this.pendingApprovals.get(key);
        if (!request || request.id === undefined) throw new Error("Approval request is no longer pending.");
        this.connection.respond(request.id, approvalResponseForRequest(request, input.decision));
        this.pendingApprovals.delete(key);
        const event = mapAppServerNotification({
          method: "serverRequest/resolved",
          params: { requestId: input.requestId }
        });
        if (event) this.broadcast(event);
        return { ok: true };
      }
      default:
        throw new Error(`Unsupported realtime request type: ${type}`);
    }
  }

  private async startThread(project: Project, mode: TaskMode): Promise<{ thread: ReturnType<typeof threadToSummary> }> {
    const response = await this.connection.request("thread/start", {
      cwd: project.path,
      approvalPolicy: "untrusted",
      approvalsReviewer: "user",
      sandbox: mode,
      serviceName: "agentdock-mobile",
      threadSource: "user",
      experimentalRawEvents: false,
      persistExtendedHistory: false
    });
    const thread = asRecord(asRecord(response).thread);
    return { thread: threadToSummary(thread, (cwd) => this.projectIdForCwd(cwd)) };
  }

  private handleServerRequest(message: AppServerJsonRpcMessage): void {
    const event = mapAppServerRequest(message);
    if (!event || message.id === undefined) {
      if (message.id !== undefined) this.connection.respondError(message.id, `Unsupported Codex App Server request: ${message.method}`);
      return;
    }
    this.pendingApprovals.set(approvalKey(message.id), message);
    this.broadcast(event);
  }

  private broadcast(event: RealtimeCodexEvent): void {
    const message: RealtimeBridgeMessage = { type: "event", event };
    for (const client of this.clients) this.send(client, message);
  }

  private send(socket: RealtimeSocket, message: RealtimeBridgeMessage): void {
    if (socket.readyState !== 1) return;
    socket.send(JSON.stringify(message));
  }

  private requireProject(projectId: string): Project {
    const project = this.options.getProjects().find((candidate) => candidate.id === projectId);
    if (!project) throw new Error("Project not found.");
    if (!project.remoteEnabled) throw new Error("Remote access is disabled for this project.");
    return project;
  }

  private projectIdForCwd(cwd?: string): string | undefined {
    if (!cwd) return undefined;
    return this.options.getProjects().find((project) => project.path === cwd)?.id;
  }
}

function sandboxPolicyForMode(mode: TaskMode, projectPath: string): Record<string, unknown> {
  if (mode === "workspace-write") {
    return {
      type: "workspaceWrite",
      writableRoots: [projectPath],
      networkAccess: false,
      excludeTmpdirEnvVar: false,
      excludeSlashTmp: false
    };
  }
  return { type: "readOnly", networkAccess: false };
}

function approvalKey(requestId: string | number): string {
  return String(requestId);
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function recordArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null && !Array.isArray(item)) : [];
}
