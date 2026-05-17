import { z } from "zod";
import { EntityIdSchema, IsoDateSchema } from "./base.js";
import { DiffSummarySchema } from "./diffs.js";

export const TaskModeSchema = z.enum(["read-only", "workspace-write"]);
export type TaskMode = z.infer<typeof TaskModeSchema>;

export const TaskProviderSchema = z.enum(["codex-app-server", "codex-exec-json", "mock"]);
export type TaskProvider = z.infer<typeof TaskProviderSchema>;

export const TaskStatusSchema = z.enum(["queued", "running", "requires-approval", "completed", "failed", "cancelled"]);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const TaskCreatePayloadSchema = z.object({
  projectId: EntityIdSchema,
  instruction: z.string().min(1).max(20000),
  mode: TaskModeSchema.default("read-only"),
  preferredProvider: TaskProviderSchema.optional()
});
export type TaskCreatePayload = z.infer<typeof TaskCreatePayloadSchema>;

export const TaskMessageRoleSchema = z.enum(["user", "assistant", "system", "command"]);
export type TaskMessageRole = z.infer<typeof TaskMessageRoleSchema>;

export const TaskMessageSchema = z.object({
  id: EntityIdSchema,
  role: TaskMessageRoleSchema,
  text: z.string(),
  createdAt: IsoDateSchema
});
export type TaskMessage = z.infer<typeof TaskMessageSchema>;

export const TaskRunEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("started"),
    provider: TaskProviderSchema
  }),
  z.object({
    type: z.literal("delta"),
    stream: z.enum(["stdout", "stderr", "assistant"]),
    delta: z.string()
  }),
  z.object({
    type: z.literal("requires_approval"),
    approvalId: EntityIdSchema,
    message: z.string()
  }),
  z.object({
    type: z.literal("completed"),
    finalMessage: z.string(),
    diffSummary: DiffSummarySchema.optional()
  }),
  z.object({
    type: z.literal("failed"),
    error: z.string()
  })
]);
export type TaskRunEvent = z.infer<typeof TaskRunEventSchema>;

export const SessionSummarySchema = z.object({
  id: EntityIdSchema,
  projectId: EntityIdSchema,
  projectName: z.string().min(1).max(120).optional(),
  title: z.string().min(1).max(180),
  status: TaskStatusSchema,
  provider: TaskProviderSchema,
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
  completedAt: IsoDateSchema.optional(),
  diffSummary: DiffSummarySchema.optional()
});
export type SessionSummary = z.infer<typeof SessionSummarySchema>;

export const TaskSessionDetailSchema = SessionSummarySchema.extend({
  mode: TaskModeSchema,
  instruction: z.string().min(1).max(20000),
  messages: z.array(TaskMessageSchema),
  events: z.array(TaskRunEventSchema),
  finalMessage: z.string().optional()
});
export type TaskSessionDetail = z.infer<typeof TaskSessionDetailSchema>;

export const TaskRunResponseSchema = z.object({
  session: TaskSessionDetailSchema
});
export type TaskRunResponse = z.infer<typeof TaskRunResponseSchema>;
