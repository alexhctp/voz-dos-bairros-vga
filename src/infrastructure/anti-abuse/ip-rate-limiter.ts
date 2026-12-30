import crypto from "node:crypto";
import { ApiProblemError, conflictProblem, rateLimitProblem } from "@/lib/api/problem-details";
import { getServerEnv } from "@/lib/env";
import type { AntiAbuseScope } from "@/infrastructure/db/schema/anti-abuse";

export const ANTI_ABUSE_WINDOW_MS = 24 * 60 * 60 * 1000;

export const RATE_LIMIT_QUOTAS = {
  INCIDENT_CREATE: 3,
  PROTOCOL_CREATE: 5,
  FEEDBACK_CREATE: 3,
} as const;

export type QuotaScope = keyof typeof RATE_LIMIT_QUOTAS;
export type IdempotentActionScope = "AFFECTED" | "EMAIL_PRESSURE" | "RESOLVE_VOTE";

const saoPauloDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Formats an instant as YYYY-MM-DD in America/Sao_Paulo timezone.
 * Rotates automatically at 00:00 local time without persisting any salt.
 */
export function getSaoPauloDateKey(date: Date = new Date()): string {
  return saoPauloDateFormatter.format(date);
}

/**
 * Derives an ephemeral dailySalt strictly in memory from server-only secret + local date.
 */
export function deriveDailySalt(secret: string, dateKey: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`daily-salt:${dateKey}`)
    .digest("hex");
}

/**
 * Normalizes client IP strictly in memory (never logged or persisted).
 */
export function normalizeClientIp(rawIp: string | null | undefined): string {
  const cleaned = (rawIp ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  if (!cleaned) {
    return "unknown-client";
  }
  return cleaned.replace(/^::ffff:/, "");
}

export function extractClientIpFromHeaders(headers: Headers): string {
  const candidate =
    headers.get("x-vercel-forwarded-for") ??
    headers.get("cf-connecting-ip") ??
    headers.get("x-forwarded-for") ??
    headers.get("x-real-ip") ??
    "unknown-client";
  return normalizeClientIp(candidate);
}

/**
 * Derives ephemeral actorHash = HMAC-SHA256(key=dailySalt, message=clientIp).
 */
export function deriveActorHash(clientIp: string, secret: string, dateKey: string): string {
  const dailySalt = deriveDailySalt(secret, dateKey);
  return crypto
    .createHmac("sha256", dailySalt)
    .update(normalizeClientIp(clientIp))
    .digest("hex");
}

export interface RollingActorHashes {
  currentDateKey: string;
  previousDateKey: string;
  currentHash: string;
  previousHash: string;
  hashes: [string, string];
}

/**
 * Re-derives today's and yesterday's actor hashes in memory so rolling 24h windows
 * remain accurate across the 00:00 America/Sao_Paulo rotation boundary.
 */
export function deriveRollingActorHashes(
  clientIp: string,
  now: Date = new Date(),
  secretOverride?: string
): RollingActorHashes {
  const secret = secretOverride ?? getServerEnv().IP_HASH_SECRET;
  const currentDateKey = getSaoPauloDateKey(now);
  const yesterdayInstant = new Date(now.getTime() - ANTI_ABUSE_WINDOW_MS);
  const previousDateKey = getSaoPauloDateKey(yesterdayInstant);

  const currentHash = deriveActorHash(clientIp, secret, currentDateKey);
  const previousHash = deriveActorHash(clientIp, secret, previousDateKey);

  return {
    currentDateKey,
    previousDateKey,
    currentHash,
    previousHash,
    hashes: [currentHash, previousHash],
  };
}

/**
 * Stable deterministic lock key for PostgreSQL pg_advisory_xact_lock without exposing raw IP.
 */
export function deriveActorLockKey(
  scopeKey: AntiAbuseScope,
  rolling: RollingActorHashes,
  incidentId?: string | null
): string {
  // Using sorted pair ensures both sides of a midnight rollover serialize on the same lock
  // when checking the same scope, while currentHash alone covers normal operation.
  // Actually, to prevent races across midnight, hash only the scope+incident+secret? No,
  // per-client lock across midnight uses HMAC(secret, clientIp) ONLY as an ephemeral advisory lock hash
  // or combines current+previous hashes in memory (never stored).
  const key = incidentId
    ? `anti-abuse:${scopeKey}:${incidentId}:${rolling.currentHash}`
    : `anti-abuse:${scopeKey}:${rolling.currentHash}`;
  return key;
}

export function deriveCrossMidnightLockKey(
  clientIp: string,
  scopeKey: AntiAbuseScope,
  incidentId?: string | null,
  secretOverride?: string
): string {
  const secret = secretOverride ?? getServerEnv().IP_HASH_SECRET;
  const lockDigest = crypto
    .createHmac("sha256", secret)
    .update(`lock:${scopeKey}:${incidentId ?? "global"}:${normalizeClientIp(clientIp)}`)
    .digest("hex");
  return lockDigest;
}

export interface AntiAbuseTxStore {
  acquireAdvisoryLock(lockKey: string): Promise<void>;
  countActiveEvents(
    actorHashes: readonly string[],
    scopeKey: QuotaScope,
    windowStart: Date,
    now: Date
  ): Promise<number>;
  hasActiveIncidentEvent(
    actorHashes: readonly string[],
    scopeKey: IdempotentActionScope,
    incidentId: string,
    windowStart: Date,
    now: Date
  ): Promise<boolean>;
  recordEvent(entry: {
    actorHash: string;
    scopeKey: AntiAbuseScope;
    incidentId: string | null;
    occurredAt: Date;
    expiresAt: Date;
  }): Promise<void>;
}

export async function enforceQuotaInTransaction(params: {
  store: AntiAbuseTxStore;
  clientIp: string;
  scopeKey: QuotaScope;
  incidentId?: string | null;
  now?: Date;
  secretOverride?: string;
  instance?: string;
}): Promise<{ actorHash: string; occurredAt: Date; expiresAt: Date }> {
  const now = params.now ?? new Date();
  const windowStart = new Date(now.getTime() - ANTI_ABUSE_WINDOW_MS);
  const expiresAt = new Date(now.getTime() + ANTI_ABUSE_WINDOW_MS);
  const rolling = deriveRollingActorHashes(params.clientIp, now, params.secretOverride);
  const lockKey = deriveCrossMidnightLockKey(
    params.clientIp,
    params.scopeKey,
    null,
    params.secretOverride
  );

  await params.store.acquireAdvisoryLock(lockKey);

  const activeCount = await params.store.countActiveEvents(
    rolling.hashes,
    params.scopeKey,
    windowStart,
    now
  );
  const limit = RATE_LIMIT_QUOTAS[params.scopeKey];
  if (activeCount >= limit) {
    const label =
      params.scopeKey === "INCIDENT_CREATE"
        ? "criações de ocorrência (máximo 3 a cada 24 horas)"
        : params.scopeKey === "PROTOCOL_CREATE"
          ? "vínculos de protocolo (máximo 5 a cada 24 horas)"
          : "envios de sugestão (máximo 3 a cada 24 horas)";
    throw new ApiProblemError(
      rateLimitProblem(
        `Limite temporário atingido para ${label}. Aguarde antes de tentar novamente.`,
        params.instance
      )
    );
  }

  await params.store.recordEvent({
    actorHash: rolling.currentHash,
    scopeKey: params.scopeKey,
    incidentId: params.incidentId ?? null,
    occurredAt: now,
    expiresAt,
  });

  return { actorHash: rolling.currentHash, occurredAt: now, expiresAt };
}

export async function enforceIdempotentActionInTransaction(params: {
  store: AntiAbuseTxStore;
  clientIp: string;
  scopeKey: IdempotentActionScope;
  incidentId: string;
  now?: Date;
  secretOverride?: string;
  instance?: string;
}): Promise<{ actorHash: string; occurredAt: Date; expiresAt: Date }> {
  const now = params.now ?? new Date();
  const windowStart = new Date(now.getTime() - ANTI_ABUSE_WINDOW_MS);
  const expiresAt = new Date(now.getTime() + ANTI_ABUSE_WINDOW_MS);
  const rolling = deriveRollingActorHashes(params.clientIp, now, params.secretOverride);
  const lockKey = deriveCrossMidnightLockKey(
    params.clientIp,
    params.scopeKey,
    params.incidentId,
    params.secretOverride
  );

  await params.store.acquireAdvisoryLock(lockKey);

  const alreadyRecorded = await params.store.hasActiveIncidentEvent(
    rolling.hashes,
    params.scopeKey,
    params.incidentId,
    windowStart,
    now
  );

  if (alreadyRecorded) {
    throw new ApiProblemError(
      conflictProblem(
        "Esta ação já foi registrada para esta ocorrência nas últimas 24 horas.",
        {
          instance: params.instance,
          type: "https://voz-dos-bairros-vga.local/problems/action-already-recorded",
          title: "Ação já registrada recentemente",
        }
      )
    );
  }

  await params.store.recordEvent({
    actorHash: rolling.currentHash,
    scopeKey: params.scopeKey,
    incidentId: params.incidentId,
    occurredAt: now,
    expiresAt,
  });

  return { actorHash: rolling.currentHash, occurredAt: now, expiresAt };
}
