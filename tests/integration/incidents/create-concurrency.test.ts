import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setupTestDbFixture, type TestDbFixture } from "../db-fixture";
import { SEED_CATEGORY_IDS, SEED_NEIGHBORHOOD_IDS } from "../../../drizzle/seed-data";
import { POST as createIncidentPost } from "@/app/api/incidents/route";

describe("Concurrent incident creation deduplication (US2)", () => {
  let fixture: TestDbFixture;

  beforeEach(async () => {
    fixture = await setupTestDbFixture();
  });

  afterEach(async () => {
    await fixture.cleanup();
  });

  it("allows only 1 incident creation under Promise.all race and returns 409 with existingIncidentId for duplicates", async () => {
    const payloads = [
      { streetName: "Rua Paraná", ip: "198.51.100.1" },
      { streetName: "R. PARANÁ", ip: "198.51.100.2" },
      { streetName: "rua parana", ip: "198.51.100.3" },
    ];

    const responses = await Promise.all(
      payloads.map((p) =>
        createIncidentPost(
          new Request("http://localhost:3000/api/incidents", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Turnstile-Token": "valid-turnstile-token",
              "X-Forwarded-For": p.ip,
            },
            body: JSON.stringify({
              neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
              categoryId: SEED_CATEGORY_IDS.agua,
              streetName: p.streetName,
              description: "Falta de água em toda a extensão da via há várias horas.",
            }),
          })
        )
      )
    );

    const created = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(created).toHaveLength(1);
    expect(conflicts).toHaveLength(2);

    const createdBody = await created[0]!.json();
    expect(createdBody.participantCounted).toBe(true);
    expect(created[0]!.headers.get("set-cookie")).toContain("participant=");
    expect(created[0]!.headers.get("set-cookie")).toContain("HttpOnly");

    for (const conflictRes of conflicts) {
      const body = await conflictRes.json();
      expect(body.status).toBe(409);
      expect(body.existingIncidentId).toBe(createdBody.incident.id);
    }
  });
});
