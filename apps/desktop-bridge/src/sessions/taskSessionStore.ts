import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  redactSecrets,
  TaskSessionDetailSchema,
  type Project,
  type TaskMessage,
  type TaskMode,
  type TaskProvider,
  type TaskRunEvent,
  type TaskSessionDetail
} from "@agentdock/shared";
import type { CodexTaskEvent } from "../codex/provider.js";
import { createId } from "../types/ids.js";

type StoreData = {
  sessions: TaskSessionDetail[];
};

export class TaskSessionStore {
  constructor(private readonly sessionsPath: string) {}

  static fromConfigPath(configPath: string): TaskSessionStore {
    return new TaskSessionStore(resolve(dirname(configPath), "sessions.json"));
  }

  list(projectId?: string): TaskSessionDetail[] {
    const sessions = this.read().sessions;
    const filtered = projectId ? sessions.filter((session) => session.projectId === projectId) : sessions;
    return filtered.sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
  }

  get(sessionId: string): TaskSessionDetail | undefined {
    return this.read().sessions.find((session) => session.id === sessionId);
  }

  create(input: {
    sessionId: string;
    project: Project;
    instruction: string;
    mode: TaskMode;
    provider: TaskProvider;
  }): TaskSessionDetail {
    const now = new Date().toISOString();
    const session: TaskSessionDetail = {
      id: input.sessionId,
      projectId: input.project.id,
      projectName: input.project.name,
      title: titleFromInstruction(input.instruction),
      status: "running",
      provider: input.provider,
      mode: input.mode,
      instruction: redactSecrets(input.instruction),
      messages: [
        {
          id: createId("message"),
          role: "user",
          text: redactSecrets(input.instruction),
          createdAt: now
        }
      ],
      events: [],
      createdAt: now,
      updatedAt: now
    };
    this.upsert(session);
    return session;
  }

  complete(sessionId: string, events: CodexTaskEvent[]): TaskSessionDetail {
    const session = this.requireSession(sessionId);
    const now = new Date().toISOString();
    const normalizedEvents = events.map(normalizeEvent);
    const failed = normalizedEvents.find((event) => event.type === "failed");
    const completed = [...normalizedEvents].reverse().find((event) => event.type === "completed");
    const assistantText = assistantTextFromEvents(normalizedEvents);
    const finalMessage = failed?.error ?? completed?.finalMessage ?? assistantText ?? "Task completed.";
    const messages: TaskMessage[] = [...session.messages];

    if (assistantText || finalMessage) {
      messages.push({
        id: createId("message"),
        role: failed ? "system" : "assistant",
        text: redactSecrets(assistantText || finalMessage),
        createdAt: now
      });
    }

    const updated: TaskSessionDetail = {
      ...session,
      status: failed ? "failed" : "completed",
      events: normalizedEvents,
      messages,
      finalMessage: redactSecrets(finalMessage),
      updatedAt: now
    };
    if (!failed) updated.completedAt = now;
    const diffSummary = completed?.diffSummary;
    if (diffSummary) updated.diffSummary = diffSummary;
    this.upsert(updated);
    return updated;
  }

  private requireSession(sessionId: string): TaskSessionDetail {
    const session = this.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} was not found.`);
    return session;
  }

  private upsert(session: TaskSessionDetail): void {
    const parsedSession = TaskSessionDetailSchema.parse(session);
    const data = this.read();
    const index = data.sessions.findIndex((candidate) => candidate.id === parsedSession.id);
    if (index >= 0) data.sessions[index] = parsedSession;
    else data.sessions.push(parsedSession);
    this.write(data);
  }

  private read(): StoreData {
    if (!existsSync(this.sessionsPath)) return { sessions: [] };
    try {
      const parsed = JSON.parse(readFileSync(this.sessionsPath, "utf8")) as StoreData;
      return {
        sessions: parsed.sessions.map((session) => TaskSessionDetailSchema.parse(session))
      };
    } catch {
      return { sessions: [] };
    }
  }

  private write(data: StoreData): void {
    mkdirSync(dirname(this.sessionsPath), { recursive: true, mode: 0o700 });
    writeFileSync(this.sessionsPath, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  }
}

function titleFromInstruction(instruction: string): string {
  const singleLine = instruction.replace(/\s+/g, " ").trim();
  if (singleLine.length <= 80) return singleLine || "Untitled task";
  return `${singleLine.slice(0, 77)}...`;
}

function normalizeEvent(event: CodexTaskEvent): TaskRunEvent {
  if (event.type === "delta") {
    return {
      ...event,
      delta: redactSecrets(event.delta)
    };
  }
  if (event.type === "completed") {
    const normalized: TaskRunEvent = {
      type: "completed",
      finalMessage: redactSecrets(event.finalMessage)
    };
    if (event.diffSummary) normalized.diffSummary = event.diffSummary;
    return normalized;
  }
  if (event.type === "failed") {
    return {
      type: "failed",
      error: redactSecrets(event.error)
    };
  }
  return event;
}

function assistantTextFromEvents(events: TaskRunEvent[]): string | undefined {
  const text = events
    .filter(isAssistantDelta)
    .map((event) => event.delta)
    .join("")
    .trim();
  return text || undefined;
}

function isAssistantDelta(event: TaskRunEvent): event is Extract<TaskRunEvent, { type: "delta" }> {
  return event.type === "delta" && event.stream === "assistant";
}
