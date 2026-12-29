import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL é obrigatória").optional(),
  NEXT_PUBLIC_APP_URL: z
    .string()
    .url("NEXT_PUBLIC_APP_URL deve ser uma URL válida")
    .default("http://localhost:3000"),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  TURNSTILE_SECRET_KEY: z.string().min(1, "TURNSTILE_SECRET_KEY é obrigatória"),
  PARTICIPANT_TOKEN_SECRET: z
    .string()
    .min(16, "PARTICIPANT_TOKEN_SECRET deve ter pelo menos 16 caracteres"),
  PARTICIPANT_TOKEN_KEY_VERSION: z.string().min(1).default("v1"),
  IP_HASH_SECRET: z
    .string()
    .min(16, "IP_HASH_SECRET deve ter pelo menos 16 caracteres"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

function assertServerRuntime(): void {
  if (typeof window !== "undefined") {
    throw new Error("src/lib/env.ts só pode ser importado no runtime server-side.");
  }
}

export function getServerEnv(overrides?: Partial<Record<string, string | undefined>>): ServerEnv {
  assertServerRuntime();
  if (overrides) {
    return serverEnvSchema.parse({
      ...process.env,
      ...overrides,
    });
  }
  if (!cachedEnv) {
    cachedEnv = serverEnvSchema.parse(process.env);
  }
  return cachedEnv;
}

export function resetServerEnvCache(): void {
  cachedEnv = null;
}

export function getPublicAppUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

export function getPublicTurnstileSiteKey(): string {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
}
