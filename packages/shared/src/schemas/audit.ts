import { z } from "zod";
import { EntityIdSchema, IsoDateSchema } from "./base.js";

export const AuditActionSchema = z.enum([
  "auth.login",
  "device.register",
  "device.revoke",
  "pairing.start",
  "pairing.confirm",
  "task.create",
  "task.complete",
  "command.request",
  "command.complete",
  "approval.accept",
  "approval.reject"
]);
export type AuditAction = z.infer<typeof AuditActionSchema>;

export const AuditRecordSchema = z.object({
  id: EntityIdSchema,
  userId: EntityIdSchema,
  deviceId: EntityIdSchema.optional(),
  projectId: EntityIdSchema.optional(),
  action: AuditActionSchema,
  metadata: z.record(z.unknown()).default({}),
  createdAt: IsoDateSchema
});
export type AuditRecord = z.infer<typeof AuditRecordSchema>;
