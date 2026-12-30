import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { purgeExpiredData } from "@/infrastructure/db/retention/purge-expired-data";
import { MINIMIZED_DESCRIPTION_TEXT } from "@/infrastructure/db/postgres-store";
import { setupTestDbFixture, type TestDbFixture } from "../../integration/db-fixture";
import { SEED_CATEGORY_IDS, SEED_NEIGHBORHOOD_IDS } from "../../../drizzle/seed-data";

describe("Retention & LGPD minimization purge (Phase 8)", () => {
  let fixture: TestDbFixture;

  beforeEach(async () => {
    fixture = await setupTestDbFixture();
  });

  afterEach(async () => {
    await fixture.cleanup();
  });

  it("purges expired anti_abuse_events and incident_participations, minimizes resolved incidents older than 2 years, and is idempotent", async () => {
    const now = new Date("2028-12-30T12:00:00.000Z");

    // Resolved > 2 years ago -> should be minimized
    const oldResolvedId = fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
      categoryId: SEED_CATEGORY_IDS.agua,
      streetName: "Rua Paraná",
      streetNameNormalized: "parana",
      description: "Descrição detalhada antiga de ocorrência já resolvida há mais de dois anos.",
      status: "RESOLVED",
      createdAt: new Date("2026-10-01T10:00:00.000Z"),
      resolvedAt: new Date("2026-10-02T10:00:00.000Z"),
    });

    // Resolved < 2 years ago -> must remain untouched
    const recentResolvedId = fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.sion,
      categoryId: SEED_CATEGORY_IDS.energia,
      streetName: "Rua Tiradentes",
      streetNameNormalized: "tiradentes",
      description: "Descrição recente ainda dentro do prazo legal de retenção de 2 anos.",
      status: "RESOLVED",
      createdAt: new Date("2028-01-10T10:00:00.000Z"),
      resolvedAt: new Date("2028-01-11T10:00:00.000Z"),
    });

    // Active (not resolved) -> must remain untouched
    const activeId = fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
      categoryId: SEED_CATEGORY_IDS.vias,
      streetName: "Avenida Rio Branco",
      streetNameNormalized: "rio branco",
      description: "Ocorrência ainda em andamento na via pública.",
      status: "OPEN",
      createdAt: new Date("2025-01-01T10:00:00.000Z"),
      resolvedAt: null,
    });

    // Add 1 expired + 1 active participation
    fixture.memoryStore!.tables.participations.push(
      {
        id: "p-expired",
        incidentId: oldResolvedId,
        tokenDigest: "digest-expired",
        digestKeyVersion: "v1",
        kind: "AFFECTED",
        createdAt: new Date("2026-10-01T10:00:00.000Z"),
        expiresAt: new Date("2026-11-01T10:00:00.000Z"),
      },
      {
        id: "p-active",
        incidentId: activeId,
        tokenDigest: "digest-active",
        digestKeyVersion: "v1",
        kind: "AFFECTED",
        createdAt: new Date("2028-12-25T10:00:00.000Z"),
        expiresAt: new Date("2029-01-25T10:00:00.000Z"),
      }
    );

    // Add 1 expired + 1 active anti-abuse event
    fixture.memoryStore!.tables.antiAbuseEvents.push(
      {
        id: "aa-expired",
        actorHash: "hash-expired",
        scopeKey: "INCIDENT_CREATE",
        incidentId: null,
        occurredAt: new Date("2028-12-28T10:00:00.000Z"),
        expiresAt: new Date("2028-12-29T10:00:00.000Z"),
      },
      {
        id: "aa-active",
        actorHash: "hash-active",
        scopeKey: "INCIDENT_CREATE",
        incidentId: null,
        occurredAt: new Date("2028-12-30T10:00:00.000Z"),
        expiresAt: new Date("2028-12-31T10:00:00.000Z"),
      }
    );

    // Add 3 feedback items:
    // 1. Older than 365 days -> deleted completely
    // 2. Older than 180 days with returnContact -> returnContact redacted, message preserved
    // 3. Recent -> untouched
    fixture.memoryStore!.tables.feedback.push(
      {
        id: "fb-expired-record",
        category: "IMPROVEMENT",
        message: "Sugestão antiga com mais de 1 ano.",
        returnContact: null,
        createdAt: new Date("2027-10-01T10:00:00.000Z"),
        contactExpiresAt: null,
        expiresAt: new Date("2028-10-01T10:00:00.000Z"),
      },
      {
        id: "fb-expired-contact",
        category: "NEW_NEIGHBORHOOD_OR_SERVICE",
        message: "Sugestão recente ainda válida, mas com contato opcional vencido.",
        returnContact: "contato-vencido@exemplo.org",
        createdAt: new Date("2028-06-01T10:00:00.000Z"),
        contactExpiresAt: new Date("2028-11-28T10:00:00.000Z"),
        expiresAt: new Date("2029-06-01T10:00:00.000Z"),
      },
      {
        id: "fb-active",
        category: "BUG_REPORT",
        message: "Relato recente dentro do prazo de 180 dias.",
        returnContact: "contato-ativo@exemplo.org",
        createdAt: new Date("2028-12-01T10:00:00.000Z"),
        contactExpiresAt: new Date("2029-05-30T10:00:00.000Z"),
        expiresAt: new Date("2029-12-01T10:00:00.000Z"),
      }
    );

    const firstPass = await purgeExpiredData({ now, store: fixture.store });
    expect(firstPass).toEqual({
      deletedAntiAbuseEvents: 1,
      deletedParticipations: 1,
      minimizedIncidents: 1,
      redactedFeedbackContacts: 1,
      deletedFeedback: 1,
    });

    const oldInc = await fixture.store.getIncidentById(oldResolvedId);
    const recentInc = await fixture.store.getIncidentById(recentResolvedId);
    const activeInc = await fixture.store.getIncidentById(activeId);

    expect(oldInc?.description).toBe(MINIMIZED_DESCRIPTION_TEXT);
    expect(recentInc?.description).toContain("prazo legal de retenção");
    expect(activeInc?.description).toContain("ainda em andamento");

    expect(fixture.memoryStore!.tables.antiAbuseEvents).toHaveLength(1);
    expect(fixture.memoryStore!.tables.participations).toHaveLength(1);
    expect(fixture.memoryStore!.tables.feedback).toHaveLength(2);

    const redactedFb = fixture.memoryStore!.tables.feedback.find(
      (f) => f.id === "fb-expired-contact"
    );
    const activeFb = fixture.memoryStore!.tables.feedback.find((f) => f.id === "fb-active");
    expect(redactedFb?.returnContact).toBeNull();
    expect(redactedFb?.contactExpiresAt).toBeNull();
    expect(activeFb?.returnContact).toBe("contato-ativo@exemplo.org");

    // Second pass must be completely idempotent (0 changes)
    const secondPass = await purgeExpiredData({ now, store: fixture.store });
    expect(secondPass).toEqual({
      deletedAntiAbuseEvents: 0,
      deletedParticipations: 0,
      minimizedIncidents: 0,
      redactedFeedbackContacts: 0,
      deletedFeedback: 0,
    });
  });
});
