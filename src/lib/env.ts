import { z } from "zod";

export const FOOTER_CREDIT_TEXT =
  "Voz dos Bairros VGA - Feito com IA, café e indignação";

export const DEFAULT_GITHUB_REPOSITORY_URL =
  "https://github.com/alexhctp/voz-dos-bairros-vga";

const SIMPLE_CONTACT_EMAIL_PATTERN = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;

const serverEnvSchema = z.object({
  DATABASE_URL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().min(1, "DATABASE_URL é obrigatória").optional()
  ),
  NEXT_PUBLIC_APP_URL: z
    .string()
    .url("NEXT_PUBLIC_APP_URL deve ser uma URL válida")
    .default("http://localhost:3000"),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_CONTACT_EMAIL: z.string().optional(),
  NEXT_PUBLIC_GITHUB_REPO_URL: z.string().optional(),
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

export function getPublicContactEmail(override?: string | null): string | null {
  const raw = override !== undefined ? override : process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  if (!raw) return null;
  const firstLine = raw.split(/[\r\n]/)[0] ?? "";
  const cleaned = firstLine.replace(/[\x00-\x1F\x7F]/g, "").trim().toLowerCase();
  if (!cleaned || !SIMPLE_CONTACT_EMAIL_PATTERN.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function getPublicGithubRepoUrl(override?: string | null): string {
  const raw = override !== undefined ? override : process.env.NEXT_PUBLIC_GITHUB_REPO_URL;
  if (!raw) return DEFAULT_GITHUB_REPOSITORY_URL;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // Fall back to canonical official repository URL
  }
  return DEFAULT_GITHUB_REPOSITORY_URL;
}
