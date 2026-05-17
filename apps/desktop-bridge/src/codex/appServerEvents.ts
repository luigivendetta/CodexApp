import {
  redactSecrets,
  type RealtimeCodexEvent,
  type RealtimeThreadDetail,
  type RealtimeThreadMessage,
  type RealtimeThreadSummary
} from "@agentdock/shared";
import type { AppServerJsonRpcMessage } from "./appServerConnection.js";

type ProjectLookup = (cwd?: string) => string | undefined;

export function mapAppServerNotification(
  message: AppServerJsonRpcMessage,
  projectLookup: ProjectLookup = () => undefined
): RealtimeCodexEvent | undefined {
  const params = asRecord(message.params);
  switch (message.method) {
    case "thread/started": {
      const thread = asRecord(params.thread);
      if (!thread) return undefined;
      return { type: "thread.started", thread: threadToSummary(thread, projectLookup) };
    }
    case "turn/started": {
      const turn = asRecord(params.turn);
      const turnId = stringValue(turn?.id);
      const threadId = stringValue(params.threadId);
      if (!threadId || !turnId) return undefined;
      return { type: "turn.started", threadId, turnId };
    }
    case "item/agentMessage/delta":
      return deltaEvent("assistant.delta", params);
    case "item/reasoning/summaryTextDelta":
      return deltaEvent("reasoning.summary.delta", params);
    case "item/plan/delta":
      return deltaEvent("plan.delta", params);
    case "turn/plan/updated": {
      const threadId = stringValue(params.threadId);
      const turnId = stringValue(params.turnId);
      if (!threadId || !turnId) return undefined;
      return {
        type: "plan.updated",
        threadId,
        turnId,
        explanation: nullableString(params.explanation),
        plan: arrayRecords(params.plan)
      };
    }
    case "command/exec/outputDelta":
    case "item/commandExecution/outputDelta":
    case "item/fileChange/outputDelta":
      return deltaEvent("command.output.delta", params);
    case "item/fileChange/patchUpdated": {
      const base = eventBase(params);
      if (!base) return undefined;
      return { type: "file.patch.updated", ...base, changes: arrayRecords(params.changes) };
    }
    case "turn/diff/updated": {
      const threadId = stringValue(params.threadId);
      const turnId = stringValue(params.turnId);
      const diff = stringValue(params.diff);
      if (!threadId || !turnId || diff === undefined) return undefined;
      return { type: "diff.updated", threadId, turnId, diff: redactSecrets(diff) };
    }
    case "thread/tokenUsage/updated": {
      const threadId = stringValue(params.threadId);
      const turnId = stringValue(params.turnId);
      const tokenUsage = asRecord(params.tokenUsage);
      if (!threadId || !turnId || !tokenUsage) return undefined;
      return { type: "token_usage.updated", threadId, turnId, tokenUsage };
    }
    case "serverRequest/resolved": {
      return {
        type: "approval.resolved",
        requestId: requestIdValue(params.requestId),
        threadId: stringValue(params.threadId),
        turnId: stringValue(params.turnId)
      };
    }
    case "turn/completed": {
      const threadId = stringValue(params.threadId);
      const turn = asRecord(params.turn);
      const turnId = stringValue(turn?.id);
      const status = statusText(turn?.status);
      if (!threadId || !turnId) return undefined;
      if (status === "failed") {
        const error = asRecord(turn?.error);
        return {
          type: "turn.failed",
          threadId,
          turnId,
          error: redactSecrets(stringValue(error?.message) ?? "Codex turn failed.")
        };
      }
      return { type: "turn.completed", threadId, turnId, status };
    }
    case "warning":
    case "guardianWarning":
    case "configWarning": {
      const messageText = stringValue(params.message) ?? stringValue(params.summary);
      if (!messageText) return undefined;
      return { type: "warning", message: redactSecrets(messageText), severity: stringValue(params.severity) };
    }
    default:
      return undefined;
  }
}

export function mapAppServerRequest(message: AppServerJsonRpcMessage): RealtimeCodexEvent | undefined {
  if (message.id === undefined) return undefined;
  const params = asRecord(message.params);
  const base = {
    requestId: message.id,
    threadId: stringValue(params.threadId),
    turnId: stringValue(params.turnId),
    itemId: stringValue(params.itemId)
  };

  switch (message.method) {
    case "item/commandExecution/requestApproval": {
      const command = stringValue(params.command);
      const reason = stringValue(params.reason);
      const network = asRecord(params.networkApprovalContext);
      return {
        type: "approval.requested",
        ...base,
        approvalKind: "command",
        title: network ? "Allow network access?" : "Allow command?",
        message: redactSecrets(reason ?? command ?? "Codex wants permission to continue."),
        details: cloneRecord(params)
      };
    }
    case "item/fileChange/requestApproval":
      return {
        type: "approval.requested",
        ...base,
        approvalKind: "fileChange",
        title: "Allow file changes?",
        message: redactSecrets(stringValue(params.reason) ?? stringValue(params.grantRoot) ?? "Codex wants to change files."),
        details: cloneRecord(params)
      };
    case "item/permissions/requestApproval":
      return {
        type: "approval.requested",
        ...base,
        approvalKind: "permissions",
        title: "Allow extra permissions?",
        message: redactSecrets(stringValue(params.reason) ?? "Codex wants extra filesystem or network permissions."),
        details: cloneRecord(params)
      };
    case "item/tool/requestUserInput":
      return {
        type: "approval.requested",
        ...base,
        approvalKind: "toolInput",
        title: "Codex needs input",
        message: "Codex is asking for more information before continuing.",
        details: cloneRecord(params)
      };
    case "execCommandApproval":
      return {
        type: "approval.requested",
        ...base,
        approvalKind: "legacyCommand",
        title: "Allow command?",
        message: redactSecrets(arrayStrings(params.command).join(" ") || stringValue(params.reason) || "Codex wants to run a command."),
        details: cloneRecord(params)
      };
    case "applyPatchApproval":
      return {
        type: "approval.requested",
        ...base,
        approvalKind: "legacyPatch",
        title: "Allow patch?",
        message: redactSecrets(stringValue(params.reason) ?? "Codex wants to apply a patch."),
        details: cloneRecord(params)
      };
    default:
      return undefined;
  }
}

export function approvalResponseForRequest(request: AppServerJsonRpcMessage, decision: string): unknown {
  const normalized = decision === "acceptForSession" ? "acceptForSession" : decision === "accept" ? "accept" : decision === "cancel" ? "cancel" : "decline";
  switch (request.method) {
    case "item/commandExecution/requestApproval":
      return { decision: normalized };
    case "item/fileChange/requestApproval":
      return { decision: normalized === "acceptForSession" ? "acceptForSession" : normalized === "accept" ? "accept" : normalized === "cancel" ? "cancel" : "decline" };
    case "item/permissions/requestApproval": {
      const params = asRecord(request.params);
      const permissions = asRecord(params.permissions);
      if (normalized === "accept" || normalized === "acceptForSession") {
        return {
          permissions: {
            network: permissions ? asRecord(permissions.network) ?? undefined : undefined,
            fileSystem: permissions ? asRecord(permissions.fileSystem) ?? undefined : undefined
          },
          scope: normalized === "acceptForSession" ? "session" : "turn"
        };
      }
      return { permissions: {}, scope: "turn" };
    }
    case "execCommandApproval":
      return { decision: normalized === "acceptForSession" ? "approved" : normalized === "accept" ? "approved" : "denied" };
    case "applyPatchApproval":
      return { decision: normalized === "acceptForSession" ? "approved" : normalized === "accept" ? "approved" : "denied" };
    default:
      return {};
  }
}

export function threadToSummary(thread: Record<string, unknown>, projectLookup: ProjectLookup = () => undefined): RealtimeThreadSummary {
  const cwd = stringValue(thread.cwd);
  const createdAt = secondsToIso(numberValue(thread.createdAt));
  const updatedAt = secondsToIso(numberValue(thread.updatedAt) ?? numberValue(thread.createdAt));
  const title = stringValue(thread.name) ?? stringValue(thread.preview) ?? "Untitled Codex chat";
  const source = sourceText(thread.source);
  const summary: RealtimeThreadSummary = {
    id: stringValue(thread.id) ?? "thread_unknown",
    sessionId: stringValue(thread.sessionId),
    projectId: projectLookup(cwd),
    title: title.trim() || "Untitled Codex chat",
    cwd,
    source,
    status: statusText(thread.status),
    createdAt,
    updatedAt
  };
  return summary;
}

export function threadToDetail(thread: Record<string, unknown>, projectLookup: ProjectLookup = () => undefined): RealtimeThreadDetail {
  return {
    ...threadToSummary(thread, projectLookup),
    messages: threadMessages(thread)
  };
}

function deltaEvent(
  type: "assistant.delta" | "reasoning.summary.delta" | "plan.delta" | "command.output.delta",
  params: Record<string, unknown>
): RealtimeCodexEvent | undefined {
  const base = eventBase(params);
  const delta = stringValue(params.delta);
  if (!base || delta === undefined) return undefined;
  return { type, ...base, delta: redactSecrets(delta) };
}

function eventBase(params: Record<string, unknown>): { threadId: string; turnId: string; itemId: string } | undefined {
  const threadId = stringValue(params.threadId);
  const turnId = stringValue(params.turnId);
  const itemId = stringValue(params.itemId);
  if (!threadId || !turnId || !itemId) return undefined;
  return { threadId, turnId, itemId };
}

function threadMessages(thread: Record<string, unknown>): RealtimeThreadMessage[] {
  const turns = Array.isArray(thread.turns) ? thread.turns : [];
  const messages: RealtimeThreadMessage[] = [];
  for (const turnValue of turns) {
    const turn = asRecord(turnValue);
    if (!turn) continue;
    const createdAt = secondsToIso(numberValue(turn.startedAt));
    const items = Array.isArray(turn.items) ? turn.items : [];
    for (const itemValue of items) {
      const item = asRecord(itemValue);
      if (!item) continue;
      const message = messageFromItem(item, createdAt);
      if (message) messages.push(message);
    }
  }
  return messages;
}

function messageFromItem(item: Record<string, unknown>, createdAt: string): RealtimeThreadMessage | undefined {
  const id = stringValue(item.id) ?? `item_${Math.random().toString(36).slice(2)}`;
  switch (item.type) {
    case "userMessage":
      return { id, role: "user", text: redactSecrets(userInputText(item.content)), createdAt };
    case "agentMessage":
      return { id, role: "assistant", text: redactSecrets(stringValue(item.text) ?? ""), createdAt };
    case "plan":
      return { id, role: "plan", text: redactSecrets(stringValue(item.text) ?? ""), createdAt };
    case "reasoning":
      return { id, role: "reasoning", text: redactSecrets(arrayStrings(item.summary).join("\n")), createdAt };
    case "commandExecution":
      return {
        id,
        role: "command",
        text: redactSecrets([stringValue(item.command), stringValue(item.aggregatedOutput)].filter(Boolean).join("\n\n")),
        createdAt
      };
    default:
      return undefined;
  }
}

function userInputText(value: unknown): string {
  if (!Array.isArray(value)) return "";
  return value
    .map((input) => {
      const record = asRecord(input);
      if (!record) return "";
      if (record.type === "text") return stringValue(record.text) ?? "";
      if (record.type === "image") return `[image] ${stringValue(record.url) ?? ""}`;
      if (record.type === "localImage") return `[local image] ${stringValue(record.path) ?? ""}`;
      if (record.type === "skill") return `[skill] ${stringValue(record.name) ?? ""}`;
      if (record.type === "mention") return `[mention] ${stringValue(record.name) ?? ""}`;
      return "";
    })
    .filter(Boolean)
    .join("\n");
}

function statusText(value: unknown): string {
  if (typeof value === "string") return value;
  const record = asRecord(value);
  return stringValue(record?.type) ?? "unknown";
}

function sourceText(value: unknown): RealtimeThreadSummary["source"] {
  if (value === "cli" || value === "vscode" || value === "exec" || value === "appServer" || value === "unknown") return value;
  const record = asRecord(value);
  if (record?.custom) return "custom";
  if (record?.subAgent) return "subAgent";
  return "unknown";
}

function secondsToIso(seconds?: number): string {
  if (!seconds) return new Date().toISOString();
  return new Date(seconds * 1000).toISOString();
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function cloneRecord(value: unknown): Record<string, unknown> {
  const record = asRecord(value);
  return JSON.parse(JSON.stringify(record)) as Record<string, unknown>;
}

function arrayRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(cloneRecord) : [];
}

function arrayStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => stringValue(item)).filter((item): item is string => Boolean(item)) : [];
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function nullableString(value: unknown): string | null | undefined {
  if (value === null) return null;
  return stringValue(value);
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function requestIdValue(value: unknown): string | number | undefined {
  return typeof value === "string" || typeof value === "number" ? value : undefined;
}
