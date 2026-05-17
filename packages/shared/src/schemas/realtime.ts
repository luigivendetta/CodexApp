import { z } from "zod";
import { EntityIdSchema, ErrorResponseSchema, IsoDateSchema } from "./base.js";
import { TaskModeSchema } from "./sessions.js";

const JsonRecordSchema = z.record(z.unknown());

export const RealtimeThreadSourceSchema = z.enum([
  "cli",
  "vscode",
  "exec",
  "appServer",
  "subAgent",
  "unknown",
  "custom"
]);
export type RealtimeThreadSource = z.infer<typeof RealtimeThreadSourceSchema>;

export const RealtimeThreadSummarySchema = z.object({
  id: EntityIdSchema,
  sessionId: z.string().optional(),
  projectId: EntityIdSchema.optional(),
  title: z.string().min(1).max(200),
  cwd: z.string().optional(),
  source: RealtimeThreadSourceSchema,
  status: z.string().min(1),
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema
});
export type RealtimeThreadSummary = z.infer<typeof RealtimeThreadSummarySchema>;

export const RealtimeThreadMessageRoleSchema = z.enum([
  "user",
  "assistant",
  "system",
  "command",
  "plan",
  "reasoning"
]);
export type RealtimeThreadMessageRole = z.infer<typeof RealtimeThreadMessageRoleSchema>;

export const RealtimeThreadMessageSchema = z.object({
  id: EntityIdSchema,
  role: RealtimeThreadMessageRoleSchema,
  text: z.string(),
  createdAt: IsoDateSchema.optional()
});
export type RealtimeThreadMessage = z.infer<typeof RealtimeThreadMessageSchema>;

export const RealtimeThreadDetailSchema = RealtimeThreadSummarySchema.extend({
  messages: z.array(RealtimeThreadMessageSchema)
});
export type RealtimeThreadDetail = z.infer<typeof RealtimeThreadDetailSchema>;

export const RealtimeApprovalDecisionSchema = z.enum(["accept", "acceptForSession", "decline", "cancel"]);
export type RealtimeApprovalDecision = z.infer<typeof RealtimeApprovalDecisionSchema>;

export const RealtimeClientRequestTypeSchema = z.enum([
  "thread.list",
  "thread.read",
  "thread.start",
  "thread.resume",
  "turn.start",
  "turn.steer",
  "turn.interrupt",
  "approval.respond"
]);
export type RealtimeClientRequestType = z.infer<typeof RealtimeClientRequestTypeSchema>;

export const RealtimeClientRequestSchema = z.object({
  id: z.string().min(1),
  type: RealtimeClientRequestTypeSchema,
  payload: JsonRecordSchema.optional()
});
export type RealtimeClientRequest = z.infer<typeof RealtimeClientRequestSchema>;

export const RealtimeCodexEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("thread.started"), thread: RealtimeThreadSummarySchema }),
  z.object({ type: z.literal("turn.started"), threadId: EntityIdSchema, turnId: z.string() }),
  z.object({
    type: z.literal("assistant.delta"),
    threadId: EntityIdSchema,
    turnId: z.string(),
    itemId: z.string(),
    delta: z.string()
  }),
  z.object({
    type: z.literal("reasoning.summary.delta"),
    threadId: EntityIdSchema,
    turnId: z.string(),
    itemId: z.string(),
    delta: z.string()
  }),
  z.object({
    type: z.literal("plan.delta"),
    threadId: EntityIdSchema,
    turnId: z.string(),
    itemId: z.string(),
    delta: z.string()
  }),
  z.object({
    type: z.literal("plan.updated"),
    threadId: EntityIdSchema,
    turnId: z.string(),
    explanation: z.string().nullable().optional(),
    plan: z.array(JsonRecordSchema)
  }),
  z.object({
    type: z.literal("command.output.delta"),
    threadId: EntityIdSchema,
    turnId: z.string(),
    itemId: z.string(),
    delta: z.string()
  }),
  z.object({
    type: z.literal("file.patch.updated"),
    threadId: EntityIdSchema,
    turnId: z.string(),
    itemId: z.string(),
    changes: z.array(JsonRecordSchema)
  }),
  z.object({ type: z.literal("diff.updated"), threadId: EntityIdSchema, turnId: z.string(), diff: z.string() }),
  z.object({
    type: z.literal("token_usage.updated"),
    threadId: EntityIdSchema,
    turnId: z.string(),
    tokenUsage: JsonRecordSchema
  }),
  z.object({
    type: z.literal("approval.requested"),
    requestId: z.union([z.string(), z.number()]),
    approvalKind: z.enum(["command", "fileChange", "permissions", "toolInput", "legacyCommand", "legacyPatch"]),
    threadId: EntityIdSchema.optional(),
    turnId: z.string().optional(),
    itemId: z.string().optional(),
    title: z.string(),
    message: z.string(),
    details: JsonRecordSchema.optional()
  }),
  z.object({
    type: z.literal("approval.resolved"),
    requestId: z.union([z.string(), z.number()]).optional(),
    threadId: EntityIdSchema.optional(),
    turnId: z.string().optional()
  }),
  z.object({ type: z.literal("turn.completed"), threadId: EntityIdSchema, turnId: z.string(), status: z.string() }),
  z.object({ type: z.literal("turn.failed"), threadId: EntityIdSchema.optional(), turnId: z.string().optional(), error: z.string() }),
  z.object({ type: z.literal("warning"), message: z.string(), severity: z.string().optional() })
]);
export type RealtimeCodexEvent = z.infer<typeof RealtimeCodexEventSchema>;

export const RealtimeBridgeMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("response"), id: z.string(), payload: z.unknown() }),
  z.object({ type: z.literal("error"), id: z.string().optional(), error: ErrorResponseSchema }),
  z.object({ type: z.literal("event"), event: RealtimeCodexEventSchema })
]);
export type RealtimeBridgeMessage = z.infer<typeof RealtimeBridgeMessageSchema>;

export const RealtimeThreadListPayloadSchema = z.object({
  projectId: EntityIdSchema.optional()
});

export const RealtimeThreadReadPayloadSchema = z.object({
  threadId: EntityIdSchema
});

export const RealtimeThreadStartPayloadSchema = z.object({
  projectId: EntityIdSchema,
  mode: TaskModeSchema.default("read-only")
});

export const RealtimeTurnStartPayloadSchema = z.object({
  threadId: EntityIdSchema.optional(),
  projectId: EntityIdSchema,
  instruction: z.string().min(1).max(20000),
  mode: TaskModeSchema.default("read-only")
});

export const RealtimeTurnSteerPayloadSchema = z.object({
  threadId: EntityIdSchema,
  turnId: z.string().min(1),
  instruction: z.string().min(1).max(20000)
});

export const RealtimeTurnInterruptPayloadSchema = z.object({
  threadId: EntityIdSchema,
  turnId: z.string().optional()
});

export const RealtimeApprovalRespondPayloadSchema = z.object({
  requestId: z.union([z.string(), z.number()]),
  decision: RealtimeApprovalDecisionSchema.default("decline")
});
