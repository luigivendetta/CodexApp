import { z } from "zod";

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).optional(),
  developmentToken: z.string().min(8).optional()
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const LoginResponseSchema = z.object({
  accessToken: z.string().min(16),
  expiresAt: z.string().datetime(),
  user: z.object({
    id: z.string().min(3),
    email: z.string().email()
  })
});
export type LoginResponse = z.infer<typeof LoginResponseSchema>;
