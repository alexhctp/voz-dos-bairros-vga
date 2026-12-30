import { describe, expect, it } from "vitest";
import {
  deriveActorHash,
  deriveDailySalt,
  deriveRollingActorHashes,
  enforceIdempotentActionInTransaction,
  enforceQuotaInTransaction,
  getSaoPauloDateKey,
  type AntiAbuseTxStore,
} from "@/infrastructure/anti-abuse/ip-rate-limiter";
import { ApiProblemError } from "@/lib/api/problem-details";

function createTestTxStore() {
  const events: Array<{
    actorHash: string;
    scopeKey: string;
    incidentId: string | null;
    occurredAt: Date;
    expiresAt: Date;
  }> = [];

  const store: AntiAbuseTxStore = {
    async acquireAdvisoryLock() {},
    async countActiveEvents(actorHashes, scopeKey, windowStart, now) {
      const set = new Set(actorHashes);
      return events.filter(
        (e) =>
          set.has(e.actorHash) &&
          e.scopeKey === scopeKey &&
          e.occurredAt.getTime() >= windowStart.getTime() &&
          e.expiresAt.getTime() >= now.getTime()
      ).length;
    },
    async hasActiveIncidentEvent(actorHashes, scopeKey, incidentId, windowStart, now) {
      const set = new Set(actorHashes);
      return events.some(
        (e) =>
          set.has(e.actorHash) &&
          e.scopeKey === scopeKey &&
          e.incidentId === incidentId &&
          e.occurredAt.getTime() >= windowStart.getTime() &&
          e.expiresAt.getTime() >= now.getTime()
      );
    },
    async recordEvent(entry) {
      events.push(entry);
    },
  };

  return { store, events };
}

describe("IP rate limiter & ephemeral dailySalt rotation (US2)", () => {
  const secret = "unit-test-ip-hmac-secret-32-chars-minimum";

  it("rotates dailySalt at 00:00 America/Sao_Paulo and never exposes raw IP in stored hashes", () => {
    // 23:55 BRT on 2026-12-28 = 2026-12-29T02:55:00Z
    const beforeMidnight = new Date("2026-12-29T02:55:00.000Z");
    // 00:05 BRT on 2026-12-29 = 2026-12-29T03:05:00Z
    const afterMidnight = new Date("2026-12-29T03:05:00.000Z");

    const day1 = getSaoPauloDateKey(beforeMidnight);
    const day2 = getSaoPauloDateKey(afterMidnight);
    expect(day1).toBe("2026-12-28");
    expect(day2).toBe("2026-12-29");

    expect(deriveDailySalt(secret, day1)).not.toBe(deriveDailySalt(secret, day2));

    const ip = "200.150.10.25";
    const hash1 = deriveActorHash(ip, secret, day1);
    const hash2 = deriveActorHash(ip, secret, day2);
    expect(hash1).not.toBe(hash2);
    expect(hash1).not.toContain(ip);

    const rollingAfterMidnight = deriveRollingActorHashes(ip, afterMidnight, secret);
    expect(rollingAfterMidnight.hashes).toContain(hash1);
    expect(rollingAfterMidnight.hashes).toContain(hash2);
  });

  it("enforces rolling 24h quota of 3 INCIDENT_CREATE across midnight boundary", async () => {
    const { store, events } = createTestTxStore();
    const ip = "198.51.100.10";
    const beforeMidnight = new Date("2026-12-29T02:30:00.000Z");
    const afterMidnight = new Date("2026-12-29T04:00:00.000Z");

    await enforceQuotaInTransaction({ store, clientIp: ip, scopeKey: "INCIDENT_CREATE", now: beforeMidnight, secretOverride: secret });
    await enforceQuotaInTransaction({ store, clientIp: ip, scopeKey: "INCIDENT_CREATE", now: beforeMidnight, secretOverride: secret });
    await enforceQuotaInTransaction({ store, clientIp: ip, scopeKey: "INCIDENT_CREATE", now: afterMidnight, secretOverride: secret });

    await expect(
      enforceQuotaInTransaction({
        store,
        clientIp: ip,
        scopeKey: "INCIDENT_CREATE",
        now: afterMidnight,
        secretOverride: secret,
      })
    ).rejects.toSatisfy((err: unknown) => err instanceof ApiProblemError && err.problem.status === 429);

    // Ensure raw IP is nowhere in recorded events
    expect(JSON.stringify(events)).not.toContain(ip);
  });

  it("enforces rolling 24h quota of 5 PROTOCOL_CREATE and 24h action idempotency across midnight", async () => {
    const { store } = createTestTxStore();
    const ip = "198.51.100.20";
    const now = new Date("2026-12-29T12:00:00.000Z");

    for (let i = 0; i < 5; i += 1) {
      await enforceQuotaInTransaction({
        store,
        clientIp: ip,
        scopeKey: "PROTOCOL_CREATE",
        now,
        secretOverride: secret,
      });
    }

    await expect(
      enforceQuotaInTransaction({
        store,
        clientIp: ip,
        scopeKey: "PROTOCOL_CREATE",
        now,
        secretOverride: secret,
      })
    ).rejects.toSatisfy((err: unknown) => err instanceof ApiProblemError && err.problem.status === 429);

    const incId = "11111111-1111-4111-8111-111111111199";
    const beforeMidnight = new Date("2026-12-29T02:50:00.000Z");
    const afterMidnight = new Date("2026-12-29T03:10:00.000Z");

    await enforceIdempotentActionInTransaction({
      store,
      clientIp: ip,
      scopeKey: "AFFECTED",
      incidentId: incId,
      now: beforeMidnight,
      secretOverride: secret,
    });

    await expect(
      enforceIdempotentActionInTransaction({
        store,
        clientIp: ip,
        scopeKey: "AFFECTED",
        incidentId: incId,
        now: afterMidnight,
        secretOverride: secret,
      })
    ).rejects.toSatisfy((err: unknown) => err instanceof ApiProblemError && err.problem.status === 409);
  });

  it("enforces rolling 24h quota of 3 FEEDBACK_CREATE across midnight boundary without storing raw IP", async () => {
    const { store, events } = createTestTxStore();
    const ip = "203.0.113.45";
    const beforeMidnight = new Date("2026-12-29T02:40:00.000Z");
    const afterMidnight = new Date("2026-12-29T03:20:00.000Z");

    await enforceQuotaInTransaction({
      store,
      clientIp: ip,
      scopeKey: "FEEDBACK_CREATE",
      now: beforeMidnight,
      secretOverride: secret,
    });
    await enforceQuotaInTransaction({
      store,
      clientIp: ip,
      scopeKey: "FEEDBACK_CREATE",
      now: beforeMidnight,
      secretOverride: secret,
    });
    await enforceQuotaInTransaction({
      store,
      clientIp: ip,
      scopeKey: "FEEDBACK_CREATE",
      now: afterMidnight,
      secretOverride: secret,
    });

    await expect(
      enforceQuotaInTransaction({
        store,
        clientIp: ip,
        scopeKey: "FEEDBACK_CREATE",
        now: afterMidnight,
        secretOverride: secret,
      })
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ApiProblemError &&
        err.problem.status === 429 &&
        err.problem.detail.includes("envios de sugestão")
    );

    expect(JSON.stringify(events)).not.toContain(ip);
  });
});
