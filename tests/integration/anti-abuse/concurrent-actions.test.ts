import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setupTestDbFixture, type TestDbFixture } from "../db-fixture";
import {
  SEED_CATEGORY_IDS,
  SEED_CONTACT_IDS,
  SEED_NEIGHBORHOOD_IDS,
} from "../../../drizzle/seed-data";
import { POST as createIncident } from "@/app/api/incidents/route";
import { POST as joinIncident } from "@/app/api/incidents/[incidentId]/affected/route";
import { POST as addProtocol } from "@/app/api/incidents/[incidentId]/protocols/route";

describe("Concurrent anti-abuse quotas & action idempotency (US2)", () => {
  let fixture: TestDbFixture;

  beforeEach(async () => {
    fixture = await setupTestDbFixture();
  });

  afterEach(async () => {
    await fixture.cleanup();
  });

  it("enforces at most 3 incident creations per 24h under Promise.all concurrency", async () => {
    const streets = ["Rua Um", "Rua Dois", "Rua Tres", "Rua Quatro", "Rua Cinco"];
    const responses = await Promise.all(
      streets.map((street) =>
        createIncident(
          new Request("http://localhost:3000/api/incidents", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Turnstile-Token": "valid-turnstile-token",
              "X-Forwarded-For": "203.0.113.50",
            },
            body: JSON.stringify({
              neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
              categoryId: SEED_CATEGORY_IDS.agua,
              streetName: street,
              description: "Falta de água prolongada nesta via pública.",
            }),
          })
        )
      )
    );

    expect(responses.filter((r) => r.status === 201)).toHaveLength(3);
    expect(responses.filter((r) => r.status === 429)).toHaveLength(2);
  });

  it("enforces at most 5 protocol creations per 24h under Promise.all concurrency", async () => {
    const incidentId = fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
      categoryId: SEED_CATEGORY_IDS.agua,
      streetName: "Rua Paraná",
      streetNameNormalized: "parana",
      description: "Interrupção de abastecimento na via pública.",
    });

    const ctx = { params: Promise.resolve({ incidentId }) };
    const numbers = [
      "202612290001",
      "202612290002",
      "202612290003",
      "202612290004",
      "202612290005",
      "202612290006",
      "202612290007",
    ];

    const responses = await Promise.all(
      numbers.map((protocolNumber) =>
        addProtocol(
          new Request(`http://localhost:3000/api/incidents/${incidentId}/protocols`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Turnstile-Token": "valid-turnstile-token",
              "X-Forwarded-For": "203.0.113.60",
            },
            body: JSON.stringify({
              serviceContactId: SEED_CONTACT_IDS.copasa,
              protocolNumber,
            }),
          }),
          ctx
        )
      )
    );

    expect(responses.filter((r) => r.status === 201)).toHaveLength(5);
    expect(responses.filter((r) => r.status === 429)).toHaveLength(2);
  });

  it("enforces single AFFECTED increment under Promise.all concurrency from same IP", async () => {
    const incidentId = fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.sion,
      categoryId: SEED_CATEGORY_IDS.energia,
      streetName: "Rua Tiradentes",
      streetNameNormalized: "tiradentes",
      description: "Queda de energia elétrica em toda a via.",
      affectedCount: 1,
    });

    const ctx = { params: Promise.resolve({ incidentId }) };
    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        joinIncident(
          new Request(`http://localhost:3000/api/incidents/${incidentId}/affected`, {
            method: "POST",
            headers: {
              "X-Turnstile-Token": "valid-turnstile-token",
              "X-Forwarded-For": "203.0.113.70",
            },
          }),
          ctx
        )
      )
    );

    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    expect(responses.filter((r) => r.status === 409)).toHaveLength(3);

    const updated = await fixture.store.getIncidentById(incidentId);
    expect(updated?.affectedCount).toBe(2);
  });
});
