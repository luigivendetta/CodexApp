import { spawn } from "node:child_process";
import {
  approvalResponseForRequest,
  mapAppServerNotification,
  mapAppServerRequest
} from "./appServerEvents.js";
import { CodexAppServerConnection, type AppServerJsonRpcMessage } from "./appServerConnection.js";
import type { CodexProvider, CodexTaskEvent, CodexTaskInput } from "./provider.js";

export class CodexAppServerProvider implements CodexProvider {
  readonly name = "codex-app-server" as const;

  constructor(private readonly codexBinary = process.env.CODEX_BINARY ?? "codex") {}

  async isAvailable(): Promise<boolean> {
    return new Promise((resolve) => {
      const child = spawn(this.codexBinary, ["app-server", "--help"], { stdio: "ignore" });
      child.on("error", () => resolve(false));
      child.on("close", (code) => resolve(code === 0));
    });
  }

  async *runTask(input: CodexTaskInput): AsyncGenerator<CodexTaskEvent> {
    yield { type: "started", provider: this.name };
    const connection = new CodexAppServerConnection({ codexBinary: this.codexBinary });
    const queue: CodexTaskEvent[] = [];
    let completed = false;
    let failed: string | undefined;
    let finalMessage = "";

    connection.onNotification((message) => {
      const event = mapAppServerNotification(message);
      if (!event) return;
      if (event.type === "assistant.delta") {
        finalMessage += event.delta;
        queue.push({ type: "delta", stream: "assistant", delta: event.delta });
      } else if (event.type === "command.output.delta") {
        queue.push({ type: "delta", stream: "stdout", delta: event.delta });
      } else if (event.type === "turn.completed") {
        completed = true;
        queue.push({ type: "completed", finalMessage: finalMessage.trim() || "Codex task completed." });
      } else if (event.type === "turn.failed") {
        failed = event.error;
        completed = true;
        queue.push({ type: "failed", error: event.error });
      }
    });
    connection.onServerRequest((message) => {
      const approval = mapAppServerRequest(message);
      if (approval?.type === "approval.requested" && message.id !== undefined) {
        queue.push({
          type: "requires_approval",
          approvalId: String(message.id),
          message: approval.message
        });
        connection.respond(message.id, approvalResponseForRequest(message, "decline"));
      } else {
        respondUnsupported(connection, message);
      }
    });
    connection.onDiagnostic((message) => {
      queue.push({ type: "delta", stream: "stderr", delta: `${message}\n` });
    });

    try {
      const threadResponse = await connection.request("thread/start", {
        cwd: input.projectPath,
        approvalPolicy: "untrusted",
        approvalsReviewer: "user",
        sandbox: input.mode,
        serviceName: "agentdock-mobile",
        threadSource: "user",
        experimentalRawEvents: false,
        persistExtendedHistory: false
      });
      const threadId = extractThreadId(threadResponse);
      if (!threadId) throw new Error("Codex App Server did not return a thread id.");
      await connection.request("turn/start", {
        threadId,
        input: [{ type: "text", text: input.instruction, text_elements: [] }],
        cwd: input.projectPath,
        approvalPolicy: "untrusted",
        approvalsReviewer: "user",
        sandboxPolicy:
          input.mode === "workspace-write"
            ? {
                type: "workspaceWrite",
                writableRoots: [input.projectPath],
                networkAccess: false,
                excludeTmpdirEnvVar: false,
                excludeSlashTmp: false
              }
            : { type: "readOnly", networkAccess: false },
        summary: "concise"
      });

      while (!completed || queue.length > 0) {
        const event = queue.shift();
        if (event) yield event;
        else await new Promise((resolve) => setTimeout(resolve, 50));
      }
      if (failed && queue.length === 0) return;
    } catch (error) {
      yield { type: "failed", error: error instanceof Error ? error.message : "Codex App Server task failed." };
    } finally {
      connection.close();
    }
  }
}

function extractThreadId(response: unknown): string | undefined {
  if (typeof response !== "object" || response === null) return undefined;
  const thread = (response as { thread?: { id?: unknown } }).thread;
  return typeof thread?.id === "string" ? thread.id : undefined;
}

function respondUnsupported(connection: CodexAppServerConnection, message: AppServerJsonRpcMessage): void {
  if (message.id !== undefined) {
    connection.respondError(message.id, `Unsupported Codex App Server request: ${message.method}`);
  }
}
