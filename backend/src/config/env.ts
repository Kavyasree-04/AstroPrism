import "dotenv/config";
import { z } from "zod";

const environmentSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z
    .string()
    .trim()
    .url()
    .refine((value) => value.startsWith("postgres://") || value.startsWith("postgresql://")),
  AUTH_JWT_SECRET: z.string().min(32),
  JWT_ACCESS_TOKEN_TTL: z.enum(["5m", "10m", "15m", "30m"]).default("15m"),
});

const parsedEnvironment = environmentSchema.safeParse(process.env);

if (!parsedEnvironment.success) {
  console.error(
    "Invalid backend environment configuration. Check PORT, NODE_ENV, FRONTEND_ORIGIN, DATABASE_URL, AUTH_JWT_SECRET, and JWT_ACCESS_TOKEN_TTL in backend/.env.",
  );
  process.exit(1);
}

export const env = Object.freeze(parsedEnvironment.data);
