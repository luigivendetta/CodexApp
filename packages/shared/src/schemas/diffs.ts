import { z } from "zod";
import { EntityIdSchema } from "./base.js";

export const DiffFileStatusSchema = z.enum(["added", "modified", "deleted", "renamed", "unknown"]);
export type DiffFileStatus = z.infer<typeof DiffFileStatusSchema>;

export const DiffLineSchema = z.object({
  type: z.enum(["context", "add", "delete", "hunk"]),
  oldLine: z.number().int().positive().optional(),
  newLine: z.number().int().positive().optional(),
  content: z.string()
});
export type DiffLine = z.infer<typeof DiffLineSchema>;

export const DiffFileSchema = z.object({
  path: z.string().min(1),
  oldPath: z.string().optional(),
  status: DiffFileStatusSchema,
  additions: z.number().int().nonnegative(),
  deletions: z.number().int().nonnegative(),
  hunks: z.array(DiffLineSchema)
});
export type DiffFile = z.infer<typeof DiffFileSchema>;

export const DiffSummarySchema = z.object({
  projectId: EntityIdSchema,
  baseRef: z.string().optional(),
  headRef: z.string().optional(),
  files: z.array(DiffFileSchema),
  truncated: z.boolean()
});
export type DiffSummary = z.infer<typeof DiffSummarySchema>;
