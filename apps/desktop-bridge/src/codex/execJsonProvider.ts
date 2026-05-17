import { spawn } from "node:child_process";
import type { CodexProvider, CodexTaskEvent, CodexTaskInput } from "./provider.js";

export class CodexExecJsonProvider implements CodexProvider {
  readonly name = "codex-exec-json" as const;

  constructor(private readonly codexBinary = process.env.CODEX_BINARY ?? "codex") {}

  async isAvailable(): Promise<boolean> {
    return new Promise((resolve) => {
      const child = spawn(this.codexBinary, ["exec", "--help"], { stdio: "ignore" });
      child.on("error", () => resolve(false));
      child.on("close", (code) => resolve(code === 0));
    });
  }

  async *runTask(input: CodexTaskInput): AsyncGenerator<CodexTaskEvent> {
    yield { type: "started", provider: this.name };
    const args = [
      "exec",
      "--json",
      "--cd",
      input.projectPath,
      "--sandbox",
      input.mode === "read-only" ? "read-only" : "workspace-write",
      input.instruction
    ];

    const child = spawn(this.codexBinary, args, { cwd: input.projectPath, stdio: ["ignore", "pipe", "pipe"] });
    let finalMessage = "";
    let stderr = "";
    const queue: CodexTaskEvent[] = [];
    let closed = false;
    let closeError: string | undefined;

    child.stdout.on("data", (chunk) => {
      for (const line of chunk.toString().split(/\r?\n/)) {
        if (!line.trim()) continue;
        const parsed = parseJsonLine(line);
        if (!parsed) {
          queue.push({ type: "delta", stream: "stdout", delta: `${line}\n` });
          continue;
        }

        const text = extractCodexText(parsed);
        if (text) {
          finalMessage = text;
          queue.push({ type: "delta", stream: "assistant", delta: `${text}\n` });
        }
      }
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
      queue.push({ type: "delta", stream: "stderr", delta: chunk.toString() });
    });

    child.on("error", (error) => {
      closeError = error.message;
      closed = true;
    });
    child.on("close", (code) => {
      if (code !== 0) closeError = stderr || `codex exec exited with ${code}`;
      closed = true;
    });

    while (!closed || queue.length > 0) {
      const event = queue.shift();
      if (event) yield event;
      else await new Promise((resolve) => setTimeout(resolve, 50));
    }

    if (closeError) yield { type: "failed", error: closeError };
    else yield { type: "completed", finalMessage: finalMessage || "Codex task completed." };
  }
}

function parseJsonLine(line: string): Record<string, unknown> | undefined {
  try {
    return JSON.parse(line) as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

function extractCodexText(event: Record<string, unknown>): string | undefined {
  if (typeof event.text === "string") return event.text;
  if (typeof event.message === "string") return event.message;
  if (typeof event.delta === "string") return event.delta;

  const item = event.item;
  if (isRecord(item) && item.type === "agent_message" && typeof item.text === "string") {
    return item.text;
  }

  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
