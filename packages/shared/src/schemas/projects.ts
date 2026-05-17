import { z } from "zod";
import { EntityIdSchema, IsoDateSchema } from "./base.js";

export const ProjectSchema = z.object({
  id: EntityIdSchema,
  name: z.string().min(1).max(120),
  path: z.string().min(1),
  gitBranch: z.string().optional(),
  gitHead: z.string().optional(),
  remoteEnabled: z.boolean(),
  commandExecutionEnabled: z.boolean(),
  lastOpenedAt: IsoDateSchema.optional()
});
export type Project = z.infer<typeof ProjectSchema>;

export const ProjectListResultSchema = z.object({
  projects: z.array(ProjectSchema)
});
export type ProjectListResult = z.infer<typeof ProjectListResultSchema>;
