import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  calculateRequiredConfirmations,
  evaluateResolutionEligibility,
} from "@/domain/incidents/resolution-eligibility";
import { setupTestDbFixture, type TestDbFixture } from "../../integration/db-fixture";
import { SEED_CATEGORY_IDS, SEED_NEIGHBORHOOD_IDS } from "../../../drizzle/seed-data";
import { POST as resolveVotePost } from "@/app/api/incidents/[incidentId]/resolve-vote/route";
import { POST as resolveVoteV1Post } from "@/app/api/v1/incidents/[incidentId]/resolve-vote/route";
import { POST as resolveConfirmLegacyPost } from "@/app/api/v1/incidents/[incidentId]/resolution-confirmations/route";

describe("Resolution 70% threshold domain rules (US5)", () => {
  it("computes required confirmations with minimum denominator 1 and exact 70% quorum", () => {
    expect(calculateRequiredConfirmations(0)).toBe(1);
    expect(calculateRequiredConfirmations(1)).toBe(1);
    expect(calculateRequiredConfirmations(2)).toBe(2); // 1/2 = 50% < 70%, 2/2 = 100%
    expect(calculateRequiredConfirmations(3)).toBe(3); // 2/3 = 66.7% < 70%, 3/3 = 100%
    expect(calculateRequiredConfirmations(4)).toBe(3); // 3/4 = 75% >= 70%
    expect(calculateRequiredConfirmations(10)).toBe(7); // 7/10 = 70% >= 70%
  });

  it("evaluates transition to RESOLVED only when confirmations*100 >= max(1, affected)*70 and preserves terminal state", () => {
    const now = new Date("2026-12-29T18:00:00.000Z");

    const below = evaluateResolutionEligibility({
      currentStatus: "OPEN",
      affectedCount: 4,
      currentConfirmations: 1,
      alreadyVotedWithToken: false,
      currentResolvedAt: null,
      now,
    });
    expect(below).toMatchObject({
      counted: true,
      nextConfirmations: 2,
      nextStatus: "OPEN",
      reachedThreshold: false,
      resolvedAt: null,
    });

    const reaching = evaluateResolutionEligibility({
      currentStatus: "IN_COLLECTION",
      affectedCount: 4,
      currentConfirmations: 2,
      alreadyVotedWithToken: false,
      currentResolvedAt: null,
      now,
    });
    expect(reaching).toMatchObject({
      counted: true,
      nextConfirmations: 3,
      nextStatus: "RESOLVED",
      reachedThreshold: true,
      resolvedAt: now,
    });

    const repeatedToken = evaluateResolutionEligibility({
      currentStatus: "OPEN",
      affectedCount: 4,
      currentConfirmations: 2,
      alreadyVotedWithToken: true,
      currentResolvedAt: null,
      now,
    });
    expect(repeatedToken).toMatchObject({
      counted: false,
      nextConfirmations: 2,
      nextStatus: "OPEN",
    });

    const alreadyResolvedAt = new Date("2026-12-29T12:00:00.000Z");
    const terminal = evaluateResolutionEligibility({
      currentStatus: "RESOLVED",
      affectedCount: 4,
      currentConfirmations: 3,
      alreadyVotedWithToken: false,
      currentResolvedAt: alreadyResolvedAt,
      now,
    });
    expect(terminal).toMatchObject({
      counted: false,
      nextConfirmations: 3,
      nextStatus: "RESOLVED",
      resolvedAt: alreadyResolvedAt,
    });
  });
});

describe("Resolve-vote API aliases, token deduplication, and terminal RESOLVED transition (US5)", () => {
  let fixture: TestDbFixture;

  beforeEach(async () => {
    fixture = await setupTestDbFixture();
  });

  afterEach(async () => {
    await fixture.cleanup();
  });

  it("re-exports identical handlers for canonical, v1, and legacy resolution-confirmations routes", () => {
    expect(resolveVoteV1Post).toBe(resolveVotePost);
    expect(resolveConfirmLegacyPost).toBe(resolveVotePost);
  });

  it("prevents duplicate votes with same token or same IP/24h and transitions to RESOLVED at 70% with single resolvedAt", async () => {
    const incidentId = fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
      categoryId: SEED_CATEGORY_IDS.agua,
      streetName: "Rua Paraná",
      streetNameNormalized: "parana",
      description: "Falta de abastecimento em toda a via.",
      status: "OPEN",
      affectedCount: 3,
      resolutionConfirmations: 0,
    });
    const ctx = { params: Promise.resolve({ incidentId }) };

    // Missing Turnstile -> 403
    const noToken = await resolveVotePost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/resolve-vote`, {
        method: "POST",
      }),
      ctx
    );
    expect(noToken.status).toBe(403);

    // Vote 1 (distinct actor + new cookie)
    const v1 = await resolveVotePost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/resolve-vote`, {
        method: "POST",
        headers: {
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": "203.0.113.101",
        },
      }),
      ctx
    );
    expect(v1.status).toBe(200);
    const b1 = await v1.json();
    expect(b1).toEqual({
      counted: true,
      resolutionConfirmations: 1,
      affectedCount: 3,
      status: "OPEN",
    });

    const cookieHeader = v1.headers.get("set-cookie")!.split(";")[0]!;

    // Repeat with same IP -> 409
    const dupIp = await resolveVotePost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/resolve-vote`, {
        method: "POST",
        headers: {
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": "203.0.113.101",
          Cookie: cookieHeader,
        },
      }),
      ctx
    );
    expect(dupIp.status).toBe(409);

    // Repeat with DIFFERENT IP but SAME participant token cookie -> counted: false, no increment
    const dupToken = await resolveVotePost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/resolve-vote`, {
        method: "POST",
        headers: {
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": "203.0.113.102",
          Cookie: cookieHeader,
        },
      }),
      ctx
    );
    expect(dupToken.status).toBe(200);
    expect(await dupToken.json()).toEqual({
      counted: false,
      resolutionConfirmations: 1,
      affectedCount: 3,
      status: "OPEN",
    });

    // Vote 2 (66.7% < 70%, still OPEN)
    const v2 = await resolveVoteV1Post(
      new Request(`http://localhost:3000/api/v1/incidents/${incidentId}/resolve-vote`, {
        method: "POST",
        headers: {
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": "203.0.113.103",
        },
      }),
      ctx
    );
    expect(v2.status).toBe(200);
    expect(await v2.json()).toEqual({
      counted: true,
      resolutionConfirmations: 2,
      affectedCount: 3,
      status: "OPEN",
    });

    // Vote 3 (100% >= 70% -> transitions to RESOLVED with single resolvedAt)
    const v3 = await resolveConfirmLegacyPost(
      new Request(`http://localhost:3000/api/v1/incidents/${incidentId}/resolution-confirmations`, {
        method: "POST",
        headers: {
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": "203.0.113.104",
        },
      }),
      ctx
    );
    expect(v3.status).toBe(200);
    expect(await v3.json()).toEqual({
      counted: true,
      resolutionConfirmations: 3,
      affectedCount: 3,
      status: "RESOLVED",
    });

    const resolvedIncident = await fixture.store.getIncidentById(incidentId);
    expect(resolvedIncident?.status).toBe("RESOLVED");
    expect(resolvedIncident?.resolvedAt).not.toBeNull();
    const firstResolvedAt = resolvedIncident!.resolvedAt!.toISOString();

    // Additional vote after RESOLVED does not alter resolvedAt or counts
    const v4 = await resolveVotePost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/resolve-vote`, {
        method: "POST",
        headers: {
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": "203.0.113.105",
        },
      }),
      ctx
    );
    expect(v4.status).toBe(200);
    expect(await v4.json()).toEqual({
      counted: false,
      resolutionConfirmations: 3,
      affectedCount: 3,
      status: "RESOLVED",
    });

    const afterV4 = await fixture.store.getIncidentById(incidentId);
    expect(afterV4?.resolvedAt?.toISOString()).toBe(firstResolvedAt);
  });
});
