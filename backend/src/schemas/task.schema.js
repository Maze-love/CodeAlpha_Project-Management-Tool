// src/schemas/task.schema.js
import { z } from "zod";

export const createListSchema = z.object({
  title: z.string().min(1).max(120),
  position: z.number().optional(),
});

export const updateListSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  position: z.number().optional(),
});

export const createTaskSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional().nullable(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  dueDate: z.string().datetime().optional().nullable(),
  assigneeIds: z.array(z.string().uuid()).optional().default([]),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().optional().nullable(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  dueDate: z.string().datetime().optional().nullable(),
  listId: z.string().uuid().optional(),
  position: z.number().optional(),
});
export const updateAssigneesSchema = z.object({
  assigneeIds: z.array(z.string().uuid()),
});
export const moveTaskSchema = z.object({
  targetListId: z.string().uuid(),
  newPosition: z.number(),
});

export const createCommentSchema = z.object({
  content: z.string().min(1).max(2000),
});

export const updateCommentSchema = z.object({
  content: z.string().min(1).max(2000),
});
