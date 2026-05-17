import { z } from "zod";
import { EncryptedPayloadSchema, EventMetadataSchema, EntityIdSchema } from "./base.js";
import { CommandRequestSchema, CommandResultSchema } from "./commands.js";
import { DiffSummarySchema } from "./diffs.js";
import { ProjectListResultSchema } from "./projects.js";
import { TaskCreatePayloadSchema, TaskProviderSchema } from "./sessions.js";

export const MobileToDesktopEventTypeSchema = z.enum([
  "project.list",
  "project.select",
  "task.create",
  "task.message",
  "task.cancel",
  "diff.request",
  "command.request",
  "approval.accept",
  "approval.reject",
  "device.revoke"
]);

export const DesktopToMobileEventTypeSchema = z.enum([
  "desktop.online",
  "desktop.offline",
  "project.list.result",
  "task.started",
  "task.output.delta",
  "task.requires_approval",
  "task.changed_files",
  "task.completed",
  "task.failed",
  "diff.result",
  "command.output.delta",
  "command.completed",
  "security.warning"
]);

export const RelayEventTypeSchema = z.union([
  MobileToDesktopEventTypeSchema,
  DesktopToMobileEventTypeSchema
]);
export type RelayEventType = z.infer<typeof RelayEventTypeSchema>;

export const ProjectSelectPayloadSchema = z.object({
  projectId: EntityIdSchema
});

export const TaskMessagePayloadSchema = z.object({
  sessionId: EntityIdSchema,
  message: z.string().min(1).max(20000)
});

export const TaskCancelPayloadSchema = z.object({
  sessionId: EntityIdSchema
});

export const DiffRequestPayloadSchema = z.object({
  projectId: EntityIdSchema,
  filePath: z.string().optional()
});

export const ApprovalPayloadSchema = z.object({
  approvalId: EntityIdSchema,
  sessionId: EntityIdSchema,
  comment: z.string().max(2000).optional()
});

export const DeviceRevokePayloadSchema = z.object({
  deviceId: EntityIdSchema
});

export const TaskStartedPayloadSchema = z.object({
  sessionId: EntityIdSchema,
  projectId: EntityIdSchema,
  provider: TaskProviderSchema
});

export const TaskOutputDeltaPayloadSchema = z.object({
  sessionId: EntityIdSchema,
  delta: z.string(),
  stream: z.enum(["stdout", "stderr", "assistant"]).default("assistant")
});

export const TaskCompletedPayloadSchema = z.object({
  sessionId: EntityIdSchema,
  finalMessage: z.string(),
  diffSummary: DiffSummarySchema.optional()
});

export const TaskFailedPayloadSchema = z.object({
  sessionId: EntityIdSchema,
  error: z.string()
});

export const SecurityWarningPayloadSchema = z.object({
  severity: z.enum(["info", "warning", "critical"]),
  message: z.string().min(1),
  projectId: EntityIdSchema.optional()
});

const PlainPayloadSchema = z.union([
  z.object({}),
  ProjectSelectPayloadSchema,
  TaskCreatePayloadSchema,
  TaskMessagePayloadSchema,
  TaskCancelPayloadSchema,
  DiffRequestPayloadSchema,
  CommandRequestSchema,
  ApprovalPayloadSchema,
  DeviceRevokePayloadSchema,
  ProjectListResultSchema,
  TaskStartedPayloadSchema,
  TaskOutputDeltaPayloadSchema,
  TaskCompletedPayloadSchema,
  TaskFailedPayloadSchema,
  DiffSummarySchema,
  CommandResultSchema,
  SecurityWarningPayloadSchema
]);

export const RelayEnvelopeSchema = EventMetadataSchema.extend({
  type: RelayEventTypeSchema,
  encrypted: z.boolean().default(false),
  payload: z.union([EncryptedPayloadSchema, PlainPayloadSchema])
});
export type RelayEnvelope = z.infer<typeof RelayEnvelopeSchema>;
