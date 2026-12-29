import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findIncidentMatches } from "@/application/incidents/find-matches";
import { setupTestDbFixture, type TestDbFixture } from "../../integration/db-fixture";
import { SEED_CATEGORY_IDS, SEED_NEIGHBORHOOD_IDS } from "../../../drizzle/seed-data";

describe("findIncidentMatches (US2)", () => {
  let fixture: TestDbFixture;

  beforeEach(async () => {
    fixture = await setupTestDbFixture();
  });

  afterEach(async () => {
    await fixture.cleanup();
  });

  it("returns active matches within 12 hours regardless of street prefix/accents/case and ignores resolved or older ones", async () => {
    const now = new Date("2026-12-29T15:00:00.000Z");

    const recentOpenId = fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
      categoryId: SEED_CATEGORY_IDS.agua,
      streetName: "Rua Paraná",
      streetNameNormalized: "parana",
      description: "Falta de água na região central.",
      status: "OPEN",
      createdAt: new Date("2026-12-29T06:00:00.000Z"), // 9h ago
    });

    // Older than 12h (should NOT match)
    fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
      categoryId: SEED_CATEGORY_IDS.agua,
      streetName: "Rua Paraná",
      streetNameNormalized: "parana",
      description: "Ocorrência anterior fora da janela de 12 horas.",
      status: "OPEN",
      createdAt: new Date("2026-12-29T01:00:00.000Z"), // 14h ago
    });

    // Resolved within 12h (should NOT match)
    fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
      categoryId: SEED_CATEGORY_IDS.agua,
      streetName: "Rua Paraná",
      streetNameNormalized: "parana",
      description: "Ocorrência já resolvida.",
      status: "RESOLVED",
      createdAt: new Date("2026-12-29T10:00:00.000Z"),
      resolvedAt: new Date("2026-12-29T12:00:00.000Z"),
    });

    const matches = await findIncidentMatches(
      {
        neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
        categoryId: SEED_CATEGORY_IDS.agua,
        streetName: "R. PARANÁ",
      },
      { now, store: fixture.store }
    );

    expect(matches).toHaveLength(1);
    expect(matches[0]!.id).toBe(recentOpenId);
  });
});
