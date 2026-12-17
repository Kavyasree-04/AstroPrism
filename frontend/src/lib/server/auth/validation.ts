import "server-only";
import { z } from "zod";

export const fullNameSchema = z.string().trim().min(2).max(80);
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const passwordSchema = z.string()
  .min(12, "Password must be at least 12 characters")
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, {
    message: "Password must not exceed 72 UTF-8 bytes",
  });

export const registrationSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  password: passwordSchema,
}).strict();

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
}).strict();

export type RegistrationInput = z.infer<typeof registrationSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export function parseRegistrationInput(value: unknown) {
  return registrationSchema.safeParse(value);
}

export function parseLoginInput(value: unknown) {
  return loginSchema.safeParse(value);
}
