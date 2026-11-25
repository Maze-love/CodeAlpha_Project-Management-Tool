// src/schemas/project.schema.js
import { z } from "zod";

export const createProjectSchema = z.object({
  title: z.string().min(1).max(150),
  description: z.string().max(1000).optional().nullable(),
});

export const addMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "member"]).default("member"),
});
