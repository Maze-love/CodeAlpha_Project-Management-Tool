// src/schemas/auth.schema.js
import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(1).max(150),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
