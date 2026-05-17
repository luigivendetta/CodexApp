import { z } from "zod";
import { EntityIdSchema, IsoDateSchema } from "./base.js";

export const CommandRiskSchema = z.enum(["safe", "confirm", "blocked"]);
export type CommandRisk = z.infer<typeof CommandRiskSchema>;

export const CommandRequestSchema = z.object({
  projectId: EntityIdSchema,
  command: z.string().min(1).max(400),
  args: z.array(z.string()).default([]),
  confirmationId: EntityIdSchema.optional()
});
export type CommandRequest = z.infer<typeof CommandRequestSchema>;

export const CommandDecisionSchema = z.object({
  risk: CommandRiskSchema,
  reason: z.string(),
  normalizedCommand: z.string()
});
export type CommandDecision = z.infer<typeof CommandDecisionSchema>;

export const CommandResultSchema = z.object({
  commandId: EntityIdSchema,
  projectId: EntityIdSchema,
  command: z.string(),
  exitCode: z.number().int().nullable(),
  stdout: z.string(),
  stderr: z.string(),
  startedAt: IsoDateSchema,
  completedAt: IsoDateSchema
});
export type CommandResult = z.infer<typeof CommandResultSchema>;
