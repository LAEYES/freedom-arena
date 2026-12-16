import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const taskParamsSchema = z.object({
  workspaceId: uuidSchema,
});

export const createTaskSchema = z.object({
  taskKey: z.string().trim().min(3).max(80).regex(/^[A-Z0-9][A-Z0-9._-]+$/),
  title: z.string().trim().min(3).max(240),
  description: z.string().max(20_000).default(""),
  officeCode: z.string().regex(/^[A-Z]{2,4}$/),
  priority: z.enum(["P0", "P1", "P2", "P3"]).default("P2"),
  acceptanceCriteria: z.array(z.string().trim().min(1).max(500)).max(30).default([]),
});

export const listTasksQuerySchema = z.object({
  status: z.enum([
    "PROPOSED", "TRIAGE", "BRIEF", "READY", "IN_PROGRESS",
    "REVIEW", "INTEGRATED", "VERIFIED", "ACCEPTED", "BLOCKED", "DEPRECATED",
  ]).optional(),
  officeCode: z.string().regex(/^[A-Z]{2,4}$/).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});
